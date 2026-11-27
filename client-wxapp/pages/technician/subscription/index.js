const api = require('../../../services/api');
const {
  buildPlanTabs,
  normalizeCurrentSubscription,
  normalizePlans
} = require('../../../utils/subscription');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

Page({
  data: {
    currentPlan: null,
    plans: [],
    planTabs: [],
    activeTabKey: '',
    activeTab: null,
    selectedPlan: null,
    loading: true,
    loadFailed: false,
    payingCode: ''
  },

  onLoad() {
    this.loadSubscription();
  },

  async loadSubscription() {
    this.setData({ loading: true, loadFailed: false });
    try {
      const [sub, rawPlans] = await Promise.all([
        api.technician.subscription.current().catch(() => null),
        api.technician.subscription.plans()
      ]);
      const currentPlan = normalizeCurrentSubscription(sub);
      const currentCode = currentPlan ? currentPlan.planCode : 'free';
      const plans = normalizePlans(rawPlans, currentCode);
      const planTabs = buildPlanTabs(plans);
      const prevTabKey = this.data.activeTabKey;
      const defaultTab =
        (prevTabKey && planTabs.find((t) => t.key === prevTabKey)) ||
        planTabs.find((t) => t.isCurrent) ||
        planTabs.find((t) => t.isRecommended) ||
        planTabs[0] ||
        null;
      const activeTabKey = defaultTab ? defaultTab.key : '';
      const prevPlanCode = this.data.selectedPlan && this.data.selectedPlan.code;
      const selectedPlan = defaultTab
        ? (prevPlanCode && defaultTab.plans.find((p) => p.code === prevPlanCode)) ||
          defaultTab.plans.find((p) => p.isCurrent) ||
          defaultTab.plans.find((p) => p.isRecommended) ||
          defaultTab.plans[0] ||
          null
        : null;
      this.setData({
        currentPlan,
        plans,
        planTabs,
        activeTabKey,
        activeTab: defaultTab,
        selectedPlan,
        loading: false,
        loadFailed: false
      });
    } catch {
      this.setData({ loading: false, loadFailed: true });
    }
  },

  onSelectTab(e) {
    const key = e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.key;
    if (!key || key === this.data.activeTabKey) return;
    const activeTab = (this.data.planTabs || []).find((t) => t.key === key);
    if (!activeTab) return;
    const selectedPlan =
      activeTab.plans.find((p) => p.isRecommended) ||
      activeTab.plans[0] ||
      null;
    this.setData({
      activeTabKey: key,
      activeTab,
      selectedPlan
    });
  },

  onSelectCyclePlan(e) {
    const code = e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.code;
    const activeTab = this.data.activeTab;
    if (!code || !activeTab) return;
    const selectedPlan = activeTab.plans.find((p) => p.code === code);
    if (!selectedPlan) return;
    this.setData({ selectedPlan });
  },

  async waitForPaymentConfirmation(paymentNo) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      try {
        const res = await api.technician.subscription.paymentStatus(paymentNo);
        if (res && (res.paid || (res.payment && res.payment.status === 'paid'))) {
          return { paid: true, payment: res.payment };
        }
        if (res && res.payment && res.payment.status === 'failed') {
          throw new Error(res.payment.unavailableReason || '支付未成功，请重试');
        }
      } catch (err) {
        if (err && err.message && err.message.indexOf('支付未成功') >= 0) throw err;
      }
      if (attempt < 5) await sleep(1500);
    }
    return { paid: false };
  },

  async onPayPlan(e) {
    const dataset = (e && e.currentTarget && e.currentTarget.dataset) || {};
    const codeFromDataset = dataset.code;
    const plan = dataset.plan || (codeFromDataset && this.data.plans.find((p) => p.code === codeFromDataset));
    const targetCode = plan && plan.code ? plan.code : codeFromDataset;
    if (!plan || !targetCode || !plan.canPay || this.data.payingCode) return;

    this.setData({ payingCode: targetCode });
    wx.showLoading({ title: '拉起微信支付...', mask: true });
    let currentPaymentNo = '';

    try {
      let code;
      try {
        const loginRes = await new Promise((resolve, reject) => {
          wx.login({
            success: resolve,
            fail: reject,
            timeout: 5000
          });
        });
        code = loginRes && loginRes.code ? loginRes.code : undefined;
      } catch (loginErr) {
        console.warn('wx.login before pay optional fail', loginErr);
      }

      const idempotencyKey = `sub_${targetCode}_${Date.now()}`;
      const paymentOrder = await api.technician.subscription.createPayment({
        planCode: targetCode,
        idempotencyKey,
        code
      });
      currentPaymentNo = (paymentOrder && paymentOrder.paymentNo) || '';

      wx.hideLoading();

      if (paymentOrder && paymentOrder.zeroPayUpgraded) {
        await this.loadSubscription();
        wx.showToast({ title: '余期全额抵扣，套餐已升级生效', icon: 'success' });
        return;
      }

      const providerPayload = paymentOrder && paymentOrder.providerPayload;
      if (
        !providerPayload ||
        providerPayload.mock ||
        !providerPayload.timeStamp ||
        !providerPayload.nonceStr ||
        !providerPayload.package ||
        !providerPayload.paySign
      ) {
        throw new Error('微信支付通道暂未就绪，请联系管理员在后台完成微信支付配置并校验生效');
      }

      await new Promise((resolve, reject) => {
        wx.requestPayment({
          timeStamp: providerPayload.timeStamp,
          nonceStr: providerPayload.nonceStr,
          package: providerPayload.package,
          signType: providerPayload.signType || 'RSA',
          paySign: providerPayload.paySign,
          success: resolve,
          fail: (err) => {
            if (err && (err.errMsg || '').includes('cancel')) {
              reject(new Error('PAYMENT_CANCELLED'));
            } else {
              reject(err);
            }
          }
        });
      });

      wx.showLoading({ title: '确认支付结果中...', mask: true });
      const confirmed = await this.waitForPaymentConfirmation(paymentOrder.paymentNo);
      wx.hideLoading();

      await this.loadSubscription();

      if (confirmed.paid) {
        wx.showToast({ title: '支付成功，套餐已生效', icon: 'success' });
      } else {
        wx.showModal({
          title: '支付结果确认中',
          content: '微信支付已完成，系统正在同步到账结果。请稍候下拉刷新，如未自动生效可联系在线客服处理。',
          showCancel: false
        });
      }
    } catch (err) {
      wx.hideLoading();
      if (err && err.message === 'PAYMENT_CANCELLED') {
        if (currentPaymentNo && api.technician.subscription.cancelPayment) {
          api.technician.subscription.cancelPayment(currentPaymentNo).catch(() => {});
        }
        wx.showToast({ title: '已取消支付', icon: 'none' });
      } else {
        const msg = (err && (err.message || err.errMsg)) || '支付失败，请重试';
        wx.showModal({
          title: '支付提示',
          content: typeof msg === 'string' ? msg : '支付处理遇到问题，请重试或联系客服',
          showCancel: false
        });
      }
    } finally {
      this.setData({ payingCode: '' });
    }
  }
});
