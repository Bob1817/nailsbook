function formatYuanFromFen(fen) {
  const num = Number(fen || 0) / 100;
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

Component({
  options: {
    multipleSlots: true
  },
  properties: {
    title: { type: String, value: '款式与服务报价' },
    subtitle: { type: String, value: '' },
    showHeader: { type: Boolean, value: true },
    work: { type: Object, value: null },
    workLabel: { type: String, value: '预约同款来源' },
    serviceName: { type: String, value: '' },
    serviceLines: { type: Array, value: [] },
    serviceSubtotalFen: { type: Number, value: 0 },
    workPriceFen: { type: Number, value: 0 },
    finalPriceFen: { type: Number, value: 0 },
    priceText: { type: String, value: '' },
    priceLabel: { type: String, value: '组合价格' },
    servicePriceSuperseded: { type: Boolean, value: false },
    workPriceSuperseded: { type: Boolean, value: false },
    priceDifferenceFen: { type: Number, value: 0 },
    pricingDetails: { type: Object, value: null },
    promotion: { type: Object, value: null },
    depositText: { type: String, value: '' },
    actualAmountText: { type: String, value: '' },
    totalDurationMinutes: { type: Number, value: 0 },
    pricingPendingText: { type: String, value: '' },
    offlineNote: { type: String, value: '尾款由您与美甲师线下直接结算 · 平台不抽取任何佣金与代收款' },
    homeFeeText: { type: String, value: '' },
    priceClickable: { type: Boolean, value: false },
    actualClickable: { type: Boolean, value: false },
    cardStyle: { type: String, value: 'card' } // 'card' | 'embedded'
  },
  data: {
    normalizedLines: [],
    subtotalText: '',
    workPriceText: '',
    diffText: '',
    diffType: '',
    coreText: '',
    extrasText: '',
    discountText: '',
    showBreakdown: false,
    showSubtotalRow: false,
    displayMainPrice: '',
    metaLine: '',
    depositPaidFlag: false,
    hasDepositDeduction: false,
    remainingDueYuan: '',
    depositDeductionText: ''
  },
  observers: {
    'serviceLines, serviceSubtotalFen, workPriceFen, finalPriceFen, priceText, servicePriceSuperseded, workPriceSuperseded, priceDifferenceFen, pricingDetails, totalDurationMinutes, depositText': function (
      serviceLines,
      serviceSubtotalFen,
      workPriceFen,
      finalPriceFen,
      priceText,
      servicePriceSuperseded,
      workPriceSuperseded,
      priceDifferenceFen,
      pricingDetails,
      totalDurationMinutes,
      depositText
    ) {
      const lines = (Array.isArray(serviceLines) ? serviceLines : []).map((line) => {
        const qty = Math.max(1, Number(line && line.quantity) || 1);
        const fen = Number((line && (line.subtotalFen != null ? line.subtotalFen : line.unitPriceFen)) || 0);
        const dur = Number((line && line.durationMinutes) || 0);
        return {
          name: (line && (line.name || line.nameSnapshot)) || '美甲服务',
          quantity: qty,
          durationText: (line && line.durationText) || (dur > 0 ? `约 ${dur} 分钟` : ''),
          priceText: (line && line.priceText) || (fen > 0 ? `¥${formatYuanFromFen(fen)}` : '')
        };
      });

      const subFen = Number(serviceSubtotalFen || 0);
      const wFen = Number(workPriceFen || 0);
      const fFen = Number(finalPriceFen || 0);
      const diffFen = Number(priceDifferenceFen || 0);
      const diffType = diffFen > 0 ? 'surcharge' : (diffFen < 0 ? 'discount' : '');
      const diffText = diffFen > 0
        ? `+¥${formatYuanFromFen(diffFen)}`
        : (diffFen < 0 ? `-¥${formatYuanFromFen(Math.abs(diffFen))}` : '');

      const pd = pricingDetails || null;
      const coreText = pd && pd.coreFen != null ? `¥${formatYuanFromFen(pd.coreFen)}` : '';
      const extrasText = pd && Number(pd.extrasFen || 0) > 0 ? `¥${formatYuanFromFen(pd.extrasFen)}` : '';
      const discountText = pd && Number(pd.finalDiscountFen || 0) > 0 ? `-¥${formatYuanFromFen(pd.finalDiscountFen)}` : '';

      const effectiveFen = fFen > 0 ? fFen : subFen;
      // 仅当存在真实差价、原价被覆盖、附加费或优惠时才展示中间明细行，避免与最终报价重复
      const showSubtotalRow = Boolean(subFen > 0 && (servicePriceSuperseded || (effectiveFen > 0 && subFen !== effectiveFen)));
      const showBreakdown = Boolean(
        showSubtotalRow ||
        (wFen > 0 && workPriceSuperseded) ||
        (!pd && diffText) ||
        (pd && (extrasText || discountText || (pd.coreFen != null && Number(pd.coreFen) !== effectiveFen)))
      );

      const displayMainPrice = priceText || (fFen > 0 ? `¥${formatYuanFromFen(fFen)}` : (subFen > 0 ? `¥${formatYuanFromFen(subFen)}` : ''));
      const durationVal = Number(totalDurationMinutes || 0);
      const metaParts = [];
      if (lines.length > 0) metaParts.push(`共 ${lines.length} 项服务`);
      if (durationVal > 0) metaParts.push(`约 ${durationVal} 分钟`);

      const depositStr = String(depositText || '');
      const depositPaidFlag = depositStr.includes('已支付');
      let depositFen = 0;
      const depositMatch = depositStr.match(/¥\s*([\d.]+)/);
      if (depositMatch) {
        depositFen = Math.round(parseFloat(depositMatch[1]) * 100);
      }

      const hasDepositDeduction = Boolean(depositPaidFlag && depositFen > 0 && effectiveFen > depositFen);
      const remainingDueFen = hasDepositDeduction ? Math.max(0, effectiveFen - depositFen) : effectiveFen;
      const remainingDueYuan = formatYuanFromFen(remainingDueFen);
      const depositDeductionText = depositFen > 0 ? `-¥${formatYuanFromFen(depositFen)}` : '';

      this.setData({
        normalizedLines: lines,
        subtotalText: subFen > 0 ? `¥${formatYuanFromFen(subFen)}` : '',
        workPriceText: wFen > 0 ? `¥${formatYuanFromFen(wFen)}` : '',
        diffText,
        diffType,
        coreText,
        extrasText,
        discountText,
        showBreakdown,
        showSubtotalRow,
        displayMainPrice,
        metaLine: metaParts.join(' · '),
        depositPaidFlag,
        hasDepositDeduction,
        remainingDueYuan,
        depositDeductionText
      });
    }
  },
  methods: {
    onWorkTap() {
      this.triggerEvent('worktap', { work: this.properties.work || null });
    },
    onPriceTap() {
      if (!this.properties.priceClickable) return;
      this.triggerEvent('pricetap');
    },
    onActualTap() {
      if (!this.properties.actualClickable) return;
      this.triggerEvent('actualtap');
    }
  }
});
