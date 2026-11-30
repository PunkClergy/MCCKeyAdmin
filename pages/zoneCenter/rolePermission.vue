<template>
	<view class="page">
		<view class="card">
			<!-- 分段式 TAB -->
			<view class="seg">
				<view class="seg-thumb" :class="{ 'seg-thumb-right': c_activeTab === 2 }"></view>
				<view class="seg-item" :class="{ 'seg-active': c_activeTab === 1 }" @tap="handleSwitchTab(1)">
					{{ tips.RoleList[lang] }}
				</view>
				<view class="seg-item" :class="{ 'seg-active': c_activeTab === 2 }" @tap="handleSwitchTab(2)">
					{{ btnState }}{{ tips.Role[lang] }}
				</view>
			</view>

			<!-- 一、角色列表 -->
			<scroll-view v-if="c_activeTab === 1" scroll-y class="scroll" @scrolltolower="handleLower">
				<view class="empty" v-if="!g_items.length">
					<view class="empty-icon">
						<text>🗂</text>
					</view>
					<text class="empty-text">{{ tips.NoData[lang] }}</text>
				</view>

				<view class="role-card" v-for="(item, index) in g_items" :key="item.id || index">
					<view class="role-badge">{{ (item.name || '?').slice(0, 1) }}</view>
					<view class="role-main">
						<text class="role-name">{{ item.name }}</text>
						<view class="role-remark">
							<text class="remark-label">{{ tips.Remark[lang] }}：</text>
							<text class="remark-value">{{ item.bak || '-' }}</text>
						</view>
					</view>
					<view class="role-actions">
						<view class="icon-btn" hover-class="icon-btn-hover" @tap="handleEdit(item)">
							<image class="icon-img" src="/static/images/_edit.png" mode="aspectFit" />
						</view>
						<view class="icon-btn icon-danger" hover-class="icon-btn-hover" @tap="handleDelete(item.id)">
							<image class="icon-img" src="/static/images/_delete.png" mode="aspectFit" />
						</view>
					</view>
				</view>
			</scroll-view>

			<!-- 二、新增 / 编辑角色 -->
			<block v-else>
				<scroll-view scroll-y class="scroll">
					<!-- 基本信息 -->
					<view class="section">
						<view class="section-title">
							<view class="title-bar"></view>
							<text>{{ tips.BasicInfo[lang] }}</text>
						</view>

						<view class="field">
							<text class="field-label">{{ tips.RoleName[lang] }}<text class="req">*</text></text>
							<input class="field-input" v-model="params.name"
								:placeholder="tips.EnterRoleName[lang]" placeholder-class="ph" />
						</view>

						<view class="field field-last">
							<text class="field-label">{{ tips.Remark[lang] }}</text>
							<input class="field-input" v-model="params.bak"
								:placeholder="tips.PleaseEnterRemarks[lang]" placeholder-class="ph" />
						</view>
					</view>

					<!-- 权限树 -->
					<view class="section perm-section">
						<view class="section-head">
							<view class="section-title">
								<view class="title-bar"></view>
								<text>{{ tips.PermissionSettings[lang] }}</text>
							</view>
							<view class="count-pill">
								<text class="count-num">{{ leafStats.checked }}</text>
								<text class="count-split">/{{ leafStats.total }}</text>
							</view>
						</view>

						<view class="tree" v-if="visibleNodes.length">
							<view class="tree-row" v-for="node in visibleNodes" :key="node.id"
								:class="{ 'row-root': node.depth === 0, 'row-child': node.depth > 0 }"
								@tap="handleCheck(node.id)">
								<view class="guide" v-if="node.depth > 0"
									:style="{ left: ((node.depth - 1) * 36 + 14) + 'rpx' }"></view>

								<view class="indent" :style="{ width: (node.depth * 36) + 'rpx' }"></view>

								<view class="arrow-hit" v-if="node.hasChildren" @tap.stop="toggleExpand(node.id)">
									<text class="arrow" :class="{ 'arrow-open': node.isExpanded }">›</text>
								</view>
								<view class="arrow-hit" v-else></view>

								<view class="box" :class="{ 'box-checked': node.checked, 'box-half': !node.checked && node.indeterminate }">
									<text class="tick" v-if="node.checked">✓</text>
									<view class="half-line" v-else-if="node.indeterminate"></view>
								</view>

								<text class="node-name" :class="{ 'name-root': node.depth === 0 }">{{ node.name }}</text>

								<text class="node-badge" v-if="node.hasChildren && !node.isExpanded">{{ node.childCount }}</text>
							</view>
						</view>

						<view class="tree-empty" v-else>
							<text>{{ tips.NoData[lang] }}</text>
						</view>
					</view>

					<view class="scroll-bottom-gap"></view>
				</scroll-view>

				<!-- 底部操作 -->
				<view class="footer">
					<view class="submit-btn" :class="{ 'submit-disabled': !params.name }" hover-class="submit-hover"
						@tap="handleSubmit">
						{{ tips.Confirm[lang] }}
					</view>
				</view>
			</block>
		</view>
	</view>
