// 登录页 - 真实验证码 + 云函数 + 记住密码 + 云开发登录
Page({
  data: {
    account: "",
    pwd: "",
    captcha: "",
    captchaText: "加载中...",
    rememberPwd: false
  },
  onLoad() {
    this.refreshCaptcha();
    const user = wx.getStorageSync('userInfo');
    if (user && user.remember) {
      this.setData({
        account: user.account,
        pwd: user.pwd,
        rememberPwd: true
      });
    }
  },
  // 刷新验证码（调用云函数）
  refreshCaptcha() {
    wx.cloud.callFunction({
      name: 'captcha'
    }).then(res => {
      this.setData({
        captchaText: res.result.code
      })
    })
  },
  onAccountInput(e) {
    this.setData({ account: e.detail.value })
  },
  onPwdInput(e) {
    this.setData({ pwd: e.detail.value })
  },
  onCaptchaInput(e) {
    this.setData({ captcha: e.detail.value })
  },
  onRememberChange(e) {
    this.setData({ rememberPwd: e.detail.value })
  },
  // 登录
  login() {
    const { account, pwd, captcha, captchaText, rememberPwd } = this.data;
    if (!account || !pwd || !captcha) {
      wx.showToast({ title: '请填写完整', icon: 'none' });
      return;
    }
    if (captcha !== captchaText) {
      wx.showToast({ title: '验证码错误', icon: 'none' });
      this.refreshCaptcha();
      return;
    }
    wx.showLoading({ title: '登录中...' });
    const db = wx.cloud.database();
    db.collection('users').where({
      account, pwd
    }).get().then(res => {
      wx.hideLoading();
      if (res.data.length > 0) {
        wx.showToast({ title: '登录成功' });
        // 记住密码：保存账户和密码
        if (rememberPwd) {
          wx.setStorageSync('userInfo', { account, pwd, remember: true });
        } else {
          wx.setStorageSync('userInfo', { account, remember: false });
        }
        setTimeout(() => {
          wx.navigateBack({ delta: 1 })
        }, 1500);
      } else {
        wx.showToast({ title: '账号或密码错误', icon: 'none' });
        this.refreshCaptcha();
      }
    }).catch(err => {
      wx.hideLoading();
      wx.showToast({ title: '系统错误', icon: 'none' });
    });
  },
  goRegister() {
    wx.navigateTo({ url: '/pages/register/register' });
  }
})
