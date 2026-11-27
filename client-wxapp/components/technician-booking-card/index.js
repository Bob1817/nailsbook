Component({
  properties: {
    order: { type: Object, value: {} },
    variant: { type: String, value: 'compact' },
    unreadCount: { type: Number, value: 0 },
    unreadConversations: { type: Array, value: [] },
    heroTitle: { type: String, value: '下一单' },
    heroSubtitle: { type: String, value: '最近的预约安排' }
  },
  data: { confirming: null, quoting: null },
  methods: {
    openMessages() { this.triggerEvent('openmessages'); },
    openConversation(e) {
      const item = e.currentTarget.dataset.item || {};
      this.triggerEvent('openconversation', item);
    },
    open() { this.triggerEvent('open', { id: this.data.order.id }); },
    navigate() { this.triggerEvent('navigate', { id: this.data.order.id }); },
    contact() { this.triggerEvent('contact', { phone: this.data.order.customerPhone }); },
    message() {
      const order = this.data.order || {};
      this.triggerEvent('message', {
        clientId: order.clientUserId || (order.customer && order.customer.clientUserId),
        id: order.id,
        customerId: order.customerId || (order.customer && order.customer.id),
        customerName: order.customerName || (order.customer && order.customer.name) || '',
        phone: order.customerPhone || (order.customer && order.customer.phone) || (order.clientUser && order.clientUser.phone) || '',
        wechat: order.customerWechat || (order.clientUser && order.clientUser.wechat) || (order.customer && order.customer.wechat) || ''
      });
    },
    refuse() { this.triggerEvent('refuse', { id: this.data.order.id }); },
    confirm() {
      if (this.data.variant === 'confirmation' || this.data.variant === 'hero') {
        this.triggerEvent('confirm', { id: this.data.order.id });
        return;
      }
      // 待我确认：列表卡片内直接打开确认排期弹层
      this.setData({ confirming: this.data.order });
    },
    closeConfirmDialog() { this.setData({ confirming: null }); },
    onConfirmDialogSaved() { this.setData({ confirming: null }); this.triggerEvent('confirmed', { id: this.data.order.id }); },
    quote() {
      if (this.data.variant === 'hero') {
        this.triggerEvent('quote', { id: this.data.order.id });
        return;
      }
      this.setData({ quoting: this.data.order });
    },
    closeQuoteDialog() { this.setData({ quoting: null }); },
    onQuoteDialogSaved() {
      this.setData({ quoting: null });
      this.triggerEvent('quoted', { id: this.data.order.id });
    },
    withdrawQuote() { this.triggerEvent('withdrawquote', { id: this.data.order.id }); },
    editBooking() { this.triggerEvent('editbooking', { id: this.data.order.id }); },
    reject() { this.triggerEvent('reject', { id: this.data.order.id }); },
    cancel() { this.triggerEvent('cancel', { id: this.data.order.id }); },
    complete() { this.triggerEvent('complete', { id: this.data.order.id }); },
    uploadWork() { this.triggerEvent('uploadwork', { id: this.data.order.id }); },
    viewWork() {
      const order = this.data.order || {};
      const workId = order._workId || ((order.worksFromOrder && order.worksFromOrder[0] && order.worksFromOrder[0].id) || order.workId);
      this.triggerEvent('viewwork', { id: order.id, workId });
    },
    record() {
      const order = this.data.order || {};
      this.triggerEvent('record', {
        id: order.id,
        recordId: order.serviceRecord && order.serviceRecord.id,
        isComplete: order._recordCompleted
      });
    },
    rebook() { this.triggerEvent('rebook', { id: this.data.order.id }); }
  }
});
