const { app, BrowserWindow } = require("electron");
const path = require("path");
// Panggil logic server.js lu
require("./server.js");

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 800,
    title: "WA Beatcom Monitor",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
    },
  });

  // Tunggu server Express lu nyala, lalu load dashboard-nya
  setTimeout(() => {
    win.loadURL("http://localhost:8000");
  }, 2000);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
