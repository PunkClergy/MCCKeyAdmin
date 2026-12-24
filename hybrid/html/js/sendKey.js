var currentLat = null; // 当前位置纬度
var currentLng = null; // 当前位置经度
var zoom = 18; // 地图缩放比例
var meMarker = null; // 个人位置标记点
var img = "https://k3a.wiselink.net.cn/img/app/currentLocation.png"
var markers = []
var lastClickedMarker = null; // 记录当前点击的marker
let openInfoWindow; // 当前打开的信息窗口
var info = [];
var map; // 全局map实例
var isMapInitialized = false; // 标记地图是否初始化
var isFirstLoad = true; // 标记是否是首次加载
var hasMyLocation = false; // 标记是否已拿到“我的位置”（定位与地图加载解耦）
var vehicle_info = {};
const DEFAULT_LANG = 'enUs'; // 默认语言
let currentLang = DEFAULT_LANG; // 全局保存当前语言
// 坐标解析缓存，避免同一经纬度重复调用Geocoder，节约配额
const geoCache = new Map();

// 使用配置对象集中管理多语言文本
const buttonTexts = {
	'zhCn': {
		btnReturnLang: "归还车辆",
		btn3Lang: "开锁",
		btn1Lang: "关锁",
		btn5Lang: "寻车",
		btnSeeLang: "送车拍照",
		btn8Lang: "风控拦截",
		btn6Lang: "取消拦截",
	},
	'enUs': {
		btnReturnLang: "Return",
		btn3Lang: "Unlock",
		btn1Lang: "Lock",
		btn5Lang: "Locate",
		btnSeeLang: "Photos",
		btn8Lang: "Block",
		btn6Lang: "Unblock",
	},
	'msMy': {
		btnReturnLang: "Pulang Kenderaan",
		btn3Lang: "Buka Kunci",
		btn1Lang: "Tutup Kunci",
		btn5Lang: "Cari Kereta",
		btnSeeLang: "Gambar",
		btn8Lang: "Sekat Risiko",
		btn6Lang: "Batal Sekatan",
	},
	'ptBr': {
		btnReturnLang: "Devolver Veículo",
		btn3Lang: "Destravar",
		btn1Lang: "Travar",
		btn5Lang: "Localizar",
		btnSeeLang: "Fotos",
		btn8Lang: "Bloquear",
		btn6Lang: "Desbloquear",
	},
	'ptPt': {
		btnReturnLang: "Devolver",
		btn3Lang: "Destrancar",
		btn1Lang: "Trancar",
		btn5Lang: "Localizar",
		btnSeeLang: "Fotos",
		btn8Lang: "Bloquear",
		btn6Lang: "Desbloquear",
	},
	'taSg': {
		btnReturnLang: "வாகனத்தைத் திருப்பி",
		btn3Lang: "திற",
		btn1Lang: "பூட்டு",
		btn5Lang: "கண்டுபிடி",
		btnSeeLang: "புகைப்படங்கள்",
		btn8Lang: "தடு",
		btn6Lang: "தடுப்பை நீக்கு",
	},
	'thTh': {
		btnReturnLang: "คืนรถ",
		btn3Lang: "ปลดล็อก",
		btn1Lang: "ล็อก",
		btn5Lang: "ค้นหารถ",
		btnSeeLang: "รูปถ่าย",
		btn8Lang: "สกัดกั้น",
		btn6Lang: "ยกเลิกสกัดกั้น",
	},
	'idId': {
		btnReturnLang: "Kembalikan Kendaraan",
		btn3Lang: "Buka Kunci",
		btn1Lang: "Kunci",
		btn5Lang: "Cari Kendaraan",
		btnSeeLang: "Foto",
		btn8Lang: "Blokir",
		btn6Lang: "Buka Blokir",
	},
	'miNz': {
		btnReturnLang: "Whakahoki waka",
		btn3Lang: "Wewete",
		btn1Lang: "Muku",
		btn5Lang: "Kimihia",
		btnSeeLang: "Whakaahua",
		btn8Lang: "Aukati",
		btn6Lang: "Wewete aukati",
	},
	'esEs': {
		btnReturnLang: "Devolver",
		btn3Lang: "Desbloquear",
		btn1Lang: "Bloquear",
		btn5Lang: "Localizar",
		btnSeeLang: "Fotos",
		btn8Lang: "Bloquear",
		btn6Lang: "Desbloquear",
	},
	'deDe': {
		btnReturnLang: "Zurückgeben",
		btn3Lang: "Entriegeln",
		btn1Lang: "Verriegeln",
		btn5Lang: "Finden",
		btnSeeLang: "Fotos",
		btn8Lang: "Sperren",
		btn6Lang: "Sperre aufheben",
	},
	'jaJp': {
		btnReturnLang: "戻る",
		btn3Lang: "解錠",
		btn1Lang: "施錠",
		btn5Lang: "位置確認",
		btnSeeLang: "写真",
		btn8Lang: "ブロック",
		btn6Lang: "ブロック解除",
	},
	'koKr': {
		btnReturnLang: "돌아가기",
		btn3Lang: "잠금 해제",
		btn1Lang: "잠금",
		btn5Lang: "위치 찾기",
		btnSeeLang: "사진",
		btn8Lang: "차단",
		btn6Lang: "차단 해제",
	},
	'frFr': {
		btnReturnLang: "Retour",
		btn3Lang: "Déverrouiller",
		btn1Lang: "Verrouiller",
		btn5Lang: "Localiser",
		btnSeeLang: "Photos",
		btn8Lang: "Bloquer",
		btn6Lang: "Débloquer",
	},

};
const addressFail = {
	'zhCn': "地址获取失败",
	'enUs': "Address unavailable",
	'msMy': "Alamat tidak tersedia",
	'ptBr': "Endereço indisponível",
	'ptPt': "Endereço indisponível",
	'taSg': "முகவரி கிடைக்கவில்லை",
	'thTh': "ไม่พบที่อยู่",
	'idId': "Alamat tidak tersedia",
	'miNz': "Kāore te wāhi wātea",
	'esEs': "Dirección no disponible",
	'deDe': "Adresse nicht verfügbar",
	'jaJp': "住所を取得できません",
	'koKr': "주소를 사용할 수 없습니다",
	'frFr': "Adresse indisponible",

};
const mapSdkNotReady = {
	'zhCn': "地图SDK未就绪",
	'enUs': "Map SDK not ready",
	'msMy': "SDK peta belum sedia",
	'ptBr': "SDK do mapa não pronto",
	'ptPt': "SDK de mapas indisponível",
	'taSg': "வரைபடம் SDK தயாராகவில்லை",
	'thTh': "SDK แผนที่ยังไม่พร้อม",
	'idId': "SDK peta belum siap",
	'miNz': "Kāore te SDK mahere i te rite",
	'esEs': "SDK del mapa no disponible",
	'deDe': "Karten-SDK nicht bereit",
	'jaJp': "地図SDKが準備できていません",
	'koKr': "지도 SDK를 사용할 수 없습니다",
	'frFr': "SDK de cartes indisponible",

};

