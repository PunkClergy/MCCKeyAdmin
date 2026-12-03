/**
 * 设备回包解析 + 粘包处理（蓝牙通道）
 *
 * 移植自 Ride 端 utils/parse-util.js，改动集中在上面的"粘包"部分，业务解析算法逐行保留：
 * 1. CRC 表改为从 protocol-const 取，不再依赖 getApp()；
 * 2. filterOnePage 重写：原实现在"找到了包头但 CRC 不通过"时直接 return null，
 *    坏包头永远留在缓存里，后续任何包都解析不出来（现场表现为"设备明明回了，App 一直转圈"）；
 *    新实现会把坏包头丢掉继续往后找，并给缓存加长度上限；
 * 3. 控制类回包额外返回 resultCode（0/1/2/4/6/0x19...），供页面按 9 语种出提示 —— 中文 result 保留只为兼容；
 * 4. 6001 通用应答的状态字节按字节取值（原代码把一个 number 当数组传给 getShortWith，恒为 0）。
 */
import utils from './byte-util.js'
import { getCrcTable } from './protocol-const.js'

// 粘包缓存
let packageContent = []

// 缓存上限：超过这个长度仍拼不出完整包，说明双方帧格式不一致，直接丢弃避免内存膨胀
const MAX_BUFFER = 4096
// 单包上限（协议里最长的是保养类，留足余量）
const MAX_PACKAGE = 512

/**
 * 计算 CRC
 * @param {Array|Uint8Array} data
 * @param {Number} start
 * @param {Number} length
 * @returns {Number}
 */
function getCRCValueWith(data, start, length) {
	const table = getCrcTable()
	let crc = 0xffff
	for (let i = start; i < length + start; i++) {
		crc = (crc >> 8) ^ table[(crc ^ data[i]) & 0xff]
	}
	return crc
}

/**
 * 校验整包 CRC
 * @param {Array|Uint8Array} data 完整数据包
 * @returns {Boolean}
 */
function isRightCrc(data) {
	if (!data || data.length < 6) return false
	const crcValue = getCRCValueWith(data, 4, data.length - 6)
	const crcCurrent = utils.getShortWith([data[data.length - 2], data[data.length - 1]], false)
	return crcValue == crcCurrent
}

/**
 * 从缓存里取出一个完整且 CRC 正确的包
 *
 * 用法保持不变：
 * for (let pkt = filterOnePage(chunk); pkt != null; pkt = filterOnePage(null)) { ... }
 *
 * @param {Array|Uint8Array|null} content 新到的字节；重复取包时传 null
 * @returns {Array|null}
 */
function filterOnePage(content) {
	if (content != null) {
		for (let i = 0; i < content.length; i++) packageContent.push(content[i] & 0xff)
	}
	if (packageContent.length > MAX_BUFFER) {
		packageContent = []
		return null
	}

	const buf = packageContent
	let waitingAt = -1

	for (let i = 0; i + 1 < buf.length; i++) {
		// 包头固定两字节 7E 10，只认 7E 会把 0x7E 形态的噪声当成帧头
		if (buf[i] !== 0x7e || buf[i + 1] !== 0x10) continue
		if (i + 4 > buf.length) {
			if (waitingAt < 0) waitingAt = i
			break
		}

		const size = utils.getShortWith([buf[i + 2], buf[i + 3]], true)
		const packageLen = 4 + size
		if (size < 4 || packageLen > MAX_PACKAGE) continue // 假包头，往后找

		if (i + packageLen > buf.length) {
			// 这一帧还没收全，先记下位置，但继续往后找一个能立刻校验通过的帧
			if (waitingAt < 0) waitingAt = i
			continue
		}

		const subData = buf.slice(i, i + packageLen)
		if (isRightCrc(subData)) {
			packageContent = buf.slice(i + packageLen)
			return subData
		}
		// CRC 不过：丢这个帧头继续找，绝不把坏包留在缓存里
	}

	if (waitingAt >= 0) {
		if (waitingAt > 0) packageContent = buf.slice(waitingAt)
		return null
	}

	// 一个候选都没有：整段是噪声（保留末尾可能是半个包头的 0x7E）
	packageContent = buf.length && buf[buf.length - 1] === 0x7e ? [0x7e] : []
	return null
}

