<template>
	<view class="page">
		<scroll-view scroll-y class="scroll" refresher-enabled :refresher-triggered="refreshing"
			@refresherrefresh="handleRefresh">
			<!-- 空状态 -->
			<view class="empty" v-if="!g_items.length">
				<view class="empty-badge">
					<text class="empty-emoji">👤</text>
				</view>
				<text class="empty-text">{{ tips.NoData[lang] }}</text>
			</view>

			<!-- 成员卡片 -->
			<view class="member" v-for="(item, index) in g_items" :key="item.id || index">
				<view class="member-top">
					<view class="avatar" :class="{ 'avatar-super': item.acquiescent }">
						{{ (item.realname || '?').slice(0, 1) }}
					</view>

					<view class="identity">
						<view class="name-line">
							<text class="member-name">{{ item.realname || '-' }}</text>
							<text class="chip chip-super" v-if="item.acquiescent">{{ tips.SuperAdmin[lang] }}</text>
						</view>
						<text class="member-account">{{ item.username || item.mobile || '-' }}</text>
					</view>

					<view class="member-actions">
						<view class="icon-btn" hover-class="icon-btn-hover" @tap="handleEdit(item)">
							<image class="icon-img" src="/static/images/_edit.png" mode="aspectFit" />
						</view>
						<view class="icon-btn icon-danger" hover-class="icon-danger-hover" @tap="handleDelete(item.id)">
							<image class="icon-img" src="/static/images/_delete.png" mode="aspectFit" />
						</view>
					</view>
				</view>

				<view class="member-meta">
					<view class="role-tag" v-if="item.roleName">{{ item.roleName }}</view>
					<text class="meta-empty" v-else>-</text>
					<text class="meta-phone">{{ item.mobile || '-' }}</text>
				</view>
			</view>

			<view class="scroll-gap"></view>
		</scroll-view>

		<!-- 底部新增：固定常显 -->
		<view class="footer">
			<view class="add-btn" hover-class="add-btn-hover" @tap="handleJumpInfo">
				<text class="add-icon">+</text>
				<text>{{ tips.Add[lang] }}</text>
			</view>
		</view>

		<!-- 新增 / 编辑弹层 -->
		<view class="mask" v-if="c_send_key_show_momal" @tap="handleHideSengKeyModal"></view>
		<view class="sheet" v-if="c_send_key_show_momal">
			<view class="sheet-handle"></view>

			<view class="sheet-head">
				<text class="sheet-title">{{ user_text }}</text>
				<view class="sheet-close" hover-class="sheet-close-hover" @tap="handleHideSengKeyModal">
					<text>✕</text>
				</view>
			</view>

			<form @submit="handleFormSubmit">
				<scroll-view scroll-y class="sheet-body">
					<view class="form-row">
						<text class="form-label">{{ tips.Name[lang] }}<text class="req">*</text></text>
						<input class="form-input" v-model="formData.realname" name="realname"
							:placeholder="tips.EnterName[lang]" placeholder-class="ph" />
					</view>

					<view class="form-row">
						<text class="form-label">{{ tips.Username[lang] }}<text class="req">*</text></text>
						<input class="form-input" v-model="formData.username" name="username"
							:placeholder="tips.EnterUsername[lang]" placeholder-class="ph" />
					</view>

					<view class="form-row">
						<text class="form-label">{{ tips.Password[lang] }}<text class="req">*</text></text>
						<input class="form-input" v-model="formData.password" name="password" :password="true"
							:placeholder="tips.EnterPassword[lang]" placeholder-class="ph" />
					</view>

					<view class="form-row form-row-last">
						<text class="form-label">{{ tips.Role[lang] }}</text>
						<picker class="form-picker-wrap" mode="selector" :range="roleArray" range-key="name"
							@change="handleBindPickerChange">
							<view class="form-picker">
								<text class="picker-text" :class="{ 'picker-ph': !new_role.name }">
									{{ new_role.name || tips.SelectRole[lang] }}
								</text>
								<text class="picker-chev">›</text>
							</view>
						</picker>
					</view>

					<view class="sheet-body-gap"></view>
				</scroll-view>

				<view class="sheet-foot">
					<button class="submit" form-type="submit">{{ tips.Confirm[lang] }}</button>
				</view>
			</form>
		</view>
	</view>
