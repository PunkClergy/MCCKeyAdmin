// utils/modal.js
// 统一确认框的按钮文案：uni.showModal 不传 confirmText / cancelText 时，
// 系统会用中文「确定 / 取消」，多语言场景下必须由我们补齐。
import { tips } from '@/utils/langtips.js'
import { getLang } from '@/utils/lang.js'

let installed = false

// 从词库安全取值：语言缺词时回落英语，再回落一个硬兜底
function pick(key, lang, fallback) {
	const table = tips[key]
	if (!table) return fallback
	return table[lang] || table.enUs || fallback
}

export function installModalDefaults() {
	if (installed) return
	if (typeof uni === 'undefined' || typeof uni.showModal !== 'function') return
	installed = true

	const rawShowModal = uni.showModal.bind(uni)

	uni.showModal = (options = {}) => {
		const lang = getLang()
		const opts = { ...options }

		// 调用方显式传了按钮文案就尊重调用方
		if (!opts.confirmText) {
			opts.confirmText = pick('Confirm', lang, 'OK')
		}
		// 只有一个确定按钮的提示框不需要取消文案
		if (!opts.cancelText && opts.showCancel !== false) {
			opts.cancelText = pick('Cancel', lang, 'Cancel')
		}

		return rawShowModal(opts)
	}
}