/**
 * 清空粘包缓存（断开 / 重连时必须调用，否则上一台车的半包会污染下一台）
 */
function resetBuffer() {
	packageContent = []
}

/**
 * 构建解析结果
 * @param {Number} controlType 1-GPS 2-状态 3-电量里程 4-控制 5-VIN 6-油量 7-debug 8-胎压 9-保养原车 10-保养设备 11-车型特殊 0-通用应答
 * @param {Number} serialNum 报文流水号
 * @param {*} result 解析结果
 * @param {Boolean} reply 是否需要回 6001
 * @param {Number} resultCode 控制结果码（仅 controlType=4）
 * @returns {Object}
 */
function parseResult(controlType, serialNum, result, reply, resultCode) {
	return {
		controlType,
		serilalOBDNum: serialNum,
		result,
		reply,
		resultCode: typeof resultCode === 'number' ? resultCode : null
	}
}

/**
 * 解析一个完整包
 * @param {Array} data 完整字节数组
 * @param {String} lastControlCmd 本次下发的控制码（B510 等），用于把回包翻成"哪个动作"
 * @param {Object} DEFAULT_CONTROL_CMDS 控制码常量表
 * @param {Function} callback 结果回调
 */
function receiveData(data, lastControlCmd, DEFAULT_CONTROL_CMDS, callback) {
	if (!data || data.length <= 7) return
	const hex = utils.buf2hex(data)
	const serialBytes = [data[4], data[5]]
	const serialShort = utils.getShortWith(serialBytes, true)
	const cmdIdentifierShort = utils.getShortWith([data[6], data[7]], true)
	dispatcherState(cmdIdentifierShort, data, hex, serialShort, lastControlCmd, DEFAULT_CONTROL_CMDS, callback)
}

/**
 * 按命令字分发
 */
function dispatcherState(cmd, data, hex, serialShort, lastControlCmd, DEFAULT_CONTROL_CMDS, callback) {
	switch (cmd) {
		case 0x0295: { // 控制应答
			const code = data[data.length - 7] & 0xff
			callback(parseResult(4, serialShort, parseControlResult(lastControlCmd, DEFAULT_CONTROL_CMDS, code), true, code))
			return
		}
		case 0x0283: // GPS
			callback(parseResult(1, serialShort, parseZisGps(hex), true))
			return
		case 0x0A07: { // 车辆状态
			const arr = parseZisCarStatus(hex)
			callback(parseResult(2, serialShort, analyticStatusNew(arr[1], arr[2], arr[3]), true))
			return
		}
		case 0x0299: // 电量里程
			callback(parseResult(3, serialShort, parseZisMileRange(hex), true))
			return
		case 0x029B: // VIN
			callback(parseResult(5, serialShort, parseZisVIN(hex), true))
			return
		case 0x020B: // 油量
			callback(parseResult(6, serialShort, parseZisOIL(hex), true))
			return
		case 0x099A: // debug
			callback(parseResult(7, serialShort, parseZisDebug(hex), true))
			return
		case 0x021B: // 胎压
			callback(parseResult(8, serialShort, parseZisTIRE(hex), true))
			return
		case 0x022B: // 原车保养
			callback(parseResult(9, serialShort, parseZisCarMAIN(hex), true))
			return
		case 0x023B: // 设备保养参数
			callback(parseResult(10, serialShort, parseZisDevMAIN(hex), true))
			return
		case 0x024B: // 车型特殊数据
			callback(parseResult(11, serialShort, parseZisDevSPINFO(hex), true))
			return
		case 0x6001: { // 通用应答
			if (data.length > 10) {
				const state = data[10] & 0xff
				if (state === 0x00) callback(parseResult(0, serialShort, '', false))
			}
			return
		}
		default:
			// 未知命令字：不回调，交给上层超时兜底（原实现会静默丢弃，且没有任何日志）
			return
	}
}

/**
 * 控制结果码
 */
const CONTROL_RESULT = {
	SUCCESS: 0x00,
	BUSY: 0x01,
	UNSUPPORTED: 0x02,
	TIME_MISMATCH: 0x04,
	INVALID_AUTH: 0x06,
	ON_STATE: 0x19,
	PKE_TAKEOVER: 0x1a,
	DOOR_OPEN: 0x1b,
	PRE_ACTION_FAILED: 0x1c,
	CENTRAL_LOCK_UNLOCKED: 0x1d,
	UNLOCK_STILL_LOCKED: 0x1e,
	LIGHT_ACC: 0x38
}