</template>

<script>
	import {
		u_roleapidel,
		u_getMenuTree,
		u_roleapiaddOrUpdate,
		u_roleapiList,
		u_setMenuTree
	} from '@/api/index'
	import {
		titles
	} from '@/utils/langtitle.js'
	import {
		tips
	} from '@/utils/langtips.js'
	import { getLang } from '@/utils/lang.js'

	// 根节点用字符串 id，避免与后端真实菜单 id 冲突
	const ROOT_ID = '__all__'

	export default {
		data() {
			return {
				c_screen_height: 0,
				c_screen_width: 0,
				statusBarHeight: 0,
				navBarHeight: 44,
				searchBarHeight: 80,
				totalNavHeight: 44,

				g_page: 1,
				g_items: [],
				g_total: 0,

				c_activeTab: 1,
				params: {},
				btnState: '',
				id: '',
				tree: [],
				lang: 'enUs',
				tips: tips
			}
		},

		computed: {
			// 把树拍平成可见行，模板只渲染一层，天然支持任意层级
			visibleNodes() {
				const rows = []
				const walk = (nodes, depth) => {
					if (!Array.isArray(nodes)) return
					nodes.forEach(n => {
						rows.push({
							id: n.id,
							name: depth === 0 ? this.tips.All[this.lang] : (n['name' + this.lang] || n.name),
							depth: depth,
							checked: !!n.checked,
							indeterminate: !!n.indeterminate,
							isExpanded: !!n.isExpanded,
							hasChildren: !!(n.children && n.children.length),
							childCount: n.children ? n.children.length : 0
						})
						if (n.children && n.children.length && n.isExpanded) {
							walk(n.children, depth + 1)
						}
					})
				}
				walk(this.tree, 0)
				return rows
			},

			// 叶子节点统计，用于右上角已选数量
			leafStats() {
				let total = 0
				let checked = 0
				const walk = nodes => {
					if (!Array.isArray(nodes)) return
					nodes.forEach(n => {
						if (!n.children || !n.children.length) {
							total++
							if (n.checked) checked++
						} else {
							walk(n.children)
						}
					})
				}
				walk(this.tree)
				return { total: total, checked: checked }
			}
		},

		onLoad(options) {
			if (options?.status) {
				this.c_activeTab = 2
				this.inittMenuTree()
			}
			this.initList()
		},

		onShow() {
			this.lang = getLang()
			this.btnState = this.tips.Add[this.lang]
			this.inittMenuTree()
			const pageRoute = 'zoneCenter/rolePermission'
			uni.setNavigationBarTitle({
				title: titles[pageRoute][this.lang]
			})
		},

		methods: {
			// ========== 权限树交互 ==========

			// 勾选 / 取消：先改节点，再自底向上重算所有父节点
			handleCheck(id) {
				const found = this.applyCheck(this.tree, id)
				if (!found) return
				this.refreshParentStates(this.tree)
				// 触发 computed 与视图更新
				this.tree = [...this.tree]
			},

			// 递归查找并切换节点，同步其整棵子树
			applyCheck(nodes, targetId) {
				if (!Array.isArray(nodes)) return false
				for (const node of nodes) {
					if (node.id === targetId) {
						node.checked = !node.checked
						node.indeterminate = false
						this.setChildrenChecked(node.children, node.checked)
						return true
					}
					if (node.children && node.children.length) {
						if (this.applyCheck(node.children, targetId)) return true
					}
				}
				return false
			},

			// 强制设置所有子节点状态
			setChildrenChecked(children, checked) {
				if (!children || !children.length) return
				children.forEach(item => {
					item.checked = checked
					item.indeterminate = false
					this.setChildrenChecked(item.children, checked)
				})
			},

			// 自底向上刷新父节点状态（先处理深层，再处理上层）
			refreshParentStates(nodes) {
				if (!Array.isArray(nodes)) return
				nodes.forEach(node => {
					if (node.children && node.children.length) {
						this.refreshParentStates(node.children)
						this.updateNodeChecked(node)
					}
				})
			},

			// 依据子节点状态计算父节点：全选 / 半选 / 未选
			updateNodeChecked(node) {
				if (!node.children || !node.children.length) return
				const total = node.children.length
				let checkedCount = 0
				let indeterminateCount = 0
				node.children.forEach(item => {
					if (item.checked) checkedCount++
					if (item.indeterminate) indeterminateCount++
				})
				if (checkedCount === total) {
					node.checked = true
					node.indeterminate = false
				} else if (checkedCount > 0 || indeterminateCount > 0) {
					node.checked = false
					node.indeterminate = true
				} else {
					node.checked = false
					node.indeterminate = false
				}
			},

			// 展开 / 收起
			toggleExpand(id) {
				this.toggleNodeExpand(this.tree, id)
				this.tree = [...this.tree]
			},

			toggleNodeExpand(nodes, targetId) {
				if (!Array.isArray(nodes)) return
				nodes.forEach(node => {
					if (node.id === targetId) {
						node.isExpanded = !node.isExpanded
					} else if (node.children && node.children.length) {
						this.toggleNodeExpand(node.children, targetId)
					}
				})
			},

			// ========== 列表 ==========

			async initList() {
				try {
					const res = await u_roleapiList()
					if (res && res.code === 1000) {
						this.g_items = (res.content || [])
						this.g_total = Number(res.count || 0).toLocaleString()
					}
				} catch (e) {
					console.error('角色列表加载失败：', e)
				}
			},

			handleLower() {},

			handleRefresh() {
				this.g_page = 1
				this.g_items = []
				this.initList()
			},

			// ========== 权限提交 ==========

			// 收集选中权限：半选的父节点也必须上报，否则后端拿不到父菜单
			getCheckedIds(treeData) {
				const ids = []
				const walk = nodes => {
					if (!Array.isArray(nodes)) return
					nodes.forEach(n => {
						if (n.id === ROOT_ID) {
							walk(n.children || [])
							return
						}
						const hasChild = !!(n.children && n.children.length)
						if (n.checked || (hasChild && n.indeterminate)) {
							ids.push(n.id)
						}
						if (hasChild) walk(n.children)
					})
				}
				walk(treeData)
				return ids
			},

			async handleSetMenuTree(roleId) {
				try {
					const menuIds = this.getCheckedIds(this.tree).toString()
					await u_setMenuTree({
						roleId,
						menuIds
					})
				} catch (e) {
					console.error('权限保存失败：', e)
				}
			},

			// ========== 新增 / 编辑 / 删除 ==========

			validateForm() {
				if (!this.params.name) {
					uni.showToast({
						title: this.tips.EnterRoleName[this.lang],
						icon: 'none'
					})
					return false
				}
				return true
			},

			async handleSubmit() {
				if (!this.validateForm()) return
				try {
					const res = await u_roleapiaddOrUpdate({
						...this.params,
						id: this.id
					})
					if (!res || res.code !== 1000) return

					await this.handleSetMenuTree(res.content?.id || this.id)

					this.c_activeTab = 1
					this.params = {}
					this.id = ''
					this.btnState = this.tips.Add[this.lang]
					this.g_page = 1
					this.g_items = []
					this.initList()
				} catch (e) {
					console.error('角色提交失败：', e)
				}
			},

			handleEdit(item) {
				this.btnState = this.tips.Edit[this.lang]
				this.id = item.id
				this.params = {
					name: item.name,
					bak: item.bak
				}
				this.c_activeTab = 2
				this.inittMenuTree()
			},

			handleSwitchTab(flag) {
				this.c_activeTab = flag
				if (flag === 1) {
					this.btnState = this.tips.Add[this.lang]
					this.params = {}
					this.id = ''
				} else {
					this.btnState = this.id ? this.tips.Edit[this.lang] : this.tips.Add[this.lang]
					this.inittMenuTree()
				}
			},

			async handleDelete(id) {
				uni.showModal({
					title: this.tips.Confirm[this.lang],
					content: this.tips.Role[this.lang],
					showCancel: true,
					cancelText: this.tips.Cancel[this.lang],
					confirmText: this.tips.Confirm[this.lang],
					success: async (res) => {
						if (!res.confirm) return
						try {
							const ret = await u_roleapidel({ id })
							if (!ret || ret.code !== 1000) return
							this.g_page = 1
							this.g_items = []
							this.initList()
						} catch (e) {
							console.error('角色删除失败：', e)
						}
					}
				})
			},

			// ========== 菜单数据转换（兼容多种后端结构）==========

			convertMenuData(originalData) {
				const raw = this.extractMenuList(originalData)
				const flat = []
				const nestedRoots = []

				raw.forEach(item => {
					if (!item || this.isDeleted(item)) return
					flat.push(item)
					if (Array.isArray(item.children) && item.children.length) {
						nestedRoots.push(item)
					}
				})

				let children = []

				// 情况 A：后端已返回嵌套树，直接用
				if (nestedRoots.length) {
					children = nestedRoots.map(item => this.convertNode(item, 0))
				} else {
					// 情况 B：扁平列表 + 父节点字段，按父子关系组装
					children = this.buildFromFlat(flat)
				}

				const root = {
					id: ROOT_ID,
					name: this.tips.All[this.lang],
					checked: false,
					indeterminate: false,
					isExpanded: true,
					children: children
				}

				this.refreshParentStates([root])
				return [root]
			},

			// content 可能是数组，也可能包一层 { children: [] }
			extractMenuList(content) {
				if (Array.isArray(content)) return content
				if (content && Array.isArray(content.children)) return content.children
				if (content && Array.isArray(content.list)) return content.list
				return []
			},

			// 只有明确等于 1 / true 才算删除，字段缺失视为未删除
			isDeleted(item) {
				const keys = ['isdelete', 'isDelete', 'deleted', 'isDeleted']
				for (const key of keys) {
					if (item[key] === undefined || item[key] === null) continue
					return Number(item[key]) === 1 || item[key] === true
				}
				return false
			},

			readParentId(item) {
				const keys = ['parentid', 'parentId', 'parent_id', 'pid', 'parent']
				for (const key of keys) {
					const val = item[key]
					if (val === undefined || val === null || val === '') continue
					if (val === -1 || val === '-1' || val === 0 || val === '0' || val === 'null') return null
					return String(val)
				}
				return null
			},

			// 递归嵌套结构 → 标准节点
			convertNode(node, depth) {
				const res = {
					id: node.id,
					name: node.multiName,
					namezhCn: node.namezhCn,
					nameenUs: node.nameenUs,
					checked: !!node.checked,
					indeterminate: false,
					// 前两级默认展开，深层默认收起，避免长列表一次全铺开
					isExpanded: depth < 2,
					children: []
				}
				if (node.children && node.children.length) {
					node.children.forEach(child => {
						if (!child || this.isDeleted(child)) return
						res.children.push(this.convertNode(child, depth + 1))
					})
				}
				res.isExpanded = depth < 2 && res.children.length > 0
				return res
			},

			// 扁平列表 → 树
			buildFromFlat(list) {
				const map = {}
				const roots = []

				list.forEach(item => {
					map[String(item.id)] = {
						id: item.id,
						name: item.name,
						namezhCn: item.namezhCn,
						nameenUs: item.nameenUs,
						checked: !!item.checked,
						indeterminate: false,
						isExpanded: true,
						children: [],
						__parent: this.readParentId(item)
					}
				})

				Object.keys(map).forEach(key => {
					const node = map[key]
					const parentId = node.__parent
					if (parentId && map[parentId] && parentId !== key) {
						map[parentId].children.push(node)
					} else {
						roots.push(node)
					}
				})

				// 清理临时字段 + 设置展开层级
				const clean = (node, depth) => {
					delete node.__parent
					node.isExpanded = depth < 2 && node.children.length > 0
					node.children.forEach(child => clean(child, depth + 1))
					return node
				}
				return roots.map(node => clean(node, 0))
			},

			// ========== 获取权限树 ==========

			async inittMenuTree() {
				try {
					const res = await u_getMenuTree({
						roleId: this.id || ''
					})
					if (!res || res.code !== 1000) {
						this.tree = []
						return
					}
					this.tree = this.convertMenuData(res.content)
				} catch (e) {
					console.error('权限树加载失败：', e)
					this.tree = []
				}
			}
		}
	}
