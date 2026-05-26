let rainData = null;
let errorMessage = "";
const apiUrl = "https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D";
// 改用 corsproxy.io，它在處理帶有多個參數的政府 API 時較為穩定，不會產生 400 錯誤
const proxyUrl = "https://corsproxy.io/?";

function setup() {
  // 建立全螢幕畫布
  createCanvas(windowWidth, windowHeight);
  fetchRainData();
  // 每 5 分鐘 (300,000 毫秒) 自動更新一次資料
  setInterval(fetchRainData, 300000);
}

function fetchRainData() {
  // 透過代理伺服器取得 JSON 資料
  // 移除額外的 cache 參數，並使用 encodeURIComponent 確保原始 API 的參數不會被代理伺服器誤判
  const finalUrl = proxyUrl + encodeURIComponent(apiUrl);
  
  console.log("嘗試抓取資料中...");
  loadJSON(finalUrl, (data) => {
    // corsproxy.io 是透明代理，data 直接就是台北市政府回傳的陣列資料
    if (Array.isArray(data)) {
      rainData = data;
      errorMessage = "";
      console.log("資料更新成功，總共 " + data.length + " 筆。");
    } else {
      errorMessage = "資料格式錯誤（非 JSON 陣列）";
    }
  }, (err) => {
    errorMessage = "無法連線至代理伺服器或目標伺服器封鎖了請求";
    rainData = [];
  });
}

function draw() {
  background(25, 35, 50); // 深藍色背景
  
  if (!rainData) {
    textAlign(CENTER, CENTER);
    textSize(24);
    text("正在取得台北市即時雨量資料...", width / 2, height / 2);
    return;
  }

  // 顯示錯誤訊息（如果有的話）
  if (errorMessage !== "") {
    textAlign(CENTER, CENTER);
    textSize(20);
    fill(255, 100, 100);
    text("錯誤: " + errorMessage, width / 2, height / 2);
    return;
  }

  fill(255);
  // 標題顯示
  textAlign(LEFT, TOP);
  textSize(28);
  fill(100, 200, 255);
  text("台北市即時雨量資訊 (API 介接)", 30, 30);
  
  textSize(14);
  fill(255);
  let x = 30;
  let y = 85;
  let columnWidth = 350;

  // 遍歷所有測站資料並顯示，增加防呆判斷
  for (let i = 0; i < rainData.length; i++) {
    let station = rainData[i];
    let name = station.stationName || "未知測站";
    let rain = station.nowRain !== undefined ? station.nowRain : "無數據";
    let time = station.recTime || "未知時間";
    
    let info = `${name}: ${rain} mm (更新於: ${time})`;
    text(info, x, y);
    
    y += 28;
    // 如果超出畫面高度，則自動換欄顯示
    if (y > height - 40) {
      y = 85;
      x += columnWidth;
    }
    // 如果超出畫面寬度，則停止繪製以防溢出
    if (x > width - columnWidth) break;
  }
}

function windowResized() {
  // 視窗調整大小時，同步更新畫布大小
  resizeCanvas(windowWidth, windowHeight);
}