/**
 * 控制结果码 → 稳定 key（页面用它去 langtips 取 9 语种文案）
 * @param {Number} code
 * @returns {String}
 */
function getControlResultKey(code) {
	switch (code) {
		case CONTROL_RESULT.SUCCESS: return 'BleControlSuccess'
		case CONTROL_RESULT.BUSY: return 'BleControlBusy'
		case CONTROL_RESULT.UNSUPPORTED: return 'BleControlUnsupported'
		case CONTROL_RESULT.TIME_MISMATCH: return 'BleControlTimeMismatch'
		case CONTROL_RESULT.INVALID_AUTH: return 'BleControlInvalidAuth'
		case CONTROL_RESULT.ON_STATE: return 'BleControlOnState'
		case CONTROL_RESULT.PKE_TAKEOVER: return 'BleControlPkeTakeover'
		case CONTROL_RESULT.DOOR_OPEN: return 'BleControlDoorOpen'
		case CONTROL_RESULT.PRE_ACTION_FAILED: return 'BleControlPreActionFailed'
		case CONTROL_RESULT.CENTRAL_LOCK_UNLOCKED: return 'BleControlLockFailed'
		case CONTROL_RESULT.UNLOCK_STILL_LOCKED: return 'BleControlUnlockFailed'
		case CONTROL_RESULT.LIGHT_ACC: return 'BleControlLightAcc'
		default: return 'BleControlFailedCode'
	}
}

/**
 * 控制结果（中文串保留兼容，新代码请用 getControlResultKey + resultCode）
 */
function parseControlResult(lastControlCmd, DEFAULT_CONTROL_CMDS, resultCode) {
	const C = DEFAULT_CONTROL_CMDS || {}
	switch (resultCode) {
		case 0x00:
			if (lastControlCmd == C.CONTROL_OPEN_DOOR_POWER) return '开门+上电 成功'
			if (lastControlCmd == C.CONTROL_OPEN_DOOR) return '开门 成功'
			if (lastControlCmd == C.CONTROL_CLOSE_DOOR) return '锁门 成功'
			if (lastControlCmd == C.CONTROL_CLOSE_DOOR_OUTAGE) return '锁门+断电 成功'
			if (lastControlCmd == C.CONTROL_REMOTE_LOOK_FOR_CAR) return '鸣笛 成功'
			if (lastControlCmd == C.CONTROL_RELEASECAR) return '上电 成功'
			if (lastControlCmd == C.CONTROL_CATCHCAR) return '断电 成功'
			if (lastControlCmd == C.CONTROL_OPEN_TRUNK) return '后备箱 成功'
			if (lastControlCmd == C.CONTROL_UP_WND) return '升窗 成功'
			if (lastControlCmd == C.CONTROL_DOWN_WND) return '降窗 成功'
			return '成功'
		case 0x01: return '设备忙'
		case 0x02: return '不支持当前指令'
		case 0x04: return '时间不一致'
		case 0x06: return '无效授权'
		case 0x19: return 'ON状态不执行'
		case 0x1a: return '车辆已被原车接管'
		case 0x1b: return '锁车失败(门未关)'
		case 0x1c: return '前置动作失败'
		case 0x1d: return '关锁失败'
		case 0x1e: return '开锁失败'
		case 0x38: return '控制失败,请关闭车灯和ACC'
		default: return '控制失败(代码:' + resultCode + ')'
	}
}

/*---------------------------------------------------------------*/
/*-------------------------业务解析方法---------------------------*/
/*---------------------------------------------------------------*/

/** GPS */
function parseZisGps(data) {
	const bytes = utils.hexStringToArray(data)
	const gpsBean = {}
	let n = 9
	n += 4
	gpsBean.Longitude = utils.converTude2Double(bytes, n)
	n += 4
	gpsBean.Latitude = utils.converTude2Double(bytes, n)
	n += 4
	gpsBean.Speed = utils.bytesToShort(bytes[n], bytes[n + 1]) / 10
	n += 2
	gpsBean.Direction = bytes[n++] & 0xff
	gpsBean.Altitude = Math.min(30000, utils.bytesToShort(bytes[n], bytes[n + 1]))
	n += 2
	gpsBean.SalState = -1
	gpsBean.BindState = bytes[n++] & 0xff
	gpsBean.SalCount = bytes[n++] & 0xff
	return gpsBean
}

