<template>
	<!-- 页面根容器 -->
	<view class="device-check-page">
		<view class="content-wrapper">
			<view class="main-content-card">

				<!-- ===== 设备绑定 ===== -->
				<view class="device-bind-section">
					<view class="form-item">
						<text class="form-label">{{tips.DeviceSN[lang]}}：</text>
						<input v-model="checkForm.idc" class="form-input" :placeholder="tips.PleaseEnterSN[lang]" />
					</view>
					<view class="form-item">
						<text class="form-label">{{tips.CodeLabel[lang]}}：</text>
						<input v-model="checkForm.code" class="form-input" :placeholder="tips.PleaseEnterCode[lang]" />
					</view>
					<button class="bind-device-btn" :disabled="!checkForm.idc || !checkForm.code || isDeviceBound"
						@tap="handleDeviceBind">{{tips.StartCheck[lang]}}</button>
				</view>

				<view class="section-divider"></view>

				<!-- ===== 图片上传 ===== -->
				<view class="image-upload-section">
					<view class="upload-title">{{tips.UploadScenePhotos[lang]}}</view>
					<view class="upload-tip">{{tips.UploadTipK7[lang]}}</view>

					<!-- 分类上传区（7个独立分组，一一对应后端7个字段） -->
					<view class="category-upload-wrapper">
						<!-- 1. 车辆名牌 -->
						<view class="upload-item">
							<view class="upload-label">{{tips.VehicleNamePlateReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/vehicle_nameplate.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/vehicle_nameplate.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.namePlate" :key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="namePlate"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="namePlate" data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>

						<!-- 2. 钥匙焊接图 -->
						<view class="upload-item">
							<view class="upload-label">{{tips.KeyWeldingReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/key_welding_diagram.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/key_welding_diagram.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.acc" :key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="acc"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="acc" data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>

						<!-- 3. 风控线束图 -->
						<view class="upload-item">
							<view class="upload-label">{{tips.RiskWiringReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/risk_control_wiring.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/risk_control_wiring.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.constant" :key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="constant"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="constant" data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>

						<!-- 4. 回避器图 -->
						<view class="upload-item">
							<view class="upload-label">{{tips.AvoiderReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/avoider_diagram.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/avoider_diagram.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.ground" :key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="ground"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="ground" data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>

						<!-- 5. ACC接线图 独立分组 accWiring -->
						<view class="upload-item">
							<view class="upload-label">{{tips.AccWiringReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/acc_wiring_diagram.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/acc_wiring_diagram.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.accWiring" :key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="accWiring"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="accWiring" data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>

						<!-- 6. 常火接线图 独立分组 constantPower -->
						<view class="upload-item">
							<view class="upload-label">{{tips.ConstantPowerReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/constant_power_wiring.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/constant_power_wiring.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.constantPower"
									:key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="constantPower"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="constantPower"
									data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>

						<!-- 7. 应急感应区域图 独立分组 emergencyArea -->
						<view class="upload-item">
							<view class="upload-label">{{tips.EmergencyReq[lang]}}</view>
							<view class="image-list">
								<view class="image-item demo-image-item" @tap="previewDemoImg"
									data-src="https://k1sw.wiselink.net.cn/img/app2.0/k7/emergency_sensing_area.png">
									<image src="https://k1sw.wiselink.net.cn/img/app2.0/k7/emergency_sensing_area.png"
										class="preview-image"></image>
									<view class="demo-badge">{{tips.SampleBadge[lang]}}</view>
								</view>
								<view class="image-item" v-for="(item, index) in imageGroups.emergencyArea"
									:key="index">
									<image :src="item" class="preview-image" @tap="previewUploadImg" :data-url="item">
									</image>
									<view class="delete-btn" @tap.stop="deleteImage" data-group="emergencyArea"
										:data-index="index">×</view>
								</view>
								<view class="add-image-btn" @tap="chooseGroupImage" data-group="emergencyArea"
									data-max="9">
									<text class="add-icon">+</text>
								</view>
							</view>
						</view>
					</view>

					<button class="confirm-upload-btn"
						:disabled="!isDeviceBound || !allRequiredImgReady || isImageUploaded || isUploading"
						@tap="handleBatchUploadImages">{{tips.ConfirmUploadPhotos[lang]}}</button>
				</view>

				<view class="section-divider"></view>

				<!-- ===== 检测通道 ===== -->
				<view class="channel-card">
					<view class="channel-head">
						<text class="channel-label">{{tips.TestChannel[lang]}}</text>
						<text :class="['channel-state', bleStateClass]">{{bleStateText}}</text>
					</view>
					<view class="channel-switch">
						<view :class="['channel-item', channel === 'network' ? 'channel-item--active' : '']"
							@tap="setChannel" data-channel="network">
							<text class="channel-item__text">{{tips.ChannelNetwork[lang]}}</text>
						</view>
						<view :class="['channel-item', channel === 'bluetooth' ? 'channel-item--active' : '']"
							@tap="setChannel" data-channel="bluetooth">
							<text class="channel-item__text">{{tips.ChannelBluetooth[lang]}}</text>
						</view>
					</view>
					<view class="channel-foot" v-if="channel === 'bluetooth'">
						<text class="channel-hint">{{tips.BleHint[lang]}}</text>
						<text class="channel-hint channel-hint--sub">{{tips.BleOnceHint[lang]}}</text>
					</view>
					<!-- APN 配置（仅蓝牙通道，设备 debugType 0x05） -->
					<view class="apn-panel" v-if="channel === 'bluetooth'">
						<view class="apn-row click-effect" @tap="toggleApn">
							<text class="apn-label">{{tips.ApnConfigLabel[lang]}}</text>
							<text :class="['apn-arrow', apnPanel ? 'apn-arrow--up' : '']">›</text>
						</view>
						<view class="apn-body" v-if="apnPanel">
							<view class="apn-field">
								<text class="apn-field__label">{{tips.ApnFieldApn[lang]}}</text>
								<input class="apn-field__input" v-model="apnForm.apn" maxlength="30"
									:placeholder="tips.ApnFieldApn[lang]" placeholder-class="apn-ph" />
							</view>
							<view class="apn-field">
								<text class="apn-field__label">{{tips.ApnFieldUser[lang]}}</text>
								<input class="apn-field__input" v-model="apnForm.user" maxlength="20"
									:placeholder="tips.ApnFieldUser[lang]" placeholder-class="apn-ph" />
							</view>
							<view class="apn-field">
								<text class="apn-field__label">{{tips.ApnFieldPwd[lang]}}</text>
								<input class="apn-field__input" v-model="apnForm.pass" maxlength="20"
									:placeholder="tips.ApnFieldPwd[lang]" placeholder-class="apn-ph" />
							</view>
							<view class="apn-actions">
								<view class="channel-btn channel-btn--ghost click-effect" @tap="toggleApn">
									<text class="channel-btn__text channel-btn__text--ghost">{{tips.Cancel[lang]}}</text>
								</view>
								<view class="channel-btn click-effect" @tap="handleSetApn">
									<text class="channel-btn__text">{{tips.Save[lang]}}</text>
								</view>
							</view>
						</view>
					</view>
				</view>

				<!-- ===== 网络检测 ===== -->
				<view class="network-check-section">
					<view class="section-title"><text
							:class="['title-text', isNetworkTestFinished ? 'finished' : '']">{{testSectionTitle}}</text></view>
					<view class="network-test-container"
						:style="{pointerEvents: isNetworkTestFinished ? 'none' : 'auto'}">
						<view class="test-header"><text>{{tips.NetworkModeActions[lang]}}</text><text class="finish-tip"
								v-if="isNetworkTestFinished">✅ {{tips.CompletedBadge[lang]}}</text></view>
						<view class="test-btn-group">
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="lock">
								<text>{{tips.UnlockCmd[lang]}}</text>
								<text :class="['test-status', networkTestStatus.lockStatus]">
									<text v-if="networkTestStatus.lockStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="networkTestStatus.lockStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="networkTestStatus.lockStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="unlock">
								<text>{{tips.LockCmd[lang]}}</text>
								<text :class="['test-status', networkTestStatus.unlockStatus]">
									<text v-if="networkTestStatus.unlockStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="networkTestStatus.unlockStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="networkTestStatus.unlockStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="findCar">
								<text>{{tips.FindCarCmd[lang]}}</text>
								<text :class="['test-status', networkTestStatus.findCarStatus]">
									<text v-if="networkTestStatus.findCarStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="networkTestStatus.findCarStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="networkTestStatus.findCarStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="risk">
								<text>{{tips.RiskBlockCmd[lang]}}</text>
								<text :class="['test-status', networkTestStatus.riskStatus]">
									<text v-if="networkTestStatus.riskStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="networkTestStatus.riskStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="networkTestStatus.riskStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="cancelRisk">
								<text>{{tips.CancelBlockCmd[lang]}}</text>
								<text :class="['test-status', networkTestStatus.cancelRiskStatus]">
									<text v-if="networkTestStatus.cancelRiskStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="networkTestStatus.cancelRiskStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="networkTestStatus.cancelRiskStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- ===== 日志 ===== -->
		<view class="test-log-section">
			<view class="log-title">{{tips.TestLog[lang]}}</view>
			<scroll-view scroll-y class="log-content-container" id="logScroll">
				<view class="log-item" v-for="(item, index) in testLogList" :key="index">{{item}}</view>
			</scroll-view>
		</view>

		<!-- ===== 底部提交 ===== -->
		<view class="fixed-submit-bar">
			<button class="submit-check-btn" :disabled="!canSubmitFinalCheck"
				@tap="handleSubmitFinalCheck">{{tips.SubmitCheck[lang]}}</button>
		</view>
	</view>
</template>

<script>
	import {
		u_operation
	} from '@/api/index'
	import {
		tips
	} from '@/utils/langtips.js'
	import { titles } from '@/utils/langtitle.js'
	import { getLang } from '@/utils/lang.js'
	import ble from '@/utils/ble/ble-manager.js'
	import { setHttpDebug } from '@/utils/request/http'
	// const { byGet, byPost } = require('../../../utils/request/http')

	const MAX_LOG_COUNT = 50;

	/**
	 * 检测动作 → 蓝牙指令
	 * key 与网络通道的 operationType 对齐（lock=3 开锁 / unlock=1 锁车 / findCar=5 / risk=8 / cancelRisk=6），
	 * 这样两条通道共用同一套测试状态与提交判定。
	 */
	const BLE_ACTION_MAP = {
		lock: {
			command: 3,
			sendType: ble.SEND_TYPE.OPEN_DOOR_POWER
		}, // 开锁：B510 开门+上电
		unlock: {
			command: 1,
			sendType: ble.SEND_TYPE.CLOSE_DOOR
		}, // 锁车：B501 锁门（注意管理端用断 3.3 口径，Ride 现网是 B500）
		findCar: {
			command: 5,
			sendType: ble.SEND_TYPE.LOOK_FOR_CAR
		}, // 找车：B400 鸣笛
		risk: {
			command: 8,
			sendType: ble.SEND_TYPE.CATCHCAR
		}, // 拦截：B100 断电
		cancelRisk: {
			command: 6,
			sendType: ble.SEND_TYPE.RELEASECAR
		} // 解除拦截：B101 上电
	};

	export default {
		data() {
			return {
				tips: tips,
				lang: 'enUs',
				checkForm: {
					idc: '',
					code: ''
				},
				isDeviceBound: false,
				deviceInfo: {
					sn: '',
					code: ''
				},
				imageGroups: {
					namePlate: [],
					acc: [],
					constant: [],
					ground: [],
					accWiring: [],
					constantPower: [],
					emergencyArea: []
				},
				allRequiredImgReady: false,
				isImageUploaded: false,
				isUploading: false,
				networkTestStatus: {
					lockStatus: '',
					unlockStatus: '',
					findCarStatus: '',
					riskStatus: '',
					cancelRiskStatus: ''
				},
				testLogList: [],
				isNetworkTestFinished: false,
				canSubmitFinalCheck: false,
				c_k1sw_link: 'https://k1sw.wiselink.net.cn/',
				isShowDemo: false,
				isSubmitting: false,
				// 检测通道：network 走后台接口，bluetooth 走手机直连设备
				channel: 'network',
				bleState: 'idle',
				// APN 配置（debugType 0x05）
				apnPanel: false,
				apnSaving: false,
				apnForm: {
					apn: '',
					user: '',
					pass: ''
				}
			}
		},
		computed: {
			bleStateText() {
				const map = {
					idle: tips.BleStateIdle,
					scanning: tips.BleStateScanning,
					connecting: tips.BleStateConnecting,
					connected: tips.BleStateConnected,
					busy: tips.BleStateBusy
				}
				const dict = map[this.bleState] || tips.BleStateIdle
				return dict[this.lang] || dict.enUs
			},
			bleStateClass() {
				return 'channel-state--' + this.bleState
			},
			testSectionTitle() {
				const dict = this.channel === 'bluetooth' ? tips.BluetoothModeCheck : tips.NetworkModeCheck
				return dict[this.lang] || dict.enUs
			}
		},
		onShow() {
			this.lang = getLang()
			uni.setNavigationBarTitle({
				title: titles['userCenter/K7'][this.lang]
			})
			ble.setStateListener(state => {
				console.log('[K7] 蓝牙状态变化', state)
				this.bleState = state
			})
			// 设备帧级日志（tx/rx 十六进制）直接打到控制台
			ble.setLogListener(line => console.log('[BLE] ' + line))
			ble.setLogEnabled(true)
			console.log('[K7] onShow', {
				lang: this.lang,
				channel: this.channel,
				isDeviceBound: this.isDeviceBound,
				idc: this.checkForm.idc
			})
			// 本页调试期打开请求日志（含 URL / 入参 / statusCode / 响应体），离开页面自动关闭
			setHttpDebug(true)
		},
		onUnload() {
			console.log('[K7] onUnload：释放蓝牙连接、关闭日志开关')
			ble.setStateListener(null)
			ble.setLogListener(null)
			ble.setLogEnabled(false)
			ble.release()
			setHttpDebug(false)
		},
		methods: {
			toggleDemo() {
				console.log('[K7] 点击 示例图 开关', { isShowDemo: this.isShowDemo })
				this.isShowDemo = !this.isShowDemo
			},
			previewDemoImg(e) {
				console.log('[K7] 点击 预览示例图')
				const src = e.currentTarget.dataset.src;
				uni.previewImage({
					urls: [src]
				})
			},
			previewUploadImg(e) {
				console.log('[K7] 点击 预览已上传图')
				const url = e.currentTarget.dataset.url;
				uni.previewImage({
					urls: [url],
					current: url
				})
			},
			deleteImage(e) {
				console.log('[K7] 点击 删除图片', e.currentTarget.dataset)
				const {
					group,
					index
				} = e.currentTarget.dataset;
				const currentList = this.imageGroups[group];
				const newList = currentList.filter((_, i) => i !== index);
				this.$set(this.imageGroups, group, newList)
				this.$nextTick(() => {
					this.updateImgReadyState();
					if (this.isImageUploaded) {
						this.isImageUploaded = false;
					}
					this.checkCanSubmit();
				})
			},
			updateImgReadyState() {
				console.log('[K7] 重算必传图片是否齐全')
				const {
					imageGroups
				} = this;
				const ready = imageGroups.namePlate.length > 0 &&
					imageGroups.acc.length > 0 &&
					imageGroups.constant.length > 0 &&
					imageGroups.ground.length > 0 &&
					imageGroups.accWiring.length > 0 &&
					imageGroups.constantPower.length > 0 &&
					imageGroups.emergencyArea.length > 0;
				this.allRequiredImgReady = ready
					console.log('[K7] 必传图片状态', { ready, groups: Object.keys(this.imageGroups).map(k => k + ':' + this.imageGroups[k].length) })
			},
			chooseGroupImage(e) {
				console.log('[K7] 点击 选择图片', e.currentTarget.dataset)
				const {
					group,
					max
				} = e.currentTarget.dataset;
				const current = this.imageGroups[group];
				const remain = max - current.length;
				if (remain <= 0) {
					uni.showToast({
						title: this.tips.MaxImagesPerCategory[this.lang].replace('{n}', max),
						icon: 'none'
					})
					return;
				}
				uni.chooseImage({
					count: remain,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: (res) => {
						const newList = [...current, ...res.tempFilePaths];
						this.$set(this.imageGroups, group, newList)
						this.$nextTick(() => {
							this.updateImgReadyState();
							if (this.isImageUploaded) {
								this.isImageUploaded = false;
							}
						})
					}
				})
			},
			async handleBatchUploadImages() {
				console.log('[K7] 点击 批量上传图片', { sn: this.deviceInfo && this.deviceInfo.sn })
				const {
					imageGroups,
					deviceInfo
				} = this;
				if (!this.checkAllRequiredImages()) {
					uni.showToast({
						title: this.tips.SevenPhotosEachRequired[this.lang],
						icon: 'none'
					});
					return;
				}
				if (!deviceInfo?.sn) {
					uni.showToast({
						title: this.tips.DeviceInfoAbnormalRebind[this.lang],
						icon: 'none'
					});
					return;
				}

				this.isUploading = true;
				uni.showLoading({
					title: this.tips.StartingUploadImages[this.lang]
				});

				try {
					const groups = [
						'namePlate',
						'acc',
						'constant',
						'ground',
						'accWiring',
						'constantPower',
						'emergencyArea'
					];

					for (const groupKey of groups) {
						const imgList = this.imageGroups[groupKey];
						if (!imgList || imgList.length === 0) continue;
						for (const filePath of imgList) {
							uni.showLoading({
								title: this.tips.UploadingImages[this.lang]
							});
							await this.uploadSingleImage(filePath, groupKey);
						}
					}

					this.isImageUploaded = true
					this.$nextTick(() => {
						this.updateImgReadyState();
						this.checkCanSubmit();
					})
					this.appendTestLog('✅ ' + this.tips.AllImagesUploaded[this.lang]);
					uni.showToast({
						title: this.tips.UploadSuccess[this.lang],
						icon: 'none'
					});
				} catch (error) {
					this.appendTestLog('❌ ' + this.tips.ImageUploadFailedPrefix[this.lang] + error);
					uni.showToast({
						title: this.tips.UploadFailedRetry[this.lang],
						icon: 'none'
					});
				} finally {
					uni.hideLoading();
					this.isUploading = false;
				}
			},
			uploadSingleImage(filePath, groupKey) {
				return new Promise((resolve, reject) => {
					const userInfo = uni.getStorageSync('userKey') || {};
					const token = userInfo.token || '';

					const groupNameMap = {
						namePlate: 'vehicle_nameplate',
						acc: 'key_welding_diagram',
						constant: 'risk_control_wiring',
						ground: 'avoider_diagram',
						accWiring: 'acc_wiring_diagram',
						constantPower: 'constant_power_wiring',
						emergencyArea: 'emergency_sensing_area'
					};

					const fieldName = groupNameMap[groupKey];
					if (!fieldName) {
						reject(this.tips.GroupAbnormal[this.lang]);
						return;
					}

					uni.uploadFile({
						url: 'https://k1sw.wiselink.net.cn/k7Api/uploadInstallImg',
						filePath: filePath,
						name: fieldName,
						header: {
							token
						},
						formData: {
							sn: this.deviceInfo.sn
						},
						success: (uploadRes) => {
							try {
								const data = JSON.parse(uploadRes.data);
								console.log('[K7] 上传单张返回', { groupKey, code: data.code, msg: data.msg })
							if (data.code === 1000) resolve();
								else reject(data.msg || this.tips.UploadFailedRetry[this.lang]);
							} catch (e) {
								reject(this.tips.ParseException[this.lang]);
							}
						},
						fail: () => reject(this.tips.NetworkException[this.lang])
					});
				});
			},
			checkAllRequiredImages() {
				console.log('[K7] 检查必传图片', { allRequiredImgReady: this.allRequiredImgReady })
				return this.allRequiredImgReady;
			},
			checkCanSubmit() {
				console.log('[K7] 重算提交可用性')
				const {
					networkTestStatus,
					isDeviceBound,
					isImageUploaded
				} = this;
				const {
					lockStatus,
					unlockStatus,
					findCarStatus,
					riskStatus,
					cancelRiskStatus
				} = networkTestStatus;
				const allTestFinish = lockStatus === 'success' && unlockStatus === 'success' &&
					findCarStatus === 'success' && riskStatus === 'success' &&
					cancelRiskStatus === 'success';
				this.isNetworkTestFinished = allTestFinish
				const canSubmit = isDeviceBound && isImageUploaded && allTestFinish;
				this.canSubmitFinalCheck = canSubmit
					console.log('[K7] 提交可用性', { canSubmit, isDeviceBound: this.isDeviceBound, isImageUploaded: this.isImageUploaded, allTestFinish })
				if (allTestFinish) {
					this.appendTestLog('🎉 ' + this.tips.AllTestsComplete[this.lang]);
				}
			},
			validateBeforeOperate() {
				console.log('[K7] 前置校验开始')
				const {
					checkForm,
					isDeviceBound
				} = this;
				if (!checkForm.idc || !checkForm.code) {
					uni.showToast({
						title: this.tips.PleaseInputIdcAndCode[this.lang],
						icon: 'none'
					});
					return false;
				}
				if (!isDeviceBound) {
					uni.showToast({
						title: this.tips.PleaseBindDeviceFirst[this.lang],
						icon: 'none'
					});
					return false;
				}
				// 暂时放开「必须先传照片才能检测」的限制（现场常需先验功能再拍照）
				// 需要恢复时把下面这段的注释去掉即可
				// if (!this.isImageUploaded) {
				// 	uni.showToast({
				// 		title: this.tips.PleaseUploadScenePhotos[this.lang],
				// 		icon: 'none'
				// 	});
				// 	return false;
				// }
				return true;
			},
			async handleDeviceBind() {
				console.log('[K7] 点击 绑定设备', { idc: this.checkForm.idc, code: this.checkForm.code })
				const CHECK_URL = 'https://k1sw.wiselink.net.cn/k7Api/isIdcCheck';
				const BIND_URL = 'https://k1sw.wiselink.net.cn/k7Api/getBluetoothKey';

				const {
					isSubmitting,
					checkForm
				} = this;
				if (isSubmitting) return;
				this.isSubmitting = true;

				try {
					const userInfo = uni.getStorageSync('userKey') || {};
					console.log(userInfo,'0000')
					const token = userInfo.token || '';
					const {
						idc,
						code
					} = checkForm || {};

					if (!idc || !code) {
						uni.showToast({
							title: this.tips.PleaseInputIdcAndCode[this.lang],
							icon: 'none'
						});
						return;
					}

					const checkRes = await new Promise((resolve, reject) => {
						uni.request({
							url: CHECK_URL,
							method: 'GET',
							data: {
								idc
							},
							header: {
								token
							},
							success: res => resolve(res),
							fail: err => reject(err)
						});
					});

					console.log('[K7] idc 校验返回', checkRes && checkRes.data)
					if (checkRes?.data?.code === 1000) {
						uni.showModal({
							title: this.tips.ResultTitle[this.lang],
							content: checkRes?.data?.msg || this.tips.CheckAbortMsg[this.lang],
							showCancel: false
						});
						return;
					}

					uni.showLoading({
						title: this.tips.BindDeviceProcessing[this.lang],
						mask: true
					});

					const bindResult = await new Promise((resolve, reject) => {
						console.log('[K7] 准备请求蓝牙密钥接口 getBluetoothKey')
						uni.request({
							url: BIND_URL,
							method: 'GET',
							data: {
								sn: idc,
								code
							},
							header: {
								token
							},
							success: res => resolve(res.data),
							fail: err => reject(err)
						});
					});

					console.log('[K7] 蓝牙密钥返回', bindResult)
					if (bindResult.code === 1000) {
						this.isDeviceBound = true
						this.deviceInfo = bindResult.content || {}
							console.log('[K7] 绑定成功 deviceInfo', this.deviceInfo, { blueKey: !!(this.deviceInfo && (this.deviceInfo.blueKey || this.deviceInfo.bluePwd || this.deviceInfo.pwd || this.deviceInfo.key || this.deviceInfo.bluetoothKey)) })
						this.$nextTick(() => {
							this.updateImgReadyState();
							this.checkCanSubmit();
						})
						this.appendTestLog('✅ ' + this.tips.DeviceBoundSuccessLog[this.lang]);
						uni.showModal({
							title: this.tips.ResultTitle[this.lang],
							content: bindResult?.msg,
							showCancel: false
						});
					} else {
						uni.showModal({
							title: this.tips.ResultTitle[this.lang],
							content: bindResult.msg || this.tips.BindDeviceFailed[this.lang],
							showCancel: false
						});
					}
				} catch (error) {
					console.error('设备绑定全流程异常：', error);
					uni.showModal({
						title: this.tips.ResultTitle[this.lang],
						content: this.tips.BindRequestError[this.lang],
						showCancel: false
					});
				} finally {
					uni.hideLoading();
					this.isSubmitting = false;
				}
			},
			/* ================= 蓝牙通道 ================= */

			// 切换检测通道
			setChannel(e) {
				console.log('[K7] 点击 切换检测通道', e.currentTarget.dataset)
				const channel = e.currentTarget.dataset.channel;
				if (!channel || channel === this.channel) return;
				this.channel = channel;
				console.log('[K7] 通道已切换为', this.channel)
				if (channel === 'network') {
					ble.release();
					this.bleState = 'idle';
				}
			},

			// 蓝牙广播名：优先后端返回的 idc（如 19 + sn），没有才按 Ride 的规则用 19 前缀补
			getBleIdc() {
				const d = this.deviceInfo || {};
				if (d.idc) return String(d.idc);
				const base = String(this.checkForm.idc || d.sn || '');
				if (!base) return '';
				// 已经带 19 前缀的不重复拼
				if (/^19\d{9,}$/.test(base)) return base;
				return '19' + base;
			},

			// 控制密文：绑定接口下发的 blueKey，兼容几种历史字段名
			getBleCipher() {
				const d = this.deviceInfo || {};
				const fields = ['blueKey', 'bluePwd', 'pwd', 'key', 'bluetoothKey'];
				let picked = '';
				let raw = '';
				for (let i = 0; i < fields.length; i++) {
					const v = d[fields[i]];
					if (v != null && v !== '') {
						picked = fields[i];
						raw = String(v);
						break;
					}
				}
				// 去掉引号/空白/0x 前缀，统一大写，避免后端带格式被误判
				const cipher = raw.replace(/[\s"'`]/g, '').replace(/^0[xX]/, '').toUpperCase();
				console.log('[K7] 蓝牙密文解析', {
					field: picked || '(未取到)',
					len: cipher.length,
					bytes: cipher.length / 2,
					isHex: /^[0-9A-F]+$/.test(cipher),
					sample: cipher.slice(0, 8),
					deviceInfoKeys: Object.keys(d)
				})
				return cipher;
			},

			// 统一入口：按当前通道分流
			handleTest(e) {
				console.log('[K7] 点击 检测按钮', { testType: e.currentTarget.dataset.type, channel: this.channel })
				if (this.channel === 'bluetooth') {
					this.runBleTest(e);
					return;
				}
				this.handleNetworkTest(e);
			},

			// 蓝牙控制前刷一次 blueKey：后端每次下发都可能是新密钥，
			// 用绑定那一刻缓存的旧密钥，设备会校验不过直接丢包（表现就是写了没应答）
			async refreshBlueKey() {
				const idc = (this.checkForm && this.checkForm.idc) || '';
				const code = (this.checkForm && this.checkForm.code) || '';
				if (!idc || !code) return;
				const token = (uni.getStorageSync('userKey') || {}).token || '';
				try {
					const res = await new Promise((resolve, reject) => {
						uni.request({
							url: 'https://k1sw.wiselink.net.cn/k7Api/getBluetoothKey',
							method: 'GET',
							data: {
								sn: idc,
								code
							},
							header: {
								token
							},
							success: r => resolve(r.data),
							fail: err => reject(err)
						});
					});
					if (res && res.code === 1000 && res.content) {
						this.deviceInfo = Object.assign({}, this.deviceInfo, res.content);
						console.log('[K7] 蓝牙密钥已刷新', {
							blueKey: String(this.deviceInfo.blueKey || '').slice(0, 8)
						})
					} else {
						console.log('[K7] 蓝牙密钥刷新未通过，沿用缓存', res && res.code)
					}
				} catch (e) {
					// 刷新失败不影响主流程，继续用缓存里的密钥
					console.warn('[K7] 蓝牙密钥刷新异常，沿用缓存', e && e.message)
				}
			},

			async runBleTest(e) {
				console.log('[K7] 蓝牙检测开始', { state: this.bleState, idc: this.getBleIdc() })
				if (!this.validateBeforeOperate()) return;
				const testType = e.currentTarget.dataset.type;
				const action = BLE_ACTION_MAP[testType];
				if (!action) return;

				// 一次性链路：点按钮 → 扫描连接 → 下发 → 等应答 → 断开，页面不保留连接
				const idc = this.getBleIdc();
				// 发指令前先取一次最新密钥（key 会变，旧 key 会被设备静默丢弃）
				await this.refreshBlueKey();
				const cipher = this.getBleCipher();
				const actionName = this.getTestActionText(action.command);
				const tag = tips.LogBleTag[this.lang];

				this.setTestStatus(action.command, 'testing');
				this.appendTestLog('🔵 ' + tag + ' ' + tips.StartActionLog[this.lang].replace('{action}', actionName).replace('{idc}', idc));
				uni.showLoading({
					title: tips.ExecutingCommand[this.lang],
					mask: true
				});

				try {
					console.log('[K7] 蓝牙下发指令', { sendType: action.sendType, hasCipher: !!cipher, testType })
					const res = await ble.sendOnce({
						idc,
						pwd: cipher,
						type: action.sendType
					});
					console.log('[K7] 蓝牙回包', res)
					const success = res.resultCode === 0;
					this.setTestStatus(action.command, success ? 'success' : 'fail');
					this.appendTestLog((success ? '✅ ' : '❌ ') + tag + ' ' + this.bleResultText(res));
				} catch (err) {
					console.error('[K7] 蓝牙检测异常', err)
					this.setTestStatus(action.command, 'fail');
					this.appendTestLog('❌ ' + tag + ' ' + this.bleErrText(err));
					uni.showModal({
						title: tips.ResultTitle[this.lang],
						content: this.bleErrText(err),
						showCancel: false
					});
				} finally {
					uni.hideLoading();
				}
			},

			// 蓝牙错误码 → 本地化文案
			bleErrText(err) {
				const map = {};
				map[ble.ERR.ADAPTER_OFF] = 'BleErrAdapterOff';
				map[ble.ERR.UNSUPPORTED] = 'BleErrUnsupported';
				map[ble.ERR.PERMISSION_DENIED] = 'BleErrPermission';
				map[ble.ERR.NOT_FOUND] = 'BleErrNotFound';
				map[ble.ERR.CONNECT_FAILED] = 'BleErrConnect';
				map[ble.ERR.SEND_FAILED] = 'BleErrSend';
				map[ble.ERR.NO_RESPONSE] = 'BleErrNoResponse';
				map[ble.ERR.NO_CIPHER] = 'BleErrNoCipher';
				map[ble.ERR.INVALID_CIPHER] = 'BleErrCipher';
				map[ble.ERR.BUSY] = 'BleErrBusy';
				map[ble.ERR.NOT_READY] = 'BleErrConnect';
				const dict = tips[map[err && err.code] || 'BleErrConnect'] || tips.BleErrConnect;
				return dict[this.lang] || dict.enUs;
			},

			// 解析结果 → 本地化文案（失败时带设备返回的十六进制结果码）
			bleResultText(res) {
				const dict = tips[res.resultKey] || tips.BleControlFailedCode;
				let text = dict[this.lang] || dict.enUs;
				if (text.indexOf('{code}') !== -1) {
					const code = typeof res.resultCode === 'number' ? res.resultCode.toString(16).toUpperCase().padStart(2, '0') : '--';
					text = text.replace('{code}', code);
				}
				return text;
			},

			/* ================= APN 配置（蓝牙 debugType 0x05） ================= */

			toggleApn() {
				console.log('[K7] 点击 APN 面板开关', { apnPanel: this.apnPanel })
				this.apnPanel = !this.apnPanel;
			},

			async handleSetApn() {
				console.log('[K7] 点击 保存 APN', { idc: this.getBleIdc(), apn: this.apnForm.apn, userLen: (this.apnForm.user || '').length, passLen: (this.apnForm.pass || '').length })
				if (this.apnSaving) return;
				if (!this.validateBeforeOperate()) return;
				const apn = (this.apnForm.apn || '').trim();
				if (!apn) {
					uni.showToast({
						title: tips.ApnRequired[this.lang],
						icon: 'none'
					});
					return;
				}
				const idc = this.getBleIdc();
				if (!idc) return;
				const user = (this.apnForm.user || '').trim();
				const pass = (this.apnForm.pass || '').trim();
				const tag = tips.LogBleTag[this.lang];

				this.apnSaving = true;
				uni.showLoading({
					title: tips.ExecutingCommand[this.lang],
					mask: true
				});
				this.appendTestLog('🔵 ' + tag + ' ' + tips.ApnConfigLabel[this.lang] + ' ' + apn);

				try {
					console.log('[K7] APN 下发', { idc, apn, user, pass })
					const res = await ble.sendApn({
						idc,
						apn,
						user,
						pass,
						once: true
					});
					console.log('[K7] APN 回包', res)
					const done = !!(res && res.result && res.result.DebugRes === 1);
					this.appendTestLog((done ? '✅ ' : '❌ ') + tag + ' ' + (done ? tips.ApnSuccess[this.lang] : tips.ApnFail[this.lang]));
					uni.hideLoading();
					uni.showToast({
						title: done ? tips.ApnSuccess[this.lang] : tips.ApnFail[this.lang],
						icon: 'none'
					});
					if (done) {
						this.apnPanel = false;
					}
				} catch (err) {
					const msg = this.bleErrText(err);
					this.appendTestLog('❌ ' + tag + ' ' + msg);
					uni.hideLoading();
					uni.showModal({
						title: tips.ResultTitle[this.lang],
						content: msg,
						showCancel: false
					});
				} finally {
					uni.hideLoading();
					this.apnSaving = false;
				}
			},

			handleNetworkTest(e) {
				console.log('[K7] 网络检测开始', { testType: e.currentTarget.dataset.type, isDeviceBound: this.isDeviceBound, sn: this.deviceInfo && this.deviceInfo.sn })
				if (!this.validateBeforeOperate()) return;
				const testType = e.currentTarget.dataset.type;
				const commandMap = {
					lock: 3,
					unlock: 1,
					findCar: 5,
					risk: 8,
					cancelRisk: 6
				};
				const command = commandMap[testType];
				if (!command) return;
				this.executeNetworkTestAction(command, testType);
			},
			async executeNetworkTestAction(command, testType) {
				console.log('[K7] 网络检测执行', { command, testType })
				const {
					deviceInfo,
					checkForm,
					c_k1sw_link
				} = this;
				const actionName = this.getTestActionText(command);
				if (!deviceInfo?.sn) {
					this.appendTestLog(`❌ ${this.tips.LogNetworkTag[this.lang]} ${actionName} ${this.tips.DeviceMissing[this.lang]}`);
					return;
				}
				this.setTestStatus(command, 'testing');
				this.appendTestLog('🚗 ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.StartActionLog[this.lang].replace('{action}', actionName).replace('{idc}', checkForm.idc));

				const reqUrl = `${c_k1sw_link}dzBussinessMobileApi/operation`;
				const reqData = {
					sn: deviceInfo.sn,
					operationType: command,
					code: deviceInfo.code,
					_timestamp: Date.now()
				};
				console.log('[K7][NET] 下发指令', {
					action: actionName,
					testType,
					command,
					url: reqUrl,
					payload: reqData
				});

				uni.showLoading({
					title: this.tips.ExecutingCommand[this.lang]
				});

				try {
					// 注意：http 层 resolve 的是响应体本身（res.data），不是 { data, statusCode } 包装
					const body = await u_operation(reqData);
					console.log('[K7][NET] 接口返回', body);
					const resData = body || {};
					if (resData.code === 1000) {
						this.setTestStatus(command, 'success');
						this.appendTestLog('✅ ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.ActionSuccessLog[this.lang].replace('{action}', actionName));
					} else {
						console.warn('[K7][NET] 判定失败', {
							code: resData.code,
							msg: resData.msg,
							content: resData.content
						});
						this.setTestStatus(command, 'fail');
						this.appendTestLog('❌ ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.ActionFailLog[this.lang].replace('{action}', actionName).replace('{reason}', resData.msg || this.tips.UnknownReason[this.lang]));
					}
				} catch (err) {
					console.error('[K7][NET] 请求异常', err);
					this.setTestStatus(command, 'fail');
					this.appendTestLog('❌ ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.ActionFailLog[this.lang].replace('{action}', actionName).replace('{reason}', (err && (err.msg || err.errMsg)) || this.tips.UnknownReason[this.lang]));
				} finally {
					uni.hideLoading();
				}
			},
			setTestStatus(command, status) {
				console.log('[K7] 更新检测状态', { command, status })
				const statusKeyMap = {
					3: 'lockStatus',
					1: 'unlockStatus',
					5: 'findCarStatus',
					8: 'riskStatus',
					6: 'cancelRiskStatus'
				};
				const key = statusKeyMap[command];
				if (key) {
					this.$set(this.networkTestStatus, key, status)
					this.checkCanSubmit();
				}
			},
			async handleSubmitFinalCheck() {
				console.log('[K7] 点击 提交检测结果', { idc: this.checkForm.idc, canSubmit: this.canSubmitFinalCheck })
				const {
					checkForm
				} = this;
				const idc = checkForm.idc;
				const checkType = 1,
					checkState = 1;
				const userInfo = uni.getStorageSync('userKey') || {};
				const token = userInfo.token || '';

				uni.showLoading({
					title: this.tips.SubmittingCheckResult[this.lang]
				});
				try {
					const res = await new Promise((resolve, reject) => {
						uni.request({
							url: 'https://fin3.wiselink.net.cn/fin/deviceTest/saveResult',
							method: 'GET',
							data: {
								idc,
								checkType,
								checkState,
								test: 'wiselink'
							},
							header: {
								token
							},
							success: resolve,
							fail: reject
						});
					});
					const resData = res?.data || {};
					console.log('[K7] 提交检测结果返回', resData)
					if (resData.code === 1000) {
						uni.showModal({
							title: this.tips.SubmitSuccessTitle[this.lang],
							content: this.tips.CheckCompletedContent[this.lang],
							showCancel: false,
							success: () => {
								uni.redirectTo({
									url: '/pages/index/index'
								});
							}
						});
					} else {
						uni.showToast({
							title: resData.msg || this.tips.SubmitFailedToast[this.lang],
							icon: 'none'
						});
						this.appendTestLog('❌ ' + this.tips.SubmitFailedToast[this.lang] + '：' + (resData.msg || this.tips.UnknownError[this.lang]));
					}
				} catch (err) {
					console.error('提交检测结果失败：', err);
					uni.showToast({
						title: this.tips.RequestExceptionRetry[this.lang],
						icon: 'none'
					});
					this.appendTestLog('❌ ' + this.tips.SubmitResultFailedLog[this.lang]);
				} finally {
					uni.hideLoading();
				}
			},
			getTestStatusText(status) {
				const map = {
					testing: this.tips.Testing[this.lang],
					success: this.tips.TestSuccess[this.lang],
					fail: this.tips.TestFailed[this.lang]
				};
				return map[status] || '';
			},
			getTestActionText(command) {
				const map = {
					3: this.tips.UnlockCmd[this.lang],
					1: this.tips.LockCmd[this.lang],
					5: this.tips.FindCarCmd[this.lang],
					8: this.tips.RiskBlockCmd[this.lang],
					6: this.tips.CancelBlockCmd[this.lang]
				};
				return map[command] || command;
			},
			appendTestLog(content) {
				console.log('[K7][LOG] ' + content)
				const time = new Date().toLocaleTimeString();
				let logList = [`[${time}] ${content}`, ...this.testLogList];
				if (logList.length > MAX_LOG_COUNT) {
					logList = logList.slice(0, MAX_LOG_COUNT);
				}
				this.testLogList = logList
				this.$nextTick(() => {
					const query = uni.createSelectorQuery().in(this);
					query.select('#logScroll').scrollOffset((res) => {
						if (res && res.node) {
							res.node.scrollTo(0, 0)
						}
					}).exec()
				})
			}
		}
	}
</script>

<style scoped>
	/* 页面根容器 */
	.device-check-page {
		width: 100vw;
		height: 98vh;
		display: flex;
		flex-direction: column;
		background-color: #f5f7fa;
		box-sizing: border-box;
		padding-bottom: 100rpx;
	}

	.content-wrapper {
		flex: 0 0 70%;
		overflow-y: auto;
		padding: 30rpx 20rpx 0;
	}

	.main-content-card {
		background-color: #fff;
		border-radius: 20rpx;
		padding: 40rpx;
		box-shadow: 0 6rpx 20rpx rgba(0, 0, 0, 0.08);
	}

	.section-divider {
		height: 1rpx;
		background-color: #f0f0f0;
		margin: 40rpx 0;
	}

	/* 表单 */
	.form-item {
		display: flex;
		align-items: center;
		margin-bottom: 24rpx;
	}

	.form-label {
		width: 150rpx;
		font-size: 28rpx;
		color: #333;
	}

	.form-input {
		flex: 1;
		height: 70rpx;
		border: 2rpx solid #eee;
		border-radius: 10rpx;
		padding: 0 20rpx;
		font-size: 28rpx;
	}

	.bind-device-btn {
		width: 100%;
		background-color: #007aff;
		color: #fff;
		border-radius: 10rpx;
		font-size: 28rpx;
		padding: 14rpx 0;
		margin-top: 10rpx;
	}

	/* 图片上传 */
	.upload-title {
		font-size: 30rpx;
		font-weight: bold;
		margin-bottom: 8rpx;
	}

	.upload-tip {
		font-size: 24rpx;
		color: #fa8c16;
		margin-bottom: 10rpx;
		line-height: 1.4;
	}

	/* 分类上传容器 */
	.category-upload-wrapper {
		display: flex;
		flex-direction: column;
		gap: 24rpx;
		margin-bottom: 30rpx;
	}

	.upload-item {
		display: flex;
		flex-direction: column;
		gap: 12rpx;
	}

	.upload-label {
		font-size: 26rpx;
		font-weight: 500;
		color: #333;
		padding-left: 8rpx;
	}

	/* 图片列表 */
	.image-list {
		display: flex;
		flex-wrap: wrap;
		gap: 16rpx;
		align-items: flex-start;
	}

	.image-item {
		width: 145rpx;
		height: 145rpx;
		border-radius: 12rpx;
		overflow: hidden;
		box-shadow: 0 3rpx 8rpx rgba(0, 0, 0, 0.1);
		flex-shrink: 0;
		position: relative;
	}

	.preview-image {
		width: 100%;
		height: 100%;
		display: block;
	}

	/* 示例图片特殊样式 */
	.demo-image-item {
		border: 2rpx solid #1890ff;
		box-sizing: border-box;
	}

	.demo-badge {
		position: absolute;
		top: 0;
		right: 0;
		background-color: rgba(24, 144, 255, 0.85);
		color: #fff;
		font-size: 20rpx;
		padding: 4rpx 12rpx;
		border-radius: 0 0 0 12rpx;
		line-height: 1.4;
		pointer-events: none;
		z-index: 1;
	}

	/* 删除按钮（用户图片右上角） */
	.delete-btn {
		position: absolute;
		top: 0;
		right: 0;
		width: 40rpx;
		height: 40rpx;
		background-color: rgba(255, 0, 0, 0.75);
		color: #fff;
		font-size: 30rpx;
		line-height: 40rpx;
		text-align: center;
		border-radius: 0 12rpx 0 12rpx;
		z-index: 2;
		pointer-events: auto;
	}

	.demo-image-item .delete-btn {
		display: none;
	}

	/* 添加按钮 */
	.add-image-btn {
		width: 145rpx;
		height: 145rpx;
		border: 2rpx dashed #ccc;
		border-radius: 12rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #fff;
		flex-shrink: 0;
	}

	.add-icon {
		font-size: 40rpx;
		color: #999;
	}

	/* 确认上传按钮 */
	.confirm-upload-btn {
		width: 100%;
		background-color: #07c160;
		color: #fff;
		border-radius: 10rpx;
		font-size: 28rpx;
		padding: 14rpx 0;
	}

	button[disabled] {
		background-color: #ccc !important;
		color: #fff !important;
	}

	/* 检测通道 */
	.channel-card {
		margin: 30rpx 20rpx 0;
		padding: 24rpx;
		background-color: #fff;
		border-radius: 16rpx;
		box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.08);
	}

	.channel-head {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 18rpx;
	}

	.channel-label {
		font-size: 28rpx;
		font-weight: bold;
		color: #1a1a1a;
	}

	.channel-state {
		padding: 6rpx 18rpx;
		border-radius: 100rpx;
		font-size: 22rpx;
		background-color: #f2f3f5;
		color: #8a8f99;
	}

	.channel-state--scanning,
	.channel-state--connecting {
		background-color: #fff7e6;
		color: #fa8c16;
	}

	.channel-state--connected {
		background-color: #e6ffed;
		color: #00b42a;
	}

	.channel-state--busy {
		background-color: #e8f1ff;
		color: #007aff;
	}

	.channel-switch {
		display: flex;
		flex-direction: row;
		padding: 6rpx;
		background-color: #f5f7fa;
		border-radius: 100rpx;
	}

	.channel-item {
		flex: 1;
		height: 60rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 100rpx;
	}

	.channel-item--active {
		background-color: #fff;
		box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.08);
	}

	.channel-item__text {
		font-size: 26rpx;
		color: #6b7280;
	}

	.channel-item--active .channel-item__text {
		color: #007aff;
		font-weight: bold;
	}

	.channel-foot {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		margin-top: 18rpx;
	}

	.channel-hint {
		width: 100%;
		font-size: 22rpx;
		line-height: 1.5;
		color: #9099a6;
	}

	.channel-hint--sub {
		margin-top: 6rpx;
		color: #a8b0bb;
	}

	.channel-btn {
		flex-shrink: 0;
		height: 58rpx;
		padding: 0 30rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 100rpx;
		background-color: #007aff;
	}

	.channel-btn--ghost {
		background-color: transparent;
		border: 1rpx solid #d8dee8;
	}

	.channel-btn__text {
		font-size: 24rpx;
		color: #fff;
	}

	.channel-btn__text--ghost {
		color: #6b7280;
	}

	/* APN 配置 */
	.apn-panel {
		margin-top: 18rpx;
		padding-top: 14rpx;
		border-top: 1rpx solid #eef1f5;
	}

	.apn-row {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		height: 56rpx;
	}

	.apn-label {
		font-size: 24rpx;
		color: #6b7280;
	}

	.apn-arrow {
		font-size: 30rpx;
		color: #b8bfcc;
		transform: rotate(90deg);
		transition: transform 0.2s;
	}

	.apn-arrow--up {
		transform: rotate(-90deg);
	}

	.apn-body {
		padding-top: 6rpx;
	}

	.apn-field {
		display: flex;
		flex-direction: row;
		align-items: center;
		height: 80rpx;
		margin-bottom: 12rpx;
		padding: 0 20rpx;
		background-color: #f7f9fc;
		border-radius: 12rpx;
	}

	.apn-field__label {
		width: 150rpx;
		font-size: 24rpx;
		color: #9099a6;
	}

	.apn-field__input {
		flex: 1;
		font-size: 26rpx;
		color: #1a1a1a;
	}

	.apn-ph {
		color: #c3c9d4;
	}

	.apn-actions {
		display: flex;
		flex-direction: row;
		justify-content: flex-end;
		margin-top: 6rpx;
	}

	.apn-actions .channel-btn {
		margin-left: 16rpx;
	}

	/* 网络检测 */
	.section-title {
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 24rpx;
		font-size: 30rpx;
		font-weight: bold;
	}

	.title-text {
		color: #333;
	}

	.title-text.finished {
		color: #00b42a;
	}

	.network-test-container {
		margin-bottom: 24rpx;
	}

	.test-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 29rpx;
		font-weight: bold;
		margin-bottom: 16rpx;
		color: #007aff;
	}

	.finish-tip {
		font-size: 24rpx;
		color: #999;
		font-weight: normal;
	}

	.test-btn-group {
		display: flex;
		flex-direction: column;
		gap: 20rpx;
	}

	.test-btn-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 30rpx 24rpx;
		background-color: #fafafa;
		border-radius: 12rpx;
		box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.04);
	}

	.click-effect:active {
		background-color: #eee;
		transform: scale(0.98);
	}

	.test-status {
		padding: 8rpx 16rpx;
		border-radius: 8rpx;
		font-size: 24rpx;
		min-width: 100rpx;
		text-align: center;
	}

	.test-status.testing {
		background-color: #fff7e6;
		color: #fa8c16;
	}

	.test-status.success {
		background-color: #e6ffed;
		color: #00b42a;
	}

	.test-status.fail {
		background-color: #fff2f0;
		color: #ff4d4f;
	}

	/* 日志 */
	.test-log-section {
		height: 300rpx;
		background-color: #fff;
		border-radius: 16rpx;
		padding: 20rpx;
		margin: 30rpx 20rpx 0;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.08);
		overflow: hidden;
	}

	.log-title {
		font-size: 28rpx;
		font-weight: bold;
		margin-bottom: 12rpx;
		flex-shrink: 0;
	}

	.log-content-container {
		width: 100%;
		height: 220rpx;
		box-sizing: border-box;
		background-color: #f9f9f9;
		border-radius: 10rpx;
		padding: 16rpx;
		box-shadow: inset 0 2rpx 5rpx rgba(0, 0, 0, 0.05);
	}

	.log-item {
		width: 100%;
		box-sizing: border-box;
		font-size: 24rpx;
		color: #666;
		line-height: 1.5;
		margin-bottom: 6rpx;
		word-break: break-all;
	}

	/* 底部提交 */
	.fixed-submit-bar {
		position: fixed;
		bottom: 0;
		left: 0;
		width: 100%;
		height: 100rpx;
		background-color: #fff;
		box-shadow: 0 -2rpx 10rpx rgba(0, 0, 0, 0.05);
		padding: 0 20rpx;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 999;
	}

	.submit-check-btn {
		width: 100%;
		height: 70rpx;
		background-color: #007aff;
		color: #fff;
		font-size: 28rpx;
		font-weight: bold;
		border-radius: 12rpx;
	}

	.submit-check-btn:disabled {
		background-color: #ccc !important;
	}
</style>