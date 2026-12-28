const API_BASE = '/api'

/* ─── Featured Works ─── */

export interface HomepageFeaturedWork {
  id: number
  title: string
  coverUrl: string | null
  imageUrls: string[]
  tags: string[]
  technicianName: string
  technicianAvatarUrl: string | null
  likeCount: number
}

export interface PublicFeaturedWork {
  id: number
  title: string
  coverUrl: string
  images: string
  tags: string
  technician: {
    id: number
    name: string
    avatarUrl: string
    city: string
  }
}

export async function getHomepageFeaturedWorks(limit = 12): Promise<HomepageFeaturedWork[]> {
  const res = await fetch(`${API_BASE}/public/works/homepage-featured?limit=${limit}`)
  if (!res.ok) throw new Error('get featured works failed')
  return res.json() as Promise<HomepageFeaturedWork[]>
}

export async function getPublicFeaturedWorks(): Promise<PublicFeaturedWork[]> {
  const res = await fetch(`${API_BASE}/public/works/featured`)
  if (!res.ok) throw new Error('get public featured works failed')
  return res.json() as Promise<PublicFeaturedWork[]>
}

/* ─── Work Detail ─── */

export interface WorkComment {
  id: number
  content: string
  isPinned: boolean
  user: {
    id: number
    name: string
    avatarUrl: string
    role: string
  }
  replies: WorkComment[]
  createdAt: string
}

export interface WorkDetail {
  id: number
  title: string
  description: string | null
  tags: string[]
  coverUrl: string | null
  imageUrls: string[]
  likeCount: number
  commentCount: number
  technician: {
    id: number
    name: string
    avatarUrl: string
  }
  comments: WorkComment[]
  createdAt: string
}

export async function getWorkDetail(id: number): Promise<WorkDetail> {
  const res = await fetch(`${API_BASE}/public/works/${id}`)
  if (!res.ok) throw new Error('get work detail failed')
  return res.json() as Promise<WorkDetail>
}

/* ─── Artist Application ─── */

export interface ArtistApplicationPayload {
  name: string
  phone: string
  city: string
  wechat: string
  serviceMode?: string
  experience?: string
  specialty?: string
  note?: string
  followedMp?: boolean
}

export async function submitArtistApplication(data: ArtistApplicationPayload): Promise<unknown> {
  const body = {
    name: data.name,
    phone: data.phone,
    city: data.city,
    wechat: data.wechat,
    serviceMode: data.serviceMode || undefined,
    experience: data.experience || undefined,
    specialty: data.specialty || undefined,
    note: data.note || undefined,
    followedMp: data.followedMp || undefined,
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const res = await fetch(`${API_BASE}/artist-applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'submit application failed');
    }
    return await res.json() as unknown
  } finally {
    clearTimeout(timeout)
  }
}

export interface ArtistApplicationProgress {
  status: 'pending' | 'approved' | 'rejected' | 'none'
  name?: string
  city?: string
  appliedAt?: string
  reviewedAt?: string
}

export async function getArtistApplicationProgress(phone: string): Promise<ArtistApplicationProgress> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)
  try {
    const res = await fetch(`${API_BASE}/artist-applications/progress?phone=${encodeURIComponent(phone.trim())}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { message?: string }
      throw new Error(errData?.message || 'get progress failed')
    }
    return (await res.json()) as ArtistApplicationProgress
  } finally {
    clearTimeout(timeout)
  }
}

/* ─── Quick Quotes (快捷报价) ─── */

export async function createQuickQuote(data: {
  items: { name: string; priceFen: number; durationMinutes?: number }[];
  finalPriceFen: number;
  themeCode?: string;
  technicianName?: string;
  technicianPhone?: string;
  shopName?: string;
  adjustmentNote?: string;
}) {
  const response = await fetch(`${API_BASE}/public/quick-quotes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || '生成报价单失败');
  }
  return response.json();
}

export async function getQuickQuoteDetail(token: string) {
  const response = await fetch(`${API_BASE}/public/quick-quotes/${token}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const error = new Error(err.message || '获取报价单失败');
    (error as any).status = response.status;
    (error as any).code = err.code;
    throw error;
  }
  return response.json();
}