/** 电量、续航里程 */
function parseZisMileRange(data) {
	const bytes = utils.hexStringToArray(data)
	const mileBean = {}
	let n = 10

	if (bytes[n] == 0x01) mileBean.RemainBattery = bytes[n + 1]
	else if (bytes[n] == 0x02) mileBean.RemainBattery = -1
	else if (bytes[n] == 0x03) mileBean.RemainBattery = -2
	else mileBean.RemainBattery = ''
	n += 2

	if (bytes[n] == 0x01) mileBean.MileRange = utils.bytesToShort(bytes[n + 1], bytes[n + 2])
	else if (bytes[n] == 0x02) mileBean.MileRange = -1
	else if (bytes[n] == 0x03) mileBean.MileRange = -2
	else mileBean.MileRange = ''
	n += 3

	if (bytes[n] == 0x01) mileBean.TotalMileage = utils.bytesToInt(bytes[n + 1], bytes[n + 2], bytes[n + 3], bytes[n + 4])
	else if (bytes[n] == 0x02) mileBean.TotalMileage = -1
	else if (bytes[n] == 0x03) mileBean.TotalMileage = -2
	else mileBean.TotalMileage = ''
	n += 5

	if (bytes[n] == 0x01) mileBean.Rpm = utils.bytesToShort(bytes[n + 1], bytes[n + 2])
	else if (bytes[n] == 0x02) mileBean.Rpm = -1
	else if (bytes[n] == 0x03) mileBean.Rpm = -2
	else mileBean.Rpm = ''
	n += 3

	if (bytes[n] == 0x01) mileBean.Speed = utils.bytesToShort(bytes[n + 1], bytes[n + 2])
	else if (bytes[n] == 0x02) mileBean.Speed = -1
	else if (bytes[n] == 0x03) mileBean.Speed = -2
	else mileBean.Speed = ''
	n += 3

	mileBean.CmdID = utils.bytesToInt(bytes[n], bytes[n + 1], bytes[n + 2], bytes[n + 3])
	return mileBean
}

/** VIN */
function parseZisVIN(data) {
	const bytes = utils.hexStringToArray(data)
	const VINBean = {}
	const n = 8
	let valid = true
	for (let i = 0; i < 17; i++) {
		if (bytes[n + i] === 0x00 || bytes[n + i] === undefined) {
			valid = false
			break
		}
	}
	if (valid) {
		VINBean.VIN = utils.buf2string(bytes).substr(8, 17).toUpperCase()
	} else {
		VINBean.VIN = -1
	}
	return VINBean
}

/** 油量 */
function parseZisOIL(data) {
	const bytes = utils.hexStringToArray(data)
	const OilBean = {}
	const num = 13
	if (bytes[num] == 0x01) {
		const n = 16
		if (bytes[n] == 0xff) {
			OilBean.OilPst = -1
			OilBean.OilVal = -1
		} else if (bytes[n] == 0x01) {
			OilBean.OilPst = bytes[n + 4]
			OilBean.OilVal = -1
		} else if (bytes[n] == 0x00) {
			OilBean.OilPst = -1
			OilBean.OilVal = utils.bytesToInt(bytes[n + 1], bytes[n + 2], bytes[n + 3], bytes[n + 4]) / 1000
		}
	} else if (bytes[num] == 0x02) {
		const n = 16
		if (bytes[n] == 0x01) {
			OilBean.OilPst = bytes[n + 4]
			OilBean.OilVal = utils.bytesToInt(bytes[n + 8], bytes[n + 9], bytes[n + 10], bytes[n + 11]) / 1000
		} else if (bytes[n] == 0x00) {
			OilBean.OilPst = bytes[n + 11]
			OilBean.OilVal = utils.bytesToInt(bytes[n + 1], bytes[n + 2], bytes[n + 3], bytes[n + 4]) / 1000
		}
	}
	return OilBean
}

