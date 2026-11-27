Component({
  properties: {
    show: { type: Boolean, value: false },
    title: { type: String, value: '选择系统服务' },
    eyebrow: { type: String, value: '已设置的服务项目' },
    services: {
      type: Array,
      value: [],
      observer() { this.filterServices(); }
    },
    selectedIds: {
      type: Array,
      value: [],
      observer(ids) { this.syncSelectedIds(ids); }
    },
    customPrices: {
      type: Object,
      value: {},
      observer() { this.recalculateStats(this.data.draftSelectedMap); }
    },
    showPricing: { type: Boolean, value: true }
  },
  data: {
    searchKeyword: '',
    filteredServices: [],
    draftSelectedMap: {},
    selectedCount: 0,
    totalPriceText: '',
    totalDurationText: ''
  },
  lifetimes: {
    attached() {
      this.syncSelectedIds(this.data.selectedIds);
      this.filterServices();
    }
  },
  methods: {
    syncSelectedIds(ids) {
      const draft = {};
      (ids || []).forEach(id => { draft[String(id)] = true; });
      this.setData({ draftSelectedMap: draft });
      this.recalculateStats(draft);
    },
    onSearchInput(e) {
      const keyword = String(e.detail.value || '').trim().toLowerCase();
      this.setData({ searchKeyword: e.detail.value });
      this.filterServices(keyword);
    },
    clearSearch() {
      this.setData({ searchKeyword: '' });
      this.filterServices('');
    },
    filterServices(keyword) {
      const kw = keyword !== undefined ? keyword : String(this.data.searchKeyword || '').trim().toLowerCase();
      const all = this.data.services || [];
      const filtered = kw
        ? all.filter(s =>
            (s.name && s.name.toLowerCase().includes(kw)) ||
            (s.category && s.category.toLowerCase().includes(kw)) ||
            (s.description && s.description.toLowerCase().includes(kw))
          )
        : all;
      this.setData({ filteredServices: filtered });
    },
    toggleItem(e) {
      const id = String(e.currentTarget.dataset.id);
      const s = (this.data.services || []).find(item => String(item.id) === id);
      if (s && s.configurationValid === false) {
        wx.showToast({ title: '请先完善该服务的价格和时长', icon: 'none' });
        return;
      }
      const draft = { ...this.data.draftSelectedMap };
      if (draft[id]) delete draft[id];
      else draft[id] = true;
      this.setData({ draftSelectedMap: draft });
      this.recalculateStats(draft);
    },
    recalculateStats(draft) {
      const ids = Object.keys(draft);
      const count = ids.length;
      let totalFen = 0;
      let durationMinutes = 0;
      if (this.data.showPricing && count > 0) {
        const idSet = new Set(ids);
        const customs = this.data.customPrices || {};
        (this.data.services || []).forEach(s => {
          const sId = String(s.id);
          if (idSet.has(sId)) {
            const custom = customs[sId];
            const price = custom !== undefined && custom !== '' ? Number(custom) : Number(s.price || 0);
            totalFen += Math.round((Number.isFinite(price) && price >= 0 ? price : 0) * 100);
            durationMinutes += Number(s.durationMinutes || 0);
          }
        });
      }
      const durationText = durationMinutes > 0
        ? (durationMinutes % 60 === 0 ? `${durationMinutes / 60}小时起` : `${durationMinutes}分钟起`)
        : '';
      this.setData({
        selectedCount: count,
        totalPriceText: (this.data.showPricing && count > 0) ? (totalFen / 100).toFixed(2) : '',
        totalDurationText: durationText
      });
    },
    onConfirm() {
      const selectedIds = Object.keys(this.data.draftSelectedMap);
      const idSet = new Set(selectedIds);
      const selectedServices = (this.data.services || []).filter(s => idSet.has(String(s.id)));
      this.triggerEvent('confirm', { selectedIds, selectedServices });
    },
    onClose() {
      this.triggerEvent('close');
    },
    noop() {}
  }
});
