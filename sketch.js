// ==========================================
// 1. API、CORS 代理與地圖設定
// ==========================================
const ORIGINAL_API_URL = 'https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D';
// 使用公共 CORS 代理伺服器解決 127.0.0.1 本地端跨網域限制
const CORS_PROXY = 'https://corsproxy.io/?'; 
const API_URL = CORS_PROXY + encodeURIComponent(ORIGINAL_API_URL);

// Mappa 地圖設定
const mappa = new Mappa('Leaflet');
let trainMap;
let canvas;
const mapOptions = {
  lat: 25.062,      // 臺北市中心緯度
  lng: 121.545,     // 臺北市中心經度
  zoom: 12,         // 縮放層級
  style: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
};

// ==========================================
// 2. 指定必須顯示的 23 筆測站經緯度座標對照表
// ==========================================
const stationCoords = {
  "湖田國小": { lat: 25.1528, lon: 121.5323 },
  "大屯國小": { lat: 25.1741, lon: 121.4925 },
  "桃源國中": { lat: 25.1397, lon: 121.4914 },
  "北投國小": { lat: 25.1321, lon: 121.5005 },
  "陽明高中": { lat: 25.0945, lon: 121.5148 },
  "太平國小": { lat: 25.0610, lon: 121.5111 },
  "民生國中": { lat: 25.0602, lon: 121.5606 },
  "中正國中": { lat: 25.0336, lon: 121.5201 },
  "三興國小": { lat: 25.0303, lon: 121.5583 },
  "格致國中": { lat: 25.1362, lon: 121.5387 },
  "平等國小": { lat: 25.1278, lon: 121.5714 },
  "至善國中": { lat: 25.1014, lon: 121.5489 },
  "碧湖國小": { lat: 25.0811, lon: 121.5878 },
  "東湖國小": { lat: 25.0689, lon: 121.6169 },
  "瑠公國中": { lat: 25.0372, lon: 121.5847 },
  "舊莊國小": { lat: 25.0402, lon: 121.6186 },
  "博嘉國小": { lat: 25.0000, lon: 121.5886 },
  "北政國中": { lat: 24.9861, lon: 121.5786 },
  "長安國小": { lat: 25.0489, lon: 121.5283 },
  "萬華國中": { lat: 25.0278, lon: 121.4986 },
  "台灣大學(新)": { lat: 25.0175, lon: 121.5397 },
  "雙園": { lat: 25.0232, lon: 121.4925 },
  "中洲": { lat: 25.1235, lon: 121.4608 }
};

// 六級雨量分類色彩系統
const THRESHOLDS = [
  { min: 0,    max: 0.01, label: '無雨', color: [42,  58,  90],  mapColor: [135, 206, 250] }, // 天空色
  { min: 0.01, max: 1,    label: '微雨', color: [0,   212, 255], mapColor: [255, 223, 0] },   // 太陽黃
  { min: 1,    max: 4,    label: '小雨', color: [0,   255, 136], mapColor: [0, 255, 136] },    // 綠色
  { min: 4,    max: 10,   label: '中雨', color: [255, 184, 0],   mapColor: [255, 184, 0] },   // 黃色
  { min: 10,   max: 20,   label: '大雨', color: [255, 107, 0],   mapColor: [255, 107, 0] },   // 橘色
  { min: 20,   max: 9999, label: '豪雨', color: [255, 23,  68],  mapColor: [255, 23, 68] }    // 紅色
];

const COLORS = {
  panel:   [10,  16,  32,  235], // 左側面板底色 (微調增加不透明度)
  panelHov:[17,  32,  64,  245], // 面板項目 Hover 狀態
  txt:     [220, 235, 255],      // 主文字
  txt2:    [130, 160, 190],      // 次要文字
  txt3:    [58,  90,  122],      // 說明文字
  cyan:    [0,   212, 255],      // 科技青色
  red:     [255, 23,  68]        // 統一紅色圓標顏色
};

// ==========================================
// 3. 全域狀態變數
// ==========================================
let stations = [];
let displayRain = {};       // 動態 lerp 動畫插值
let isLoading = true;
let dataTime = "未取得";     // 顯示 OpenData 資料產生時間
let hoveredStationNo = -1;  // 當前被選中/滑鼠移入的測站代碼