/** 胎压（TireSta 返回 '1'/'0'，文案由页面本地化） */
function parseZisTIRE(data) {
	const bytes = utils.hexStringToArray(data)
	const TireBean = {}
	const num = 13
	if (bytes[num] == 0x01) {
		const n = 16
		if (bytes[n] == 0x01) {
			TireBean.TireSta = 1
			TireBean.LFTire = bytes[n + 1] / 10
			TireBean.RFTire = bytes[n + 2] / 10
			TireBean.LRTire = bytes[n + 3] / 10
			TireBean.RRTire = bytes[n + 4] / 10
		} else if (bytes[n] == 0x00) {
			TireBean.TireSta = 0
			TireBean.LFTire = -1
			TireBean.RFTire = -1
			TireBean.LRTire = -1
			TireBean.RRTire = -1
		}
	}
	return TireBean
}

/** 原车保养参数 */
function parseZisCarMAIN(data) {
	const bytes = utils.hexStringToArray(data)
	const MainBean = {}
	const num = 13
	if (bytes[num] == 0x01) {
		let n = 16

		if (bytes[n] == 0x01) {
			MainBean.BigSetMainDate = utils.bytesToInt(0, 0, bytes[n + 1], bytes[n + 2])
			MainBean.SmallSetMainDate = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4])
		} else {
			MainBean.BigSetMainDate = -1
			MainBean.SmallSetMainDate = -1
		}
		n += 5

		if (bytes[n] == 0x01) {
			MainBean.BigSetMainMile = utils.bytesToInt(0, 0, bytes[n + 1], bytes[n + 2]) * 100
			MainBean.SmallSetMainMile = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4]) * 100
		} else {
			MainBean.BigSetMainMile = -1
			MainBean.SmallSetMainMile = -1
		}
		n += 5

		if (bytes[n] == 0x01) MainBean.MainSetOil = utils.bytesToInt(0, 0, 0, bytes[n + 1]) / 256 * 100
		else MainBean.MainSetOil = -1
		n += 2

		if (bytes[n] == 0x01) {
			MainBean.BigRunMainDate = utils.bytesToInt(0, 0, bytes[n + 1], bytes[n + 2])
			MainBean.SmallRunMainDate = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4])
		} else {
			MainBean.BigRunMainDate = -1
			MainBean.SmallRunMainDate = -1
		}
		n += 5

		if (bytes[n] == 0x01) {
			MainBean.BigRunMainMile = utils.bytesToInt(0, 0, bytes[n + 1], bytes[n + 2]) * 100
			MainBean.SmallRunMainMile = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4]) * 100
		} else {
			MainBean.BigRunMainMile = -1
			MainBean.SmallRunMainMile = -1
		}
		n += 5

		if (bytes[n] == 0x01) MainBean.MainRunOil = utils.bytesToInt(0, 0, 0, bytes[n + 1])
		else MainBean.MainRunOil = -1
		n += 2

		if (bytes[n] == 0x01) {
			MainBean.BigRemMainDate = -1
			MainBean.SmallRemMainDate = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4])
		} else {
			MainBean.BigRemMainDate = -1
			MainBean.SmallRemMainDate = -1
		}
		n += 5

		if (bytes[n] == 0x01) {
			MainBean.BigRemMainMile = -1
			MainBean.SmallRemMainMile = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4]) * 100
		} else {
			MainBean.BigRemMainMile = -1
			MainBean.SmallRemMainMile = -1
		}
		n += 5

		if (bytes[n] == 0x01) MainBean.MainRemOil = utils.bytesToInt(0, 0, 0, bytes[n + 1])
		else MainBean.MainRemOil = -1
	}
	return MainBean
}

/** 设备保养参数（Dev 返回 1/0/2 状态码，文案由页面本地化） */
function parseZisDevMAIN(data) {
	const bytes = utils.hexStringToArray(data)
	const MainBean = {}
	const num = 13
	if (bytes[num] == 0x01) {
		let n = 16

		if (bytes[n] == 0x01) {
			MainBean.BigMainDate = utils.bytesToInt(0, 0, bytes[n + 1], bytes[n + 2])
			MainBean.SmallMainDate = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4])
		} else {
			MainBean.BigMainDate = -1
			MainBean.SmallMainDate = -1
		}
		n += 5

		if (bytes[n] == 0x01) {
			MainBean.BigMainMile = utils.bytesToInt(0, 0, bytes[n + 1], bytes[n + 2]) * 100
			MainBean.SmallMainMile = utils.bytesToInt(0, 0, bytes[n + 3], bytes[n + 4]) * 100
		} else {
			MainBean.BigMainMile = -1
			MainBean.SmallMainMile = -1
		}
		n += 5

		if (bytes[n] == 0x01) MainBean.MainOil = utils.bytesToInt(0, 0, 0, bytes[n + 1]) / 256 * 100
		else MainBean.MainOil = -1
		n += 3

		if (bytes[n] == 0x01) MainBean.Dev = 1
		else if (bytes[n] == 0x00) MainBean.Dev = 0
		else if (bytes[n] == 0x02) MainBean.Dev = 2
		else MainBean.Dev = -1
	}
	return MainBean
}