/* ─── Assistant Public Config & Exclusive Delivery ─── */

export interface PublicAssistantChangelogEntry {
  version: string
  date: string
  tag?: string
  changes: string[]
}

export interface PublicAssistantFaqEntry {
  q: string
  a: string
}

export interface PublicAssistantMaterialCatalogItem {
  id: number
  code: string
  title: string
  stage: number
  stageLabel: string
  layer: 'industry' | 'practice' | 'selection' | string
  layerLabel: string
  contentType: string
  contentTypeLabel: string
  priority: 'P0' | 'P1' | 'P2' | string
  tags: string[]
  summary: string
  category: string
  version: string
}

export interface PublicAssistantSkillPackage {
  id: number
  skillCode?: string
  name: string
  version?: string
  stage: string
  targetAudience: string
  price: string
  originalPrice: string
  description: string
  coverImageUrl: string
  installGuide: string
  xianyuUrl: string
  xiaohongshuUrl?: string
  douyinUrl?: string
  sortOrder: number
  implementedFeatures?: string[]
  changelog?: string[]
  latestReleaseNotes?: string
  materialsCatalog?: PublicAssistantMaterialCatalogItem[]
}

export interface PublicAssistantConfig {
  basicPrice: string
  basicOriginalPrice: string
  basicPromoNote: string
  proPrice: string
  proOriginalPrice: string
  proPromoNote: string
  promoBannerNote: string
  xianyuUrl: string
  xiaohongshuUrl?: string
  douyinUrl?: string
  cozeUrl: string
  xianyuAccount: string
  officialWechatQrUrl: string
  trialShareQrUrl: string
  trialShareUrl: string
  changelog: PublicAssistantChangelogEntry[] | null
  faqs: PublicAssistantFaqEntry[] | null
  packages?: PublicAssistantSkillPackage[]
  updatedAt: string | null
}

