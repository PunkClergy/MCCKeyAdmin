<template>
	<!-- 页面根容器 -->
	<view class="device-check-page">
		<view class="content-wrapper">
			<view class="main-content-card">

				<!-- ===== 设备绑定 ===== -->
				<view class="device-bind-section">
					<view class="form-item">
						<text class="form-label">{{tips.DeviceSN[lang]}}</text>
						<input v-model="checkForm.idc" class="form-input" :placeholder="tips.PleaseEnterSN[lang]"
							placeholder-class="form-ph" />
					</view>
					<view class="form-item">
						<text class="form-label">{{tips.CodeLabel[lang]}}</text>
						<input v-model="checkForm.code" class="form-input" :placeholder="tips.PleaseEnterCode[lang]"
							placeholder-class="form-ph" />
					</view>
					<button class="bind-device-btn" :disabled="!checkForm.idc || !checkForm.code || isDeviceBound"
						@tap="handleDeviceBind">{{tips.StartCheck[lang]}}</button>
				</view>
			</view>

			<!-- ===== APN 修改：独立卡片，视觉上与绑定 / 上传区分开 ===== -->
			<view class="apn-card">
				<view class="apn-card__head click-effect" @tap="toggleApn">
					<view class="apn-card__title-wrap">
						<text class="apn-card__dot"></text>
						<text class="apn-card__title">{{tips.ApnConfigLabel[lang]}}</text>
					</view>
					<view :class="['apn-toggle', apnPanel ? 'apn-toggle--open' : '']">
						<text class="apn-toggle__text">{{apnPanel ? tips.Collapse[lang] : tips.Expand[lang]}}</text>
						<view :class="['apn-toggle__arrow', apnPanel ? 'apn-toggle__arrow--up' : '']"></view>
					</view>
				</view>
				<text class="apn-note">{{tips.ApnBleOnly[lang]}}</text>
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

			<!-- ===== 图片上传 / 通道 / 检测 ===== -->
			<view class="main-content-card main-content-card--gap">
					<view class="image-upload-section">
					<view class="upload-title">{{tips.UploadScenePhotos[lang]}}</view>
					<view class="upload-tip">{{tips.UploadTipK7[lang]}}</view>

					<!-- 分类上传区（7个独立分组，一一对应后端7个字段） -->
					<view class="category-upload-wrapper">
						<!-- 1. 车辆名牌 -->
						<view class="upload-item">
							<view class="upload-label-row">
								<text class="upload-label">{{tips.VehicleNamePlateReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.namePlate.length ? 'upload-count--ok' : '']">
									{{imageGroups.namePlate.length}}/9
								</text>
							</view>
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
							<view class="upload-label-row">
								<text class="upload-label">{{tips.KeyWeldingReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.acc.length ? 'upload-count--ok' : '']">
									{{imageGroups.acc.length}}/9
								</text>
							</view>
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
							<view class="upload-label-row">
								<text class="upload-label">{{tips.RiskWiringReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.constant.length ? 'upload-count--ok' : '']">
									{{imageGroups.constant.length}}/9
								</text>
							</view>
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
							<view class="upload-label-row">
								<text class="upload-label">{{tips.AvoiderReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.ground.length ? 'upload-count--ok' : '']">
									{{imageGroups.ground.length}}/9
								</text>
							</view>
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
							<view class="upload-label-row">
								<text class="upload-label">{{tips.AccWiringReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.accWiring.length ? 'upload-count--ok' : '']">
									{{imageGroups.accWiring.length}}/9
								</text>
							</view>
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
							<view class="upload-label-row">
								<text class="upload-label">{{tips.ConstantPowerReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.constantPower.length ? 'upload-count--ok' : '']">
									{{imageGroups.constantPower.length}}/9
								</text>
							</view>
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
							<view class="upload-label-row">
								<text class="upload-label">{{tips.EmergencyReq[lang]}}</text>
								<text :class="['upload-count', imageGroups.emergencyArea.length ? 'upload-count--ok' : '']">
									{{imageGroups.emergencyArea.length}}/9
								</text>
							</view>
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
				</view>

				<!-- ===== 检测项 ===== -->
				<view class="network-check-section">
					<view class="section-title">
						<text :class="['title-text', isChannelTestFinished ? 'finished' : '']">{{testSectionTitle}}</text>
						<text class="section-status" v-if="isChannelTestFinished">✅ {{tips.CompletedBadge[lang]}}</text>
					</view>
					<view class="network-test-container"
						:style="{pointerEvents: isChannelTestFinished ? 'none' : 'auto'}">
						<view class="test-btn-group">
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="lock">
								<text class="test-btn-text">{{tips.UnlockCmd[lang]}}</text>
								<text :class="['test-status', currentTestStatus.lockStatus]">
									<text v-if="currentTestStatus.lockStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="currentTestStatus.lockStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="currentTestStatus.lockStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="unlock">
								<text class="test-btn-text">{{tips.LockCmd[lang]}}</text>
								<text :class="['test-status', currentTestStatus.unlockStatus]">
									<text v-if="currentTestStatus.unlockStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="currentTestStatus.unlockStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="currentTestStatus.unlockStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="findCar">
								<text class="test-btn-text">{{tips.FindCarCmd[lang]}}</text>
								<text :class="['test-status', currentTestStatus.findCarStatus]">
									<text v-if="currentTestStatus.findCarStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="currentTestStatus.findCarStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="currentTestStatus.findCarStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="risk">
								<text class="test-btn-text">{{tips.RiskBlockCmd[lang]}}</text>
								<text :class="['test-status', currentTestStatus.riskStatus]">
									<text v-if="currentTestStatus.riskStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="currentTestStatus.riskStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="currentTestStatus.riskStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
							<view class="test-btn-item click-effect" @tap="handleTest" data-type="cancelRisk">
								<text class="test-btn-text">{{tips.CancelBlockCmd[lang]}}</text>
								<text :class="['test-status', currentTestStatus.cancelRiskStatus]">
									<text v-if="currentTestStatus.cancelRiskStatus ==='success'">{{tips.TestSuccess[lang]}}</text>
									<text v-if="currentTestStatus.cancelRiskStatus ==='testing'">{{tips.Testing[lang]}}</text>
									<text v-if="currentTestStatus.cancelRiskStatus ==='fail'">{{tips.TestFailed[lang]}}</text>
								</text>
							</view>
						</view>
					</view>
					<!-- 两条通道各自独立记状态，必须都跑完才能提交 -->
					<view class="channel-progress">
						<view :class="['progress-chip', isBleTestFinished ? 'progress-chip--ok' : '']">
							<text class="progress-chip__dot"></text>
							<text class="progress-chip__text">{{tips.BleShort[lang]}} {{isBleTestFinished ? '✓' : '—'}}</text>
						</view>
						<view :class="['progress-chip', isNetTestFinished ? 'progress-chip--ok' : '']">
							<text class="progress-chip__dot"></text>
							<text class="progress-chip__text">{{tips.NetShort[lang]}} {{isNetTestFinished ? '✓' : '—'}}</text>
						</view>
					</view>
					<view class="submit-hint" v-if="!isNetTestFinished">{{tips.SubmitNeedNetwork[lang]}}</view>
				</view>
			</view>
		</view>

		<!-- ===== 日志 ===== -->
		<view class="test-log-section">
			<view class="log-title-row">
				<text class="log-title">{{tips.TestLog[lang]}}</text>
				<view class="log-actions">
					<text class="log-action" @tap="copyTestLog">{{tips.LogCopy[lang]}}</text>
					<text class="log-action" @tap="clearTestLog">{{tips.LogClear[lang]}}</text>
				</view>
			</view>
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
	// APN 修改（debugType 0x05）：组帧 / 解析 / 入参校验都在这一个文件里
	import apn from '@/utils/ble/apn.js'
	// const { byGet, byPost } = require('../../../utils/request/http')

	const MAX_LOG_COUNT = 50;
	// APN：给慢固件留 20s；补发只留 2 次，避免像开关锁那样 4 次补发把设备写哑
	const APN_TIMEOUT = 20000;
	const APN_REPEAT = 2;
	// 寻车（B400 鸣笛）实测只有"先 B101 上电/解除"之后设备才执行，
	// 开锁(B510 开门+上电)不解除这个状态。置 false 可关掉这条预处理。
	const WARMUP_BEFORE_FINDCAR = true;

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
				// 蓝牙 / 网络 两条通道各自独立记录检测状态，互不影响
				networkTestStatus: {
					lockStatus: '',
					unlockStatus: '',
					findCarStatus: '',
					riskStatus: '',
					cancelRiskStatus: ''
				},
				bleTestStatus: {
					lockStatus: '',
					unlockStatus: '',
					findCarStatus: '',
					riskStatus: '',
					cancelRiskStatus: ''
				},
				testLogList: [],
				isNetTestFinished: false,
				isBleTestFinished: false,
				submitReadyLogged: false,
				canSubmitFinalCheck: false,
				c_k1sw_link: 'https://k1sw.wiselink.net.cn/',
				isShowDemo: false,
				isSubmitting: false,
				// 检测通道：network 走后台接口，bluetooth 走手机直连设备
				channel: 'network',
				bleState: 'idle',
				// APN 修改（debugType 0x05）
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
			},
			// 当前通道对应的那份状态（模板只认这个，切通道即切换显示）
			currentTestStatus() {
				return this.channel === 'bluetooth' ? this.bleTestStatus : this.networkTestStatus
			},
			isChannelTestFinished() {
				return this.channel === 'bluetooth' ? this.isBleTestFinished : this.isNetTestFinished
			}
		},
		onShow() {
			this.lang = getLang()
			uni.setNavigationBarTitle({
				title: titles['userCenter/K7'][this.lang]
			})
			ble.setStateListener(state => {
				this.bleState = state
			})
		},
		onUnload() {
			ble.setStateListener(null)
			ble.release()
		},
		methods: {
			toggleDemo() {
				this.isShowDemo = !this.isShowDemo
			},
			previewDemoImg(e) {
				const src = e.currentTarget.dataset.src;
				uni.previewImage({
					urls: [src]
				})
			},
			previewUploadImg(e) {
				const url = e.currentTarget.dataset.url;
				uni.previewImage({
					urls: [url],
					current: url
				})
			},
			deleteImage(e) {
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
			},
			chooseGroupImage(e) {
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
				return this.allRequiredImgReady;
			},
			checkCanSubmit() {
				const {
					networkTestStatus,
					bleTestStatus,
					isDeviceBound,
					isImageUploaded
				} = this;
				const allSuccess = (s) => s.lockStatus === 'success' && s.unlockStatus === 'success' &&
					s.findCarStatus === 'success' && s.riskStatus === 'success' &&
					s.cancelRiskStatus === 'success';
				const bleDone = allSuccess(bleTestStatus);
				const netDone = allSuccess(networkTestStatus);
				// 分别记录两条通道的完成态，互不覆盖
				if (bleDone && !this.isBleTestFinished) {
					this.appendTestLog('✅ ' + this.tips.BluetoothModeCheck[this.lang] + ' ' + this.tips.CompletedBadge[
						this.lang]);
				}
				if (netDone && !this.isNetTestFinished) {
					this.appendTestLog('✅ ' + this.tips.NetworkModeCheck[this.lang] + ' ' + this.tips.CompletedBadge[
						this.lang]);
				}
				this.isBleTestFinished = bleDone
				this.isNetTestFinished = netDone
				// 提交门槛只看网络检测（后台接口那条），蓝牙检测仅作现场辅助，不卡提交
				const canSubmit = isDeviceBound && isImageUploaded && netDone;
				if (canSubmit && !this.submitReadyLogged) {
					this.submitReadyLogged = true;
					this.appendTestLog('🎉 ' + this.tips.AllTestsComplete[this.lang]);
				}
				if (!canSubmit) {
					this.submitReadyLogged = false
				}
				this.canSubmitFinalCheck = canSubmit
			},
			validateBeforeOperate(needPhotos = true) {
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
				// 恢复限制：7 组现场照片全部上传成功后，才允许点检测
				// 改 APN 属于连接配置，不受照片限制（needPhotos 传 false）
				if (needPhotos && !this.isImageUploaded) {
					uni.showToast({
						title: this.tips.PleaseUploadScenePhotos[this.lang],
						icon: 'none'
					});
					return false;
				}
				return true;
			},
			async handleDeviceBind() {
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

					if (bindResult.code === 1000) {
						this.isDeviceBound = true
						this.deviceInfo = bindResult.content || {}
						this.$nextTick(() => {
							this.updateImgReadyState();
							this.checkCanSubmit();
						})
						// 绑定返回里就把密钥打出来：这是本次检测后续所有蓝牙控制要用的那把钥匙
						const bindCipher = this.getBleCipher();
						const bindLine = '[KEY] 01 绑定返回密钥 key=' + (bindCipher || '(空)') +
							' keyLen=' + bindCipher.length + ' idc=' + (this.getBleIdc() || '-');
						this.appendTestLog(bindLine);
						console.log(bindLine);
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
				const channel = e.currentTarget.dataset.channel;
				if (!channel || channel === this.channel) return;
				this.channel = channel;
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
			pickCipherField(obj) {
				if (!obj) return '';
				if (typeof obj === 'string') return String(obj);
				const fields = ['blueKey', 'bluePwd', 'pwd', 'key', 'bluetoothKey'];
				for (let i = 0; i < fields.length; i++) {
					const v = obj[fields[i]];
					if (v != null && v !== '') return String(v);
				}
				return '';
			},

			getBleCipher() {
				const raw = this.pickCipherField(this.deviceInfo || {});
				// 去掉引号/空白/0x 前缀，统一大写，避免后端带格式被误判
				return raw.replace(/[\s"'`]/g, '').replace(/^0[xX]/, '').toUpperCase();
			},

			// 统一入口：按当前通道分流
			handleTest(e) {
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
				if (!idc || !code) {
					this.appendTestLog('[BN] 00 未填 IDC/code，跳过去密钥，直接用已有缓存');
					return;
				}
				const before = this.getBleCipher();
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
					// 后台包装方式历史上有 content / data / result 三种，key 也可能直接是字符串
					const body = res || {};
					const payload = body.content || body.data || body.result || null;
					const keyRaw = this.pickCipherField(payload);
					const ok = Number(body.code) === 1000 || String(body.code) === '1000';
					this.appendTestLog('[BN] 00 取密钥 code=' + body.code + ' msg=' + (body.msg || '-') +
						' 返回keyLen=' + keyRaw.replace(/[\s"'`]/g, '').replace(/^0[xX]/, '').length);
					if (ok && payload) {
						this.deviceInfo = Object.assign({}, this.deviceInfo, payload);
						const after = this.getBleCipher();
						const keyLine = '[KEY] 02 接口返回密钥 key=' + (after || '(空)') +
							' keyLen=' + after.length + ' changed=' + (after !== before);
						this.appendTestLog(keyLine);
						console.log(keyLine);
					} else {
						this.appendTestLog('[BN] 00 接口没给出可用密钥，继续用缓存 tail=' +
							(before ? before.slice(-4) : '(空)'));
						this.appendTestLog('[KEY] 02 接口没给密钥，当前用的仍是 key=' + (before || '(空)'));
					}
				} catch (e) {
					// 取密钥失败不拦主流程，但必须留痕：否则表现就是"设备回 06 无效授权"但看不出原因
					this.appendTestLog('[BN] 00 取密钥请求失败：' +
						((e && (e.errMsg || e.message)) || e) + '，继续用缓存 tail=' +
						(before ? before.slice(-4) : '(空)'));
					this.appendTestLog('[KEY] 02 请求失败，当前用的仍是 key=' + (before || '(空)'));
				}
			},

			async runBleTest(e) {
				if (!this.validateBeforeOperate()) return;
				const testType = e.currentTarget.dataset.type;
				const action = BLE_ACTION_MAP[testType];
				if (!action) return;

				// 一次性链路：点按钮 → 扫描连接 → 下发 → 等应答 → 断开，页面不保留连接
				const idc = this.getBleIdc();
				// 发指令前先取一次最新密钥（key 会变，旧 key 会被设备静默丢弃）
				const keyBefore = this.getBleCipher();
				// 每次控制前从后台取一次最新密钥（key 会随绑定/换绑变化，旧 key 设备会判无效授权）
				await this.refreshBlueKey();
				const cipher = this.getBleCipher();
				const actionName = this.getTestActionText(action.command);
				const tag = tips.LogBleTag[this.lang];

				// 控制类指令的排查日志：设备回 06 是"无效授权"，本质是密文对不上，
				// 这里把 key 长度 / 是否刷新到新 key 打出来，能直接分清是 key 没取到还是设备不认
				this.appendTestLog('[BN] 01 idc=' + idc + ' keyLen=' + cipher.length +
					' keyTail=' + (cipher ? cipher.slice(-4) : '(空)') +
					' keyChanged=' + (cipher !== keyBefore));

				this.setTestStatus(action.command, 'testing', 'bluetooth');
				this.appendTestLog('🔵 ' + tag + ' ' + tips.StartActionLog[this.lang].replace('{action}', actionName).replace('{idc}', idc));
				uni.showLoading({
					title: tips.ExecutingCommand[this.lang],
					mask: true
				});

				try {
					// 把引擎实际写出的整帧抓到页面日志里，方便和"能开锁的那个程序"抓的包逐字节对比
					ble.setLogListener((line) => {
						if (line.indexOf('frame ') === 0) {
							this.appendTestLog('[BN] 03 发送帧 ' + line.slice(6));
						}
					});
					// 寻车前先补一条 B101 上电：实测只有"先上电/解除"之后 B400 鸣笛才会被设备执行，
					// 开锁(B510 开门+上电)不解除这个状态。想关掉预处理，把 WARMUP_BEFORE_FINDCAR 置 false。
					if (WARMUP_BEFORE_FINDCAR && action.sendType === ble.SEND_TYPE.LOOK_FOR_CAR) {
						this.appendTestLog('[BN] 04 寻车前自动上电（B101，解除断电/布防态）');
						try {
							const pre = await ble.sendOnce({
								idc,
								pwd: cipher,
								type: ble.SEND_TYPE.RELEASECAR,
								timeout: 8000,
								repeat: 2
							});
							const preHex = typeof pre.resultCode === 'number' ?
								'0x' + pre.resultCode.toString(16).toUpperCase().padStart(2, '0') : '--';
							this.appendTestLog('[BN] 04 上电结果 resultCode=' + preHex);
						} catch (e) {
							this.appendTestLog('[BN] 04 上电失败：' + this.bleErrText(e) + '，继续发寻车');
						}
						await new Promise(r => setTimeout(r, 300));
					}
					const res = await ble.sendOnce({
						idc,
						pwd: cipher,
						type: action.sendType
					});
					const success = res.resultCode === 0;
					const codeHex = typeof res.resultCode === 'number' ?
						'0x' + res.resultCode.toString(16).toUpperCase().padStart(2, '0') : '--';
					this.appendTestLog('[BN] 02 resultCode=' + codeHex + ' controlType=' + res.controlType +
						' serial=' + res.serial + ' keyLen=' + cipher.length);
					this.setTestStatus(action.command, success ? 'success' : 'fail', 'bluetooth');
					this.appendTestLog((success ? '✅ ' : '❌ ') + tag + ' ' + this.bleResultText(res));
					if (!success && res.resultCode === 6) {
						this.appendTestLog('[BN] 02 设备回 06 无效授权：这把 key 设备不认。' +
							'与 APN、组帧无关，需要在后台重新绑定/重新下发密钥后再试');
					}
				} catch (err) {
					this.setTestStatus(action.command, 'fail', 'bluetooth');
					this.appendTestLog('❌ ' + tag + ' ' + this.bleErrText(err));
					uni.showModal({
						title: tips.ResultTitle[this.lang],
						content: this.bleErrText(err),
						showCancel: false
					});
				} finally {
					ble.setLogListener(null);
					uni.hideLoading();
				}
			},

			/* ==================== APN 修改（debugType 0x05） ==================== */
			// 组帧 / 解析 / 校验全部在 utils/ble/apn.js（从参考实现抽离），发送复用 ble.sendOnce，
			// 蓝牙底层（扫描 / 连接 / 分包 / 写类型 / 重试）一行没动。
			// 日志统一 ' [APN] 序号 ' 前缀，序号后面跟相对点击时刻的耗时，真机排查按序号看断点在哪一步。

			toggleApn() {
				this.apnPanel = !this.apnPanel;
				this.appendTestLog('[APN] 00 面板' + (this.apnPanel ? '展开' : '收起'));
			},

			async handleSetApn() {
				if (this.apnSaving) {
					this.appendTestLog('[APN] 00 忽略重复点击（发送中）');
					return;
				}
				if (!this.validateBeforeOperate(false)) return;

				const startedAt = Date.now();
				const spent = () => (Date.now() - startedAt) + 'ms';
				const log = (step, msg) => {
					const line = '[APN] ' + step + ' ' + msg;
					this.appendTestLog(line);
					// 同时打控制台，HBuilderX 真机调试时能直接复制整段日志
					console.log(line);
				};

				const apnName = (this.apnForm.apn || '').trim();
				const userName = (this.apnForm.user || '').trim();
				const passWord = (this.apnForm.pass || '').trim();
				// 设备只认单串「APN,USERNAME,PASSWORD」，空用户名/密码就是连着的两个逗号
				const composed = apnName + ',' + userName + ',' + passWord;

				log('01', '入口 channel=' + this.channel + ' lang=' + this.lang);
				log('02', '入参 APN=' + JSON.stringify(apnName) + '(' + apnName.length + '字) USER=' +
					JSON.stringify(userName) + '(' + userName.length + '字) PASS=' +
					JSON.stringify(passWord) + '(' + passWord.length + '字)');
				log('03', '拼装成设备要求的单串: ' + JSON.stringify(composed));

				const check = apn.checkApnInput(composed);
				log('04', '校验 ok=' + check.ok + ' 逗号数=' + check.commaCount + ' reason=' + (check.reason || '-'));
				if (!check.ok) {
					log('04', '拦截：' + check.detail);
					uni.showToast({
						title: check.detail,
						icon: 'none'
					});
					return;
				}

				const idc = this.getBleIdc();
				if (!idc) {
					log('05', '中断：没取到 IDC，无法发起蓝牙');
					return;
				}
				log('05', 'IDC=' + idc);

				let frame;
				try {
					frame = apn.buildApnFrame(composed);
				} catch (e) {
					log('06', '组帧失败: ' + ((e && e.message) || e));
					uni.showModal({
						title: tips.ApnFail[this.lang],
						content: String((e && e.message) || e),
						showCancel: false
					});
					return;
				}
				log('06', '组帧完成 ' + apn.describeApnFrame(frame));

				this.apnSaving = true;
				uni.showLoading({
					title: tips.ExecutingCommand[this.lang],
					mask: true
				});

				let res = null;
				let failure = null;
				try {
					// 只把帧级日志（写入 / 回包 / 重试 / 分包）桥到页面，别把整段引擎日志刷进来
					ble.setLogListener((line) => {
						if (/write|packet|retry|notify|chunk/i.test(line)) {
							this.appendTestLog('[APN-L] ' + line);
						}
					});
					log('07', '开始发送 expect=7(debug) 帧长=' + frame.frameLen + 'B timeout=' +
						APN_TIMEOUT + 'ms repeat=' + APN_REPEAT);
					res = await ble.sendOnce({
						idc,
						hex: frame.hex,
						expect: 7,
						timeout: APN_TIMEOUT,
						repeat: APN_REPEAT
					});
					log('08', '收到回包 controlType=' + (res && res.controlType) + ' serial=' +
						(res && res.serial) + ' 耗时=' + spent());
				} catch (e) {
					failure = e;
					log('09', '发送/等回包异常 code=' + ((e && e.code) || '-') + ' msg=' +
						((e && e.message) || e) + ' 耗时=' + spent());
					if (e && e.extra) log('09', '异常附加上下文=' + JSON.stringify(e.extra));
				} finally {
					ble.setLogListener(null);
				}

				let success = false;
				if (res && res.result) {
					const r = res.result;
					const typeHex = typeof r.DebugType === 'number' ? r.DebugType.toString(16).toUpperCase() : '--';
					log('10', '解析 DebugType=0x' + typeHex + '(' + r.DebugTypeText + ') DebugRes=' +
						r.DebugRes + '(' + r.DebugResText + ')');
					log('10', '回包原文 ' + r.rawHex);
					success = r.success === true;
				} else if (res) {
					log('10', '回包结构异常：没有 result 字段，对象=' + JSON.stringify(res));
				}

				uni.hideLoading();
				this.apnSaving = false;
				log('11', '结束 success=' + success + ' 总耗时=' + spent());

				if (success) {
					this.appendTestLog('✅ ' + tips.LogBleTag[this.lang] + ' ' + tips.ApnSuccess[this.lang]);
					uni.showToast({
						title: tips.ApnSuccess[this.lang],
						icon: 'none'
					});
					this.apnPanel = false;
					return;
				}

				this.appendTestLog('❌ ' + tips.LogBleTag[this.lang] + ' ' + tips.ApnFail[this.lang]);
				// 无回包是这台设备最常见的情况，单独提示排查方向
				if (failure && failure.code === ble.ERR.NO_RESPONSE) {
					log('11', '排查提示：设备没回 09 9A。先用开锁/状态查询确认链路是否通，' +
						'链路通仍不回则大概率是这台固件不实现 0999/0x05');
				}
				uni.showModal({
					title: tips.ResultTitle[this.lang],
					content: failure ? this.bleErrText(failure) : tips.ApnFail[this.lang],
					showCancel: false
				});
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
				map[ble.ERR.NO_LOCATION] = 'BleErrNoLocation';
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

			handleNetworkTest(e) {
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
				this.setTestStatus(command, 'testing', 'network');
				this.appendTestLog('🚗 ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.StartActionLog[this.lang].replace('{action}', actionName).replace('{idc}', checkForm.idc));

				const reqUrl = `${c_k1sw_link}dzBussinessMobileApi/operation`;
				const reqData = {
					sn: deviceInfo.sn,
					operationType: command,
					code: deviceInfo.code,
					_timestamp: Date.now()
				};

				uni.showLoading({
					title: this.tips.ExecutingCommand[this.lang]
				});

				try {
					// 注意：http 层 resolve 的是响应体本身（res.data），不是 { data, statusCode } 包装
					const body = await u_operation(reqData);
					const resData = body || {};
					if (resData.code === 1000) {
						this.setTestStatus(command, 'success', 'network');
						this.appendTestLog('✅ ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.ActionSuccessLog[this.lang].replace('{action}', actionName));
					} else {
						this.setTestStatus(command, 'fail', 'network');
						this.appendTestLog('❌ ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.ActionFailLog[this.lang].replace('{action}', actionName).replace('{reason}', resData.msg || this.tips.UnknownReason[this.lang]));
					}
				} catch (err) {
					this.setTestStatus(command, 'fail', 'network');
					this.appendTestLog('❌ ' + this.tips.LogNetworkTag[this.lang] + ' ' + this.tips.ActionFailLog[this.lang].replace('{action}', actionName).replace('{reason}', (err && (err.msg || err.errMsg)) || this.tips.UnknownReason[this.lang]));
				} finally {
					uni.hideLoading();
				}
			},
			setTestStatus(command, status, channel) {
				const statusKeyMap = {
					3: 'lockStatus',
					1: 'unlockStatus',
					5: 'findCarStatus',
					8: 'riskStatus',
					6: 'cancelRiskStatus'
				};
				const key = statusKeyMap[command];
				if (!key) return;
				// 明确写到调用方所属通道，避免蓝牙测试污染网络状态（反之亦然）
				const targetChannel = channel || this.channel;
				const target = targetChannel === 'bluetooth' ? this.bleTestStatus : this.networkTestStatus;
				this.$set(target, key, status)
				this.checkCanSubmit();
			},
			async handleSubmitFinalCheck() {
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
			},
			// 一键复制全部运行日志：现场排查时直接粘给别人，不用截图
			copyTestLog() {
				const text = this.testLogList.join('\n');
				if (!text) return;
				uni.setClipboardData({
					data: text,
					success: () => {
						uni.showToast({
							title: this.tips.CopySuccess[this.lang],
							icon: 'none'
						});
					},
					fail: () => {
						uni.showToast({
							title: this.tips.CopyFailed[this.lang],
							icon: 'none'
						});
					}
				});
			},
			clearTestLog() {
				this.testLogList = [];
				uni.showToast({
					title: this.tips.LogCleared[this.lang],
					icon: 'none'
				});
			}
		}
	}
</script>

<style scoped>
	/* 页面根容器 */
	.device-check-page {
		width: 100vw;
		height: 100vh;
		display: flex;
		flex-direction: column;
		background-color: #f5f7fa;
		box-sizing: border-box;
		/* 给固定底栏 + iPhone 底部安全区留位，避免最后一块内容被压住 */
		padding-bottom: calc(112rpx + env(safe-area-inset-bottom));
	}

	.content-wrapper {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
		padding: 24rpx 24rpx 0;
	}

	.main-content-card {
		background-color: #fff;
		border-radius: 20rpx;
		padding: 32rpx;
		box-shadow: 0 6rpx 20rpx rgba(0, 0, 0, 0.06);
	}

	/* 被 APN 卡片隔开的第二张主卡，需要自己带间距 */
	.main-content-card--gap {
		margin-top: 24rpx;
	}

	.section-divider {
		height: 1rpx;
		background-color: #f0f0f0;
		margin: 28rpx 0;
	}

	/* 表单 */
	/* 表单：多语种 label 很长，改成上下排列，避免和输入框抢宽度换行 */
	.form-item {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		margin-bottom: 22rpx;
	}

	.form-label {
		width: 100%;
		font-size: 25rpx;
		color: #6b7280;
		margin-bottom: 10rpx;
		line-height: 1.4;
	}

	.form-input {
		width: 100%;
		height: 84rpx;
		background-color: #f7f9fc;
		border: 1rpx solid #e9eef5;
		border-radius: 14rpx;
		padding: 0 22rpx;
		font-size: 28rpx;
		color: #1a1a1a;
		box-sizing: border-box;
	}

	.form-ph {
		color: #c3c9d4;
	}

	/* 主操作按钮统一成居中胶囊，不再通栏 */
	.bind-device-btn {
		width: auto;
		min-width: 340rpx;
		height: 80rpx;
		line-height: 80rpx;
		margin: 8rpx auto 0;
		padding: 0 64rpx;
		background-color: #007aff;
		color: #fff;
		border-radius: 100rpx;
		font-size: 28rpx;
		font-weight: 500;
		box-shadow: 0 6rpx 16rpx rgba(0, 122, 255, 0.24);
	}

	/* 图片上传 */
	.upload-title {
		font-size: 30rpx;
		font-weight: bold;
		margin-bottom: 8rpx;
	}

	.upload-tip {
		font-size: 23rpx;
		color: #8a8f99;
		background-color: #f7f9fc;
		border-left: 4rpx solid #dbe4f0;
		border-radius: 8rpx;
		padding: 12rpx 16rpx;
		margin-bottom: 16rpx;
		line-height: 1.5;
	}

	/* 分类上传容器 */
	.category-upload-wrapper {
		display: flex;
		flex-direction: column;
		gap: 26rpx;
		margin-bottom: 28rpx;
	}

	.upload-item {
		display: flex;
		flex-direction: column;
		gap: 12rpx;
	}

	.upload-label-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.upload-label {
		font-size: 26rpx;
		font-weight: 500;
		color: #333;
		padding-left: 8rpx;
		flex: 1;
	}

	/* 每组已选数量，0 张灰、≥1 张绿，一眼看出还缺哪组 */
	.upload-count {
		font-size: 22rpx;
		color: #b8bfcc;
		background-color: #f2f4f7;
		border-radius: 100rpx;
		padding: 2rpx 14rpx;
		margin-left: 12rpx;
	}

	.upload-count--ok {
		color: #00b42a;
		background-color: #e6ffed;
	}

	/* 图片列表 */
	.image-list {
		display: flex;
		flex-wrap: wrap;
		gap: 12rpx;
		align-items: flex-start;
	}

	.image-item {
		width: 140rpx;
		height: 140rpx;
		border-radius: 12rpx;
		overflow: hidden;
		box-shadow: 0 3rpx 8rpx rgba(0, 0, 0, 0.08);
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
		width: 140rpx;
		height: 140rpx;
		border: 2rpx dashed #d5dce6;
		border-radius: 12rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #fafbfd;
		flex-shrink: 0;
	}

	.add-icon {
		font-size: 40rpx;
		color: #b8bfcc;
	}

	/* 确认上传按钮：与其它主按钮统一为居中胶囊 */
	.confirm-upload-btn {
		width: auto;
		min-width: 340rpx;
		height: 80rpx;
		line-height: 80rpx;
		margin: 0 auto;
		padding: 0 64rpx;
		background-color: #07c160;
		color: #fff;
		border-radius: 100rpx;
		font-size: 28rpx;
		font-weight: 500;
		box-shadow: 0 6rpx 16rpx rgba(7, 193, 96, 0.22);
	}

	/* 只作用于本页三个主按钮，不再全局覆盖 button[disabled] */
	.bind-device-btn[disabled],
	.confirm-upload-btn[disabled],
	.submit-check-btn[disabled] {
		background-color: #dfe4ec !important;
		color: #fff !important;
		box-shadow: none !important;
	}

	/* 检测通道：嵌在白色主卡内，去掉卡片阴影改成细边框，避免卡套卡发灰 */
	.channel-card {
		margin: 24rpx 0 0;
		padding: 24rpx;
		background-color: #fff;
		border: 1rpx solid #eef1f5;
		border-radius: 16rpx;
		box-shadow: none;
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

	/* APN 修改：独立卡片 */
	.apn-card {
		margin-top: 24rpx;
		padding: 24rpx 28rpx;
		background-color: #f7faff;
		border: 1rpx solid #d9e7ff;
		border-radius: 20rpx;
		box-shadow: 0 6rpx 18rpx rgba(0, 90, 255, 0.07);
	}

	.apn-card__head {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		padding: 6rpx 0 10rpx;
	}

	.apn-card__title-wrap {
		display: flex;
		flex-direction: row;
		align-items: center;
	}

	.apn-card__dot {
		width: 8rpx;
		height: 30rpx;
		border-radius: 4rpx;
		background-color: #007aff;
		margin-right: 14rpx;
	}

	.apn-card__title {
		font-size: 29rpx;
		font-weight: bold;
		color: #1a1a1a;
	}

	/* 明确的展开/收起入口：文字 + 箭头一起做成胶囊 */
	.apn-toggle {
		display: flex;
		flex-direction: row;
		align-items: center;
		padding: 8rpx 20rpx;
		border-radius: 100rpx;
		background-color: #e8f1ff;
		border: 1rpx solid #cfe0ff;
	}

	.apn-toggle--open {
		background-color: #fff;
		border-color: #cfe0ff;
	}

	.apn-toggle__text {
		font-size: 24rpx;
		color: #007aff;
		font-weight: 500;
	}

	/* 纯 CSS 三角：不用特殊字符，避免编码丢失把模板写坏 */
	.apn-toggle__arrow {
		width: 0;
		height: 0;
		margin-left: 10rpx;
		border-left: 8rpx solid transparent;
		border-right: 8rpx solid transparent;
		border-top: 8rpx solid #007aff;
		transition: transform 0.2s;
	}

	.apn-toggle__arrow--up {
		transform: rotate(180deg);
	}

	/* APN 段落的强制说明：只能蓝牙下发，别让现场误以为联网也能改 */
	.apn-note {
		display: block;
		font-size: 22rpx;
		color: #6b7a90;
		line-height: 1.5;
		background-color: #fff;
		border-left: 4rpx solid #a9c8ff;
		border-radius: 8rpx;
		padding: 10rpx 14rpx;
		margin: 4rpx 0 14rpx;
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
		background-color: #fff;
		border: 1rpx solid #d9e7ff;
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

	/* 检测区 */
	.section-title {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14rpx;
		margin-bottom: 22rpx;
		font-size: 30rpx;
		font-weight: bold;
	}

	.network-check-section {
		margin-top: 28rpx;
	}

	.title-text {
		color: #1a1a1a;
	}

	.title-text.finished {
		color: #00b42a;
	}

	/* 完成徽标挪到标题旁，删掉原来的重复小标题行 */
	.section-status {
		font-size: 22rpx;
		font-weight: normal;
		color: #00b42a;
		background-color: #e6ffed;
		border-radius: 100rpx;
		padding: 4rpx 16rpx;
	}

	.network-test-container {
		margin-bottom: 24rpx;
	}

	/* 两条通道的完成度芯片：一眼看出还差哪条通道 */
	.channel-progress {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: center;
		gap: 16rpx;
		margin-top: 4rpx;
	}

	.progress-chip {
		display: flex;
		flex-direction: row;
		align-items: center;
		padding: 8rpx 20rpx;
		border-radius: 100rpx;
		background-color: #f2f4f7;
	}

	.progress-chip__dot {
		width: 10rpx;
		height: 10rpx;
		border-radius: 50%;
		background-color: #c3c9d4;
		margin-right: 10rpx;
	}

	.progress-chip__text {
		font-size: 23rpx;
		color: #8a8f99;
	}

	.progress-chip--ok {
		background-color: #e6ffed;
	}

	.progress-chip--ok .progress-chip__dot {
		background-color: #00b42a;
	}

	.progress-chip--ok .progress-chip__text {
		color: #00b42a;
	}

	.submit-hint {
		margin-top: 16rpx;
		text-align: center;
		font-size: 22rpx;
		color: #b0b7c3;
		line-height: 1.5;
	}

	.test-btn-group {
		display: flex;
		flex-direction: column;
		gap: 16rpx;
	}

	.test-btn-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 26rpx 24rpx;
		background-color: #f7f9fc;
		border: 1rpx solid #eef1f5;
		border-radius: 16rpx;
	}

	.test-btn-text {
		font-size: 28rpx;
		color: #1a1a1a;
	}

	.click-effect:active {
		background-color: #eef1f5;
		transform: scale(0.98);
	}

	.test-status {
		padding: 6rpx 18rpx;
		border-radius: 100rpx;
		font-size: 23rpx;
		min-width: 92rpx;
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
		flex-shrink: 0;
		background-color: #fff;
		border-radius: 16rpx;
		padding: 20rpx;
		margin: 20rpx 24rpx 0;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.06);
		overflow: hidden;
	}

	.log-title-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 12rpx;
		flex-shrink: 0;
	}

	.log-title {
		font-size: 28rpx;
		font-weight: bold;
	}

	.log-actions {
		display: flex;
		flex-direction: row;
		align-items: center;
	}

	.log-action {
		font-size: 24rpx;
		color: #007aff;
		padding: 4rpx 14rpx;
		margin-left: 8rpx;
		border-radius: 100rpx;
		background-color: #eef4ff;
	}

	.log-content-container {
		width: 100%;
		height: 210rpx;
		box-sizing: border-box;
		background-color: #f9fafc;
		border-radius: 10rpx;
		padding: 16rpx;
		box-shadow: inset 0 2rpx 5rpx rgba(0, 0, 0, 0.04);
	}

	.log-item {
		width: 100%;
		box-sizing: border-box;
		font-size: 23rpx;
		color: #5b6472;
		font-family: Menlo, Consolas, "Courier New", monospace;
		line-height: 1.6;
		margin-bottom: 6rpx;
		word-break: break-all;
	}

	/* 底部提交 */
	.fixed-submit-bar {
		position: fixed;
		bottom: 0;
		left: 0;
		width: 100%;
		height: calc(100rpx + env(safe-area-inset-bottom));
		padding: 0 24rpx env(safe-area-inset-bottom);
		background-color: #fff;
		box-shadow: 0 -2rpx 10rpx rgba(0, 0, 0, 0.05);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 999;
	}

	.submit-check-btn {
		width: auto;
		min-width: 400rpx;
		height: 76rpx;
		line-height: 76rpx;
		padding: 0 80rpx;
		background-color: #007aff;
		color: #fff;
		font-size: 29rpx;
		font-weight: bold;
		border-radius: 100rpx;
		box-shadow: 0 6rpx 16rpx rgba(0, 122, 255, 0.24);
	}

	.submit-check-btn:disabled {
		background-color: #dfe4ec !important;
		box-shadow: none !important;
	}
</style>
