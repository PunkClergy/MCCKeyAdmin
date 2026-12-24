// utils/http.js
import { getLang } from '@/utils/lang.js'
import { tips } from '@/utils/langtips.js'

// 调试开关：打开后打印每次请求的完整出入参（排查接口问题用，正式版保持关闭）
let httpDebug = false

export function setHttpDebug(v) {
	httpDebug = !!v
}

// 默认配置
// loading 默认关闭：本层从未调用 uni.showLoading，若在 finally 里 hideLoading
// 会把页面自己开的 loading 提前关掉，故不再由本层管理 loading。
const defaultConfig = {
	url: '',
	method: 'GET',
	timeout: 30000,
	loading: false
}

// 登录跳转去重：多个请求同时返回 9000 时只跳一次
let lastLoginRedirectAt = 0
const LOGIN_REDIRECT_GAP = 3000

class Http {
	constructor(config) {
		this.baseURL = config.baseURL
		this.interceptor = {}
	}

	// 设置拦截器
	setInterceptor(interceptor) {
		this.interceptor = interceptor
	}

	// 应用请求拦截器（统一注入 header）
	bindRequest(config) {
		let mergedConfig = {
			...defaultConfig,
			...config
		}
		if (typeof this.interceptor.request === 'function') {
			mergedConfig = this.interceptor.request(mergedConfig)
		}
		return mergedConfig
	}

	// 拼接完整 URL
	bindUrl(mergedConfig) {
		let url = this.baseURL + mergedConfig.url
		if (mergedConfig.params) {
			const params = new URLSearchParams(mergedConfig.params).toString()
			url += `?${params}`
		}
		return url
	}

	// 应用响应拦截器
	bindResponse(response) {
		let res = response
		if (typeof this.interceptor.response === 'function') {
			res = this.interceptor.response(response)
		}
		return res
	}

	// 核心请求方法
	async request(config) {
		const mergedConfig = this.bindRequest(config)
		const url = this.bindUrl(mergedConfig)

		try {
			// 如果是 FormData 请求，构造 application/x-www-form-urlencoded 数据
			let requestData = mergedConfig.data || {}

			if (mergedConfig.isFormData) {
				const formData = {}
				for (const key in requestData) {
					if (requestData.hasOwnProperty(key)) {
						formData[key] = String(requestData[key]) // 转为字符串
					}
				}
				requestData = formData
			}

			if (httpDebug) {
				console.log('[HTTP] → ' + mergedConfig.method + ' ' + url, {
					data: requestData,
					header: mergedConfig.header
				})
			}

			const response = await uni.request({
				url,
				method: mergedConfig.method,
				data: requestData,
				header: mergedConfig.header,
				timeout: mergedConfig.timeout
			})

			const res = this.bindResponse(response)

			if (httpDebug) {
				console.log('[HTTP] ← ' + res.statusCode + ' ' + url, res.data)
			}

			// 处理业务逻辑
			if (res.statusCode === 200) {
				return res.data
			}
			console.error('接口返回异常:', res)
			return Promise.reject(res.data)
		} catch (error) {
			// 统一错误处理
			if (httpDebug) {
				console.error('[HTTP] ✗ ' + url, error)
			}
			console.error('请求异常:', error)
			this.handleError(error)
			return Promise.reject(error)
		}
	}

	// 文件上传：header 同样走请求拦截器，保证 token / lang / funAreaId 一致
	async uploadFile(url, filePath, name, formData = {}, config = {}) {
		const mergedConfig = this.bindRequest({
			...config,
			url,
			filePath,
			name,
			formData
		})
		const fullUrl = this.baseURL + mergedConfig.url

		// uni.uploadFile 自行生成 multipart 边界，不能沿用 json 的 content-type
		const header = { ...(mergedConfig.header || {}) }
		delete header['content-type']
		delete header['Content-Type']

		try {
			const res = await uni.uploadFile({
				url: fullUrl,
				filePath: mergedConfig.filePath,
				name: mergedConfig.name,
				formData: mergedConfig.formData,
				header,
				timeout: mergedConfig.timeout
			})

			if (res.statusCode !== 200) {
				console.error('上传返回异常:', res)
				return Promise.reject(res.data)
			}

			// uploadFile 的 data 是字符串，能解析则解析
			let body = res.data
			if (typeof body === 'string') {
				try {
					body = JSON.parse(body)
				} catch (e) {
					// 非 JSON 响应保持原文
				}
			}
			return body
		} catch (error) {
			console.error('上传异常:', error)
			this.handleError(error)
			return Promise.reject(error)
		}
	}