export async function getPublicAssistantConfig(): Promise<PublicAssistantConfig> {
  const res = await fetch(`${API_BASE}/public/assistant/config`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('get assistant config failed')
  return res.json() as Promise<PublicAssistantConfig>
}

export interface AssistantDeliveryMaterialItem {
  id: number
  code: string
  title: string
  stage: number
  stageLabel: string
  category: 'pdf' | 'xlsx' | 'image' | 'html' | 'text' | 'zip' | string
  fileName: string
  version: string
  sizeBytes: number
  releaseNotes: string
  previewUrl: string
  downloadUrl: string
  updatedAt: string
}

export interface AssistantDeliveryMaterialsBundle {
  bundleVersion: string
  bundleZipUrl: string
  bundleZipSizeBytes: number
  bundleZipUpdatedAt: string | null
  items: AssistantDeliveryMaterialItem[]
}

export interface AssistantDeliveryMaterialPreviewResponse {
  id: number
  code: string
  title: string
  version: string
  fileName: string
  category: string
  mimeType: string
  sizeBytes: number
  releaseNotes: string
  mode: 'pdf' | 'image' | 'html' | 'text' | 'xlsx' | 'unsupported'
  inlineUrl: string
  downloadUrl: string
  text?: string
  html?: string
  sheets?: Array<{
    name: string
    totalRows: number
    truncated: boolean
    rows: string[][]
  }>
}

export type AssistantDeliveryResponse =
  | {
      valid: true
      tier: 'basic' | 'pro' | 'package'
      tierLabel: string
      packageId?: number | null
      packageName?: string | null
      version?: string
      hasUpdate?: boolean
      latestVersion?: string
      latestReleaseNotes?: string
      stage?: string
      targetAudience?: string
      description?: string
      coverImageUrl?: string
      installGuide?: string
      expiresAt: string
      serverNow: string
      openCount: number
      maxOpens: number
      remainingOpens: number
      shareQrUrl: string
      shareUrl: string
      skillCode?: string
      workbuddyUrl?: string
      skillMarkdown?: string
      materialsBundle?: AssistantDeliveryMaterialsBundle | null
      vipRedeemCode?: string
      vipActivation?: {
        claimed: boolean
        maskedPhone?: string
        planName?: string
        expiredAt?: string | null
      }
      officialWechatQrUrl: string
      xianyuAccount: string
    }
  | {
      valid: false
      reason: 'not_found' | 'revoked' | 'expired' | 'exhausted'
      message: string
      officialWechatQrUrl: string
      xianyuAccount: string
    }

export interface ActivateDeliveryVipResponse {
  status: 'activated' | 'already_claimed'
  maskedPhone?: string
  planName?: string
  planCode?: string
  expiredAt?: string | null
  message: string
}

export async function consumeAssistantDelivery(token: string): Promise<AssistantDeliveryResponse> {
  const res = await fetch(`${API_BASE}/public/assistant/deliver/${encodeURIComponent(token)}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error('加载交付链接失败，请稍后重试')
  }
  return res.json() as Promise<AssistantDeliveryResponse>
}

export async function previewAssistantDeliveryMaterial(
  token: string,
  materialId: number,
): Promise<AssistantDeliveryMaterialPreviewResponse> {
  const res = await fetch(
    `${API_BASE}/public/assistant/deliver/${encodeURIComponent(token)}/materials/${materialId}/preview`,
    {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '加载物料在线预览失败，请稍后重试'))
  }
  return res.json() as Promise<AssistantDeliveryMaterialPreviewResponse>
}

export async function activateAssistantDeliveryVip(
  token: string,
  payload: { phone: string; confirmPhone: string },
): Promise<ActivateDeliveryVipResponse> {
  const res = await fetch(
    `${API_BASE}/public/assistant/deliver/${encodeURIComponent(token)}/activate-vip`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        phone: payload.phone.trim(),
        confirmPhone: payload.confirmPhone.trim(),
      }),
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '激活会员失败，请核对手机号后重试'))
  }
  return res.json() as Promise<ActivateDeliveryVipResponse>
}

/* ─── Assistant WeChat Pay Orders, SMS Lookup & Refunds ─── */

export interface CreateAssistantOrderPayload {
  packageId: number
  phone: string
  agreedRefundPolicy: boolean
  tradeType?: 'native' | 'h5'
}

export interface CreateAssistantOrderResponse {
  orderNo: string
  amountCents: number
  amount: number
  packageId: number
  packageName: string
  version: string
  tradeType: 'native' | 'h5'
  codeUrl?: string
  h5Url?: string
  fallbackNotice?: string
  mock?: boolean
}

export interface AssistantOrderStatusResponse {
  orderNo: string
  status: string
  paid: boolean
  amountCents: number
  amount: number
  packageId: number
  packageName: string
  version: string
  paidAt: string | null
  smsSent: boolean
  smsSentAt: string | null
  smsError: string | null
  vipActivation?: {
    status: 'activated' | 'already_claimed' | 'pending_registration'
    maskedPhone: string
    planName?: string
    expiredAt?: string | null
    message: string
  }
  delivery?: {
    token: string
    deliveryUrl: string | null
    expiresAt: string
    maxOpens: number
    openCount: number
    status: 'active' | 'expired' | 'exhausted' | 'revoked' | 'none'
    shareUrl: string
    shareQrUrl: string
    installGuide: string
  }
}

export interface BuyerOrderItem {
  orderNo: string
  packageId: number
  packageName: string
  version: string
  hasUpdate?: boolean
  latestVersion?: string
  latestReleaseNotes?: string
  stage: string
  amountCents: number
  amount: number
  status: 'paid' | 'refund_pending' | 'refunded' | string
  paidAt: string | null
  createdAt: string
  reissueCount: number
  maxReissueCount: number
  remainingReissues: number
  canReissue: boolean
  canRequestRefund: boolean
  isDuplicatePackage: boolean
  refundEligibilityNote: string
  refundReason: string | null
  refundRequestedAt: string | null
  refundedAt: string | null
  delivery: {
    token: string
    deliveryUrl: string
    status: 'active' | 'expired' | 'exhausted' | 'revoked' | 'none'
    openCount: number
    maxOpens: number
    expiresAt: string
  } | null
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string | string[] }
    if (Array.isArray(data?.message)) return data.message[0] || fallback
    if (typeof data?.message === 'string' && data.message.trim()) return data.message
  } catch {
    // 忽略 JSON 解析异常
  }
  return fallback
}

export async function createAssistantOrder(
  payload: CreateAssistantOrderPayload,
): Promise<CreateAssistantOrderResponse> {
  const res = await fetch(`${API_BASE}/public/assistant/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '创建微信支付订单失败'))
  }
  return res.json() as Promise<CreateAssistantOrderResponse>
}

