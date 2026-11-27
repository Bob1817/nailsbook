const { openTechnicianWechatContact } = require('../../utils/contact-helper');

Component({
  options: {
    multipleSlots: true
  },
  properties: {
    artist: { type: Object, value: {} },
    subtitle: { type: String, value: '' },
    showStatus: { type: Boolean, value: false },
    showDefaultBadge: { type: Boolean, value: false },
    showServiceTypes: { type: Boolean, value: false },
    showBio: { type: Boolean, value: false },
    showContactActions: { type: Boolean, value: false },
    showHomeLink: { type: Boolean, value: false },
    showArrow: { type: Boolean, value: false },
    selectable: { type: Boolean, value: false },
    selected: { type: Boolean, value: false },
    clickable: { type: Boolean, value: true },
    cardStyle: { type: String, value: 'card' } // 'card' | 'embedded' | 'flat'
  },
  data: {
    displayName: '美甲师',
    avatarUrl: '',
    metaLine: '',
    bioText: '',
    badgeText: '',
    serviceTypeTags: [],
    statusText: '',
    statusTone: 'open',
    hasPhone: false,
    hasWechat: false,
    phoneNumber: '',
    wechatId: ''
  },
  observers: {
    'artist, subtitle, showDefaultBadge, showStatus, showServiceTypes': function (artist, subtitle, showDefaultBadge, showStatus, showServiceTypes) {
      const a = artist || {};
      const displayName = String(a.name || a.techName || '美甲师').trim() || '美甲师';
      const avatarUrl = String(a.avatarUrl || a.avatar || a.techAvatar || '').trim();
      const city = String(a.city || '').trim();
      const expYears = Number(a.experienceYears || 0);
      const specialtiesText = String(a.specialtiesText || '').trim();
      const hasShopService = Boolean(a.shopService) && (!Array.isArray(a.shopAddresses) || a.shopAddresses.some(s => s && s.enabled !== false));
      const hasHomeService = Boolean(a.homeService);
      const serviceTypeTags = [];
      if (showServiceTypes) {
        if (hasShopService) serviceTypeTags.push('到店美甲');
        if (hasHomeService) serviceTypeTags.push('上门美甲');
      }
      const serviceTag = hasShopService ? '到店美甲' : '';
      const computedMeta = [
        city,
        expYears > 0 ? `从业${expYears}年` : '',
        specialtiesText,
        !expYears && !specialtiesText ? serviceTag : ''
      ].filter(Boolean).join(' · ');
      const metaLine = showServiceTypes
        ? String(subtitle || '').trim()
        : String(subtitle || a.metaLine || computedMeta || '').trim();
      const bioText = String(a.bio || '').trim();

      let badgeText = '';
      if (showDefaultBadge) {
        badgeText = (a.relationship && a.relationship.membershipName) || a.badgeText || (a.isDefault ? '默认' : '');
      }

      let statusText = '';
      let statusTone = 'open';
      if (showStatus) {
        if (a.bindingStatus === 'pending') {
          statusText = '等待美甲师确认';
          statusTone = 'pending';
        } else if (a.statusLabel) {
          statusText = a.statusLabel;
          statusTone = a.statusTone || 'open';
        } else if (a.acceptingBookings === false || a.status === 'inactive') {
          statusText = '休息中';
          statusTone = 'closed';
        } else {
          statusText = '接单中';
          statusTone = 'open';
        }
      }

      const phoneNumber = String(a.phone || a.techPhone || '').trim();
      const wechatId = String(
        a.wechat ||
        a.techWechat ||
        (a.socialMedia && a.socialMedia.wechat) ||
        ''
      ).trim();

      this.setData({
        displayName,
        avatarUrl,
        metaLine,
        bioText,
        badgeText,
        serviceTypeTags,
        statusText,
        statusTone,
        hasPhone: Boolean(phoneNumber),
        hasWechat: Boolean(wechatId),
        phoneNumber,
        wechatId
      });
    }
  },
  methods: {
    onCardTap() {
      if (!this.properties.clickable && !this.properties.selectable) return;
      const a = this.properties.artist || {};
      this.triggerEvent('cardtap', { id: a.id || a.techId || '', artist: a });
    },
    onAvatarTap() {
      const a = this.properties.artist || {};
      this.triggerEvent('avatartap', { id: a.id || a.techId || '', artist: a });
    },
    onCallTap() {
      const phone = this.data.phoneNumber;
      const a = this.properties.artist || {};
      this.triggerEvent('call', { phone, artist: a });
      if (!phone) {
        wx.showToast({ title: '美甲师暂未留存联系电话', icon: 'none' });
        return;
      }
      wx.makePhoneCall({ phoneNumber: phone });
    },
    onWechatTap() {
      const wechat = this.data.wechatId;
      const a = this.properties.artist || {};
      this.triggerEvent('wechat', { wechat, phone: this.data.phoneNumber, artist: a });
      openTechnicianWechatContact({
        wechat,
        phone: this.data.phoneNumber,
        name: this.data.displayName
      });
    }
  }
});
