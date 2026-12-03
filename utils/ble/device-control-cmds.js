/**
 * 车控指令构建（蓝牙通道）
 *
 * 移植自 Ride 端 utils/device-control-cmds.js，改动：
 * 1. 包头 / CRC 表改为从 protocol-const 取（优先 App.vue globalData，兜底同源副本），
 *    不再每次调用 getApp()（原代码在 App 未就绪时会抛 TypeError）；
 * 2. 流水号自增保留内存值为主、storage 为辅，并暴露 getLastSerialNum()，
 *    供蓝牙层做"回包流水号比对"（原文件导出的 lastSendSerialNum 是导入时的快照，永远是 0）；
 * 3. 去掉 case 9 那种引用未定义变量 serialNum 的入口（通用应答改用 getNormalCmd）；
 * 4. 时间戳用 Math.floor 取整，避免小数位进 & 运算后产生歧义。
 */
import utils from './byte-util.js'
import { getCrcTable, getHeader } from './protocol-const.js'

const SERIAL_STORAGE_KEY = 'serial-num'

// 流水号（0~65534 循环）
let serialNum = null

/**
 * 取当前流水号数值（不递增）
 * @returns {Number}
 */
function getLastSerialNum() {
	if (serialNum === null) {
		serialNum = readSerial()
	}
	return serialNum
}

function readSerial() {
	try {
		const value = uni.getStorageSync(SERIAL_STORAGE_KEY)
		const n = parseInt(value, 10)
		return Number.isFinite(n) && n >= 0 ? n % 65535 : 0
	} catch (e) {
		return 0
	}
}

/**
 * 流水号自增并返回 2 字节（高位在前）
 * @returns {Array}
 */
function nextSerialBytes() {
	if (serialNum === null) serialNum = readSerial()
	serialNum = (serialNum + 1) % 65535
	try {
		uni.setStorageSync(SERIAL_STORAGE_KEY, serialNum)
	} catch (e) {
		// storage 失败不影响本次发送，内存值继续自增
	}
	return utils.shortToBytes(serialNum, true)
}

/**
 * 对外暴露流水号自增（2 字节，高位在前）
 * @returns {Array}
 */
function nextSerial() {
	return nextSerialBytes()
}

/**
 * 组包并转成大写十六进制字符串
 * @param {Array} content 内容字节
 * @returns {String}
 */
function pack(content) {
	const bytes = utils.crcEncrypt(getCrcTable(), content, getHeader())
	return utils.buf2hex(bytes)
}

/**
 * 对外暴露「拼一帧」：给 apn.js 这类自带协议体的模块复用同一套包头 / CRC
 * @param {Array} content 内容字节
 * @returns {String} 十六进制报文
 */
function packFrame(content) {
	return pack(content)
}

/*---------------------------------------------------------------*/
/*-------------------------指令构建方法---------------------------*/
/*---------------------------------------------------------------*/

/**
 * 控制指令（开门 / 锁门 / 鸣笛 / 上电 …）
 *
 * 密文长度按后台下发的 blueKey 实际长度走：现网返回 16 位十六进制（8 字节，
 * 如 A508961A8FB88A7A），老固件为 32 位（16 字节）。报文中不含密文长度字段，
 * 设备靠总长度字段反推，所以两种都能解析——Ride 也是不校验直接转字节。
 *
 * @param {String} cmd 控制码，如 B510
 * @param {String} controllCiphertext 控制密文（后台下发的 blueKey，16 或 32 位十六进制）
 * @returns {String} 十六进制报文
 */
function getDeviceControlCmd(cmd, controllCiphertext) {
	const raw = controllCiphertext == null ? '' : String(controllCiphertext)
	const cipher = raw.replace(/[\s"'`]/g, '').replace(/^0[xX]/, '')
	const isHexStr = utils.isHex(cipher)
	if (!isHexStr || (cipher.length !== 16 && cipher.length !== 32)) {
		// 带上实际长度和片段，页面 console 能直接看出后端给的密钥长什么样
		const err = new Error('INVALID_CIPHER: 控制密文必须是 16 或 32 位十六进制（8 或 16 字节）')
		err.code = 'INVALID_CIPHER'
		err.extra = {
			len: cipher.length,
			isHex: isHexStr,
			sample: cipher.slice(0, 8)
		}
		throw err
	}
	const serial = nextSerialBytes()
	const cmdIdentifier = [0x0A, 0x01]
	const controllCipherByte = utils.hexStringToArray(cipher)
	const controlCmd = utils.stringToBytes(cmd)
	const controlCmdLength = controlCmd.length
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	const content = serial
		.concat(cmdIdentifier)
		.concat(controllCipherByte)
		.concat(controlCmdLength)
		.concat(controlCmd)
		.concat(time)
	return pack(content)
}

/** 车辆状态指令 */
function getDeviceStateCmd() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x0A, 0x06]).concat(time))
}

/** 电量、续航里程指令 */
function getDeviceCarInfo() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x98]).concat(time))
}

/** VIN 指令 */
function getDeviceCarVIN() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x9A]).concat(time))
}

/** 油量指令 */
function getDeviceCarOIL() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x0A]).concat(time))
}

/** 胎压指令 */
function getDeviceCarTIRE() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x1A]).concat(time))
}

/** 原车保养参数指令 */
function getDeviceCarMAIN() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x2A]).concat(time))
}

/** 设备保养参数指令 */
function getDeviceDevMAIN() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x3A]).concat(time))
}

/** 车型特殊数据指令 */
function getDeviceDevSPINFO() {
	const serial = nextSerialBytes()
	const time = utils.intToBytes(Math.floor(Date.now() / 1000), true)
	return pack(serial.concat([0x02, 0x4A]).concat(time))
}

/** GPS 指令 */
function getGPSDataCmd() {
	const serial = nextSerialBytes()
	return pack(serial.concat([0x02, 0x43]))
}

/**
 * 通用应答 6001（回给设备，告诉它"这条我收到了"）
 * @param {Number} obdSerialNum 设备报文的流水号
 * @returns {String}
 */
function getNormalCmd(obdSerialNum) {
	const n = parseInt(obdSerialNum, 10)
	if (!Number.isFinite(n) || n < 0 || n > 65535) {
		throw new Error('INVALID_SERIAL: 通用应答流水号非法')
	}
	const serial = nextSerialBytes()
	const obdSerialByte = utils.shortToBytes(n, true)
	const result = [0x00]
	const content = serial.concat([0x60, 0x01]).concat(obdSerialByte).concat(result)
	return pack(content)
}

export default {
	getDeviceControlCmd,
	getDeviceStateCmd,
	getDeviceCarInfo,
	getDeviceCarVIN,
	getDeviceCarOIL,
	getDeviceCarTIRE,
	getDeviceCarMAIN,
	getDeviceDevMAIN,
	getDeviceDevSPINFO,
	getGPSDataCmd,
	getNormalCmd,
	getLastSerialNum,
	packFrame,
	nextSerial
}

export {
	getDeviceControlCmd,
	getDeviceStateCmd,
	getDeviceCarInfo,
	getDeviceCarVIN,
	getDeviceCarOIL,
	getDeviceCarTIRE,
	getDeviceCarMAIN,
	getDeviceDevMAIN,
	getDeviceDevSPINFO,
	getGPSDataCmd,
	getNormalCmd,
	getLastSerialNum,
	packFrame,
	nextSerial
}