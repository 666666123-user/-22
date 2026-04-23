// pages/register/register.js
Page({
  data: { account: "", pwd: "" },
  setAccount(e) { this.setData({ account: e.detail.value }) },
  setPwd(e) { this.setData({ pwd: e.detail.value }) },
  register() {
    const { account, pwd } = this.data;
    if (!account || !pwd) {
      wx.showToast({ title: '请填写完整', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '注册中...' });
    const db = wx.cloud.database();
    db.collection('users').where({ account }).get().then(res => {
      if (res.data.length > 0) {
        wx.hideLoading();
        wx.showToast({ title: '账号已存在', icon: 'none' });
      } else {
        db.collection('users').add({ data: { account, pwd } }).then(() => {
          wx.hideLoading();
          wx.showToast({ title: '注册成功' });
          setTimeout(() => wx.navigateBack(), 1500);
        }).catch(err => {
          wx.hideLoading();
          wx.showToast({ title: '注册失败', icon: 'none' });
          console.error(err);
        });
      }
    });
  }
});