// 左側面板規格（優化縮小字體與高度以容納 23 筆資料）
let panelW = 280;
let panelItemH = 26;        // 縮小高度防止超出螢幕

// 右上角特效粒子
let weatherParticles = [];

// ==========================================
// 4. p5.js 生命週期
// ==========================================
function setup() {
  canvas = createCanvas(windowWidth, windowHeight);
  
  // 初始化地圖並綁定
  trainMap = mappa.tileMap(mapOptions);
  trainMap.overlay(canvas);

  // 啟動 API 資料擷取
  fetchRainData();
  
  // 每 5 分鐘自動更新
  setInterval(fetchRainData, 300000);

  // 初始化右上角氣象粒子
  for(let i=0; i<40; i++) {
    weatherParticles.push({
      x: random(width - 150, width - 20),
      y: random(20, 120),
      speed: random(1, 3),
      size: random(2, 5)
    });
  }
}

function draw() {
  // 每幀清除畫布，以便 Leaflet 地圖拖動時 p5.js 圖層能重新同步
  clear();
  
  // 處理數值平滑過渡動畫 (lerp)
  stations.forEach(s => {
    if (displayRain[s.stationNo] === undefined) displayRain[s.stationNo] = 0;
    displayRain[s.stationNo] = lerp(displayRain[s.stationNo], s.rain, 0.1);
  });

  if (isLoading) {
    drawLoadingScreen();
    return;
  }

  // 1. 繪製真實經緯度測站數據點與站名 (地圖層)
  drawMapPoints();

  // 2. 繪製左側測站雨量資訊面板 (UI 層)
  drawLeftPanel();

  // 3. 繪製右上角天氣動態視覺特效與顏色分類標示面板
  drawRightWidgets();
}

// ==========================================
// 5. 資料請求與強置配對邏輯
// ==========================================
async function fetchRainData() {
  isLoading = true;
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`HTTP 錯誤! 狀態碼: ${response.status}`);
    
    const rawData = await response.json();
    
    // 建立一個對應表，用來比對 API 資料 (包含簡繁體與字詞容錯)
    let apiMap = {};
    rawData.forEach(item => {
      let name = String(item.stationName || '').trim();
      // 容錯轉換：若 API 名稱是 "臺灣大學" 也能對應到對照表的 "台灣大學(新)"
      if (name === "臺灣大學") name = "台灣大學(新)";
      apiMap[name] = item;
    });

    // 強置以我們要求的 23 筆測站清單為基準建立資料，確保「每一站都會顯示」
    let idx = 1;
    stations = Object.keys(stationCoords).map(targetName => {
      let matched = apiMap[targetName];
      
      // 如果 API 裡找不到，或是資料不全，給予預設值 0.0
      let rainVal = matched ? Math.max(0, parseFloat(matched.rain) || 0) : 0.0;
      let sNo = matched ? String(matched.stationNo).trim() : "FIXED_" + idx++;
      let rTime = matched ? String(matched.recTime).trim() : new Date().toLocaleString();

      return {
        stationNo: sNo,
        stationName: targetName,
        rain: rainVal,
        recTime: rTime
      };
    });

    // 取得時間
    let validItem = stations.find(s => !s.stationNo.startsWith("FIXED"));
    dataTime = validItem ? validItem.recTime : new Date().toLocaleString();

  } catch (err) {
    console.error("無法經由代理伺服器取得即時資料，啟用 23 站預設測試資料：", err);
    // 網路斷線或 API 異常時的退場緩衝機制：直接生成 23 站的隨機示範數據
    let mockTime = new Date().toLocaleString();
    stations = Object.keys(stationCoords).map((targetName, i) => {
      return {
        stationNo: "MOCK_" + i,
        stationName: targetName,
        rain: i % 4 === 0 ? random(0.5, 15) : 0.0, // 隨機製造一些雨量做動態測試
        recTime: mockTime
      };
    });
    dataTime = mockTime + " (測試模式)";
  } finally {
    isLoading = false;
  }
}

// ==========================================
// 6. 繪製組件邏輯
// ==========================================

