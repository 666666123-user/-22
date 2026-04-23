// pages/index/index.js
Page({
  data: {
    userInfo: {}
  },

  onShow() {
    const user = wx.getStorageSync('userInfo') || {}
    this.setData({ userInfo: user })
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  logout() {
    wx.showModal({
      title: '确认退出',
      success: res => {
        if (res.confirm) {
          wx.removeStorageSync('userInfo')
          this.setData({ userInfo: {} })
          wx.showToast({ title: '已退出' })
        }
      }
    })
  },

  goFeature(e) {
    const name = e.currentTarget.dataset.name
    if (!this.data.userInfo.account) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    // 功能与页面对应跳转
    let url = "";
    switch(name) {
      case "方言识别":
        url = "/pages/speechRecognition/speechRecognition";
        break;
      case "方言合成":
        url = "/pages/speechSynthesis/speechSynthesis";
        break;
      case "方言互译":
        url = "/pages/dialectTranslation/dialectTranslation";
        break;
      case "数字档案":
        url = "/pages/dialectArchive/dialectArchive";
        break;
    }
    wx.navigateTo({ url });
  }
})
