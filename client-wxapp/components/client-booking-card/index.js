Component({
  properties: {
    orderId: { type: Number, value: 0 },
    monthText: { type: String, value: '' },
    dayText: { type: String, value: '' },
    weekdayText: { type: String, value: '' },
    timeText: { type: String, value: '' },
    countdownText: { type: String, value: '' },
    status: { type: String, value: '' },
    statusText: { type: String, value: '' },
    statusClass: { type: String, value: 'status-gray' },
    serviceType: { type: String, value: '' },
    isShopService: { type: Boolean, value: false },
    shopName: { type: String, value: '' },
    technicianName: { type: String, value: '' },
    addressText: { type: String, value: '' },
    paymentSummary: { type: String, value: '' },
    hintText: { type: String, value: '' },
    hintHighlight: { type: Boolean, value: false },
    showNavigation: { type: Boolean, value: false },
    showGuidance: { type: Boolean, value: false },
    hasPhone: { type: Boolean, value: false },
    mode: { type: String, value: 'list' } // 'home' | 'list'
  },
  methods: {
    noop() {},
    onCardTap() {
      this.triggerEvent('cardtap', { id: this.properties.orderId });
    },
    onNavigateTap() {
      this.triggerEvent('navigate', { id: this.properties.orderId });
    },
    onGuidanceTap() {
      this.triggerEvent('guidance', { id: this.properties.orderId });
    },
    onWechatTap() {
      this.triggerEvent('wechat', { id: this.properties.orderId });
    },
    onCallTap() {
      this.triggerEvent('call', { id: this.properties.orderId });
    },
    onAgreeTap() {
      this.triggerEvent('agree', { id: this.properties.orderId });
    },
    onRejectTap() {
      this.triggerEvent('reject', { id: this.properties.orderId });
    }
  }
});