</template>

<script>
	import {
		u_delChildUser,
		u_childUserList,
		u_addOrUpdateChildUser,
		u_roleapiList
	} from '@/api/index'
	import {
		titles
	} from '@/utils/langtitle.js'
	import {
		tips
	} from '@/utils/langtips.js'
	import { getLang } from '@/utils/lang.js'

	export default {
		data() {
			return {
				tips: tips,
				lang: 'enUs',

				refreshing: false,
				g_items: [],
				g_total: 0,

				c_send_key_show_momal: false,
				g_uesr_details: {},
				user_text: '',
				new_role: {},
				roleArray: [],

				formData: {
					realname: '',
					username: '',
					password: ''
				}
			}
		},

		onLoad() {
			this.initList()
		},

		onShow() {
			this.lang = getLang()
			this.handleRole()
			const pageRoute = 'zoneCenter/userRole'
			uni.setNavigationBarTitle({
				title: titles[pageRoute][this.lang]
			})
			this.user_text = this.tips.Add[this.lang]
		},

		methods: {
			// 列表
			async initList() {
				try {
					const res = await u_childUserList({})
					if (res && res.code === 1000) {
						this.g_items = res.content || []
						this.g_total = Number(res.count || 0).toLocaleString()
					}
				} catch (e) {
					console.error('成员列表加载失败：', e)
				}
			},

			// 下拉刷新
			async handleRefresh() {
				this.refreshing = true
				try {
					await this.initList()
				} finally {
					this.refreshing = false
				}
			},

			// 编辑
			handleEdit(item) {
				this.c_send_key_show_momal = true
				this.g_uesr_details = item
				this.user_text = this.tips.Edit[this.lang]
				this.new_role = {
					id: item.roleId,
					name: item.roleName
				}
				this.formData = {
					realname: item.realname || '',
					username: item.username || item.mobile || '',
					password: item.password || ''
				}
			},

			// 删除
			handleDelete(id) {
				uni.showModal({
					title: this.tips.Tip[this.lang],
					content: this.tips.ConfirmDeleteUser[this.lang],
					confirmText: this.tips.Confirm[this.lang],
					cancelText: this.tips.Cancel[this.lang],
					success: async (res) => {
						if (!res.confirm) return
						try {
							const ret = await u_delChildUser({ id })
							if (ret && ret.code === 1000) {
								this.initList()
							}
						} catch (e) {
							console.error('删除成员失败：', e)
						}
					}
				})
			},

			// 打开新增弹层
			handleJumpInfo() {
				this.c_send_key_show_momal = true
				this.user_text = this.tips.Add[this.lang]
				this.g_uesr_details = {}
				this.formData = {
					realname: '',
					username: '',
					password: ''
				}
				this.new_role = {}
			},

			// 关闭弹层
			handleHideSengKeyModal() {
				this.c_send_key_show_momal = false
				this.g_uesr_details = {}
				this.new_role = {}
			},

			// 角色选择
			handleBindPickerChange(e) {
				const index = Number(e.detail.value)
				this.new_role = this.roleArray[index] || {}
			},

			// 获取角色
			async handleRole() {
				try {
					const res = await u_roleapiList({})
					if (res && res.code === 1000) {
						this.roleArray = res.content || []
					}
				} catch (e) {
					console.error('角色列表加载失败：', e)
				}
			},

			// 逐项校验，给出明确提示（原来缺字段是静默返回）
			validateForm() {
				if (!this.formData.realname) {
					uni.showToast({ title: this.tips.PleaseEnterName[this.lang], icon: 'none' })
					return false
				}
				if (!this.formData.username) {
					uni.showToast({ title: this.tips.EnterUsername[this.lang], icon: 'none' })
					return false
				}
				if (!this.formData.password) {
					uni.showToast({ title: this.tips.EnterPassword[this.lang], icon: 'none' })
					return false
				}
				return true
			},

			// 提交
			async handleFormSubmit(e) {
				if (!this.validateForm()) return

				const params = {
					realname: this.formData.realname,
					username: this.formData.username,
					password: this.formData.password,
					id: this.g_uesr_details.id || '',
					roleId: this.new_role.id || '',
					mobile: this.formData.username || ''
				}

				try {
					uni.showLoading({ title: this.tips.Processing[this.lang], mask: true })
					const res = await u_addOrUpdateChildUser(params)
					if (res && res.code === 1000) {
						this.c_send_key_show_momal = false
						this.g_uesr_details = {}
						this.new_role = {}
						this.initList()
					}
				} catch (err) {
					console.error('提交成员信息失败：', err)
				} finally {
					uni.hideLoading()
				}
			}
		}
	}
