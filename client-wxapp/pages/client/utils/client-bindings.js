function normalizeBindings(bindings) {
  return bindings.map(b => {
    const technician = b.technician || b;
    const defaultShop = (technician.shopAddresses || []).find(shop => shop.enabled !== false);
    const status = technician.status || 'active';
    const accountUnavailable = ['disabled', 'deleted', 'banned'].includes(status);
    const intakePaused = technician.acceptingBookings === false || status === 'inactive';
    const canBook = !accountUnavailable && !intakePaused;
    const relationship = technician.relationship || {};
    const completedVisits = Number(relationship.completedVisits || 0);
    const savedAmountFen = Number(relationship.savedAmountFen || 0);
    const membership = relationship.membership || null;
    const points = relationship.points;
    const benefits = Array.isArray(relationship.benefits) ? relationship.benefits.filter(Boolean) : [];
    const discountPercent = Number(membership && membership.discountPercent || 0);
    const benefitLabels = [discountPercent > 0 ? `服务减免 ${discountPercent}%` : '', ...benefits].filter(Boolean);
    const nextTier = relationship.nextTier || null;
    const nextUnit = nextTier && ({ visits: '次消费', spend: '元实付', points: '积分' }[nextTier.thresholdType] || '');
    const lastServiceAt = relationship.lastServiceAt ? new Date(relationship.lastServiceAt) : null;
    const lastServiceText = lastServiceAt && !Number.isNaN(lastServiceAt.getTime())
      ? `${lastServiceAt.getMonth() + 1}月${lastServiceAt.getDate()}日`
      : '暂无服务';
    return {
      id: technician.id, name: technician.name || '美甲师', phone: technician.phone || '',
      avatar: technician.avatarUrl || technician.avatar || '', city: technician.city || '',
      bio: technician.bio || '',
      address: defaultShop ? [defaultShop.province, defaultShop.city, defaultShop.district, defaultShop.detailAddress || defaultShop.address].filter(Boolean).join('') : technician.serviceArea || '',
      location: [defaultShop?.name || technician.shopName, technician.city].filter(Boolean).join(' · '),
      status,
      statusLabel: accountUnavailable ? '暂停服务' : intakePaused ? '暂停接单' : '接单中',
      statusTone: canBook ? 'active' : 'inactive',
      canBook, shopService: !!technician.shopService, homeService: !!technician.homeService,
      shopAddresses: technician.shopAddresses || [],
      relationship: {
        lifetimeSpendText: relationship.lifetimeSpend == null ? '待同步' : `¥${Number(relationship.lifetimeSpend).toFixed(2)}`,
        lastServiceAt: relationship.lastServiceAt || '',
        lastServiceText,
        completedVisits,
        savedAmountFen,
        savedAmountText: `¥${(savedAmountFen / 100).toFixed(2)}`,
        membership,
        points,
        membershipName: membership && membership.name || '',
        pointsText: String(points == null ? 0 : points),
        visitsText: String(completedVisits),
        hasBenefits: benefitLabels.length > 0,
        summary: [membership && membership.name, `${completedVisits} 次消费`, points != null ? `${points} 积分` : ''].filter(Boolean).join(' · '),
        benefitSummary: benefitLabels.length ? benefitLabels.join(' · ') : '该美甲师暂未设置会员权益',
        progressSummary: nextTier ? `距${nextTier.name}还差 ${Number(nextTier.remaining || 0)} ${nextUnit}` : ''
      },
      shopName: defaultShop?.name || technician.shopName || '', isDefault: !!b.isDefault,
      showOnProfile: b.showOnProfile !== false,
      bindingStatus: b.bindingStatus || (b.status === 'pending' ? 'pending' : 'active'),
      boundAt: b.boundAt || b.createdAt || ''
    };
  });
}

function bindingSummary(technicians) {
  const sorted = technicians.slice().sort((a,b) => Number(b.isDefault) - Number(a.isDefault) || String(b.boundAt || '').localeCompare(String(a.boundAt || '')) || Number(b.id) - Number(a.id));
  const active = sorted.filter(item => item.bindingStatus === 'active');
  const pendingCount = sorted.filter(item => item.bindingStatus === 'pending').length;
  const visible = active.filter(item => item.showOnProfile);
  const hiddenActiveCount = Math.max(active.length - 5, 0);
  const previewSummary = [
    hiddenActiveCount ? `还有 ${hiddenActiveCount} 位已绑定` : '',
    pendingCount ? `${pendingCount} 位待确认` : ''
  ].filter(Boolean).join(' · ');
  return { technicians: sorted, previewTechnicians: visible.slice(0,5), activeCount: active.length, visibleCount: visible.length, pendingCount, hiddenActiveCount, previewSummary };
}

module.exports = { normalizeBindings, bindingSummary };