/**
 * 【谷歌SDK原生Geocoder逆地理，无CORS跨域】根据经纬度+当前语言解析地址
 * @param {number} lat
 * @param {number} lng
 * @returns {Promise<string>}
 */
async function resolveAddress(lat, lng) {
	if (!map || !window.google || !google.maps.Geocoder) {
		return mapSdkNotReady[currentLang] || mapSdkNotReady.enUs;
	}
	// 保留6位小数作为缓存key，减少浮点精度问题
	const cacheKey = `${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;
	if (geoCache.has(cacheKey)) {
		return geoCache.get(cacheKey);
	}
	// 语言映射，匹配谷歌标准language参数
	const langMap = {
	zhCn: 'zh-CN',
	enUs: 'en-US',
	msMy: 'ms-MY',
	ptBr: 'pt-BR',
	ptPt: 'pt-PT',
	taSg: 'ta-SG',
	thTh: 'th-TH',
	idId: 'id-ID',
	miNz: 'mi-NZ',
	esEs: 'es-ES',
	deDe: 'de-DE',
	jaJp: 'ja-JP',
	koKr: 'ko-KR',
	frFr: 'fr-FR',

};
	const targetLang = langMap[currentLang] || 'en-US';
	const geocoder = new google.maps.Geocoder();

	return new Promise((resolve) => {
		geocoder.geocode({
			location: {
				lat: Number(lat),
				lng: Number(lng)
			},
			language: targetLang
		}, (results, status) => {
			if (status === google.maps.GeocoderStatus.OK && results.length > 0) {
				const addr = results[0].formatted_address;
				geoCache.set(cacheKey, addr);
				resolve(addr);
			} else {
				console.warn('Geocoder地址解析失败，status：', status);
				resolve(addressFail[currentLang] || addressFail.enUs);
			}
		});
	});
}

window.onAppMessage = async function(data) {
	info = data.payload || [];
	vehicle_info = data.vehicle_info || {};
	// 更新当前语言
	if (data.lang) {
		currentLang = data.lang;
		// 切换语言清空地址缓存，重新解析对应语种地址
		geoCache.clear();
	}
	// 更新按钮UI多语言
	const langData = buttonTexts[currentLang] || buttonTexts[DEFAULT_LANG];
	Object.entries(langData).forEach(([id, text]) => {
		const element = document.getElementById(id);
		if (element) element.textContent = text;
	});

	if (isMapInitialized) {
		await createMarkers();
	}
};

/**
 * 初始化地图
 */
function initMap() {
	// 先用默认中心把地图创建出来，避免 WebView 内定位失败/超时导致整页白屏
	map = new google.maps.Map(document.getElementById('map'), {
		zoom: zoom,
		center: {
			lat: 22.5431, // 默认中心（深圳），定位成功或数据到达后会自动移动
			lng: 114.0579
		}
	});
	isMapInitialized = true;
	// 若数据已到达，立即渲染标记
	if (info.length > 0) {
		createMarkers();
	}
	// 若定位已先行返回（定位不再依赖地图脚本，可能早于地图就绪），此处补渲染“我的位置”
	if (hasMyLocation) {
		setMePositioning();
		if (markers.length === 0) {
			map.setCenter({
				lat: currentLat,
				lng: currentLng
			});
		}
	}
}

/**
 * 独立请求定位授权（与 Google 地图脚本加载解耦）
 * 页面一加载就申请定位，避免 maps.googleapis.com 加载失败/超时时
 * 连定位授权弹窗都无法触发。拿到坐标后若地图已就绪则直接落标记，
 * 否则等 initMap 里补渲染。
 */
function requestGeolocation() {
	if (!navigator.geolocation) return;
	navigator.geolocation.getCurrentPosition(position => {
		currentLat = position.coords.latitude;
		currentLng = position.coords.longitude;
		hasMyLocation = true;
		// 地图已就绪才落标记/移动中心；未就绪则由 initMap 补渲染
		if (isMapInitialized) {
			setMePositioning();
			if (markers.length === 0) {
				map.setCenter({
					lat: currentLat,
					lng: currentLng
				});
			}
		}
	}, fail => {
		console.warn('获取位置失败（不影响地图显示）:', fail);
	}, {
		enableHighAccuracy: false, // 仅粗略定位（基站/WiFi），与只保留 COARSE 权限保持一致
		timeout: 5000
	});
}

// 页面加载即请求定位授权，不等待、也不依赖 Google 地图脚本
if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', requestGeolocation);
} else {
	requestGeolocation();
}

/**
 * 设置用户位置标记，先销毁旧marker，防止多个定位点叠加
 */
function setMePositioning() {
	if (meMarker) {
		meMarker.setMap(null);
		meMarker = null;
	}
	meMarker = new google.maps.Marker({
		position: {
			lat: currentLat,
			lng: currentLng
		},
		icon: {
			url: img,
			scaledSize: new google.maps.Size(50, 50),
		},
		animation: 'BOUNCE',
		map: map
	});
}

/**
 * 创建标记点（异步，串行调用resolveAddress，防止Geocoder超限）
 */
async function createMarkers() {
	console.log('创建标记点，车辆信息:', vehicle_info);
	// 清除现有标记
	clearMarkers();
	// for...of串行解析地址，控制请求频率，避免触发配额限制
	for (const [index, item] of info.entries()) {
		if (!item || !item.latitude || !item.longitude) {
			console.warn('无效的数据项:', item);
			continue;
		}
		// 调用SDK内置Geocoder解析地址
		const markerAddress = await resolveAddress(item.latitude, item.longitude);
		const marker = new google.maps.Marker({
			position: {
				lat: item.latitude,
				lng: item.longitude
			},
			title: item.plateNumber,
			icon: {
				url: 'https://k3a.wiselink.net.cn/img/app/g_location.png',
				scaledSize: new google.maps.Size(17, 36),
			},
			address: markerAddress,
			sn: item.sn,
			plateNumber: item.plateNumber,
			map: map
		});
		markers.push(marker);
		setupMarkerEvents(marker, index);
	}
	// 首次加载时尝试打开匹配的标记信息窗口
	if (isFirstLoad && markers.length > 0) {
		console.log('首次加载，尝试打开匹配标记');
		openMatchingMarkerInfoWindow();
		isFirstLoad = false;
	}
}

/**
 * 打开匹配车辆的信息窗口
 */
function openMatchingMarkerInfoWindow() {
	// 添加详细的日志输出
	console.log('打开匹配车辆信息窗口函数开始');
	console.log('vehicle_info:', vehicle_info);
	console.log('vehicle_info.sn:', vehicle_info?.sn);
	console.log('vehicle_info.sn 类型:', typeof vehicle_info?.sn);
	// 如果没有车辆信息或SN号，则不打开任何弹窗
	if (!vehicle_info || !vehicle_info.sn) {
		console.log("没有车辆信息或SN为空，不打开任何弹窗");
		return;
	}
	const targetSn = vehicle_info.sn;
	console.log("尝试匹配车辆SN:", targetSn);
	console.log("当前所有标记的SN:", markers.map(m => m.sn));
	// 查找匹配的标记
	let matchingMarker = null;
	// 首先尝试精确匹配
	matchingMarker = markers.find(marker => marker.sn === targetSn);
	// 如果没有找到，尝试字符串匹配
	if (!matchingMarker) {
		console.log("尝试字符串匹配");
		const targetSnStr = String(targetSn);
		matchingMarker = markers.find(marker => String(marker.sn) === targetSnStr);
	}
	if (matchingMarker && map) {
		console.log("找到匹配标记:", matchingMarker);
		// 将地图中心点移动到标记位置
		map.panTo(matchingMarker.getPosition());
		console.log("地图中心已移动到标记位置");
		// 直接模拟点击匹配的标记
		setTimeout(() => {
			console.log("触发标记点击事件");
			google.maps.event.trigger(matchingMarker, 'click');
		}, 500);
	} else {
		console.log(`未找到匹配车辆: ${targetSn}, 不打开信息窗口`);
		console.log("所有可用SN:", markers.map(m => m.sn));
	}
}

/**
 * 设置标记点事件
 */
function setupMarkerEvents(marker, index) {
	// XSS转义，防止车牌/地址特殊字符注入HTML
	function escapeHtml(str) {
		if (!str) return '';
		return String(str)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&#039;');
	}
	const plateStr = escapeHtml(marker.title);
	const addrStr = escapeHtml(marker.address);
	const contentString = `<div id="myButton_${index}">
        <div class="infoWindow-title">${plateStr}</div>
        <p class="textoverflow">${addrStr}</p>
    </div>`;
	const infowindow = new google.maps.InfoWindow({
		content: contentString,
		maxWidth: 200,
		disableAutoPan: true
	});
	// 添加点击事件监听
	marker.addListener('click', () => {
		console.log(`点击标记: ${marker.title} (SN: ${marker.sn})`);
		// 停止上一个标记的动画
		if (lastClickedMarker && lastClickedMarker.getAnimation() !== null) {
			lastClickedMarker.setAnimation(null);
		}
		// 避免重复BOUNCE
		if (marker.getAnimation() !== google.maps.Animation.BOUNCE) {
			marker.setAnimation(google.maps.Animation.BOUNCE);
		}
		lastClickedMarker = marker;
		// 关闭之前的信息窗口并打开新的
		if (openInfoWindow) {
			openInfoWindow.close();
		}
		// 打开信息窗口
		infowindow.open(map, marker);
		openInfoWindow = infowindow;
		// 将地图中心点移动到标记位置
		if (map) map.panTo(marker.getPosition());
		console.log("地图中心已移动到标记位置");
		// 触发选择事件
		handleMarkerSelection(marker, index);
	});
}

/**
 * 处理标记选择
 */
function handleMarkerSelection(marker, index) {
	console.log(`已选择车辆: ${marker.title} (SN: ${marker.sn})`);
	uni.postMessage({
		data: {
			source: 'sn',
			sn: marker?.sn,
			plateNumber: marker?.plateNumber
		}
	});
}

/**
 * 清除所有标记
 */
function clearMarkers() {
	markers.forEach(marker => marker.setMap(null));
	markers = [];
}

// 按钮事件绑定
document.getElementById('btn1').addEventListener('click', () => {
	uni.postMessage({
		data: {
			source: 1
		}
	});
});
document.getElementById('btn3').addEventListener('click', () => {
	uni.postMessage({
		data: {
			source: 3,
			payload: info
		}
	});
});
document.getElementById('btn5').addEventListener('click', () => {
	uni.postMessage({
		data: {
			source: 5,
			payload: info
		}
	});
});
// 还车
document.getElementById('btnReturn').addEventListener('click', () => {
	uni.postMessage({
		data: {
			source: 'btnReturn',
			payload: info
		}
	});
});
// 查看照片
document.getElementById('btnSee').addEventListener('click', () => {
	uni.postMessage({
		data: {
			source: 'btnSee',
			payload: info
		}
	});
});

window.initMap = initMap;
// 通知 nvue：webview 脚本已就绪，可以下发数据了。
// 不依赖 Google Maps 是否加载完成（地图标记由 isMapInitialized + initMap 兜底），
// 确保按钮文案等不依赖地图的内容也能及时渲染。
uni.postMessage({
	data: {
		type: 'webview-ready'
	}
});