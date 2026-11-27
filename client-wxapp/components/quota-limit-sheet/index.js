const RESOURCE_MAP = {
  works: {
    title: '作品发布额度已达上限',
    iconText: '🎨',
    desc: '当前套餐的作品发布额度已用满。作品是手艺人展示原创设计、沉淀个人品牌与吸引客户的核心资产。',
    upgradeBenefit: '升级入门版可发布 300 篇作品，高阶版可发布 1500 篇'
  },
  customers: {
    title: '专属客户档案已达上限',
    iconText: '👥',
    desc: '当前套餐的客户档案管理额度已达上限。专属客户档案用于沉淀客人的甲型特征、色彩喜好与避坑提醒。',
    upgradeBenefit: '升级入门版可管理 150 位客户，高阶版支持 500 位'
  },
  monthlyBookings: {
    title: '本月预约接待已达上限',
    iconText: '📅',
    desc: '当前套餐本月预约接待单数已达上限。升级套餐可解锁更多接单量，助力稳定扩大经营。',
    upgradeBenefit: '升级入门版每月支持 150 单，高阶版支持 500 单，终极版不限量'
  },
  storage: {
    title: '素材存储空间不足',
    iconText: '☁️',
    desc: '当前套餐相册与高清实景存储空间已达上限。升级套餐可畅享更大云存储空间。',
    upgradeBenefit: '升级入门版提供 5GB 空间，高阶版提供 30GB 空间'
  }
};

Component({
  properties: {
    show: {
      type: Boolean,
      value: false
    },
    resource: {
      type: String,
      value: 'works',
      observer: '_updateMeta'
    },
    title: {
      type: String,
      value: ''
    },
    message: {
      type: String,
      value: ''
    },
    currentPlanName: {
      type: String,
      value: '免费版'
    },
    limit: {
      type: Number,
      value: 0
    },
    used: {
      type: Number,
      value: 0
    }
  },

  data: {
    meta: RESOURCE_MAP.works
  },

  lifetimes: {
    attached() {
      this._updateMeta();
    }
  },

  methods: {
    _updateMeta() {
      const res = this.data.resource || 'works';
      const meta = RESOURCE_MAP[res] || {
        title: '当前版本额度已达上限',
        iconText: '⚡',
        desc: '您已达到当前经营版本的资源上限，升级更高版本可解锁更多经营额度与专属功能。',
        upgradeBenefit: '升级版本可解锁更大经营额度与独立品牌工具'
      };
      this.setData({ meta });
    },

    onClose() {
      this.triggerEvent('close');
    },

    onUpgrade() {
      this.triggerEvent('upgrade');
      wx.navigateTo({
        url: '/pages/technician/subscription/index'
      });
      this.triggerEvent('close');
    },

    preventBubble() {}
  }
});
