/**
 * 蓝牙控车引擎（单例）
 *
 * 由 Ride 端 utils/BleKeyFun-utils-single.js 重写而来，接口与状态语义保持兼容，
 * 但把原来那套"回调 + 全局变量 + 层层嵌套"的实现换成了 Promise + 显式状态机。
 *
 * 相对 Ride 原实现修掉的问题（全部是现场会踩到的）：
 * 1. 回包必须真正解析：原 ble-manager 里 `gOnReceiveValue(gSendType)` 把发送类型当结果回调，
 *    所以"收到任何 notify 都当成功"。这里解析 0295 应答，把设备返回的结果码交给页面。
 * 2. 事件监听只注册一次：原实现每点一次按钮就 onBluetoothDeviceFound / onBLEConnectionStateChange
 *    / onBLECharacteristicValueChange 各注册一遍，且从不解绑，监听无限累积、回调重复。
 * 3. 发送有 ACK 超时和重发上限：不会出现 showLoading 永久转圈。
 * 4. 6001 通用应答不再污染在途指令：原实现 dispatcherSend(ack, true) 会覆盖 lastSendData，
 *    并且在写入成功后 releaseBle()（回完 ACK 就断连关适配器）。
 * 5. MTU / writeType / 权限按真实 Android 版本与 characteristic.properties 决定，
 *    不再用 `system.indexOf('.')` 判断版本（"Android 13" 没有小数点，永远进不去分支）。
 */
import utils from './byte-util.js'
import cmds from './device-control-cmds.js'
import parseUtil from './parse-util.js'

/*------------------------------ 常量 ------------------------------*/

/** 控制码 */
const CMD = {
	CONTROL_OPEN_DOOR_POWER: 'B510', // 开门+上电
	CONTROL_OPEN_DOOR: 'B500', // 开门
	CONTROL_CLOSE_DOOR: 'B501', // 锁门 断3.3
	CONTROL_CLOSE_DOOR_OUTAGE: 'BB1111', // 锁门（不断3.3，J24 临时口径）
	CONTROL_REMOTE_LOOK_FOR_CAR: 'B400', // 鸣笛
	CONTROL_CATCHCAR: 'B100', // 断电
	CONTROL_RELEASECAR: 'B101', // 上电
	CONTROL_OPEN_TRUNK: 'B600', // 后备箱
	CONTROL_UP_WND: 'BA00', // 升窗
	CONTROL_DOWN_WND: 'BA01' // 降窗
}

/** 指令类型（与 Ride 端 equireTypeArray 一一对应，别改号） */
const SEND_TYPE = {
	OPEN_DOOR_POWER: 1,
	OPEN_DOOR: 2,
	CLOSE_DOOR: 3,
	CLOSE_DOOR_OUTAGE: 4,
	LOOK_FOR_CAR: 5,
	READ_GPS: 6,
	READ_CAR_STATE: 7,
	READ_POWER_MILEAGE: 8,
	RELEASECAR: 10,
	CATCHCAR: 11,
	READ_VIN: 12,
	READ_OIL: 13,
	OPEN_TRUNK: 15,
	UP_WND: 16,
	DOWN_WND: 17,
	READ_TIRE: 18,
	READ_CAR_MAIN: 19,
	READ_DEV_MAIN: 20,
	READ_DEV_SPINFO: 21
}

/** 每种指令期望的回包 controlType（0 表示不校验） */
const EXPECT_TYPE = {
	1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 10: 4, 11: 4, 15: 4, 16: 4, 17: 4,
	6: 1, 7: 2, 8: 3, 12: 5, 13: 6, 18: 8, 19: 9, 20: 10, 21: 11
}

/** 连接状态 */
const STATE = {
	IDLE: 'idle',
	SCANNING: 'scanning',
	CONNECTING: 'connecting',
	CONNECTED: 'connected',
	BUSY: 'busy'
}

/** 错误码（页面拿它去 langtips 取文案） */
const ERR = {
	ADAPTER_OFF: 'ADAPTER_OFF', // 手机蓝牙没开
	UNSUPPORTED: 'UNSUPPORTED', // 不支持 BLE
	PERMISSION_DENIED: 'PERMISSION_DENIED', // 权限被拒
	NOT_FOUND: 'NOT_FOUND', // 没扫到设备
	CONNECT_FAILED: 'CONNECT_FAILED', // 连上了但服务/特征找不到，或连接失败
	SEND_FAILED: 'SEND_FAILED', // 写入失败
	NO_RESPONSE: 'NO_RESPONSE', // 写成功但设备没回
	BUSY: 'BUSY', // 上一条还没结束
	NO_CIPHER: 'NO_CIPHER', // 没有控制密文
	INVALID_CIPHER: 'INVALID_CIPHER', // 密文不是 16/32 位十六进制（后端 blueKey 格式不对）
	NOT_READY: 'NOT_READY', // 未连接就发指令
	NO_LOCATION: 'NO_LOCATION' // 手机定位服务（位置信息）没开，安卓上蓝牙扫不到
}

const SERVICE_WRITE = 'FFE5'
const SERVICE_READ = 'FFE0'
const CHAR_WRITE = 'FFE9'
const CHAR_READ = 'FFE4'

const SCAN_TIMEOUT = 15000
const CONNECT_TIMEOUT = 10000
const CONNECT_SETTLE = 150 // 发现设备后到发起连接之间的间隔
const DEFAULT_ACK_TIMEOUT = 5000
const CHUNK_BYTES = 20 // 固定 20 字节/包，与 Ride 现网、设备固件一致（不随 MTU 放大）
const CHUNK_GAP = 100 // 包间隔：这台模块收完一包才接下一包，18ms 都会拒收（10007），给到 100ms
const WRITE_RETRY_GAP = 200 // 单包写失败后的退避（同样要按墙钟真等）
const REPEAT_GAP = 500 // 同一帧补发间隔（对齐 Ride 现网 500ms）
const REPEAT_SEND_TIMES = 4 // 同一帧最多发几次（对齐 Ride 现网 4 次）
const RELEASE_SETTLE = 180 // 拿到应答后等 6001 应答帧写完再断开
const WRITE_SETTLE = 200 // 服务发现完到第一包之间的静置时间（不等的话第一包必报 10007）
const LINK_PROBE_TIMEOUT = 1500 // 链路自检（0A06 状态查询）等回包时间

/*------------------------------ 内部状态 ------------------------------*/