/** 车型特殊数据 */
function parseZisDevSPINFO(data) {
	const bytes = utils.hexStringToArray(data)
	const bean = {}
	let num = 16
	bean.SPReady = utils.bytesToInt(0, 0, 0, bytes[num++])
	bean.SPType = utils.bytesToInt(0, 0, 0, bytes[num++])
	bean.fourdoor = utils.bytesToInt(0, 0, 0, bytes[num++])
	bean.keynum = utils.bytesToInt(0, 0, 0, bytes[num++])
	return bean
}

/** Debug 回包（DebugType 返回 0/1/2/3/4/0xA0/0xA1/0xF0 与结果码，文案由页面本地化） */
function parseZisDebug(data) {
	const bytes = utils.hexStringToArray(data)
	const bean = {}
	let n = 8
	bean.DebugType = bytes[n]
	const head = bytes[n + 1]
	if (bean.DebugType === 0x02 && (head & 0xf0) === 0xf0) {
		bean.DebugRes = head & 0x0f
		return bean
	}
	bean.DebugRes = head === 0x01 ? 1 : 0
	if (bean.DebugType === 0xf0 && head === 0x01) {
		n += 2
		bean.DebugRLen = bytes[n]
		n++
		const tmpRID = utils.bytesToInt(bytes[n], bytes[n + 1], bytes[n + 2], bytes[n + 3])
		bean.DebugRID = utils.buf2hex(utils.intToBytes(tmpRID, true)).toUpperCase()
		n += 4
		const tmpRData = []
		for (let i = 0; i < bean.DebugRLen; i++) {
			tmpRData.push(bytes[n])
			n++
		}
		bean.DebugRData = utils.buf2hex(tmpRData).toUpperCase()
		bean.DebugRDataArray = tmpRData
	}
	return bean
}

/** 车辆状态原始数据 */
function parseZisCarStatus(data) {
	const bytes = utils.hexStringToArray(data)
	const arr = new Array(4)
	let n = 10
	arr[0] = utils.bytesToInt(bytes[n], bytes[n + 1], bytes[n + 2], bytes[n + 3])
	n += 4
	const len = bytes[n++]
	if (len >= 3) {
		for (let i = 0; i < len; i++) {
			const type = bytes[n++]
			const size = bytes[n]
			if (type === 1 && size >= 2) arr[1] = utils.buf2hex(bytes.slice(n + 1, n + 1 + size))
			else if (type === 2 && size >= 2) arr[2] = utils.buf2hex(bytes.slice(n + 1, n + 1 + size))
			else if (type === 3 && size >= 3) arr[3] = utils.buf2hex(bytes.slice(n + 1, n + 1 + size))
			n += 1 + (size || 0)
		}
	}
	return arr
}

/**
 * 车辆状态标准化
 * 注意：状态值保留 -1 / 0 / 1，文案（开启/关闭/不支持）交给页面按语种渲染。
 */