// 繪製統一的紅色圓標，並直接在地圖上標註站名
function drawMapPoints() {
  let activePopup = null; 

  stations.forEach(s => {
    let coord = stationCoords[s.stationName];
    if (!coord) return;

    // 將經緯度轉換為網頁畫布像素座標
    let pix = trainMap.latLngToPixel(coord.lat, coord.lon);
    
    let isHovered = (s.stationNo === hoveredStationNo);
    
    // 當滑鼠移到圓點或面板項目時，直徑會加大（10px -> 24px）
    let radius = isHovered ? 24 : 10;

    push();
    // 1. 繪製外圈發光擴散效果 (紅色半透明)
    let pulse = isHovered ? map(sin(frameCount * 0.1), -1, 1, 4, 12) : 0;
    fill(COLORS.red[0], COLORS.red[1], COLORS.red[2], isHovered ? 120 : 40);
    noStroke();
    circle(pix.x, pix.y, radius + pulse);

    // 2. 繪製中心主要「紅色圓標」
    stroke(255, isHovered ? 255 : 180);
    strokeWeight(isHovered ? 2 : 1);
    fill(...COLORS.red);
    circle(pix.x, pix.y, radius);
    
    // 3. 在地圖圓標旁直接繪製「站名」文字
    textAlign(LEFT, CENTER);
    textFont('Noto Sans TC');
    textStyle(isHovered ? BOLD : NORMAL);
    textSize(11);
    
    // 繪製文字黑色外框陰影，防止地圖太亮看不清字
    fill(0, 0, 0, 220);
    text(s.stationName, pix.x + (radius/2) + 6, pix.y + 1);
    
    // 繪製主文字 (Hover 時變青色高亮，平時為白色)
    fill(isHovered ? COLORS.cyan : [255, 255, 255]);
    text(s.stationName, pix.x + (radius/2) + 5, pix.y);
    pop();

    // 滑鼠 Hover 碰撞偵測 (以圓標中心計算)
    let d = dist(mouseX, mouseY, pix.x, pix.y);
    if (d < radius / 2 + 3) {
      hoveredStationNo = s.stationNo; 
      let level = getRainLevel(s.rain);
      activePopup = {
        x: pix.x,
        y: pix.y,
        name: s.stationName,
        rain: s.rain,
        level: level.label
      };
    }
  });

  // 如果觸發 Hover，繪製 Tooltip 浮動資訊視窗
  if (activePopup) {
    drawTooltip(activePopup.x, activePopup.y, activePopup.name, activePopup.rain, activePopup.level);
  }
}

// 繪製左側數據監測面板 (優化間距，完整容納 23 站)
function drawLeftPanel() {
  push();
  fill(...COLORS.panel);
  noStroke();
  rect(0, 0, panelW, height);
  
  fill(...COLORS.cyan);
  textFont('Rajdhani');
  textSize(20);
  text("TAIPEI RAIN MONITOR", 20, 28);
  
  fill(...COLORS.txt2);
  textFont('Noto Sans TC');
  textSize(11);
  text(`即時測站總數：23 站`, 20, 48);
  text(`資料觀測時間：${dataTime}`, 20, 64);
  
  stroke(...COLORS.txt3);
  line(15, 74, panelW - 15, 74);
  noStroke();

  let itemStartY = 82;
  let mouseInPanel = mouseX > 0 && mouseX < panelW && mouseY > itemStartY;
  
  stations.forEach((s, i) => {
    let itemY = itemStartY + i * panelItemH;
    
    // 防止太矮的螢幕超出邊界範圍
    if (itemY + panelItemH > height) return;

    let isItemHovered = false;

    if (mouseInPanel && mouseY > itemY && mouseY < itemY + panelItemH) {
      hoveredStationNo = s.stationNo; 
      isItemHovered = true;
    }
    
    if (s.stationNo === hoveredStationNo) {
      isItemHovered = true;
    }

    if (isItemHovered) {
      fill(...COLORS.panelHov);
      rect(4, itemY, panelW - 8, panelItemH, 4);
    }

    // 繪製站名與序號
    textAlign(LEFT, CENTER);
    textFont('Noto Sans TC');
    textSize(12);
    fill(isItemHovered ? 255 : COLORS.txt2[0]);
    text(`${String(i+1).padStart(2, '0')}.`, 12, itemY + panelItemH / 2);
    
    fill(isItemHovered ? COLORS.cyan : COLORS.txt[0]);
    text(s.stationName, 34, itemY + panelItemH / 2);

    // 繪製雨量數據小標籤
    let level = getRainLevel(s.rain);
    fill(...level.color);
    rect(panelW - 80, itemY + 3, 68, panelItemH - 6, 3);

    fill(0);
    textAlign(CENTER, CENTER);
    textFont('Share Tech Mono');
    textSize(11);
    text(`${s.rain.toFixed(1)} mm`, panelW - 80 + 34, itemY + panelItemH / 2);
  });
  pop();
}

