const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const component = read('components/technician-booking-card/index.wxml');
const componentStyle = read('components/technician-booking-card/index.wxss');
const home = read('pages/technician/home/index.wxml');
const orders = read('pages/technician/orders/index.wxml');
const chatDetail = read('pages/technician/chat-detail/index.wxml');
const allBookings = read('pages/technician/all-bookings/index.wxml');
const allItineraries = read('pages/technician/all-itineraries/index.wxml');
const legacySchedule = read('pages/technician/schedule/index.wxml');

assert(home.includes('technician-booking-card') && home.includes('variant="hero"'), '首页下一单必须使用预约卡片 hero 模式');
assert(!home.includes('今日行程') && !home.includes('variant="compact"'), '首页不应保留无用途的今日行程卡片');
assert(orders.includes('technician-booking-card') && orders.includes('variant="schedule"'), '行程页必须使用预约卡片 schedule 模式');
assert(chatDetail.includes('technician-booking-card') && chatDetail.includes('variant="message"'), '聊天预约通知必须使用预约卡片 message 模式');
assert(!chatDetail.includes('order-card-msg'), '聊天页不应保留重复的预约卡片实现');
assert(allBookings.includes('technician-booking-card') && allBookings.includes('variant="schedule"'), '全部预约页必须使用与行程一致的预约卡片');
assert(!allBookings.includes('class="trip-card"'), '全部预约页不应保留重复的预约卡片实现');
assert(allItineraries.includes('technician-booking-card') && allItineraries.includes('variant="schedule"'), '全部行程页必须使用与行程一致的预约卡片');
assert(!allItineraries.includes('class="trip-card"'), '全部行程页不应保留重复的预约卡片实现');
assert(legacySchedule.includes('technician-booking-card') && legacySchedule.includes('variant="schedule"'), '旧日程页也必须使用统一预约卡片');
assert(!legacySchedule.includes('class="order-card"'), '旧日程页不得保留独立预约卡片实现');
assert(component.includes('/static/icons/navigation.svg'), '预约卡片导航操作必须显示统一图标');
assert(component.includes('/static/icons/phone-active.svg'), '预约卡片联系操作必须显示统一图标');
for (const heroClass of ['hero-card-head', 'hero-status-stack', 'hero-time-section', 'hero-time-range-row', 'hero-customer-row', 'hero-shop-row', 'hero-price-row', 'hero-deposit-row']) {
  assert(component.includes(heroClass), `首页下一单缺少结构：${heroClass}`);
}
assert(!component.includes('hero-location'), '首页下一单不得展示地址信息');
assert(!component.includes('hero-detail-label'), '下一单所有信息行均不得保留前置字段名称');
assert(!component.includes('hero-date-time'), '首页下一单左侧日期区域不得重复展示预约时间');
for (const icon of ['clock.svg', 'client.svg', 'shop.svg', 'wallet.svg', 'status-progress.svg']) {
  assert(component.includes(icon), `下一单信息行缺少语义图标：${icon}`);
}
assert(/\.booking-card-hero\s*\{[^}]*background:\s*var\(--nb-surface\)/.test(componentStyle), '下一单主体必须使用白色卡片，避免整卡黑色过重');
assert(/\.hero-date-box\s*\{[^}]*background:\s*var\(--nb-soft-surface\)/.test(componentStyle), '下一单日期块必须使用浅色背景，避免深色块过于突兀');
assert(/\.hero-date-day\s*\{[^}]*color:\s*var\(--nb-ink\)/.test(componentStyle), '日期数字应通过深色文字而非黑色背景突出');
const heroInfoOrder = ['hero-time-range-row', 'hero-customer-row', 'hero-shop-row', 'hero-price-row', 'hero-deposit-row'].map((name) => component.indexOf(name));
assert(heroInfoOrder.every((position, index) => index === 0 || position > heroInfoOrder[index - 1]), '下一单信息顺序必须为时间、客户、店铺、价格、定金');
assert(!component.includes('hero-service-row') && !component.includes('order._serviceDisplay'), '首页下一单不应展示服务项目');
assert(component.includes('order._heroStatusLabel'), '首页下一单必须显示待到店或进行中的预约状态');
assert(component.includes('order._depositText'), '首页下一单必须显示定金状态');
const homeJs = read('pages/technician/home/index.js');
assert(homeJs.includes("? '无需定金'") && homeJs.includes('`已支付 ${formatMoney(depositAmount)}`') && homeJs.includes('`待支付 ${formatMoney(depositAmount)}`'), '定金必须区分无需、待支付和已支付状态');
assert(componentStyle.includes('min-height:88rpx'), '预约卡片按钮触控高度必须至少为 44px');
assert(component.includes('hero-action-surface') && /\.hero-action-surface\s*\{[^}]*height:\s*44px[^}]*border-radius:\s*8px/.test(componentStyle), '首页下一单按钮必须与通用预约卡片保持相同高度和圆角');
assert(/\.hero-action-icon\s*\{[^}]*width:\s*14px;\s*height:\s*14px/.test(componentStyle), '首页下一单操作图标必须与通用预约卡片对齐');
assert(!component.includes('hero-action-surface semantic-link'), '查看详情主按钮不能被全局链接样式覆盖背景');
assert(/\.hero-action-primary \.hero-action-surface\s*\{[^}]*background:\s*var\(--nb-action\)[^}]*color:\s*var\(--nb-inverse\)/.test(componentStyle), '查看详情必须显示黑底白字主按钮');
assert(component.includes('/static/icons/wechat.svg') && component.includes('<text>微信沟通</text>') && component.includes('<text>拨打电话</text>') && component.includes('<view class="hero-action-surface">查看详情</view>'), '首页下一单三个操作按钮必须统一使用四字文案');
assert(componentStyle.includes('.hero-card-content { padding: var(--space-lg); }') && /\.hero-card-body\s*\{[^}]*margin-bottom:\s*0/.test(componentStyle) && /\.hero-card-actions\s*\{[^}]*margin-top:\s*var\(--space-lg\)/.test(componentStyle), '首页下一单上下留白及正文与操作区间距必须统一');
assert(!componentStyle.includes('flex:0 0 auto'), '行程卡片操作按钮必须等宽对齐，不能挤在卡片右侧');
assert(componentStyle.includes('.booking-card-compact .address-row'), '行程卡片地址必须使用独立信息区域');

