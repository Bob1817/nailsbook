Component({
  properties: {
    title: { type: String, value: '最终报价调整' },
    caption: { type: String, value: '可根据沟通结果修改折扣价和服务时长' },
    priceLabel: { type: String, value: '最终报价（元）' },
    durationLabel: { type: String, value: '服务时长（小时）' },
    price: { type: String, value: '' },
    placeholderPrice: { type: String, value: '0.00' },
    duration: { type: String, value: '' },
    placeholderDuration: { type: String, value: '0' },
    showDuration: { type: Boolean, value: true },
    differenceText: { type: String, value: '' },
    differenceType: { type: String, value: '' },
    showQuickApply: { type: Boolean, value: false },
    quickApplyText: { type: String, value: '填入服务合计' }
  },
  methods: {
    onPriceInput(e) {
      this.triggerEvent('priceinput', { value: e.detail.value });
    },
    onPriceBlur(e) {
      this.triggerEvent('priceblur', { value: e.detail.value });
    },
    onDurationInput(e) {
      this.triggerEvent('durationinput', { value: e.detail.value });
    },
    onDurationBlur(e) {
      this.triggerEvent('durationblur', { value: e.detail.value });
    },
    onQuickApply() {
      this.triggerEvent('quickapply');
    }
  }
});