export async function getAssistantOrderStatus(
  orderNo: string,
  phone: string,
): Promise<AssistantOrderStatusResponse> {
  const res = await fetch(
    `${API_BASE}/public/assistant/orders/${encodeURIComponent(orderNo)}/status?phone=${encodeURIComponent(phone.trim())}`,
    {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '查询支付状态失败'))
  }
  return res.json() as Promise<AssistantOrderStatusResponse>
}

export async function confirmMockAssistantOrder(
  orderNo: string,
  phone: string,
): Promise<AssistantOrderStatusResponse> {
  const res = await fetch(
    `${API_BASE}/public/assistant/orders/${encodeURIComponent(orderNo)}/mock-confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ phone: phone.trim() }),
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '模拟支付确认失败'))
  }
  return res.json() as Promise<AssistantOrderStatusResponse>
}

export async function sendAssistantOrderSms(phone: string): Promise<{
  sent: boolean
  maskedPhone: string
  expiresInSeconds: number
  devCode?: string
}> {
  const res = await fetch(`${API_BASE}/public/assistant/orders/sms/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ phone: phone.trim() }),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '发送短信验证码失败'))
  }
  return res.json()
}

export async function verifyAssistantOrderSms(
  phone: string,
  code: string,
): Promise<{ sessionToken: string; expiresAt: string; phone: string }> {
  const res = await fetch(`${API_BASE}/public/assistant/orders/sms/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ phone: phone.trim(), code: code.trim() }),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '验证码校验失败'))
  }
  return res.json()
}

export async function lookupAssistantOrderByTradeNo(
  tradeNo: string,
): Promise<{
  sessionToken: string
  expiresAt: string
  phone: string
  matchedOrderNo: string
}> {
  const res = await fetch(`${API_BASE}/public/assistant/orders/lookup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ tradeNo: tradeNo.trim() }),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '未找到对应微信支付订单'))
  }
  return res.json()
}

export async function listMyAssistantOrders(
  sessionToken: string,
): Promise<{ phone: string; orders: BuyerOrderItem[] }> {
  const res = await fetch(`${API_BASE}/public/assistant/my-orders`, {
    headers: {
      Accept: 'application/json',
      'x-assistant-order-session': sessionToken,
    },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '获取订单列表失败'))
  }
  return res.json()
}

export async function reissueMyAssistantOrderLink(
  sessionToken: string,
  orderNo: string,
): Promise<{
  orderNo: string
  reissueCount: number
  remainingReissues: number
  delivery: NonNullable<BuyerOrderItem['delivery']>
}> {
  const res = await fetch(
    `${API_BASE}/public/assistant/my-orders/${encodeURIComponent(orderNo)}/reissue`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'x-assistant-order-session': sessionToken,
      },
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '重新获取交付链接失败'))
  }
  return res.json()
}

export async function requestMyAssistantOrderRefund(
  sessionToken: string,
  orderNo: string,
  reason?: string,
): Promise<{ orderNo: string; status: string; message: string }> {
  const res = await fetch(
    `${API_BASE}/public/assistant/my-orders/${encodeURIComponent(orderNo)}/refund-request`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-assistant-order-session': sessionToken,
      },
      body: JSON.stringify({ reason: reason?.trim() || undefined }),
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '提交退款申请失败'))
  }
  return res.json()
}

/* ─── Mini-Program Public Subscription WeChat Pay (Phone-Matched) ─── */

export interface CreatePublicSubscriptionOrderPayload {
  planCode: string
  phone: string
  confirmPhone: string
  durationMonths?: 1 | 3 | 6 | 12
  tradeType?: 'native' | 'h5'
}