let state = STATE.IDLE
let adapterOpen = false
let scanning = false
let connecting = false
let connected = false
let deviceId = ''
let writeService = ''
let readService = ''
let writeChar = ''
let readChar = ''
let writeType = 'write'
/** 单包可写字节数：MTU 协商成功后按 MTU-3 提升，失败自动退回 20 */
let mtuPayload = 20

let listenersBound = false
let scanTimer = null
let connectTimer = null
/** 进行中的连接过程（并发调用共用） */
let connectPromise = null

/** 在途指令；同一时刻只允许一条 */
let pending = null
/** 一次性链路（sendOnce）进行中：连收尾断开也算，避免连点把连接踢掉 */
let onceBusy = false
/** 协议探测时的原始回包回调（绕过 CRC 过滤，原样收） */
let rawCapture = null
/** 链路自检时挂的回调：收到任意回包即视为链路通 */
let probeHook = null
/** 是否正在补发 6001 应答（避免和设备应答互相插入） */
let ackWriting = false

let logEnabled = false
const logBuffer = []

let onStateChange = null
let onLogLine = null

/*------------------------------ 小工具 ------------------------------*/

function bleError(code, extra) {
	const err = new Error(code)
	err.code = code
	if (extra) err.extra = extra
	return err
}

function emitState() {
	if (typeof onStateChange === 'function') {
		try {
			onStateChange(state, {
				connected,
				deviceId,
				scanning
			})
		} catch (e) {
			// 页面回调异常不能影响蓝牙流程
		}
	}
}

function log(...args) {
	const line = args.map(v => (typeof v === 'string' ? v : JSON.stringify(v))).join(' ')
	logBuffer.push(line)
	if (logBuffer.length > 200) logBuffer.shift()
	if (logEnabled) console.log('[ble]', line)
	if (typeof onLogLine === 'function') {
		try {
			onLogLine(line)
		} catch (e) {}
	}
}

function getLog() {
	return logBuffer.slice()
}

