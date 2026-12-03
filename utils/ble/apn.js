/**
 * APN 修改（蓝牙 debug 指令 debugType = 0x05）
 *
 * 从参考实现（Ride 端 device-control-cmds.js / parse-util.js）里【只抽离 APN 这一段】：
 *   - 组帧：setDebugType(0x05) + setDebugLen(len) + setDebugPara(stringToBytes(para)) + getDEBUGDataCmd()
 *   - 解析：parseZisDebug() 里 bytes[8]==0x05 的判定
 * 其余 debug 类型（复位 / 改 IDC / 改 IP / 匹配模式 / 复合修改 / 保养参数 …）一律不带，
 * 避免把这套调试口子整体搬进来。
 *
 * 报文结构（与本项目其它控制指令同一套包头 / CRC）：
 *   7E 10 | 长度(2, 含 CRC) | 流水号(2) | 09 99 | 05 | 内容长度(1) | "APN,USER,PASS" | 时间戳(4) | CRC(2)
 * 内容长度取的是【字符串长度】（参考实现 setDebugLen 传的就是 para 的字符数）。
 *
 * 底层蓝牙（扫描 / 连接 / 分包 / 写类型 / 重试）完全复用 utils/ble/ble-manager.js，
 * 本文件只负责「拼一帧」「读一帧」，不发包、不碰连接。
 */

import utils from './byte-util.js'
import { packFrame, nextSerial } from './device-control-cmds.js'

/** debug 指令里的 APN 类型码（参考实现 debugType = 0x05） */
export const APN_DEBUG_TYPE = 0x05
/** 下发命令字 09 99 */
export const APN_CMD = '0999'
/** 回包命令字 09 9A */
export const APN_REPLY_CMD = 0x099a
/** 入参上限（来自 蓝牙改APN.txt） */
export const APN_MAX_APN = 30
export const APN_MAX_USER = 20
export const APN_MAX_PASS = 20

/**
 * 校验「APN,USERNAME,PASSWORD」单行输入
 *
 * 参考实现是把三个值拼成一串交给设备，设备按逗号切分，
 * 所以逗号数量必须恰好 2 个，多一个少一个设备那边就切错位。
 *
 * @param {String} text 形如 mdata.net.au,, 或 cmnet,user,pass
 * @returns {{ok:Boolean,text:String,apn:String,user:String,pass:String,
 *            commaCount:Number,apnLen:Number,userLen:Number,passLen:Number,
 *            reason:String,detail:String}}
 */
export function checkApnInput(text) {
	const raw = text == null ? '' : String(text)
	const trimmed = raw.trim()
	const commaCount = (trimmed.match(/,/g) || []).length
	const parts = trimmed.split(',')
	const apn = parts.length > 0 ? parts[0].trim() : ''
	const user = parts.length > 1 ? parts[1].trim() : ''
	const pass = parts.length > 2 ? parts[2].trim() : ''

	const info = {
		ok: false,
		text: trimmed,
		apn,
		user,
		pass,
		commaCount,
		apnLen: apn.length,
		userLen: user.length,
		passLen: pass.length,
		reason: '',
		detail: ''
	}

	if (!trimmed) {
		info.reason = 'EMPTY'
		info.detail = '输入为空'
		return info
	}
	if (commaCount !== 2) {
		info.reason = 'COMMA'
		info.detail = '必须恰好 2 个英文逗号（APN,用户名,密码），当前 ' + commaCount + ' 个'
		return info
	}
	if (!apn) {
		info.reason = 'APN_EMPTY'
		info.detail = 'APN 不能为空'
		return info
	}
	if (apn.length > APN_MAX_APN) {
		info.reason = 'APN_TOO_LONG'
		info.detail = 'APN 最长 ' + APN_MAX_APN + ' 字符，当前 ' + apn.length
		return info
	}
	if (user.length > APN_MAX_USER) {
		info.reason = 'USER_TOO_LONG'
		info.detail = '用户名最长 ' + APN_MAX_USER + ' 字符，当前 ' + user.length
		return info
	}
	if (pass.length > APN_MAX_PASS) {
		info.reason = 'PASS_TOO_LONG'
		info.detail = '密码最长 ' + APN_MAX_PASS + ' 字符，当前 ' + pass.length
		return info
	}

	info.ok = true
	return info
}

/**
 * 拼帧体（不含包头与 CRC），抽离自参考实现的 getDEBUGDataCmd()
 *
 * @param {String} text 参数原文（APN,USER,PASS）
 * @param {Array} serialBytes 2 字节流水号
 * @param {Number} timeSeconds 秒级时间戳
 * @returns {{body:Array,para:Array}}
 */