export interface CreatePublicSubscriptionOrderResponse {
  paymentNo: string
  amountCents: number
  amount: number
  planCode: string
  planName: string
  durationMonths: number
  deductionAmount?: number
  tradeType: 'native' | 'h5'
  codeUrl?: string
  h5Url?: string
  fallbackNotice?: string
  maskedPhone: string
  mock?: boolean
  paid?: boolean
  zeroPayUpgraded?: boolean
  expiredAt?: string | null
}

export interface PublicSubscriptionOrderStatusResponse {
  paymentNo: string
  status: string
  paid: boolean
  amountCents: number
  amount: number
  paidAt: string | null
  maskedPhone: string
  subscription: {
    planCode: string
    planName: string
    status: string
    expiredAt: string | null
  } | null
}

export async function createPublicSubscriptionOrder(
  payload: CreatePublicSubscriptionOrderPayload,
): Promise<CreatePublicSubscriptionOrderResponse> {
  const res = await fetch(`${API_BASE}/public/subscription-plans/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '创建小程序套餐微信支付订单失败'))
  }
  return res.json() as Promise<CreatePublicSubscriptionOrderResponse>
}

export async function getPublicSubscriptionOrderStatus(
  paymentNo: string,
  phone: string,
): Promise<PublicSubscriptionOrderStatusResponse> {
  const res = await fetch(
    `${API_BASE}/public/subscription-plans/orders/${encodeURIComponent(paymentNo)}/status?phone=${encodeURIComponent(phone.trim())}`,
    {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '查询订阅支付状态失败'))
  }
  return res.json() as Promise<PublicSubscriptionOrderStatusResponse>
}

export async function confirmMockPublicSubscriptionOrder(
  paymentNo: string,
  phone: string,
): Promise<PublicSubscriptionOrderStatusResponse> {
  const res = await fetch(
    `${API_BASE}/public/subscription-plans/orders/${encodeURIComponent(paymentNo)}/mock-confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ phone: phone.trim() }),
    },
  )
  if (!res.ok) {
    throw new Error(await parseApiError(res, '模拟订阅支付确认失败'))
  }
  return res.json() as Promise<PublicSubscriptionOrderStatusResponse>
}

/* ─── External Platform (Xiaohongshu / Xianyu / Douyin) Self-Service Claim ─── */

export type ExternalClaimPlatform = 'xiaohongshu' | 'xianyu' | 'douyin' | 'other'

export interface ExternalClaimResponse {
  id: number
  platform: ExternalClaimPlatform
  platformLabel: string
  externalOrderNo: string
  maskedPhone: string
  packageId: number
  packageName: string
  buyerNote: string
  status: 'pending' | 'approved' | 'rejected'
  rejectReason: string
  deliveryUrl: string
  deliveryExpiresAt: string | null
  vipStatus: string
  vipMessage: string
  createdAt: string
  reviewedAt: string | null
}

export async function submitAssistantExternalClaim(payload: {
  platform: ExternalClaimPlatform
  externalOrderNo: string
  packageId: number
  phone: string
  confirmPhone: string
  buyerNote?: string
}): Promise<ExternalClaimResponse> {
  const res = await fetch(`${API_BASE}/public/assistant/claims`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      platform: payload.platform,
      externalOrderNo: payload.externalOrderNo.trim(),
      packageId: payload.packageId,
      phone: payload.phone.trim(),
      confirmPhone: payload.confirmPhone.trim(),
      buyerNote: payload.buyerNote?.trim() || undefined,
    }),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '提交领取申请失败，请核对信息后重试'))
  }
  return res.json() as Promise<ExternalClaimResponse>
}

export async function queryAssistantExternalClaimStatus(params: {
  platform: ExternalClaimPlatform
  externalOrderNo: string
  phone: string
}): Promise<ExternalClaimResponse> {
  const qs = new URLSearchParams({
    platform: params.platform,
    externalOrderNo: params.externalOrderNo.trim(),
    phone: params.phone.trim(),
  })
  const res = await fetch(`${API_BASE}/public/assistant/claims/status?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, '未查到匹配的领取记录'))
  }
  return res.json() as Promise<ExternalClaimResponse>
}