// 繪製右上角動態天氣特效面板、分類對照表
function drawRightWidgets() {
  push();
  let widgetW = 200;
  fill(10, 16, 32, 200);
  rect(width - widgetW - 20, 20, widgetW, 250, 6);
  
  let totalRain = stations.reduce((sum, s) => sum + s.rain, 0);
  let isRaining = totalRain > 0.5;

  if (!isRaining) {
    let sunX = width - 120;
    let sunY = 75;
    fill(255, 184, 0, 40);
    circle(sunX, sunY, 50 + sin(frameCount * 0.05) * 5);
    fill(255, 120, 0);
    circle(sunX, sunY, 35);
    
    textAlign(CENTER, CENTER);
    fill(...COLORS.txt);
    textSize(14);
    text("全市當前：晴朗無雨", width - 120, 130);
  } else {
    weatherParticles.forEach(p => {
      stroke(0, 212, 255, 150);
      line(p.x, p.y, p.x + 1, p.y + p.size);
      p.y += p.speed;
      if (p.y > 115) {
        p.y = 30;
        p.x = random(width - 190, width - 30);
      }
    });
    noStroke();
    textAlign(CENTER, CENTER);
    fill(...COLORS.cyan);
    textSize(14);
    text("全市當前：動態降雨中", width - 120, 130);
  }

  let legendStartY = 160;
  textSize(11);
  textAlign(LEFT, CENTER);
  text("雨量分類標準對照：", width - widgetW, legendStartY - 15);

  THRESHOLDS.forEach((t, index) => {
    let legY = legendStartY + index * 16;
    fill(...t.mapColor);
    rect(width - widgetW, legY - 5, 12, 10, 2);
    
    fill(...COLORS.txt2);
    let rangeText = t.max === 9999 ? `≥ ${t.min} mm` : `${t.min}~${t.max} mm`;
    text(`${t.label} (${rangeText})`, width - widgetW + 20, legY);
  });
  pop();
}

// 繪製滑鼠浮動資訊視窗
function drawTooltip(x, y, name, rain, levelLabel) {
  push();
  let tipW = 140;
  let tipH = 65;
  let tx = x + 15 + tipW > width ? x - tipW - 15 : x + 15;
  let ty = y - 30;

  fill(5, 9, 23, 240);
  stroke(...COLORS.cyan);
  strokeWeight(1);
  rect(tx, ty, tipW, tipH, 4);

  noStroke();
  textAlign(LEFT, TOP);
  fill(255);
  textSize(13);
  text(name, tx + 12, ty + 10);
  
  textSize(11);
  fill(...COLORS.txt2);
  text(`警戒分級: ${levelLabel}`, tx + 12, ty + 28);
  
  textFont('Share Tech Mono');
  textSize(14);
  fill(...COLORS.cyan);
  text(`Rain: ${rain.toFixed(1)} mm`, tx + 12, ty + 44);
  pop();
}

// 輔助函式：取得雨量分級
function getRainLevel(mm) {
  for (const t of THRESHOLDS) {
    if (mm >= t.min && mm < t.max) return t;
    if (mm >= t.min && t.max === 9999) return t;
  }
  return THRESHOLDS[0];
}

function drawLoadingScreen() {
  background(6, 11, 24);
  textAlign(CENTER, CENTER);
  fill(...COLORS.cyan);
  textSize(20);
  text("連線臺北市政府 OpenData 代理伺服器中...", width / 2, height / 2);
}

function mouseMoved() {
  if (mouseX > panelW) {
    hoveredStationNo = -1; 
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}