function analyticStatusNew(lightState, doorState, otherState) {
	const cr = {
		shikuoLightValue: -1, dippedHeadlightValue: -1, highbeamValue: -1, foglightValue: -1,
		rightflashValue: -1, leftflashValue: -1, dangerflashValue: -1, faultlightValue: -1,
		rearRightValue: -1, rearLeftValue: -1, frontRightValue: -1, frontLeftValue: -1,
		bootValue: -1, engineValue: -1, accValue: -1, onValue: -1,
		beltValue: -1, handbreakValue: -1, footbreakValue: -1, hoodValue: -1,
		shiftrValue: -1, shiftpValue: -1, shiftnValue: -1, shiftdValue: -1,
		ZVValue: -1, catchcarValue: -1, chargeValue: -1, chargefastValue: -1, chargeslowValue: -1
	}

	// 一位状态：bit0=是否支持，bit1=开关
	const pick = (byte, supportMask, valueMask, shift) => {
		const support = (byte & supportMask) >> shift
		const value = (byte & valueMask) >> (shift + 1)
		return support === 1 ? value : -1
	}

	try {
		const lights = utils.hexStringToArray(lightState || '0000')
		const doors = utils.hexStringToArray(doorState || '0000')
		const others = utils.hexStringToArray(otherState || '0000000000')

		cr.shikuoLightValue = pick(lights[0], 0x40, 0x80, 6)
		cr.dippedHeadlightValue = pick(lights[0], 0x10, 0x20, 4)
		cr.highbeamValue = pick(lights[0], 0x04, 0x08, 2)
		cr.foglightValue = pick(lights[0], 0x01, 0x02, 0)

		// 左右转向：原 Ride 代码里这两个位运算写的是 >>6 / >>4（对 0x04 / 0x01 取位后必为 0），
		// 也就是线上一直只会给出"不支持"。这里按灯光字节的同一排布（bit2 / bit4 为支持位）对齐，
		// 属于推测值，接真车帧验证通过前不要对外展示。
		cr.rightflashValue = pick(lights[1], 0x04, 0x08, 2)
		cr.leftflashValue = pick(lights[1], 0x10, 0x20, 4)
		cr.dangerflashValue = pick(lights[1], 0x04, 0x08, 2)
		cr.faultlightValue = pick(lights[1], 0x01, 0x02, 0)

		cr.rearRightValue = pick(doors[0], 0x40, 0x80, 6)
		cr.rearLeftValue = pick(doors[0], 0x10, 0x20, 4)
		cr.frontRightValue = pick(doors[0], 0x04, 0x08, 2)
		cr.frontLeftValue = pick(doors[0], 0x01, 0x02, 0)
		cr.bootValue = pick(doors[1], 0x40, 0x80, 6)
		cr.engineValue = pick(doors[1], 0x10, 0x20, 4)
		cr.accValue = pick(doors[1], 0x04, 0x08, 2)
		cr.onValue = pick(doors[1], 0x01, 0x02, 0)

		cr.beltValue = pick(others[0], 0x40, 0x80, 6)
		cr.handbreakValue = pick(others[0], 0x04, 0x08, 2)
		cr.footbreakValue = pick(others[0], 0x01, 0x02, 0)
		cr.hoodValue = pick(others[1], 0x01, 0x02, 0)

		// 档位：others[2]
		cr.shiftpValue = others[2] === 0x50 ? 1 : 0
		cr.shiftrValue = others[2] === 0x52 ? 1 : 0
		cr.shiftnValue = others[2] === 0x4e ? 1 : 0
		cr.shiftdValue = others[2] === 0x44 ? 1 : 0

		cr.ZVValue = pick(others[4], 0x10, 0x20, 4)
		cr.catchcarValue = pick(others[4], 0x04, 0x08, 2)
		cr.chargeValue = pick(others[4], 0x01, 0x02, 0)

		if (others.length > 5) {
			cr.chargefastValue = pick(others[5], 0x40, 0x80, 6)
			cr.chargeslowValue = pick(others[5], 0x10, 0x20, 4)
		}
		return cr
	} catch (err) {
		return cr
	}
}

export default {
	filterOnePage,
	resetBuffer,
	receiveData,
	parseZisCarStatus,
	analyticStatusNew,
	parseZisMileRange,
	parseZisGps,
	parseZisVIN,
	parseZisOIL,
	parseZisTIRE,
	parseZisCarMAIN,
	parseZisDevMAIN,
	parseZisDevSPINFO,
	parseZisDebug,
	parseControlResult,
	getControlResultKey,
	CONTROL_RESULT
}

export {
	filterOnePage,
	resetBuffer,
	receiveData,
	parseZisCarStatus,
	analyticStatusNew,
	parseZisMileRange,
	parseZisGps,
	parseZisVIN,
	parseZisOIL,
	parseZisTIRE,
	parseZisCarMAIN,
	parseZisDevMAIN,
	parseZisDevSPINFO,
	parseZisDebug,
	parseControlResult,
	getControlResultKey,
	CONTROL_RESULT
}