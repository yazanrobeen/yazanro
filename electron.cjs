/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Electron bootstraper entry file for offline desktop execution.
// ملف تشغيل الإليكترون الفرعي للوصول لتطبيق سطح مكتب بدون انترنت.

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Smart Glass POS Terminal",
    frame: true,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: path.join(__dirname, 'preload.js') // optional preload configuration
    }
  });

  // السحابة الحية لتوفير التحديثات الفورية تلقائياً عند تغيير الكود هنا
  const LIVE_CLOUD_URL = "https://ais-pre-oxekwuavwd7r7nd4vudrvh-542805791119.europe-west1.run.app";

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    // تشغيل التطبيق بالكامل محلياً وبدون انترنت لضمان أقصى سرعة واستقرار وموثوقية، وهو المعيار لنقاط البيع الكاشير
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html')).catch((err) => {
      console.error("تعذر تحميل الملفات المحلية، جاري المحاولة من السحابة الاحتياطية:", err);
      mainWindow.loadURL(LIVE_CLOUD_URL).catch((cloudErr) => {
        console.error("فشل الاتصال بكل من الخادم المحلي والسحابي:", cloudErr);
      });
    });
  }

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

// Bootstrap native events
app.on('ready', createWindow);

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', function () {
  if (mainWindow === null) {
    createWindow();
  }
});

// Register printing IPC listeners to support deep thermal layouts inside Electron containers
ipcMain.on('print-to-printer', (event, options) => {
  if (mainWindow) {
    mainWindow.webContents.print(options || {}, (success, errorType) => {
      if (!success) console.log('Print failure:', errorType);
    });
  }
});
