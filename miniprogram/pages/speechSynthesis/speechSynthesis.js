// pages/speechSynthesis/speechSynthesis.js
const CryptoJS = require('../../utils/crypto-js.min.js');

Page({
  data: {
    inputText: "",
    dialectList: ["普通话", "四川方言", "广东粤语", "河南方言", "浙江方言"],
    selectedDialect: "四川方言",
    isSynthesized: false,
    isPlaying: false,
    audioContext: null,

    // 👇 已经帮你填好！直接用
    APPID: "338c84f1",
    API_KEY: "4f442d7b19d55072097307a5c9b9ea86",
    SECRET_KEY: "ZGI2NDZiYjliYzZiN2RmZjFiNGNhYjRh"
  },

  onLoad() {
    this.checkLogin();
    this.data.audioContext = wx.createInnerAudioContext();
    this.data.audioContext.onEnded(() => {
      this.setData({ isPlaying: false });
    });
  },

  checkLogin() {
    const user = wx.getStorageSync('userInfo');
    if (!user || !user.account) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => {
        wx.navigateTo({ url: '/pages/login/login' });
      }, 1500);
    }
  },

  goBack() {
    wx.navigateBack({ delta: 1 });
  },

  inputChange(e) {
    const value = e.detail.value;
    if (value.length > 100) {
      wx.showToast({ title: '文本长度不能超过100字', icon: 'none' });
      return;
    }
    this.setData({ inputText: value });
  },

  selectDialect(e) {
    this.setData({ selectedDialect: e.currentTarget.dataset.dialect });
  },

  getVoiceType(dialect) {
    const voiceMap = {
      '普通话': 'xiaoyan',
      '四川方言': 'xixia',
      '广东粤语': 'caishen',
      '河南方言': 'henan',
      '浙江方言': 'zhejiang'
    };
    return voiceMap[dialect] || 'xiaoyan';
  },

  synthesizeSpeech() {
    const { inputText, selectedDialect, APPID, API_KEY, SECRET_KEY } = this.data;
    if (!inputText.trim()) {
      wx.showToast({ title: '请输入文本内容', icon: 'none' });
      return;
    }

    wx.showLoading({ title: `AI合成${selectedDialect}语音中...` });

    const ts = Math.floor(Date.now() / 1000).toString();
    const voiceName = this.getVoiceType(selectedDialect);

    const param = JSON.stringify({
      aue: "lame",
      sfl: 1,
      auf: "audio/L16;rate=16000",
      voice_name: voiceName,
      speed: 50,
      volume: 100,
      pitch: 50,
      text: inputText
    });

    const xParam = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(param));
    const checkSum = CryptoJS.MD5(API_KEY + ts + xParam).toString();

    wx.request({
      url: "https://api.xfyun.cn/v1/engine/synthesis",
      method: "POST",
      header: {
        "X-Appid": APPID,
        "X-CurTime": ts,
        "X-Param": xParam,
        "X-CheckSum": checkSum,
        "Content-Type": "application/json"
      },
      data: param,
      responseType: "arraybuffer",
      success: (res) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          const fs = wx.getFileSystemManager();
          const filePath = `${wx.env.USER_DATA_PATH}/voice.mp3`;
          fs.writeFile({
            filePath: filePath,
            data: res.data,
            encoding: "binary",
            success: () => {
              this.data.audioContext.src = filePath;
              this.data.audioContext.play();
              this.setData({ isSynthesized: true, isPlaying: true });
              wx.showToast({ title: '播放成功', icon: 'success' });
            }
          });
        } else {
          wx.showToast({ title: '合成失败', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  playSpeech() {
    const { audioContext, isPlaying } = this.data;
    if (!audioContext.src) {
      wx.showToast({ title: '请先合成语音', icon: 'none' });
      return;
    }
    if (isPlaying) {
      audioContext.pause();
      this.setData({ isPlaying: false });
    } else {
      audioContext.play();
      this.setData({ isPlaying: true });
    }
  },

  onUnload() {
    if (this.data.audioContext) {
      this.data.audioContext.destroy();
    }
  }
});
