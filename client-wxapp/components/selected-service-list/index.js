Component({
  properties: {
    services: {
      type: Array,
      value: [],
      observer() { this.recalculate(); }
    },
    addText: {
      type: String,
      value: '继续添加系统服务'
    },
    emptyTitle: {
      type: String,
      value: '点击选择服务项目'
    },
    emptySubtitle: {
      type: String,
      value: '从您的服务库中挑选，可单选或多选组合'
    },
    showEmpty: {
      type: Boolean,
      value: false
    },
    showSummary: {
      type: Boolean,
      value: true
    }
  },
  data: {
    subtotalText: '0.00',
    durationText: '—'
  },
  lifetimes: {
    attached() {
      this.recalculate();
    }
  },
  methods: {
    recalculate() {
      const services = this.data.services || [];
      let totalFen = 0;
      let totalMins = 0;
      services.forEach(item => {
        const p = item.customPrice !== undefined && item.customPrice !== '' ? Number(item.customPrice) : Number(item.defaultPrice || item.price || 0);
        totalFen += Math.round((Number.isFinite(p) && p >= 0 ? p : 0) * 100);
        totalMins += Number(item.durationMinutes || 0);
      });
      const durationText = totalMins > 0
        ? (totalMins % 60 === 0
            ? `${totalMins / 60}小时起`
            : (totalMins >= 60
                ? `${Math.floor(totalMins / 60)}小时${totalMins % 60}分钟起`
                : `${totalMins}分钟起`))
        : '—';
      this.setData({
        subtotalText: (totalFen / 100).toFixed(2),
        durationText
      });
    },
    onPriceInput(e) {
      const id = String(e.currentTarget.dataset.id);
      const value = e.detail.value;
      this.triggerEvent('pricechange', { id, value });
    },
    onRemove(e) {
      const id = String(e.currentTarget.dataset.id);
      this.triggerEvent('remove', { id });
    },
    onAdd() {
      this.triggerEvent('add');
    }
  }
});
