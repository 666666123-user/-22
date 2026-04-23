const CryptoJS = require('../../utils/crypto-js.min.js');

Page({
  data: {
    dialectList: ['四川方言', '广东粤语', '河南方言', '普通话'],
    currentDialect: '四川方言',
    resultText: '',
    isRecording: false,
    appId: "338c84f1",
    apiKey: "4f442d7b19d55072097307a5c9b9ea86",
    apiSecret: "ZGI2NDZiYjliYzZiN2RmZjFiNGNhYjRh",
    ws: null,
    pendingFilePath: null,
    recordingStartTime: null,
  },

  onLoad() {
    this.initRecorder();
  },

  initRecorder() {
    const rec = wx.getRecorderManager();
    this.recorder = rec;
    rec.onStop((res) => {
      this.setData({ isRecording: false });
      const duration = Date.now() - this.data.recordingStartTime;
      console.log('🎙️ 录音完成，时长:', duration + 'ms');
      this.recognizeWithWebSocket(res.tempFilePath);
    });
    rec.onError((err) => {
      console.error('❌ 录音错误:', err);
      wx.showToast({ title: "录音异常", icon: "none" });
    });
  },

  onRecordTap() {
    if (this.data.isRecording) {
      this.stopRecord();
    } else {
      this.startRecord();
    }
  },

  startRecord() {
    this.setData({ isRecording: true, resultText: "录音中...", recordingStartTime: Date.now() });
    this.recorder.start({
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: "wav"
    });
    wx.showToast({ title: "开始录音", icon: "none" });
  },

  stopRecord() {
    this.setData({ isRecording: false });
    this.recorder.stop();
  },

  // 【核心修复】讯飞实时语音转写 WebSocket 鉴权
  getWebSocketUrl() {
    const host = "iat-api.xfyun.cn";
    const date = new Date().toUTCString();
    const requestLine = "GET /v2/iat HTTP/1.1";
    
    // 签名原文
    const signatureOrigin = `host: ${host}\ndate: ${date}\n${requestLine}`;
    console.log('📝 签名原文:', signatureOrigin);
    
    // HMAC-SHA256 签名
    const signature = CryptoJS.HmacSHA256(signatureOrigin, this.data.apiSecret);
    const signatureBase64 = signature.toString(CryptoJS.enc.Base64);
    console.log('🔐 签名 Base64:', signatureBase64);
    
    // Authorization 字符串
    const authorizationOrigin = `api_key="${this.data.apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signatureBase64}"`;
    console.log('🔑 Authorization原始:', authorizationOrigin);
    
    // 【关键】Authorization 需要 Base64 编码
    const authorization = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(authorizationOrigin));
    console.log('🔑 Authorization Base64:', authorization);
    
    // 构建 URL 参数
    const wsUrl = `wss://${host}/v2/iat?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${host}`;
    console.log('🌐 WebSocket URL:', wsUrl);
    
    return wsUrl;
  },

  // 【修复】使用云函数调用讯飞语音识别（绕过校园网限制）
  recognizeWithWebSocket(filePath) {
    wx.showLoading({ title: "识别中..." });
    console.log('🔊 开始语音识别:', filePath);

    const fs = wx.getFileSystemManager();
    fs.readFile({
      filePath: filePath,
      encoding: 'base64',
      success: (res) => {
        const audioBase64 = res.data;
        
        // 方言映射
        const accentMap = {
          '四川方言': 'si',
          '广东粤语': 'yue',
          '河南方言': 'henan',
          '普通话': 'mandarin'
        };
        
        // 调用云函数
        wx.cloud.callFunction({
          name: 'xfyun_full_bridge',
          data: {
            action: 'recognize',
            audioBase64: audioBase64,
            dialect: this.data.currentDialect
          }
        }).then(res => {
          wx.hideLoading();
          if (res.result.code === 0) {
            this.setData({ resultText: res.result.data || '未能识别到内容' });
            wx.showToast({ title: '识别成功', icon: 'none' });
          } else {
            console.error('❌ 识别错误:', res.result);
            wx.showToast({ title: res.result.message || '识别失败', icon: 'none' });
          }
        }).catch(err => {
          wx.hideLoading();
          console.error('❌ 云函数调用失败:', err);
          wx.showToast({ title: '网络错误，请检查网络', icon: 'none' });
        });
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('❌ 读取音频失败:', err);
        wx.showToast({ title: '读取音频失败', icon: 'none' });
      }
    });
  },

  // 发送音频数据
  sendAudioData(filePath) {
    const fs = wx.getFileSystemManager();
    
    fs.readFile({
      filePath: filePath,
      encoding: 'base64',
      success: (res) => {
        const audioData = res.data;
        console.log('📁 音频数据长度:', audioData.length);
        
        const accentMap = {
          '四川方言': 'sichuan',
          '广东粤语': 'cantonese',
          '河南方言': 'henan',
          '普通话': 'mandarin'
        };

        // 方言大模型使用多方言参数
        const mulaccMap = {
          '四川方言': 'si',
          '广东粤语': 'yue',
          '河南方言': 'henan',
          '普通话': 'mandarin'
        };

        // 第一帧：发送配置（status=0）
        const configFrame = {
          common: { app_id: this.data.appId },
          business: {
            language: "zh_cn",
            accent: mulaccMap[this.data.currentDialect] || 'mandarin',
            domain: "iat",
            vad_eos: 10000,
            dwa: "wpgs"
          },
          data: {
            status: 0,
            format: "audio/L16;rate=16000",
            encoding: "raw",
            audio: ""
          }
        };
        
        console.log('📤 发送配置帧');
        this.ws.send({ data: JSON.stringify(configFrame) });

        // 第二帧：发送音频数据（status=1）
        setTimeout(() => {
          const audioFrame = {
            data: {
              status: 1,
              format: "audio/L16;rate=16000",
              encoding: "raw",
              audio: audioData
            }
          };
          console.log('📤 发送音频帧');
          this.ws.send({ data: JSON.stringify(audioFrame) });

          // 第三帧：发送结束帧（status=2）
          setTimeout(() => {
            const endFrame = {
              data: {
                status: 2,
                format: "audio/L16;rate=16000",
                encoding: "raw",
                audio: ""
              }
            };
            console.log('📤 发送结束帧');
            this.ws.send({ data: JSON.stringify(endFrame) });
          }, 100);
        }, 100);
      },
      fail: (err) => {
        console.error('❌ 读取音频失败:', err);
        wx.hideLoading();
        wx.showToast({ title: '读取音频失败', icon: 'none' });
      }
    });
  },

  playVoice() {
    const { resultText } = this.data;
    if (!resultText || resultText === "录音中...") {
      wx.showToast({ title: "请先录音识别", icon: "none" });
      return;
    }
    const voice_map = {
      "四川方言": "aisjiuxu",
      "广东粤语": "aisxping",
      "河南方言": "aisliliang",
      "普通话": "xiaoyan"
    };
    const ts = Date.now() + "";
    const param = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(JSON.stringify({
      voice_name: voice_map[this.data.currentDialect],
      text: resultText
    })));
    wx.request({
      url: "https://api.xfyun.cn/v1/engine/synthesis",
      method: "POST",
      header: {
        "X-Appid": this.data.appId,
        "X-CurTime": ts,
        "X-Param": param,
        "X-CheckSum": CryptoJS.MD5(this.data.apiKey + ts + param).toString()
      },
      responseType: "arraybuffer",
      success: (res) => {
        const p = wx.env.USER_DATA_PATH + "/voice.mp3";
        wx.getFileSystemManager().writeFile({
          filePath: p, data: res.data, encoding: "binary",
          success: () => {
            const a = wx.createInnerAudioContext();
            a.src = p; a.play();
            wx.showToast({ title: "播放中" });
          }
        });
      }
    })
  },

  copyText() {
    const { resultText } = this.data;
    if (!resultText || resultText === "录音中...") {
      wx.showToast({ title: "暂无结果", icon: "none" });
      return;
    }
    wx.setClipboardData({ data: resultText });
    wx.showToast({ title: "复制成功" });
  },

  onDialectChange(e) {
    this.setData({ currentDialect: this.data.dialectList[e.detail.value] });
  }
});