	// 错误处理
	handleError(error) {
		const errMsg = error.errMsg || ''

		if (errMsg.includes('timeout')) {
			// 超时由调用方决定是否提示，这里不弹窗
		} else if (errMsg.includes('abort')) {
			console.log('请求被取消')
		} else {
			uni.showToast({
				title: tips.NetworkException[getLang()] || tips.NetworkException.enUs,
				icon: 'none'
			})
		}
	}

	// 快捷方法
	get(url, params, config) {
		return this.request({
			...config,
			url,
			method: 'GET',
			params
		})
	}

	post(url, data, config) {
		return this.request({
			...config,
			url,
			method: 'POST',
			data
		})
	}

	postFormData(url, data, config) {
		return this.request({
			...config,
			url,
			method: 'POST',
			data,
			isFormData: true
		})
	}

	put(url, data, config) {
		return this.request({
			...config,
			url,
			method: 'PUT',
			data
		})
	}

	delete(url, params, config) {
		return this.request({
			...config,
			url,
			method: 'DELETE',
			params
		})
	}
}

// 创建实例
export const http = new Http({
	baseURL: 'https://k1sw.wiselink.net.cn', // 你的基础地址
	// baseURL: 'http://192.168.10.100:8689' ,
})

// 设置拦截器
http.setInterceptor({
	request: (config) => {
		// 添加全局header（例如token）
		const userKey = uni.getStorageSync('user_info')
		const funAreaId = uni.getStorageSync('funAreaId')
		// 内部语言码 → 后端标准语言码（BCP-47 风格：语言_地区大写）
		const langCodeMap = {
			zhCn: 'zh_CN',
			enUs: 'en_US',
			msMy: 'ms_MY',
			ptBr: 'pt_BR',
			ptPt: 'pt_PT',
			jaJp: 'ja_JP',
			koKr: 'ko_KR',
			frFr: 'fr_FR',
			taSg: 'ta_SG',
			thTh: 'th_TH',
			idId: 'id_ID',
			miNz: 'mi_NZ',
			esEs: 'es_ES',
			deDe: 'de_DE'
		}
		// 语言码统一走 getLang()，检测不到时回落英语 en_US
		const language = langCodeMap[getLang()] || 'en_US'
		const token = userKey?.token || ''
		let header = config.header || {}
		header['funAreaId'] = funAreaId //暂时写死参数
		header['lang'] = language //所属语言
		header['programType'] = 'app'

		if (token) {
			header['token'] = token
		}

		// 设置 Content-Type
		if (config.isFormData) {
			header['content-type'] = 'application/x-www-form-urlencoded'
		} else {
			header['content-type'] = 'application/json'
		}

		config.header = header
		return config
	},
	response: (response) => {
		// 处理响应状态码
		if (response && response.data && response.data.code === 9000) {
			// token 过期：去重跳登录，避免并发请求把登录页堆叠多次
			const now = Date.now()
			const stack = typeof getCurrentPages === 'function' ? getCurrentPages() : []
			const currentRoute = stack.length ? stack[stack.length - 1].route : ''

			// 已在登录页时不重复跳转，防止 9000 响应造成循环
			if (currentRoute !== 'pages/login/index' && now - lastLoginRedirectAt > LOGIN_REDIRECT_GAP) {
				lastLoginRedirectAt = now
				uni.reLaunch({
					url: '/pages/login/index'
				})
			}
		}
		return response
	}
})