function sleep(ms) {
	return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * 至少等 ms 毫秒（真按墙钟算）
 *
 * 现场发现 App 端小间隔的 setTimeout 会被提前触发（18ms / 30ms 的退避实际只隔了 1ms），
 * 分包退避靠它不靠谱，所以这里用时间戳反复补，不足就再排一次。
 */
function sleepAtLeast(ms) {
	const t0 = Date.now()
	return new Promise(resolve => {
		const tick = () => {
			const left = ms - (Date.now() - t0)
			if (left <= 0) return resolve()
			setTimeout(tick, left)
		}
		tick()
	})
}

function clearScanTimer() {
	if (scanTimer) {
		clearTimeout(scanTimer)
		scanTimer = null
	}
}

function clearConnectTimer() {
	if (connectTimer) {
		clearTimeout(connectTimer)
		connectTimer = null
	}
}

/*------------------------------ 权限 / 适配器 ------------------------------*/

/**
 * 是否 Android 平台（plus 未就绪/非原生环境一律视为否）
 * @returns {Boolean}
 */
function isAndroidPlatform() {
	try {
		return typeof plus !== 'undefined' && !!plus.os && plus.os.name === 'Android'
	} catch (e) {
		return false
	}
}

function isAndroid12Plus() {
	try {
		if (typeof plus === 'undefined' || !plus.os) return false
		if (plus.os.name !== 'Android') return false
		return parseInt(String(plus.os.version).split('.')[0], 10) >= 12
	} catch (e) {
		return false
	}
}

/**
 * 系统定位服务（位置信息总开关）是否开启
 * Android 6~11 扫描 BLE 必须开启；12+ 虽然 BLUETOOTH_SCAN 带 neverForLocation 不再强制，
 * 但 uni-app App 端蓝牙模块仍会校验，关闭时扫描直接报 10016，故统一检查。
 * @returns {Boolean} 查不到时返回 true，交给扫描结果兜底
 */
function isLocationServiceOn() {
	try {
		const main = plus.android.runtimeMainActivity()
		const Context = plus.android.importClass('android.content.Context')
		const lm = main.getSystemService(Context.LOCATION_SERVICE)
		plus.android.importClass(lm)
		try {
			return !!lm.isLocationEnabled()
		} catch (e) {}
		try {
			return !!lm.isProviderEnabled('gps') || !!lm.isProviderEnabled('network')
		} catch (e) {}
		return true
	} catch (e) {
		return true
	}
}

/**
 * 运行时申请蓝牙/定位权限，并校验定位开关
 * - Android 12+：申请 BLUETOOTH_SCAN / BLUETOOTH_CONNECT
 * - Android 7~11：申请 ACCESS_FINE_LOCATION / ACCESS_COARSE_LOCATION（不申请则扫描必失败）
 * @returns {Promise<{ok:Boolean, code:String, permanent:Boolean}>}
 */
function ensurePermissions() {
	const finish = (ok, code, permanent) => ({ ok: !!ok, code: code || '', permanent: !!permanent })
	if (!isAndroidPlatform()) return Promise.resolve(finish(true))
	const checkLocation = ok => {
		if (!ok) return null
		if (!isLocationServiceOn()) return finish(false, ERR.NO_LOCATION)
		return finish(true)
	}
	const perms = isAndroid12Plus()
		? ['android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_CONNECT']
		: ['android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION']
	return new Promise(resolve => {
		try {
			plus.android.requestPermissions(
				perms,
				result => {
					const deniedAlways = result.deniedAlways || []
					const denied = deniedAlways.concat(result.deniedPresent || [])
					if (denied.length) return resolve(finish(false, ERR.PERMISSION_DENIED, deniedAlways.length > 0))
					resolve(checkLocation(true))
				},
				() => resolve(finish(false, ERR.PERMISSION_DENIED))
			)
		} catch (e) {
			resolve(finish(false, ERR.PERMISSION_DENIED))
		}
	})
}

/**
 * 打开适配器
 * @returns {Promise<void>}
 */
function openAdapter() {
	return new Promise((resolve, reject) => {
		uni.openBluetoothAdapter({
			success: () => {
				adapterOpen = true
				resolve()
			},
			fail: res => {
				const msg = (res && res.errMsg) || ''
				if (msg.indexOf('already opened') !== -1) {
					adapterOpen = true
					resolve()
					return
				}
				adapterOpen = false
				// errCode 10001 表示手机蓝牙未开启
				reject(bleError(res && res.errCode === 10001 ? ERR.ADAPTER_OFF : ERR.UNSUPPORTED, res))
			}
		})
	})
}

/**
 * 关闭适配器（释放时调用）
 */
function closeAdapter() {
	return new Promise(resolve => {
		if (!adapterOpen) return resolve()
		uni.closeBluetoothAdapter({
			complete: () => {
				adapterOpen = false
				resolve()
			}
		})
	})
}

/*------------------------------ 事件绑定 ------------------------------*/

function safeOff(name) {
	try {
		if (typeof uni[name] === 'function') uni[name]()
	} catch (e) {}
}

/**
 * 只绑定一次所有 BLE 事件监听
 */
function bindListeners() {
	if (listenersBound) return
	listenersBound = true

	// 设备上报数据
	uni.onBLECharacteristicValueChange(res => {
		if (!res || (deviceId && res.deviceId && res.deviceId !== deviceId)) return
		let hex = ''
		try {
			hex = utils.buf2hex(res.value)
		} catch (e) {
			return
		}
		log('rx', hex)
		// 协议探测：不按本工程协议解析，原样交给探测回调
		if (rawCapture) {
			try {
				rawCapture(hex)
			} catch (e) {}
			return
		}
		// 链路自检：收到任何回包都说明"写进来的数据设备读到了、也能往下发"
		if (probeHook) {
			const hook = probeHook
			probeHook = null
			hook(hex)
			return
		}
		handleChunk(utils.hexStringToArray(hex))
	})

	// 连接状态
	uni.onBLEConnectionStateChange(res => {
		if (!res) return
		if (deviceId && res.deviceId && res.deviceId !== deviceId) return
		const wasConnected = connected
		connected = !!res.connected
		if (connected && !wasConnected) {
			state = STATE.CONNECTED
			emitState()
		}
		if (!connected && wasConnected) {
			log('device disconnected')
			state = STATE.IDLE
			emitState()
			// 在途指令直接判失败，别让页面等超时
			failPending(bleError(ERR.SEND_FAILED, {
				reason: 'disconnected'
			}))
		}
	})
}

/*------------------------------ 收包 ------------------------------*/

function handleChunk(bytes) {
	try {
		for (let pkt = parseUtil.filterOnePage(bytes); pkt != null; pkt = parseUtil.filterOnePage(null)) {
			handlePacket(pkt)
		}
	} catch (e) {
		log('parse error', String(e && e.message))
	}
}

function handlePacket(pkt) {
	const hex = utils.buf2hex(pkt)
	log('packet', hex)

	parseUtil.receiveData(pkt, pending ? pending.cmdStr : '', CMD, data => {
		// 任何设备上报都要回 6001 通用应答（原实现漏在解析之外）
		if (data.reply && data.serilalOBDNum != null) {
			sendAck(data.serilalOBDNum)
		}
		if (!pending) return

		if (data.controlType === 0) {
			// 这是我们自己 ACK 的回声，不结算
			return
		}

		const expected = EXPECT_TYPE[pending.sendType] || 0
		if (expected && data.controlType !== expected) return

		// 流水号能对上就对上，对不上但类型匹配也认（个别固件不改流水号）
		settlePending(data)
	})
}

/** 回 6001，失败不重试、不影响在途指令 */
async function sendAck(serial) {
	if (ackWriting) return
	ackWriting = true
	try {
		const hex = cmds.getNormalCmd(serial)
		await writeHex(hex, true)
	} catch (e) {
		log('ack failed', String(e && e.message))
	} finally {
		ackWriting = false
	}
}

/*------------------------------ 扫描 / 连接 ------------------------------*/

/**
 * 上次成功连过的 deviceId（Android 上是 MAC，稳定）
 * 有些模块在快速广播时不带名字，靠名字永远匹配不上，用 MAC 兜一层
 */
function getRememberedMac(idc) {
	try {
		return String(uni.getStorageSync('k7BleMac_' + idc) || '')
	} catch (e) {
		return ''
	}
}

function rememberMac(idc, id) {
	try {
		uni.setStorageSync('k7BleMac_' + idc, id)
	} catch (e) {}
}

function matchDevice(dev, idc) {
	if (!dev) return false
	const target = String(idc || '')
	if (!target) return false
	if (dev.name === target || dev.localName === target) return true
	if (dev.deviceId && dev.deviceId === target) return true
	// 广播数据里带 IDC：必须先转成可读字符串再比，直接 hex indexOf 永远匹配不到十进制串
	if (dev.advertisData) {
		try {
			const text = utils.hexCharCodeToStr(utils.buf2hex(dev.advertisData))
			if (text && text.indexOf(target) !== -1) return true
		} catch (e) {}
	}
	return false
}

/**
 * 扫描并连接指定 IDC 的设备
 * @param {String} idc 设备号（广播名）
 * @returns {Promise<String>} deviceId
 */
/**
 * 扫描并连接指定 IDC 的设备（内部）
 */
function scanAndConnect(idc, scanTimeout) {
	return new Promise((resolve, reject) => {
		let finished = false
		let seenCount = 0
		const seenDev = {}
		const knownMac = getRememberedMac(idc)
		const limit = scanTimeout || SCAN_TIMEOUT
		state = STATE.SCANNING
		emitState()
		log('scan start for', idc)

		const done = (err, id) => {
			if (finished) return
			finished = true
			clearScanTimer()
			safeOff('offBluetoothDeviceFound')
			stopDiscovery()
			if (err) reject(err)
			else resolve(id)
		}

		uni.onBluetoothDeviceFound(res => {
			const list = (res && res.devices) || []
			if (list.length) seenCount++
			for (let i = 0; i < list.length; i++) {
				const dev = list[i]
				// 打印前几个扫到的设备，方便区分"扫不到任何设备"和"扫到了但名字对不上"
				const nm = String((dev && (dev.name || dev.localName)) || '(无名)')
				if (!seenDev[nm]) {
					seenDev[nm] = 1
					if (Object.keys(seenDev).length <= 8) log('found dev', nm, (dev && dev.deviceId) || '')
				}
				if (matchDevice(dev, idc)) {
					log('found', dev.deviceId)
					const id = dev.deviceId
					done(null, id)
					return
				}
				// 名字对不上时，用这台 IDC 上次成功连过的 MAC 兜底（有的模块快速广播不带名字）
				if (knownMac && dev.deviceId === knownMac) {
					log('found by remembered mac', dev.deviceId)
					done(null, dev.deviceId)
					return
				}
			}
		})

		uni.startBluetoothDevicesDiscovery({
			// 不传 interval:0 这类激进参数：Ride 用默认值，扫描回调洪泛时容易把协议栈顶住
			allowDuplicatesKey: true,
			success: res => {
				scanning = true
				log('discovery ok', JSON.stringify(res || {}))
			},
			fail: res => {
				const msg = (res && res.errMsg) || ''
				if (msg.indexOf('already discovering') !== -1) {
					scanning = true
					return
				}
				// 安卓开扫的硬前置：系统定位（位置信息）必须开着，否则 10016 直接 fail。
				// 这种情况不是「没扫到设备」，单独给码，页面才能提示用户去开定位。
				const code = res && res.errCode
				if (code === 10016 || /location\s*services?|定位|位置信息/i.test(msg)) {
					log('discovery fail: location service off', msg)
					done(bleError(ERR.NO_LOCATION, res))
					return
				}
				done(bleError(ERR.NOT_FOUND, res))
			}
		})

		scanTimer = setTimeout(() => {
			log('scan timeout', idc, 'devices seen', seenCount)
			done(bleError(ERR.NOT_FOUND, {
				idc,
				seen: seenCount
			}))
		}, limit)
	})
}

function stopDiscovery() {
	scanning = false
	try {
		uni.stopBluetoothDevicesDiscovery({
			complete: () => {}
		})
	} catch (e) {}
}

function createConnectionOnce(id) {
	return new Promise((resolve, reject) => {
		state = STATE.CONNECTING
		emitState()
		let finished = false
		const done = err => {
			if (finished) return
			finished = true
			clearConnectTimer()
			if (err) reject(err)
			else resolve()
		}

		connectTimer = setTimeout(() => done(bleError(ERR.CONNECT_FAILED, {
			reason: 'timeout'
		})), CONNECT_TIMEOUT)

		uni.createBLEConnection({
			deviceId: id,
			timeout: CONNECT_TIMEOUT,
			success: () => {
				connected = true
				log('connected', id)
				done(null)
			},
			fail: res => {
				// 这里必须把原始 errCode/errMsg 打出来：10003/10012 的含义完全不同
				log('connect fail', JSON.stringify(res || {}))
				done(bleError(ERR.CONNECT_FAILED, {
					errCode: res && res.errCode,
					errMsg: (res && res.errMsg) || ''
				}))
			}
		})
	})
}

/** 静默关闭连接（用于清掉协议栈里残留的会话，不抛错） */
function closeQuietly(id) {
	return new Promise(resolve => {
		let settled = false
		const finish = () => {
			if (settled) return
			settled = true
			resolve()
		}
		try {
			uni.closeBLEConnection({
				deviceId: id,
				complete: finish
			})
		} catch (e) {}
		setTimeout(finish, 800)
	})
}

/**
 * 连接设备，失败自动重试一次
 *
 * Android 上常见：上一轮会话在协议栈里还没断干净，createBLEConnection 会在
 * 200ms 内直接失败（10003）。先静默关一次连接再重试，比让用户再点一次体验好。
 */
async function createConnection(id) {
	let lastErr = null
	// 三级兜底：直连 → 清一次残留连接再连 → 整块适配器复位再连
	for (let attempt = 0; attempt <= 2; attempt++) {
		if (attempt === 1) {
			log('retry connect', id)
			await closeQuietly(id)
			await sleep(400)
		}
		if (attempt === 2) {
			log('reset adapter then retry connect', id)
			await closeAdapter()
			await sleep(200)
			try {
				await openAdapter()
			} catch (e) {
				// 重新打开都失败就没必要再试了
				throw e
			}
			await sleep(400)
		}
		try {
			await createConnectionOnce(id)
			return
		} catch (e) {
			lastErr = e
			log('connect attempt fail', attempt, String((e && e.message) || e))
		}
	}
	throw lastErr
}

function getServices(id) {
	return new Promise((resolve, reject) => {
		uni.getBLEDeviceServices({
			deviceId: id,
			success: res => resolve((res && res.services) || []),
			fail: res => reject(bleError(ERR.CONNECT_FAILED, res))
		})
	})
}

/** 128 位 UUID 只留第 5~8 位（0000FFE9-… → FFE9），日志才看得清 */
function shortUuid(uuid) {
	const s = String(uuid || '').toUpperCase()
	return s.length > 12 ? s.slice(4, 8) : s
}

/** 把一条服务的特征值摊平成 "FFE9(w,n) FFE4(r,n)" 这样的串 */
function dumpChars(chars) {
	const list = chars || []
	const out = []
	for (let i = 0; i < list.length; i++) {
		const p = list[i].properties || {}
		const flags = []
		if (p.read === true) flags.push('r')
		if (p.write === true) flags.push('w')
		if (p.writeNoResponse === true) flags.push('wn')
		if (p.notify === true) flags.push('n')
		if (p.indicate === true) flags.push('i')
		out.push(shortUuid(list[i].uuid) + '(' + flags.join(',') + ')')
	}
	return out.join(' ')
}

function getCharacteristics(id, serviceId) {
	return new Promise((resolve, reject) => {
		uni.getBLEDeviceCharacteristics({
			deviceId: id,
			serviceId,
			success: res => resolve((res && res.characteristics) || []),
			fail: res => reject(bleError(ERR.CONNECT_FAILED, res))
		})
	})
}

function notify(id, serviceId, characteristicId) {
	return new Promise((resolve, reject) => {
		uni.notifyBLECharacteristicValueChange({
			deviceId: id,
			serviceId,
			characteristicId,
			state: true,
			success: () => resolve(),
			fail: res => reject(bleError(ERR.CONNECT_FAILED, res))
		})
	})
}

/**
 * 协商 MTU（Android 才支持；iOS 调用会失败，失败不阻断，保持 20 字节分包）
 */
function setMtu(id) {
	return new Promise(resolve => {
		if (typeof uni.setBLEMTU !== 'function') return resolve()
		try {
			uni.setBLEMTU({
				deviceId: id,
				mtu: 240,
				success: res => {
					// mtu 参数是协商请求值，以返回的 mtu 为准；未知时按 240 算
					const got = (res && res.mtu) || 240
					mtuPayload = Math.max(20, got - 3)
					log('mtu ok', got, 'payload', mtuPayload)
					resolve()
				},
				fail: res => {
					log('mtu fail', JSON.stringify(res || {}))
					resolve()
				}
			})
		} catch (e) {
			resolve()
		}
	})
}

/**
 * 发现服务与特征值
 */
async function discoverChannels(id) {
	const services = await getServices(id)
	writeService = ''
	readService = ''
	writeType = 'write'
	mtuPayload = 20
	for (let i = 0; i < services.length; i++) {
		const uuid = String(services[i].uuid || '').toUpperCase()
		if (uuid.indexOf(SERVICE_WRITE) !== -1) writeService = services[i].uuid
		if (uuid.indexOf(SERVICE_READ) !== -1) readService = services[i].uuid
	}
	if (!writeService || !readService) {
		throw bleError(ERR.CONNECT_FAILED, {
			reason: 'service not found'
		})
	}

	const readChars = await getCharacteristics(id, readService)
	const writeChars = await getCharacteristics(id, writeService)
	// 把 GATT 表打出来：万一应答落在别的特征值上，看这张表就知道该订哪条
	log('gatt', 'services=' + services.map(s => shortUuid(s.uuid)).join(','), 'read=[' + dumpChars(readChars) + ']', 'write=[' + dumpChars(writeChars) + ']')
	readChar = ''
	for (let i = 0; i < readChars.length; i++) {
		if (String(readChars[i].uuid || '').toUpperCase().indexOf(CHAR_READ) !== -1) {
			readChar = readChars[i].uuid
		}
	}
	if (!readChar) {
		throw bleError(ERR.CONNECT_FAILED, {
			reason: 'read characteristic not found'
		})
	}

	await notify(id, readService, readChar)
	log('notify read char ok', readChar)

	writeChar = ''
	let writeProps = {}
	for (let i = 0; i < writeChars.length; i++) {
		const c = writeChars[i]
		if (String(c.uuid || '').toUpperCase().indexOf(CHAR_WRITE) !== -1) {
			writeChar = c.uuid
			writeProps = c.properties || {}
			// 只有明确 write === true 才走带响应写；write 缺省/false 但支持
			// writeNoResponse 时必须走无响应写，否则系统直接报 property not support(10007)
			if (writeProps.write === true) writeType = 'write'
			else if (writeProps.writeNoResponse === true) writeType = 'writeNoResponse'
			else writeType = 'write'
			log('write props', JSON.stringify(writeProps), '->', writeType)
		}
	}
	if (!writeChar) {
		throw bleError(ERR.CONNECT_FAILED, {
			reason: 'write characteristic not found'
		})
	}

	// FFE9 本身带 notify：有的模块把应答回在同一条特征值上（不一定是 FFE4），
	// 只订阅 FFE4 的话设备回了也收不到，表现就是写成功、零回包，所以两条都订上
	if (writeProps.notify === true || writeProps.indicate === true) {
		try {
			await notify(id, writeService, writeChar)
			log('notify write char ok', writeChar)
		} catch (e) {
			log('notify write char fail', String((e && e.message) || e))
		}
	}

	await setMtu(id)
	// 服务/特征值刚发现完立刻写，第一包几乎必失败（10007），等一拍再发
	await sleepAtLeast(WRITE_SETTLE)
	log('channels ready', writeService, writeChar, writeType)
}

/**
 * 等所有前置条件齐备并连上设备
 * @param {String} idc
 * @returns {Promise<void>}
 */
async function ensureConnected(idc) {
	if (connected && deviceId) return
	if (!idc) throw bleError(ERR.NOT_FOUND, {
		reason: 'idc empty'
	})
	// 并发调用时共用同一次连接过程，避免两次扫描互相 offBluetoothDeviceFound
	if (connectPromise) {
		await connectPromise
		if (connected) return
	}

	connectPromise = (async () => {
		const perm = await ensurePermissions()
		if (!perm.ok) {
			throw bleError(perm.code || ERR.PERMISSION_DENIED, perm.permanent ? { permanent: true } : undefined)
		}
		await openAdapter()
		// 必须在适配器打开之后再绑监听：先绑后开会话被 closeBluetoothAdapter 清掉后，
		// 重开后系统不再回推设备发现事件（表现就是扫描 12 秒一个广播都没有）
		bindListeners()

		connecting = true
		try {
			parseUtil.resetBuffer()
			let id = ''
			try {
				id = await scanAndConnect(idc)
			} catch (e) {
				// 一个广播都没收到 = 协议栈没在扫（不是没扫到我们这台），复位适配器再来一次
				const silent = e && e.code === ERR.NOT_FOUND && e.extra && e.extra.seen === 0
				if (!silent) throw e
				log('scan saw nothing, reset adapter and rescan')
				await closeAdapter()
				await sleep(250)
				await openAdapter()
				bindListeners()
				id = await scanAndConnect(idc, 8000)
			}
			// 刚发现的设备立刻连，部分 Android 机型会直接 10003，留一点喘息
			await sleep(CONNECT_SETTLE)
			deviceId = id
			rememberMac(idc, id)
			await createConnection(id)
			await discoverChannels(id)
			state = STATE.CONNECTED
			emitState()
		} catch (e) {
			connected = false
			state = STATE.IDLE
			emitState()
			throw e
		} finally {
			connecting = false
		}
	})()

	try {
		await connectPromise
	} finally {
		connectPromise = null
	}
}

/*------------------------------ 写入 ------------------------------*/

function writeChunk(chunkHex) {
	return new Promise((resolve, reject) => {
		const bytes = utils.hexStringToArrayBuffer(chunkHex)
		log('write', bytes.length + 'B', writeType)
		uni.writeBLECharacteristicValue({
			deviceId,
			serviceId: writeService,
			characteristicId: writeChar,
			value: bytes.buffer,
			writeType,
			success: () => resolve(),
			fail: res => {
				// 这里必须把原始 errMsg 打出来，否则只知道"发送失败"没法定位
				log('write fail', bytes.length + 'B', JSON.stringify(res || {}))
				reject(bleError(ERR.SEND_FAILED, {
					bytes: bytes.length,
					writeType,
					errCode: res && res.errCode,
					errMsg: (res && res.errMsg) || ''
				}))
			}
		})
	})
}

/**
 * 写一包，失败时先同类型重试，再换写类型重试
 *
 * 现场日志：20 字节首包用 write 成功，紧跟着 7 字节尾包无论 write 还是
 * writeNoResponse 都直接 10007（property not support）——同一特征值不可能真的"属性不支持"，
 * 这是 Android 在上一笔 GATT 写还没被外设处理完时拒收（栈里返回 false，uni 统一报 10007）。
 * 所以这里失败后必须真等一会儿再试，并保留原始失败原因。
 */
async function writeChunkWithRetry(chunkHex) {
	const first = writeType
	const flipped = first === 'write' ? 'writeNoResponse' : 'write'
	// 同一类型重试两次（退避递增），再换类型两次：模块"忙"一般是几百毫秒内恢复
	const plan = [first, first, flipped, flipped]
	let lastErr = null
	for (let i = 0; i < plan.length; i++) {
		writeType = plan[i]
		try {
			await writeChunk(chunkHex)
			if (i > 0) log('write ok after retry', chunkHex.length / 2 + 'B', plan[i])
			return
		} catch (e) {
			lastErr = e
			log('write attempt', i + 1, 'failed', chunkHex.length / 2 + 'B', plan[i])
			if (i < plan.length - 1) await sleepAtLeast(WRITE_RETRY_GAP * (i + 1))
		}
	}
	writeType = first
	throw lastErr
}

/**
 * 分包写入
 * @param {String} hex 完整报文
 * @param {Boolean} silent 静默（用于 6001 应答，不写主日志）
 */
async function writeHex(hex, silent) {
	if (!connected) throw bleError(ERR.NOT_READY)
	if (!writeChar) throw bleError(ERR.NOT_READY)

	const writeAll = async payload => {
		const step = payload * 2 // hex 字符数 = 字节数 × 2
		for (let i = 0; i < hex.length; i += step) {
			const chunk = hex.substr(i, step)
			if (!silent) log('tx', chunk)
			await writeChunkWithRetry(chunk)
			if (i + step < hex.length) {
				log('chunk gap', CHUNK_GAP + 'ms')
				await sleepAtLeast(CHUNK_GAP)
			}
		}
	}

	// 固定按 20 字节分包：Ride 现网就是这么发的（dispatcherSend 按 40 个 hex 字符切片），
	// 即使 MTU 协商到 240 也不整帧下发。设备侧是按 20 字节收流的固件，
	// 27 字节整帧（带响应写虽然系统层成功）设备收不完整，表现就是写成功但一个字节都不回。
	const payload = Math.min(mtuPayload, CHUNK_BYTES)
	await writeAll(payload)
}

/*------------------------------ 指令 ------------------------------*/

function buildCommand(sendType, pwd) {
	switch (sendType) {
		case SEND_TYPE.OPEN_DOOR_POWER: return cmds.getDeviceControlCmd(CMD.CONTROL_OPEN_DOOR_POWER, pwd)
		case SEND_TYPE.OPEN_DOOR: return cmds.getDeviceControlCmd(CMD.CONTROL_OPEN_DOOR, pwd)
		case SEND_TYPE.CLOSE_DOOR: return cmds.getDeviceControlCmd(CMD.CONTROL_CLOSE_DOOR, pwd)
		case SEND_TYPE.CLOSE_DOOR_OUTAGE: return cmds.getDeviceControlCmd(CMD.CONTROL_CLOSE_DOOR_OUTAGE, pwd)
		case SEND_TYPE.LOOK_FOR_CAR: return cmds.getDeviceControlCmd(CMD.CONTROL_REMOTE_LOOK_FOR_CAR, pwd)
		case SEND_TYPE.RELEASECAR: return cmds.getDeviceControlCmd(CMD.CONTROL_RELEASECAR, pwd)
		case SEND_TYPE.CATCHCAR: return cmds.getDeviceControlCmd(CMD.CONTROL_CATCHCAR, pwd)
		case SEND_TYPE.OPEN_TRUNK: return cmds.getDeviceControlCmd(CMD.CONTROL_OPEN_TRUNK, pwd)
		case SEND_TYPE.UP_WND: return cmds.getDeviceControlCmd(CMD.CONTROL_UP_WND, pwd)
		case SEND_TYPE.DOWN_WND: return cmds.getDeviceControlCmd(CMD.CONTROL_DOWN_WND, pwd)
		case SEND_TYPE.READ_GPS: return cmds.getGPSDataCmd()
		case SEND_TYPE.READ_CAR_STATE: return cmds.getDeviceStateCmd()
		case SEND_TYPE.READ_POWER_MILEAGE: return cmds.getDeviceCarInfo()
		case SEND_TYPE.READ_VIN: return cmds.getDeviceCarVIN()
		case SEND_TYPE.READ_OIL: return cmds.getDeviceCarOIL()
		case SEND_TYPE.READ_TIRE: return cmds.getDeviceCarTIRE()
		case SEND_TYPE.READ_CAR_MAIN: return cmds.getDeviceCarMAIN()
		case SEND_TYPE.READ_DEV_MAIN: return cmds.getDeviceDevMAIN()
		case SEND_TYPE.READ_DEV_SPINFO: return cmds.getDeviceDevSPINFO()
		default: throw bleError(ERR.SEND_FAILED, {
			reason: 'unknown sendType ' + sendType
		})
	}
}

function clearPendingTimers(p) {
	if (p.timer) {
		clearTimeout(p.timer)
		p.timer = null
	}
	if (p.repeatTimer) {
		clearInterval(p.repeatTimer)
		p.repeatTimer = null
	}
}

function settlePending(data) {
	if (!pending) return
	const p = pending
	pending = null
	clearPendingTimers(p)
	state = connected ? STATE.CONNECTED : STATE.IDLE
	emitState()
	p.resolve({
		controlType: data.controlType,
		resultCode: data.resultCode,
		resultKey: data.controlType === 4 ? parseUtil.getControlResultKey(data.resultCode) : '',
		result: data.result,
		serial: data.serilalOBDNum
	})
}

function failPending(err) {
	if (!pending) return
	const p = pending
	pending = null
	clearPendingTimers(p)
	state = connected ? STATE.CONNECTED : STATE.IDLE
	emitState()
	p.reject(err)
}

/**
 * 发送一条指令并等设备应答
 *
 * 重发节奏对齐 Ride 现网：首包发出后每 500ms 补发同一帧，最多 4 次，
 * 全程共用一个 timeout（默认 5s）等应答，收到即结束。
 * 同一帧（流水号不变）重复下发，设备按流水号去重，控制指令是幂等的。
 *
 * @param {Object} opt
 * @param {String} opt.idc 设备号（广播名，通常就是 IDC）
 * @param {String} opt.pwd 控制密文（后台下发的 blueKey，8 或 16 字节），读类指令可不传
 * @param {Number} opt.type SEND_TYPE 里的值
 * @param {String} [opt.hex] 已组好的整帧（自带协议体的指令用，如 APN 的 0999），传了就不再按 type 组包
 * @param {Number} [opt.expect] 期望回包的 controlType（配合 opt.hex 用，如 7 = debug）
 * @param {Number} [opt.timeout] 整体等应答时间
 * @param {Number} [opt.repeat] 同一帧最多发几次（默认 4）
 * @returns {Promise<{controlType:Number,resultCode:Number,resultKey:String,result:*,serial:Number}>}
 */
async function send(opt) {
	const {
		idc,
		pwd,
		type
	} = opt || {}
	const timeout = opt && opt.timeout ? opt.timeout : DEFAULT_ACK_TIMEOUT
	const maxSend = opt && opt.repeat ? opt.repeat : REPEAT_SEND_TIMES

	if (pending) throw bleError(ERR.BUSY)

	// 页面自带协议体的指令（目前只有 APN 的 0999 / debugType 0x05）可以直传整帧：
	//   send({ idc, hex: '7E10…', expect: 7 })
	// 只让「组包」这一步绕开，写包 / 分包 / 写类型 / 重试 / 等回包全部沿用下面同一套逻辑。
	const presetHex = opt && opt.hex ? String(opt.hex).replace(/\s/g, '') : ''

	const expectType = (opt && opt.expect) || EXPECT_TYPE[type]
	if (!expectType) throw bleError(ERR.SEND_FAILED, {
		reason: 'unknown type ' + type
	})

	let hex
	if (presetHex) {
		hex = presetHex
	} else {
		if (expectType === 4 && !pwd) throw bleError(ERR.NO_CIPHER)
		// 先组包一次，拿到流水号；重试时复用同一帧（保持流水号一致，设备按流水号去重）
		try {
			hex = buildCommand(type, pwd)
		} catch (e) {
			// 组包失败（典型是 blueKey 不是 16/32 位十六进制）统一成可识别的错误码
			if (e && e.code === 'INVALID_CIPHER') {
				throw bleError(ERR.INVALID_CIPHER, e.extra)
			}
			throw bleError(ERR.SEND_FAILED, {
				reason: String((e && e.message) || e)
			})
		}
	}
	const serial = cmds.getLastSerialNum()
	// 整帧落到日志里（页面可以通过 setLogListener 抓 'frame ' 开头的行），
	// 排查"设备说授权无效"这类问题时，可以直接和现网 App 的抓包逐字节对比
	log('frame', hex)

	await ensureConnected(idc)

	state = STATE.BUSY
	emitState()

	let resolveWaiter
	let rejectWaiter
	const waiter = new Promise((resolve, reject) => {
		resolveWaiter = resolve
		rejectWaiter = reject
	})
	// 先挂上 catch，避免写失败时出现 unhandled rejection
	waiter.catch(() => {})

	// pending 必须在写入之前就位：设备可能回得比 await 返回还快
	const self = {
		sendType: type,
		cmdStr: hexToCmdStr(type, pwd),
		serial,
		resolve: resolveWaiter,
		reject: rejectWaiter,
		timer: null,
		repeatTimer: null
	}
	pending = self

	try {
		await writeHex(hex)
	} catch (e) {
		failPending(e)
		return await waiter
	}

	let sent = 1
	pending.timer = setTimeout(() => {
		failPending(bleError(ERR.NO_RESPONSE, {
			serial,
			sent
		}))
	}, timeout)

	// 首包写成功后再按 Ride 的节奏补发：丢包/设备刚上电没准备好时，靠这一层兜住
	if (maxSend > 1) {
		self.repeatTimer = setInterval(async () => {
			if (pending !== self) {
				clearInterval(self.repeatTimer)
				self.repeatTimer = null
				return
			}
			if (sent >= maxSend) {
				clearInterval(self.repeatTimer)
				self.repeatTimer = null
				return
			}
			sent++
			try {
				await writeHex(hex)
			} catch (e) {
				log('repeat write fail', String((e && e.message) || e))
			}
		}, REPEAT_GAP)
	}

	return await waiter
}

/**
 * 一次性执行：连接 → 下发 → 等应答 → 断开（对齐 Ride 点击即走完整链路的行为）
 *
 * 不要求页面预先连接；设备只被占用到本次指令结束，
 * 断开后 deviceId 复位，下次点击重新扫描（这是 Ride 的原样逻辑）。
 *
 * @param {Object} opt 与 send 相同
 * @param {Boolean} [opt.keepAdapter] 结束后是否保留蓝牙适配器（默认 false，与 Ride 一致：
 *        每条指令结束都关连接 + 关适配器，下次点按重新打开，避免残留会话导致 10003）
 * @returns {Promise<Object>} send 的返回值
 */
async function sendOnce(opt) {
	const o = opt || {}
	if (pending || onceBusy) throw bleError(ERR.BUSY)
	onceBusy = true
	try {
		return await send(o)
	} catch (e) {
		// 设备一个字节都没回时，补一次链路自检：
		// 0A06 状态查询是"不带密文"的指令，回包与否能把问题切成两半——
		// 回了：链路是通的，是开锁这条指令/密文不被认；没回：链路根本没打通（分包/写类型/固件）
		if (e && e.code === ERR.NO_RESPONSE && connected) {
			const linkOk = await linkProbe()
			e.extra = Object.assign({}, e.extra, {
				linkOk
			})
			log('link probe', linkOk ? '0A06 有回包（链路通，问题在指令/密文）' : '0A06 也无回包（链路未打通）')
		}
		log('sendOnce failed', String((e && e.message) || e))
		throw e
	} finally {
		// 6001 通用应答是异步写的，稍等一下再断开，避免应答帧被切断导致设备以为没收到
		await sleep(RELEASE_SETTLE)
		if (o.keepAdapter === true) {
			await release()
		} else {
			// Ride 的做法：整块适配器一起关掉再复位，下一次从头开，链路永远干净
			await shutdown()
		}
		onceBusy = false
	}
}

/**
 * 链路自检：发一条不带密文的状态查询（0A06），看设备在 LINK_PROBE_TIMEOUT 内是否回任意一包
 *
 * @returns {Promise<Boolean>} true=收到回包
 */
async function linkProbe() {
	if (!connected || !writeChar) return false
	let timer = null
	try {
		const hex = cmds.getDeviceStateCmd()
		log('link probe tx', hex)
		const answered = new Promise(resolve => {
			const onValue = () => {
				if (timer) clearTimeout(timer)
				timer = null
				resolve(true)
			}
			probeHook = onValue
			timer = setTimeout(() => {
				if (probeHook === onValue) probeHook = null
				timer = null
				resolve(false)
			}, LINK_PROBE_TIMEOUT)
		})
		await writeHex(hex, true)
		return await answered
	} catch (e) {
		probeHook = null
		if (timer) clearTimeout(timer)
		log('link probe fail', String((e && e.message) || e))
		return false
	}
}

/**
 * 协议探测：连接 → 原样写一段 hex → 收集 timeout 内收到的所有原始回包 → 断开
 *
 * 不组包、不校验 CRC、不解析，只用来判断设备到底说哪套协议。
 * 典型用法：发 24470024（ZL_0010 的"查询 MAC"，无副作用），
 * 回 2447 06 xx×6 24 说明是 0x24 帧协议；回 7E10… 说明是 CRC 帧协议。
 *
 * @param {Object} opt {idc, hex, timeout}
 * @returns {Promise<{frames: String[]}>}
 */
async function probeOnce(opt) {
	const o = opt || {}
	const hex = String(o.hex || '').replace(/[^0-9a-fA-F]/g, '').toLowerCase()
	if (!o.idc || !hex) throw bleError(ERR.NOT_FOUND, {
		reason: 'probe args'
	})
	if (pending || onceBusy) throw bleError(ERR.BUSY)

	onceBusy = true
	const frames = []
	rawCapture = h => {
		frames.push(h)
		log('probe rx', h)
	}
	try {
		await ensureConnected(o.idc)
		log('probe tx', hex)
		await writeHex(hex, false)
		await sleep(o.timeout || 1500)
		return {
			frames
		}
	} finally {
		rawCapture = null
		await sleep(RELEASE_SETTLE)
		await release()
		onceBusy = false
	}
}

/** 取本次指令的控制码（给解析层判断"哪个动作成功了"） */
function hexToCmdStr(type, pwd) {
	switch (type) {
		case SEND_TYPE.OPEN_DOOR_POWER: return CMD.CONTROL_OPEN_DOOR_POWER
		case SEND_TYPE.OPEN_DOOR: return CMD.CONTROL_OPEN_DOOR
		case SEND_TYPE.CLOSE_DOOR: return CMD.CONTROL_CLOSE_DOOR
		case SEND_TYPE.CLOSE_DOOR_OUTAGE: return CMD.CONTROL_CLOSE_DOOR_OUTAGE
		case SEND_TYPE.LOOK_FOR_CAR: return CMD.CONTROL_REMOTE_LOOK_FOR_CAR
		case SEND_TYPE.RELEASECAR: return CMD.CONTROL_RELEASECAR
		case SEND_TYPE.CATCHCAR: return CMD.CONTROL_CATCHCAR
		case SEND_TYPE.OPEN_TRUNK: return CMD.CONTROL_OPEN_TRUNK
		case SEND_TYPE.UP_WND: return CMD.CONTROL_UP_WND
		case SEND_TYPE.DOWN_WND: return CMD.CONTROL_DOWN_WND
		default: return ''
	}
}

/*------------------------------ 连接管理 ------------------------------*/

/**
 * 主动连接（页面可以先连上再发多条指令）
 * @param {String} idc
 */
async function connect(idc) {
	await ensureConnected(idc)
	return deviceId
}

/**
 * 断开连接并复位通道信息（适配器保持打开，避免反复开关适配器引发扫描异常）
 * 页面 onUnload / 切回网络通道时调用。
 */
async function release() {
	parseUtil.resetBuffer()
	probeHook = null
	let closeOk = true
	failPending(bleError(ERR.SEND_FAILED, {
		reason: 'released'
	}))
	clearScanTimer()
	clearConnectTimer()
	safeOff('offBluetoothDeviceFound')

	await new Promise(resolve => {
		if (!deviceId) return resolve()
		let settled = false
		const finish = ok => {
			if (settled) return
			settled = true
			closeOk = ok
			resolve()
		}
		try {
			uni.closeBLEConnection({
				deviceId,
				complete: res => {
					const msg = (res && res.errMsg) || ''
					finish(msg.indexOf('fail') === -1)
				}
			})
		} catch (e) {
			finish(false)
		}
		// 卡住时不能让收尾无限等
		setTimeout(() => finish(false), 900)
	})

	deviceId = ''
	connected = false
	connecting = false
	writeService = ''
	readService = ''
	writeChar = ''
	readChar = ''
	writeType = 'write'
	mtuPayload = 20
	state = STATE.IDLE
	emitState()
	log('released')

	// 关连接失败说明协议栈里会话还挂着，下次连接大概率 10003；整块适配器复位更保险
	if (!closeOk) {
		log('close connection failed, reset adapter')
		await closeAdapter()
	}
}

/**
 * 彻底关闭（应用退出前才需要）
 */
async function shutdown() {
	await release()
	safeOff('offBLEConnectionStateChange')
	safeOff('offBLECharacteristicValueChange')
	listenersBound = false
	await closeAdapter()
	// 关适配器是异步收尾的，紧接着重开容易拿不到扫描回调，留一点余量
	await sleep(250)
}

function getState() {
	return state
}

function isConnected() {
	return connected
}

function getDeviceId() {
	return deviceId
}

function setStateListener(cb) {
	onStateChange = cb
}

function setLogListener(cb) {
	onLogLine = cb
}

function setLogEnabled(v) {
	logEnabled = !!v
}

export default {
	CMD,
	SEND_TYPE,
	STATE,
	ERR,
	send,
	sendOnce,
	probeOnce,
	connect,
	release,
	shutdown,
	getState,
	isConnected,
	getDeviceId,
	getLog,
	setStateListener,
	setLogListener,
	setLogEnabled
}

export {
	CMD,
	SEND_TYPE,
	STATE,
	ERR,
	send,
	sendOnce,
	probeOnce,
	connect,
	release,
	shutdown,
	getState,
	isConnected,
	getDeviceId,
	getLog,
	setStateListener,
	setLogListener,
	setLogEnabled
}