</script>

<style scoped>
	.page {
		position: relative;
		height: 100vh;
		box-sizing: border-box;
		padding-bottom: calc(126rpx + constant(safe-area-inset-bottom));
		padding-bottom: calc(126rpx + env(safe-area-inset-bottom));
		background: linear-gradient(180deg, #EDF3FE 0%, #F7F9FE 40%, #F0F3FB 100%);
		display: flex;
		flex-direction: column;
	}

	.scroll {
		flex: 1;
		height: 0;
		box-sizing: border-box;
	}

	/* ---------- 空状态 ---------- */
	.empty {
		padding-top: 22vh;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.empty-badge {
		width: 132rpx;
		height: 132rpx;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 10rpx 30rpx rgba(24, 52, 110, 0.08);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.empty-emoji {
		font-size: 60rpx;
		opacity: 0.55;
	}

	.empty-text {
		margin-top: 24rpx;
		font-size: 26rpx;
		color: #97A0B5;
	}

	/* ---------- 成员卡片 ---------- */
	.member {
		margin: 16rpx 20rpx 0;
		padding: 26rpx 24rpx 22rpx;
		background: #ffffff;
		border-radius: 20rpx;
		box-shadow: 0 6rpx 22rpx rgba(24, 52, 110, 0.06);
	}

	.member-top {
		display: flex;
		align-items: center;
	}

	.avatar {
		width: 78rpx;
		height: 78rpx;
		border-radius: 20rpx;
		background: linear-gradient(135deg, #3E86F8, #1C5FD0);
		box-shadow: 0 6rpx 16rpx rgba(28, 95, 208, 0.24);
		color: #ffffff;
		font-size: 34rpx;
		font-weight: 600;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.avatar-super {
		background: linear-gradient(135deg, #F3C871, #C99124);
		box-shadow: 0 6rpx 16rpx rgba(201, 145, 36, 0.24);
	}

	.identity {
		flex: 1;
		min-width: 0;
		margin: 0 18rpx;
		display: flex;
		flex-direction: column;
	}

	.name-line {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
	}

	.member-name {
		font-size: 31rpx;
		font-weight: 600;
		color: #16203A;
		margin-right: 12rpx;
	}

	.chip {
		padding: 3rpx 14rpx;
		font-size: 20rpx;
		border-radius: 8rpx;
		line-height: 1.4;
	}

	.chip-super {
		color: #A8730F;
		background: #FFF5E4;
		border: 1rpx solid #FFE3B0;
	}

	.member-account {
		margin-top: 8rpx;
		font-size: 23rpx;
		color: #97A0B5;
		word-break: break-all;
	}

	.member-actions {
		display: flex;
		align-items: center;
		flex-shrink: 0;
	}

	.icon-btn {
		width: 60rpx;
		height: 60rpx;
		margin-left: 10rpx;
		border-radius: 50%;
		background: #F5F8FE;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.icon-btn-hover {
		background: #E9F0FD;
	}

	.icon-danger {
		background: #FFF4F4;
	}

	.icon-danger-hover {
		background: #FFE7E7;
	}

	.icon-img {
		width: 30rpx;
		height: 30rpx;
	}

	.member-meta {
		margin-top: 18rpx;
		padding-top: 18rpx;
		border-top: 2rpx solid #F4F6FB;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.role-tag {
		padding: 6rpx 18rpx;
		font-size: 22rpx;
		color: #2F7CF6;
		background: #F2F7FF;
		border-radius: 10rpx;
	}

	.meta-empty {
		font-size: 22rpx;
		color: #B6BCC8;
	}

	.meta-phone {
		font-size: 23rpx;
		color: #97A0B5;
	}

	.scroll-gap {
		height: 24rpx;
	}

	/* ---------- 底部新增（固定常显，窄胶囊） ---------- */
	.footer {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 20;
		padding: 14rpx 20rpx;
		padding-bottom: calc(14rpx + constant(safe-area-inset-bottom));
		padding-bottom: calc(14rpx + env(safe-area-inset-bottom));
		box-sizing: border-box;
		display: flex;
		justify-content: center;
	}

	.add-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 84rpx;
		padding: 0 56rpx;
		border-radius: 42rpx;
		background: linear-gradient(135deg, #2F7CF6, #1656C9);
		box-shadow: 0 10rpx 26rpx rgba(22, 86, 201, 0.30);
		color: #ffffff;
		font-size: 28rpx;
		font-weight: 600;
	}

	.add-btn-hover {
		opacity: 0.92;
	}

	.add-icon {
		font-size: 30rpx;
		font-weight: 600;
		margin-right: 8rpx;
		line-height: 1;
	}

	/* ---------- 弹层 ---------- */
	.mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(13, 22, 44, 0.5);
		z-index: 998;
	}

	.sheet {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 999;
		background: #ffffff;
		border-radius: 32rpx 32rpx 0 0;
		display: flex;
		flex-direction: column;
		max-height: 82vh;
		box-shadow: 0 -8rpx 28rpx rgba(13, 22, 44, 0.14);
	}

	.sheet-handle {
		width: 64rpx;
		height: 8rpx;
		border-radius: 8rpx;
		background: #E5E9F2;
		margin: 16rpx auto 0;
		flex-shrink: 0;
	}

	.sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 24rpx 28rpx 8rpx;
		flex-shrink: 0;
	}

	.sheet-title {
		font-size: 32rpx;
		font-weight: 600;
		color: #16203A;
	}

	.sheet-close {
		width: 56rpx;
		height: 56rpx;
		border-radius: 50%;
		background: #F5F8FE;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.sheet-close text {
		font-size: 26rpx;
		color: #97A0B5;
		line-height: 1;
	}

	.sheet-close-hover {
		background: #E9F0FD;
	}

	.sheet-body {
		padding: 0 28rpx;
		box-sizing: border-box;
		height: 46vh;
	}

	.form-row {
		display: flex;
		align-items: center;
		min-height: 104rpx;
		border-bottom: 2rpx solid #F4F6FB;
	}

	.form-row-last {
		border-bottom: none;
	}

	.form-label {
		width: 200rpx;
		flex-shrink: 0;
		font-size: 27rpx;
		color: #4B5563;
	}

	.req {
		color: #E5484D;
		margin-left: 4rpx;
	}

	.form-input {
		flex: 1;
		font-size: 28rpx;
		color: #16203A;
		text-align: right;
	}

	.ph {
		color: #B6BCC8;
		font-size: 26rpx;
	}

	.form-picker-wrap {
		flex: 1;
	}

	.form-picker {
		display: flex;
		align-items: center;
		justify-content: flex-end;
	}

	.picker-text {
		font-size: 28rpx;
		color: #16203A;
		max-width: 380rpx;
		text-align: right;
	}

	.picker-ph {
		color: #B6BCC8;
		font-size: 26rpx;
	}

	.picker-chev {
		margin-left: 8rpx;
		font-size: 28rpx;
		color: #C2C9D6;
	}

	.sheet-body-gap {
		height: 16rpx;
	}

	.sheet-foot {
		padding: 16rpx 28rpx;
		padding-bottom: calc(24rpx + constant(safe-area-inset-bottom));
		padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
		flex-shrink: 0;
		border-top: 2rpx solid #F6F8FC;
	}

	.submit {
		width: 100%;
		height: 88rpx;
		line-height: 88rpx;
		text-align: center;
		font-size: 30rpx;
		font-weight: 600;
		color: #ffffff;
		border: none;
		border-radius: 44rpx;
		background: linear-gradient(135deg, #2F7CF6, #1656C9);
		box-shadow: 0 10rpx 26rpx rgba(22, 86, 201, 0.26);
	}

	.submit::after {
		border: none;
	}
</style>
