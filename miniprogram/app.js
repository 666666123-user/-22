// app.js
App({
  onLaunch() {
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: "cloud1-5go3wuv57cd9e780", // ✅ 已填入你的环境 ID
        traceUser: true
      });
    }
  },
  globalData: {}
});