export function composeApnContent(text, serialBytes, timeSeconds) {
	const para = utils.stringToBytes(text == null ? '' : String(text))
	const body = []
		.concat(serialBytes || [0x00, 0x00])
		.concat([0x09, 0x99])
		.concat([APN_DEBUG_TYPE])
		.concat([para.length & 0xff])
		.concat(para)
		.concat(utils.intToBytes(timeSeconds, true))
	return {
		body,
		para
	}
}

/**
 * 生成一整帧 APN 修改指令
 *
 * 流水号走 device-control-cmds 的同一个自增器，保证与开关锁等指令共用序列，
 * 也保证 ble-manager 里 getLastSerialNum() 能对上这一帧。
 *
 * @param {String} text 参数原文（APN,USER,PASS）
 * @returns {{hex:String,text:String,paraHex:String,serial:Number,lenByte:Number,
 *            frameLen:Number,bodyLen:Number,timeSeconds:Number}}
 */
export function buildApnFrame(text) {
	const paraText = text == null ? '' : String(text)
	const serialBytes = nextSerial()
	const timeSeconds = Math.floor(Date.now() / 1000)
	const composed = composeApnContent(paraText, serialBytes, timeSeconds)
	const body = composed.body
	const hex = packFrame(body).toUpperCase()
	const serial = ((serialBytes[0] & 0xff) << 8) | (serialBytes[1] & 0xff)

	return {
		hex,
		text: paraText,
		paraHex: utils.buf2hex(composed.para).toUpperCase(),
		serial,
		lenByte: body[5] & 0xff,
		bodyLen: body.length,
		frameLen: body.length + 6, // 包头 2 + 长度 2 + 本体 + CRC 2
		timeSeconds
	}
}

/**
 * 拆帧说明（只用于打日志，便于对着真机日志逐字节核对）
 *
 * @param {Object} frame buildApnFrame 的返回值
 * @returns {String}
 */
export function describeApnFrame(frame) {
	if (!frame) return '(空帧)'
	const f = frame
	return [
		'串口流水号=' + f.serial,
		'内容长度=' + f.lenByte,
		'帧长=' + f.frameLen + 'B',
		'内容=' + JSON.stringify(f.text),
		'内容HEX=' + f.paraHex,
		'时间戳=' + f.timeSeconds,
		'整帧=' + f.hex
	].join(' ')
}

/**
 * 解析 APN 回包（09 9A，抽离自参考实现的 parseZisDebug）
 *
 * 参考实现里 DebugRes 是中文字符串，这里同时给出数值 DebugRes（1 成功 / 0 失败），
 * 页面判定用数值，日志里带文字。
 *
 * @param {String} hex 整包十六进制
 * @returns {{rawHex:String,DebugType:Number,DebugTypeText:String,
 *            DebugRes:Number,DebugResText:String,success:Boolean,cmd:Number}}
 */
export function parseApnReply(hex) {
	const bytes = utils.hexStringToArray(hex)
	const arr = Array.prototype.slice.call(bytes)
	const n = 8
	const cmd = arr.length > 7 ? (((arr[6] & 0xff) << 8) | (arr[7] & 0xff)) : 0
	const type = typeof arr[n] === 'number' ? arr[n] & 0xff : -1
	const res = typeof arr[n + 1] === 'number' ? arr[n + 1] & 0xff : -1

	let typeText = '未知类型(0x' + (type < 0 ? '--' : type.toString(16).toUpperCase()) + ')'
	if (type === APN_DEBUG_TYPE) typeText = 'APN修改指令'
	else if (type === 0x00) typeText = '复位指令'
	else if (type === 0x01) typeText = '修改IDC指令'
	else if (type === 0x02) typeText = '修改IP指令'
	else if (type === 0x03) typeText = '匹配模式指令'
	else if (type === 0x04) typeText = '复合修改指令'

	const success = type === APN_DEBUG_TYPE && res === 0x01

	return {
		rawHex: utils.buf2hex(arr).toUpperCase(),
		cmd,
		DebugType: type,
		DebugTypeText: typeText,
		DebugRes: res === 0x01 ? 1 : 0,
		DebugResText: res === 0x01 ? '成功' : '失败',
		success
	}
}

export default {
	APN_DEBUG_TYPE,
	APN_CMD,
	APN_REPLY_CMD,
	APN_MAX_APN,
	APN_MAX_USER,
	APN_MAX_PASS,
	checkApnInput,
	composeApnContent,
	buildApnFrame,
	describeApnFrame,
	parseApnReply
}