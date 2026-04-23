// pages/dialectArchive/dialectArchive.js
Page({
  data: {
    categoryList: ["全部", "方言童谣", "方言谚语", "方言故事", "方言戏曲", "民俗方言"], // 档案分类
    selectedCategory: "全部", // 默认选中全部
    // 模拟档案数据（实际从云开发数据库读取）
    archiveList: [
      {
        id: 1,
        title: "四川方言童谣：数鸭子",
        desc: "门前大桥下，游过一群鸭，快来快来数一数，二四六七八...（方言版）",
        category: "方言童谣",
        imgUrl: "/images/archive1.png"
      },
      {
        id: 2,
        title: "河南方言谚语：早起的鸟儿有虫吃",
        desc: "河南方言版：早起哩鸟儿有虫儿吃，做人得勤快，不能偷懒。",
        category: "方言谚语",
        imgUrl: "/images/archive2.png"
      },
      {
        id: 3,
        title: "粤语方言故事：田螺姑娘",
        desc: "从前有个后生仔，每日上山耕田，返屋企发现有人做好饭...（粤语讲述）",
        category: "方言故事",
        imgUrl: "/images/archive3.png"
      }
    ]
  },

  onLoad() {
    this.checkLogin();
    // 实际项目中，这里从云开发数据库读取档案数据
    // this.getArchiveList();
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

  // 选择分类
  selectCategory(e) {
    const category = e.currentTarget.dataset.category;
    this.setData({ selectedCategory: category });
    // 实际项目中，根据分类筛选数据库中的档案
  },

  // 查看档案详情（后续可扩展详情页）
  viewArchive(e) {
    const index = e.currentTarget.dataset.index;
    const { archiveList } = this.data;
    wx.showToast({ title: `查看${archiveList[index].title}详情`, icon: 'none' });
    // 后续可跳转档案详情页：wx.navigateTo({ url: `/pages/archiveDetail/archiveDetail?id=${archiveList[index].id}` });
  },

  // 新增档案（后续可扩展新增页面）
  addArchive() {
    wx.showToast({ title: '即将上线：新增方言档案', icon: 'none' });
    // 后续可跳转新增档案页：wx.navigateTo({ url: '/pages/addArchive/addArchive' });
  },

  // 从云开发数据库读取档案数据（实际对接逻辑）
  getArchiveList() {
    const db = wx.cloud.database();
    db.collection('dialectArchive').get().then(res => {
      this.setData({ archiveList: res.data });
    }).catch(err => {
      wx.showToast({ title: '获取档案失败', icon: 'none' });
    });
  }
})
