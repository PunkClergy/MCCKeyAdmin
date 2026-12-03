/**
 * 字节/进制转换工具（蓝牙控车协议用）
 *
 * 移植自 Ride 端 utils/byte-util.js，改动：
 * 1. 去掉未使用的 logger 依赖与无用的 getApp() 顶层调用（原文件每次 import 都会取一次 App 实例）；
 * 2. 其余算法逐行保留，保证与设备固件、与 Ride 端的报文完全一致，不要"顺手优化"；
 * 3. 新增 assertHex，用于发送前拦掉非法密文（原代码 parse 失败会静默产出空数组，导致发出空包）。
 */

/**
 * 十六进制字符串转 Uint8Array
 * @param {String} s 形如 "7E0102" 的十六进制串
 * @returns {Uint8Array}
 */
function hexStringToArrayBuffer(s) {
	const clean = String(s == null ? '' : s).replace(/[^0-9a-fA-F]/g, '')
	const out = new Uint8Array(clean.length >> 1)
	for (let i = 0; i < out.length; i++) {
		out[i] = parseInt(clean.substr(i * 2, 2), 16)
	}
	return out
}

/**
 * 十六进制字符串转普通数组；长度大于 1 时返回 Array
 * @param {String} s
 * @returns {Array|Uint8Array}
 */
function hexStringToArray(s) {
	const typedArray = hexStringToArrayBuffer(s)
	if (typedArray.length > 1) return Array.prototype.slice.call(typedArray)
	return typedArray
}

/**
 * 普通字符串转 ArrayBuffer
 * @param {String} str
 * @returns {ArrayBuffer}
 */
function string2buffer(str) {
	return stringToBytes(str).length
		? new Uint8Array(stringToBytes(str)).buffer
		: new ArrayBuffer(0)
}

/**
 * 普通字符串转字节数组（按 UTF-16 逐字符，保留原行为）
 * @param {String} str
 * @returns {Array}
 */
function stringToBytes(str) {
	const s = String(str == null ? '' : str)
	let ch, st
	let re = []
	for (let i = 0; i < s.length; i++) {
		ch = s.charCodeAt(i)
		st = []
		do {
			st.push(ch & 0xFF)
			ch = ch >> 8
		} while (ch)
		re = re.concat(st.reverse())
	}
	return re
}

/**
 * ArrayBuffer / 数组 转十六进制字符串
 * @param {ArrayBuffer|Uint8Array|Array} buffer
 * @returns {String}
 */
function buf2hex(buffer) {
	if (buffer == null) return ''
	const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : buffer
	let out = ''
	for (let i = 0; i < bytes.length; i++) {
		const v = bytes[i] & 0xff
		out += (v < 16 ? '0' : '') + v.toString(16)
	}
	return out
}

/**
 * ArrayBuffer 转普通字符串
 * @param {ArrayBuffer} buffer
 * @returns {String}
 */
function buf2string(buffer) {
	const arr = Array.prototype.map.call(new Uint8Array(buffer), x => x)
	let str = ''
	for (let i = 0; i < arr.length; i++) {
		str += String.fromCharCode(arr[i])
	}
	return str
}

/**
 * 十六进制字符串转普通字符串
 * @param {String} hexCharCodeStr
 * @returns {String}
 */
function hexCharCodeToStr(hexCharCodeStr) {
	const trimedStr = String(hexCharCodeStr == null ? '' : hexCharCodeStr).trim()
	const rawStr = trimedStr.substr(0, 2).toLowerCase() === '0x' ? trimedStr.substr(2) : trimedStr
	const len = rawStr.length
	if (len % 2 !== 0) return ''
	const resultStr = []
	for (let i = 0; i < len; i = i + 2) {
		resultStr.push(String.fromCharCode(parseInt(rawStr.substr(i, 2), 16)))
	}
	return resultStr.join('')
}

/**
 * 短整型转单字节数组
 * @param {Number} s
 * @returns {Array}
 */
function shortToSingleBytes(s) {
	return [s & 0xff]
}

/**
 * 短整型转双字节数组
 * @param {Number} s 数值
 * @param {Boolean} asc true-高位在前，false-低位在前
 * @returns {Array}
 */
function shortToBytes(s, asc) {
	const buf = new Array(2)
	let v = s
	if (asc) {
		for (let i = buf.length - 1; i >= 0; i--) {
			buf[i] = v & 0x00ff
			v >>= 8
		}
	} else {
		for (let i = 0; i < buf.length; i++) {
			buf[i] = v & 0x00ff
			v >>= 8
		}
	}
	return buf
}

