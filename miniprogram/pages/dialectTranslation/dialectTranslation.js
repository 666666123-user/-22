const CryptoJS = require('../../utils/crypto-js.min.js');

Page({
  data: {
    translateType: "dialectToMandarin",
    selectedDialect: "四川方言",
    dialectList: ["四川方言", "广东粤语", "河南方言", "普通话"],
    inputText: "",
    translationResult: "",
    isPlaying: false
  },

  onLoad() {
    this.checkLogin();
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

  onDialectChange(e) {
    const index = e.detail.value;
    const dialect = this.data.dialectList[index];
    this.setData({
      selectedDialect: dialect,
      translationResult: ""
    });
  },

  changeType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({
      translateType: type,
      inputText: "",
      translationResult: ""
    });
  },

  switchDirection() {
    const { translateType } = this.data;
    this.setData({
      translateType: translateType === "dialectToMandarin" ? "mandarinToDialect" : "dialectToMandarin",
      inputText: "",
      translationResult: ""
    });
  },

  inputChange(e) {
    this.setData({ inputText: e.detail.value });
  },

  translate() {
    const { inputText, translateType, selectedDialect } = this.data;
    if (!inputText) {
      wx.showToast({
        title: translateType === "dialectToMandarin" ? '请输入方言文本' : '请输入普通话文本',
        icon: 'none'
      });
      return;
    }

    wx.showLoading({ title: 'AI正在翻译...' });

    const dialectMap = this.getDialectMap(selectedDialect);
    const mandarinMap = this.getMandarinMap(selectedDialect);

    setTimeout(() => {
      wx.hideLoading();
      let result = "";

      if (translateType === "dialectToMandarin") {
        result = this.translateText(inputText, dialectMap, '普通话');
      } else {
        result = this.translateText(inputText, mandarinMap, selectedDialect);
      }

      this.setData({ translationResult: result });
    }, 1500);
  },

  getDialectMap(dialect) {
    const maps = {
      '四川方言': {
        '要得': '好的',
        '要得要得': '好的好的',
        '啥子': '什么',
        '啥子哦': '什么呀',
        '巴适得板': '非常舒服',
        '巴适': '舒服',
        '搞啥子名堂': '搞什么名堂',
        '摆龙门阵': '聊天',
        '雄起': '加油',
        '瓜娃子': '傻子',
        '哈戳戳': '傻乎乎',
        '冲壳子': '吹牛',
        '安逸': '舒服',
        '撇脱': '简单',
        '扎起': '支持',
        '洗白': '结束',
        '不存在': '没关系',
        '恼火': '困难',
        '经佑': '照顾',
        '相因': '便宜',
        '老汉儿': '爸爸',
        '鬼迷日眼': '奇怪',
        '打锤': '打架',
        '毛了': '生气',
        '哦豁': '糟糕',
        '斗是': '就是',
        '硬是': '真是',
        '啷个': '怎么',
        '各人': '自己',
        '归一': '完成',
        '铲铲': '才不是',
        '撇火药': '很差',
        '打摆子': '发抖',
        '冲': '急躁'
      },
      '广东粤语': {
        '做咩': '干什么',
        '唔该': '谢谢',
        '多谢': '谢谢',
        '早晨': '早上好',
        '食饭未': '吃饭了吗',
        '我知啦': '我知道',
        '系呀': '是的',
        '唔系': '不是',
        '几多钱': '多少钱',
        '好好': '很好',
        '慢慢嚟': '慢慢来',
        '走先': '先走',
        '拜拜': '再见',
        '咁样': '这样',
        '冇': '没有',
        '钟意': '喜欢',
        '对唔住': '对不起',
        '俾': '给',
        '睇': '看',
        '食': '吃',
        '饮': '喝',
        '走': '跑',
        '喊': '哭',
        '靓': '漂亮',
        '塞': '差'
      },
      '河南方言': {
        '弄啥呢': '干什么',
        '中不中': '行不行',
        '中': '行',
        '不中': '不行',
        '可得劲': '很舒服',
        '得劲': '舒服',
        '白慌': '别急',
        '类慌': '很累',
        '怼': '做',
        '排场': '有面子',
        '烧包': '炫耀',
        '拾捣': '收拾',
        '俺': '我',
        '抓': '哪',
        '怪': '很',
        '不老少': '很多',
        '咋': '怎么',
        '球': '没有'
      },
      '普通话': {}
    };
    return maps[dialect] || maps['四川方言'];
  },

  getMandarinMap(dialect) {
    const maps = {
      '四川方言': {
        '什么': '啥子',
        '好的': '要得',
        '舒服': '巴适',
        '聊天': '摆龙门阵',
        '加油': '雄起',
        '傻子': '瓜娃子',
        '吹牛': '冲壳子',
        '支持': '扎起',
        '没关系': '不存在',
        '困难': '恼火',
        '便宜': '相因',
        '爸爸': '老汉儿',
        '奇怪': '鬼迷日眼',
        '生气': '毛了',
        '糟糕': '哦豁',
        '就是': '斗是',
        '怎么': '啷个',
        '自己': '各人'
      },
      '广东粤语': {
        '干什么': '做咩',
        '谢谢': '唔该',
        '早上好': '早晨',
        '吃饭了吗': '食饭未',
        '是的': '系呀',
        '不是': '唔系',
        '再见': '拜拜',
        '喜欢': '钟意'
      },
      '河南方言': {
        '干什么': '弄啥呢',
        '行不行': '中不中',
        '舒服': '得劲',
        '别急': '白慌',
        '很多': '不老少',
        '很': '怪'
      },
      '普通话': {}
    };
    return maps[dialect] || maps['四川方言'];
  },

  translateText(text, wordMap, targetLang) {
    let result = text;
    const sortedKeys = Object.keys(wordMap).sort((a, b) => b.length - a.length);

    for (let key of sortedKeys) {
      const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      result = result.replace(regex, wordMap[key]);
    }

    if (result === text) {
      return `（未找到精准翻译）${text}\n\n提示：目前词库支持常用词汇，建议使用语音识别功能`;
    }

    return result;
  },

  playResult() {
    const { translationResult, translateType, selectedDialect, isPlaying } = this.data;

    if (!translationResult || isPlaying) return;

    if (translationResult.includes('未找到精准翻译')) {
      wx.showToast({ title: '暂无语音可播放', icon: 'none' });
      return;
    }

    this.setData({ isPlaying: true });
    wx.showToast({ title: '正在播放...', icon: 'none' });

    const voice_map = {
      "四川方言": "x4_aisjiuxu",
      "广东粤语": "x4_aisxping",
      "河南方言": "x4_aisliliang",
      "普通话": "x4_xiaoyan"
    };

    let voiceLang = translateType === "dialectToMandarin" ? "普通话" : selectedDialect;
    let textToPlay = translationResult;

    // 调用云函数进行语音合成
    wx.cloud.callFunction({
      name: 'xfyun_tts',
      data: {
        text: textToPlay,
        voice_name: voice_map[voiceLang] || "x4_xiaoyan"
      },
      success: (res) => {
        if (res.result && res.result.code === 0 && res.result.data) {
          // 云函数返回base64编码的音频，直接播放
          const base64 = res.result.data;
          const buffer = wx.base64ToArrayBuffer(base64);
          const p = wx.env.USER_DATA_PATH + "/translation_voice.mp3";
          
          wx.getFileSystemManager().writeFile({
            filePath: p,
            data: buffer,
            encoding: "binary",
            success: () => {
              const audio = wx.createInnerAudioContext();
              audio.src = p;
              audio.onEnded(() => {
                this.setData({ isPlaying: false });
                wx.showToast({ title: '播放完成', icon: 'none' });
              });
              audio.onError(() => {
                this.setData({ isPlaying: false });
                wx.showToast({ title: '播放失败', icon: 'none' });
              });
              audio.play();
            },
            fail: () => {
              this.setData({ isPlaying: false });
              wx.showToast({ title: '保存失败', icon: 'none' });
            }
          });
        } else {
          this.setData({ isPlaying: false });
          wx.showToast({ title: res.result?.message || '合成失败', icon: 'none' });
        }
      },
      fail: (err) => {
        this.setData({ isPlaying: false });
        wx.showToast({ title: '调用失败', icon: 'none' });
        console.error('云函数调用失败:', err);
      }
    });
  },

  copyResult() {
    const { translationResult } = this.data;
    if (!translationResult) return;
    wx.setClipboardData({ data: translationResult });
    wx.showToast({ title: '已复制', icon: 'none' });
  }
})