console.log('美甲师预约卡片复用检查通过');

const { normalizeOrder } = require('../utils/order');
const base = { id: 1, startTime: '2026-08-30T14:00:00', customer: { id: 8, name: '测试客户' } };
assert.equal(normalizeOrder(base)._cardDate, '8月30日');
assert.equal(normalizeOrder(base)._cardWeekday, '周日');
assert.equal(normalizeOrder({ ...base, sourceWork: { title: '法式作品' }, customTitle: '系统摘要' }).serviceName, '法式作品');
assert.equal(normalizeOrder({ ...base, customTitle: '自定义设计' }).serviceName, '自定义设计');
assert.equal(normalizeOrder({ ...base, serviceLines: [{ nameSnapshot: '护理' }, { nameSnapshot: '纯色' }] }).serviceName, '护理、纯色');
assert.equal(normalizeOrder({ ...base, service: { name: '基础服务' } }).serviceName, '基础服务');
assert.equal(normalizeOrder({ ...base, quickBooking: true }).serviceName, '快捷预约 · 款式待沟通');
assert.equal(normalizeOrder({ ...base, isRepeatBooking: true, customTitle: '重新编辑的项目', sourceWork: { title: '原作品名' } }).serviceName, '重新编辑的项目');
assert(!component.includes('{{order._typeLabel}} · {{order.serviceName}}'));
assert(component.includes("order.status === 'completed'") && component.includes('微信沟通') && component.includes('拨打电话') && component.includes('查看详情'));
for (const page of ['all-bookings', 'all-itineraries', 'schedule']) {
  const pageWxml = read(`pages/technician/${page}/index.wxml`);
  assert(pageWxml.includes('variant="schedule"'), `${page} 必须使用统一的行程预约卡片`);
  for (const event of ['quote', 'withdrawquote', 'editbooking', 'reject', 'cancel', 'complete', 'record', 'uploadwork', 'viewwork']) {
    assert(pageWxml.includes(`bind:${event}=`), `${page} 缺少预约卡片操作：${event}`);
  }
}
for (const field of ['order._sourceLabel', 'order._serviceLabel', 'order._shopName', 'order._notes']) {
  assert(component.includes(field), `行程卡片缺少字段：${field}`);
}
assert(!component.split("variant === 'schedule'")[1].split('<view wx:else')[0].includes('order.address'), '行程卡片不得展示门店详细地址');
assert(!component.split("variant === 'schedule'")[1].split('<view wx:else')[0].includes('再次预约'), '美甲师行程卡片不应高频展示再次预约操作');
for (const action of ['立即报价', '驳回预约', '编辑报价', '取消报价', '取消预约', '确认完成', '完善美甲记录', '上传作品']) {
  assert(component.includes(action), `行程卡片缺少操作：${action}`);
}
console.log('预约日期、项目来源及已完成操作检查通过');

// 客户详情美甲记录列表仅展示基本信息，详细与关联信息在记录详情页展示。
const customerDetail = read('pages/technician/customer-detail/index.wxml');
const completeService = read('pages/technician/complete-service/index.wxml');
assert(!customerDetail.includes('<technician-booking-card'), '客户详情不应展示预约卡片');
assert(customerDetail.includes('美甲记录') && customerDetail.includes('bindtap="openServiceRecord"'), '客户详情应展示美甲记录列表入口');
for (const coreField of ['美甲时间', '价格', '服务时长']) {
  assert(customerDetail.includes(coreField), `客户详情美甲记录应展示${coreField}`);
}
for (const detailOnlyField of ['_photoCountsText', '_missingText', '_serviceTitle', '_statusText']) {
  assert(!customerDetail.includes(detailOnlyField), `客户详情美甲记录不应展示详情字段：${detailOnlyField}`);
}
assert(!customerDetail.includes('新建作品'), '客户详情的美甲记录区域不应提供旁路作品创建入口');
assert(completeService.includes('关联信息') && completeService.includes('openOrderDetail') && completeService.includes('openWorkDetail'), '记录详情页应聚合关联预约与作品');
assert(completeService.includes('record-metrics') && completeService.includes('服务照片') && completeService.includes('record-groups') && completeService.includes('过程与反馈'), '记录详情页应使用摘要指标与分组明细结构');
assert(!customerDetail.includes('客户跟进记录'), '客户详情不应继续展示重复的跟进记录');
console.log('客户详情美甲记录边界检查通过');