</script>

<style scoped>
	.page {
		min-height: 100vh;
		padding: 12rpx;
		box-sizing: border-box;
		background-color: #EFF1FC;
		display: flex;
		flex-direction: column;
	}

	.card {
		flex: 1;
		min-height: 0;
		background: #ffffff;
		border-radius: 20rpx;
		box-shadow: 0 8rpx 24rpx rgba(28, 63, 128, 0.08);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	/* ---------- 分段 TAB ---------- */
	.seg {
		position: relative;
		display: flex;
		margin: 20rpx;
		padding: 6rpx;
		height: 72rpx;
		box-sizing: border-box;
		background: #f2f4f9;
		border-radius: 16rpx;
		flex-shrink: 0;
	}

	.seg-thumb {
		position: absolute;
		top: 6rpx;
		left: 6rpx;
		width: calc(50% - 6rpx);
		height: calc(100% - 12rpx);
		background: #ffffff;
		border-radius: 12rpx;
		box-shadow: 0 4rpx 10rpx rgba(28, 63, 128, 0.10);
		transition: transform 0.25s ease;
	}

	.seg-thumb-right {
		transform: translateX(100%);
	}

	.seg-item {
		position: relative;
		z-index: 1;
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 28rpx;
		color: #6b7280;
		font-weight: 500;
	}

	.seg-item.seg-active {
		color: #1677ff;
		font-weight: 600;
	}

	/* ---------- 滚动区 ---------- */
	.scroll {
		flex: 1;
		height: 0;
		box-sizing: border-box;
	}

	/* ---------- 角色列表 ---------- */
	.role-card {
		display: flex;
		align-items: center;
		margin: 0 20rpx 16rpx;
		padding: 24rpx 20rpx;
		background: #fafbff;
		border: 2rpx solid #edf1fa;
		border-radius: 16rpx;
	}

	.role-badge {
		width: 72rpx;
		height: 72rpx;
		border-radius: 16rpx;
		background: linear-gradient(135deg, #e8f0ff, #d5e4ff);
		color: #1677ff;
		font-size: 32rpx;
		font-weight: 600;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.role-main {
		flex: 1;
		min-width: 0;
		margin: 0 16rpx;
		display: flex;
		flex-direction: column;
	}

	.role-name {
		font-size: 30rpx;
		font-weight: 600;
		color: #1f2937;
		margin-bottom: 6rpx;
	}

	.role-remark {
		display: flex;
		font-size: 24rpx;
		color: #9099ab;
		line-height: 1.4;
	}

	.remark-label {
		flex-shrink: 0;
	}

	.remark-value {
		flex: 1;
		word-break: break-all;
	}

	.role-actions {
		display: flex;
		align-items: center;
		flex-shrink: 0;
	}

	.icon-btn {
		width: 64rpx;
		height: 64rpx;
		margin-left: 8rpx;
		border-radius: 12rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #ffffff;
		border: 2rpx solid #edf1fa;
	}

	.icon-btn-hover {
		background: #f0f4fc;
	}

	.icon-img {
		width: 32rpx;
		height: 32rpx;
	}

	/* ---------- 空状态 ---------- */
	.empty {
		padding: 120rpx 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.empty-icon {
		font-size: 64rpx;
		margin-bottom: 16rpx;
		opacity: 0.5;
	}

	.empty-text {
		font-size: 26rpx;
		color: #9099ab;
	}

	/* ---------- 表单区块 ---------- */
	.section {
		margin: 0 20rpx 20rpx;
		padding: 24rpx;
		background: #ffffff;
		border: 2rpx solid #edf1fa;
		border-radius: 16rpx;
	}

	.section-title {
		display: flex;
		align-items: center;
		font-size: 28rpx;
		font-weight: 600;
		color: #1f2937;
		margin-bottom: 8rpx;
	}

	.title-bar {
		width: 6rpx;
		height: 28rpx;
		margin-right: 12rpx;
		border-radius: 6rpx;
		background: #1677ff;
	}

	.field {
		display: flex;
		align-items: center;
		min-height: 92rpx;
		border-bottom: 2rpx solid #f2f4f9;
	}

	.field-last {
		border-bottom: none;
	}

	.field-label {
		width: 180rpx;
		flex-shrink: 0;
		font-size: 26rpx;
		color: #4b5563;
	}

	.req {
		color: #e5484d;
		margin-left: 4rpx;
	}

	.field-input {
		flex: 1;
		font-size: 28rpx;
		color: #1f2937;
		text-align: right;
	}

	.ph {
		color: #b6bcc8;
		font-size: 26rpx;
	}

	/* ---------- 权限区 ---------- */
	.perm-section {
		padding-bottom: 8rpx;
	}

	.section-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 8rpx;
	}

	.count-pill {
		display: flex;
		align-items: baseline;
		padding: 6rpx 18rpx;
		background: #f2f7ff;
		border-radius: 20rpx;
	}

	.count-num {
		font-size: 26rpx;
		font-weight: 600;
		color: #1677ff;
	}

	.count-split {
		font-size: 22rpx;
		color: #9099ab;
	}

	/* ---------- 树 ---------- */
	.tree {
		margin-top: 8rpx;
		border-radius: 12rpx;
		overflow: hidden;
	}

	.tree-row {
		position: relative;
		display: flex;
		align-items: center;
		min-height: 84rpx;
		padding-right: 8rpx;
		box-sizing: border-box;
		border-bottom: 2rpx solid #f6f8fc;
	}

	.row-root {
		background: #f7faff;
		border-bottom: 2rpx solid #e9effa;
	}

	.row-root .node-name {
		font-weight: 600;
		color: #1f2937;
	}

	.guide {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2rpx;
		background: #eef2f9;
	}

	.indent {
		flex-shrink: 0;
	}

	.arrow-hit {
		width: 48rpx;
		height: 84rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.arrow {
		font-size: 30rpx;
		color: #9099ab;
		line-height: 1;
		transition: transform 0.2s ease;
		transform: rotate(0deg);
	}

	.arrow-open {
		transform: rotate(90deg);
		color: #1677ff;
	}

	.box {
		width: 40rpx;
		height: 40rpx;
		flex-shrink: 0;
		margin-right: 16rpx;
		border: 2rpx solid #d3dae6;
		border-radius: 10rpx;
		background: #ffffff;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.box-checked {
		background: #1677ff;
		border-color: #1677ff;
	}

	.box-half {
		border-color: #1677ff;
		background: #f2f7ff;
	}

	.tick {
		font-size: 26rpx;
		color: #ffffff;
		line-height: 1;
	}

	.half-line {
		width: 20rpx;
		height: 4rpx;
		border-radius: 4rpx;
		background: #1677ff;
	}

	.node-name {
		flex: 1;
		min-width: 0;
		font-size: 27rpx;
		color: #374151;
		line-height: 1.5;
		word-break: break-all;
	}

	.node-badge {
		flex-shrink: 0;
		margin-left: 12rpx;
		padding: 2rpx 12rpx;
		font-size: 20rpx;
		color: #9099ab;
		background: #f2f4f9;
		border-radius: 10rpx;
	}

	.tree-empty {
		padding: 80rpx 0;
		text-align: center;
		font-size: 26rpx;
		color: #9099ab;
	}

	.scroll-bottom-gap {
		height: 24rpx;
	}

	/* ---------- 底部按钮 ---------- */
	.footer {
		padding: 16rpx 20rpx;
		padding-bottom: calc(16rpx + constant(safe-area-inset-bottom));
		padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
		background: #ffffff;
		border-top: 2rpx solid #f2f4f9;
		flex-shrink: 0;
	}

	.submit-btn {
		height: 88rpx;
		line-height: 88rpx;
		text-align: center;
		font-size: 30rpx;
		font-weight: 600;
		color: #ffffff;
		border-radius: 44rpx;
		background: linear-gradient(90deg, #1576dc, #1b64b1);
		box-shadow: 0 8rpx 20rpx rgba(21, 118, 220, 0.24);
	}

	.submit-hover {
		opacity: 0.9;
	}

	.submit-disabled {
		background: #c8d2e0;
		box-shadow: none;
		color: #ffffff;
	}
</style>
