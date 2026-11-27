const VARIANTS = ['primary', 'secondary', 'text', 'danger'];

Component({
  properties: {
    label: { type: String, value: '' },
    loadingLabel: { type: String, value: '处理中…' },
    variant: { type: String, value: 'primary' },
    loading: { type: Boolean, value: false },
    disabled: { type: Boolean, value: false },
    block: { type: Boolean, value: true },
    compact: { type: Boolean, value: false },
    ariaLabel: { type: String, value: '' },
    openType: { type: String, value: '' }
  },
  observers: {
    variant(value) {
      if (!VARIANTS.includes(value)) this.setData({ variant: 'primary' });
    }
  },
  methods: {
    onTap(e) {
      if (!this.data.disabled && !this.data.loading) this.triggerEvent('tap', e && e.detail);
    },
    onGetPhoneNumber(e) {
      this.triggerEvent('getphonenumber', e && e.detail);
    }
  }
});