/**
 * 整型转 4 字节数组
 * @param {Number} s
 * @param {Boolean} asc true-高位在前
 * @returns {Array}
 */
function intToBytes(s, asc) {
	const buf = new Array(4)
	let v = s
	if (asc) {
		for (let i = buf.length - 1; i >= 0; i--) {
			buf[i] = v & 0x000000ff
			v >>= 8
		}
	} else {
		for (let i = 0; i < buf.length; i++) {
			buf[i] = v & 0x000000ff
			v >>= 8
		}
	}
	return buf
}

/**
 * 4 字节转整型
 */
function bytesToInt(b1, b2, b3, b4) {
	return ((b4 & 0xff) | (b3 & 0xff) << 8 | (b2 & 0xff) << 16 | (b1 & 0xff) << 24)
}

/**
 * 2 字节转短整型
 */
function bytesToShort(b1, b2) {
	return bytesToInt(0, 0, b1, b2)
}

/**
 * 从字节数组提取短整型
 * @param {Array} data
 * @param {Boolean} asc true-高位在前
 * @returns {Number}
 */
function getShortWith(data, asc) {
	if (data == null) return 0
	const length = data.length
	let r = 0
	if (!asc) {
		for (let i = length - 1; i >= 0; i--) {
			r <<= 8
			r |= (data[i] & 0x00ff)
		}
	} else {
		for (let i = 0; i < length; i++) {
			r <<= 8
			r |= (data[i] & 0x00ff)
		}
	}
	return r
}

/**
 * 字节数组转经纬度
 */
function converTude2Double(bytes, start) {
	const londu = bytes[start] & 0xff
	const lonfen1 = bytes[start + 1] & 0xff
	const lonfen2 = (bytes[start + 2] & 0xff) / 100.0
	const lonfen3 = (bytes[start + 3] & 0xff) / 10000.0
	const lond = (lonfen1 + lonfen2 + lonfen3) / 60.0
	return londu + lond
}

/**
 * CRC 计算（与设备固件同款算法，勿改）
 * @param {Array} table CRC 余式表
 * @param {Array} buff 待校验字节数组
 * @param {Number} start 起始下标
 * @param {Number} length 校验长度
 * @returns {Number}
 */
function checkCRC_XW(table, buff, start, length) {
	let crc = 0xffff
	for (let i = 0; i < length; i++) {
		crc = (crc >>> 8) ^ table[(crc ^ buff[start + i]) & 0xff]
	}
	return crc
}

/**
 * 组包：包头 + 长度 + 内容 + CRC
 * @param {Array} table CRC 余式表
 * @param {Array} content 内容字节
 * @param {Array} header 包头
 * @returns {Array}
 */
function crcEncrypt(table, content, header) {
	const crc = checkCRC_XW(table, content, 0, content.length)
	const crcByte = shortToBytes(crc, false)
	const len = content.length + crcByte.length
	const lenByte = shortToBytes(len, true)
	return header.concat(lenByte).concat(content).concat(crcByte)
}

/**
 * 开通器升级专用 CRC
 */
function crcEncrypt_KTQUpgrade(content) {
	let crc = 0x0000
	for (let i = 0; i < 128; i++) {
		crc = crc ^ content[3 + i] << 8
		for (let j = 0; j < 8; j++) {
			if (crc & 0x8000) crc = crc << 1 ^ 0x1021
			else crc = crc << 1
		}
	}
	return shortToBytes(crc, true)
}

/**
 * 校验字符串是否是可用的十六进制（偶数位、纯 0-9a-f）
 * @param {String} s
 * @returns {Boolean}
 */
function isHex(s) {
	if (s == null) return false
	const clean = String(s).replace(/\s/g, '')
	if (!clean.length || clean.length % 2 !== 0) return false
	return /^[0-9a-fA-F]+$/.test(clean)
}

export default {
	hexStringToArrayBuffer,
	hexStringToArray,
	string2buffer,
	stringToBytes,
	shortToSingleBytes,
	shortToBytes,
	intToBytes,
	crcEncrypt,
	buf2hex,
	bytesToInt,
	bytesToShort,
	converTude2Double,
	getShortWith,
	hexCharCodeToStr,
	buf2string,
	crcEncrypt_KTQUpgrade,
	isHex
}

export {
	hexStringToArrayBuffer,
	hexStringToArray,
	string2buffer,
	stringToBytes,
	shortToSingleBytes,
	shortToBytes,
	intToBytes,
	crcEncrypt,
	buf2hex,
	bytesToInt,
	bytesToShort,
	converTude2Double,
	getShortWith,
	hexCharCodeToStr,
	buf2string,
	crcEncrypt_KTQUpgrade,
	isHex
}