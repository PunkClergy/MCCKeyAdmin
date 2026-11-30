<template>
	<view class="page">
		<!-- 总数 -->
		<view class="summary">
			<text class="summary-label">{{ tips.Total[lang] }}</text>
			<text class="summary-num">{{ g_total }}</text>
			<text class="summary-unit">{{ tips.Items[lang] }}</text>
		</view>

		<!-- 成员列表 -->
		<scroll-view class="scroll" scroll-y :refresher-enabled="true" :refresher-triggered="g_triggered"
			@refresherrefresh="handleRefresh" @scrolltolower="handleLower">
			<!-- 空状态 -->
			<view class="empty" v-if="!g_items.length">
				<view class="empty-badge">
					<text class="empty-emoji">👤</text>
				</view>
				<text class="empty-text">{{ tips.NoData[lang] }}</text>
			</view>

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
						<text class="member-account">{{ item.username || '-' }}</text>
					</view>
				</view>

				<view class="member-meta">
					<view class="role-tag" v-if="item.roleName">{{ item.roleName }}</view>
					<text class="meta-empty" v-else>-</text>
					<text class="meta-phone">{{ item.mobile || '-' }}</text>
				</view>

				<view class="member-actions">
					<view class="transfer-btn" hover-class="transfer-btn-hover" :data-item="item" @tap="handleSelectJump">
						<text>{{ tips.TransferAdmin[lang] }}</text>
					</view>
				</view>
			</view>

			<view class="scroll-gap"></view>
		</scroll-view>
	</view>
</template>

<script>
	import {
		u_childUserList,
		u_transferAdminUser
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

				g_page: 1,
				g_items: [],
				g_total: 0,
				g_triggered: false,
				g_finished: false,
				g_loading: false
			}
		},

		onLoad() {
			this.getCarList()
		},

		onShow() {
			this.lang = getLang()
			const pageRoute = 'zoneCenter/transferAdmin'
			uni.setNavigationBarTitle({
				title: titles[pageRoute][this.lang]
			})
		},

		methods: {
			async getCarList() {
				if (this.g_loading) return
				this.g_loading = true
				try {
					const res = await u_childUserList({ page: this.g_page })
					if (res && res.code === 1000) {
						const list = res.data?.content || res.content || []
						if (!list.length) {
							this.g_finished = true
						} else {
							this.g_items = this.g_items.concat(list)
						}
						this.g_total = res.data?.count || res.count || this.g_total
					}
				} catch (e) {
					console.error('成员列表加载失败：', e)
				} finally {
					this.g_loading = false
				}
			},

			handleLower() {
				if (this.g_finished || this.g_loading) return
				this.g_page++
				this.getCarList()
			},

			async handleRefresh() {
				this.g_triggered = true
				this.g_page = 1
				this.g_items = []
				this.g_finished = false
				try {
					await this.getCarList()
				} finally {
					this.g_triggered = false
				}
			},

			handleSelectJump(e) {
				const item = e.currentTarget.dataset.item
				const params = {
					targetUserId: item.id
				}

				uni.showModal({
					title: this.tips.Tip[this.lang],
					content: this.tips.ConfirmTransferAdmin[this.lang],
					confirmText: this.tips.Confirm[this.lang],
					cancelText: this.tips.Cancel[this.lang],
					success: async (res) => {
						if (!res.confirm) return
						try {
							uni.showLoading({ title: this.tips.Processing[this.lang], mask: true })
							const ret = await u_transferAdminUser(params)
							if (ret && ret.code === 1000) {
								uni.redirectTo({
									url: '/pages/index/index'
								})
							}
						} catch (err) {
							console.error('转让管理员失败：', err)
						} finally {
							uni.hideLoading()
						}
					}
				})
			}
		}
	}
</script>

<style scoped>
	.page {
		position: relative;
		height: 100vh;
		box-sizing: border-box;
		background: linear-gradient(180deg, #EDF3FE 0%, #F7F9FE 40%, #F0F3FB 100%);
		display: flex;
		flex-direction: column;
	}

	/* ---------- 总数 ---------- */
	.summary {
		margin: 16rpx 20rpx 4rpx;
		padding: 20rpx 26rpx;
		background: rgba(255, 255, 255, 0.92);
		border-radius: 18rpx;
		box-shadow: 0 4rpx 16rpx rgba(24, 52, 110, 0.05);
		display: flex;
		align-items: baseline;
		flex-shrink: 0;
	}

	.summary-label {
		font-size: 24rpx;
		color: #97A0B5;
	}

	.summary-num {
		margin: 0 10rpx;
		font-size: 38rpx;
		font-weight: 700;
		color: #1C5FD0;
		letter-spacing: 1rpx;
	}

	.summary-unit {
		font-size: 24rpx;
		color: #97A0B5;
	}

	.scroll {
		flex: 1;
		height: 0;
		box-sizing: border-box;
	}

	/* ---------- 空状态 ---------- */
	.empty {
		padding-top: 20vh;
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
		margin-left: 18rpx;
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

	.member-actions {
		margin-top: 18rpx;
		display: flex;
		justify-content: flex-end;
	}

	.transfer-btn {
		padding: 12rpx 32rpx;
		border-radius: 32rpx;
		background: #F4F9FF;
		border: 1rpx solid #CFE0FF;
		color: #2F7CF6;
		font-size: 24rpx;
		font-weight: 500;
	}

	.transfer-btn-hover {
		background: #E6F0FF;
	}

	.scroll-gap {
		height: 24rpx;
	}
</style>
