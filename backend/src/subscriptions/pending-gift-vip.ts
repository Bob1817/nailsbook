export const ASSISTANT_GIFT_VIP_REASON = 'assistant_gift_vip';
export const ASSISTANT_GIFT_VIP_DURATION_DAYS = 365;

function normalizeMainlandPhone(raw?: string | null): string | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^\+86/, '')
    .replace(/\s+/g, '');
  return /^1[3-9]\d{9}$/.test(cleaned) ? cleaned : null;
}

function maskPhone(phone: string): string {
  return phone.length === 11
    ? `${phone.slice(0, 3)}****${phone.slice(7)}`
    : phone;
}

/**
 * 检查美甲师手机号是否存在待下发的「购技能包赠 1 年最高版会员」登记记录。
 * 若存在且该账号尚未领取过赠品会员（同一账号不可累加），则立即开通 1 年最高版会员、
 * 将待发记录标记为 fulfilled，并同步更新关联的外部领取单状态。
 * 支持传入 PrismaClient 或 TransactionClient，且对精简单测 mock 安全兼容。
 */
export async function fulfillPendingGiftVipForTechnician(
  prismaOrTx: any,
  technicianId: number,
  rawPhone?: string | null,
): Promise<{
  fulfilled: boolean;
  alreadyClaimed: boolean;
  subscription: any | null;
} | null> {
  if (
    !prismaOrTx?.assistantPendingGiftVip?.findMany ||
    !prismaOrTx?.technicianSubscription
  ) {
    return null;
  }

  let phoneSource = rawPhone ?? null;
  if (prismaOrTx.technician?.findUnique) {
    const tech = await prismaOrTx.technician.findUnique({
      where: { id: technicianId },
      select: { id: true, phone: true, isDemo: true },
    });
    if (!tech || tech.isDemo) {
      return null;
    }
    phoneSource = tech.phone;
  }

  const normalizedPhone = normalizeMainlandPhone(phoneSource);
  if (!normalizedPhone) {
    return null;
  }

  const phoneCandidates = [normalizedPhone, `+86${normalizedPhone}`];
  const pendingRows = await prismaOrTx.assistantPendingGiftVip.findMany({
    where: {
      phone: { in: phoneCandidates },
      status: 'pending',
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

  if (!Array.isArray(pendingRows) || pendingRows.length === 0) {
    return null;
  }

  const now = new Date();
  const masked = maskPhone(normalizedPhone);
  const pendingIds = pendingRows.map((row: any) => row.id);
  const claimIds = Array.from(
    new Set(
      pendingRows
        .map((row: any) => row.externalClaimId)
        .filter((id: unknown): id is number => typeof id === 'number' && id > 0),
    ),
  );

  // 严格执行「同一美甲师账号不可累加」规则
  const priorClaim = await prismaOrTx.subscriptionChange?.findFirst?.({
    where: {
      technicianId,
      reason: ASSISTANT_GIFT_VIP_REASON,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (priorClaim) {
    const currentSub = await prismaOrTx.technicianSubscription.findUnique?.({
      where: { technicianId },
      include: { plan: true },
    });
    const planName = currentSub?.plan?.name || '最高版会员';
    const expiredAt = currentSub?.expiredAt ?? null;

    await prismaOrTx.assistantPendingGiftVip.updateMany({
      where: { id: { in: pendingIds }, status: 'pending' },
      data: {
        status: 'fulfilled',
        fulfilledTechnicianId: technicianId,
        fulfilledPlanName: planName,
        fulfilledExpiredAt: expiredAt,
        fulfilledAt: now,
      },
    });

    if (claimIds.length > 0 && prismaOrTx.assistantExternalClaim?.updateMany) {
      await prismaOrTx.assistantExternalClaim.updateMany({
        where: { id: { in: claimIds } },
        data: {
          vipStatus: 'already_claimed',
          vipMessage: `手机号 ${masked} 此前已领取过购技能包赠送的 1 年「${planName}」（同一账号不可累加），当前会员持续有效。`,
        },
      });
    }

    return {
      fulfilled: false,
      alreadyClaimed: true,
      subscription: currentSub ?? null,
    };
  }

  const highestPlan = await prismaOrTx.subscriptionPlan?.findFirst?.({
    where: {
      status: 'active',
      price: { gt: 0 },
    },
    orderBy: [{ price: 'desc' }, { sortOrder: 'desc' }, { id: 'desc' }],
  });

  if (!highestPlan) {
    return null;
  }

  const existingSub = await prismaOrTx.technicianSubscription.findUnique?.({
    where: { technicianId },
    include: { plan: true },
  });

  const durationMs = ASSISTANT_GIFT_VIP_DURATION_DAYS * 24 * 60 * 60 * 1000;
  const isSameHighestAndActive =
    existingSub &&
    existingSub.planId === highestPlan.id &&
    existingSub.status === 'active' &&
    existingSub.expiredAt &&
    existingSub.expiredAt.getTime() > now.getTime();

  const nextExpiredAt = isSameHighestAndActive
    ? new Date(existingSub.expiredAt.getTime() + durationMs)
    : new Date(now.getTime() + durationMs);

  const subscription = await prismaOrTx.technicianSubscription.upsert({
    where: { technicianId },
    create: {
      technicianId,
      planId: highestPlan.id,
      status: 'active',
      startedAt: now,
      expiredAt: nextExpiredAt,
      lastPaidAmountCents: 0,
    },
    update: {
      planId: highestPlan.id,
      status: 'active',
      startedAt: isSameHighestAndActive ? existingSub.startedAt : now,
      expiredAt: nextExpiredAt,
      cancelledAt: null,
      pendingPlanCode: null,
      changeEffectiveAt: null,
    },
    include: { plan: true },
  });

  const primaryPending = pendingRows[0];
  if (prismaOrTx.subscriptionChange?.create) {
    await prismaOrTx.subscriptionChange.create({
      data: {
        technicianId,
        fromPlanCode: existingSub?.plan?.code || null,
        toPlanCode: highestPlan.code,
        reason: ASSISTANT_GIFT_VIP_REASON,
        effectiveAt: now,
        metadata: JSON.stringify({
          source: primaryPending.source || 'admin_manual',
          pendingGiftVipId: primaryPending.id,
          deliveryLinkId: primaryPending.deliveryLinkId ?? null,
          orderNo: primaryPending.orderNo ?? null,
          externalClaimId: primaryPending.externalClaimId ?? null,
          durationDays: ASSISTANT_GIFT_VIP_DURATION_DAYS,
          maskedPhone: masked,
          planName: highestPlan.name,
          expiredAt: nextExpiredAt.toISOString(),
          autoFulfilledOnRegister: true,
        }),
      },
    });
  }

  await prismaOrTx.assistantPendingGiftVip.updateMany({
    where: { id: { in: pendingIds }, status: 'pending' },
    data: {
      status: 'fulfilled',
      fulfilledTechnicianId: technicianId,
      fulfilledPlanName: highestPlan.name,
      fulfilledExpiredAt: nextExpiredAt,
      fulfilledAt: now,
    },
  });

  if (claimIds.length > 0 && prismaOrTx.assistantExternalClaim?.updateMany) {
    await prismaOrTx.assistantExternalClaim.updateMany({
      where: { id: { in: claimIds } },
      data: {
        vipStatus: 'activated',
        vipMessage: `手机号 ${masked} 注册小程序后已自动下发 1 年「${highestPlan.name}」`,
      },
    });
  }

  return {
    fulfilled: true,
    alreadyClaimed: false,
    subscription,
  };
}
