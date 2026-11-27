const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('pages/technician/shop-management/index.js');
const wxml = read('pages/technician/shop-management/index.wxml');
const wxss = read('pages/technician/shop-management/index.wxss');
const switchWxss = read('components/nb-switch/index.wxss');
const app = JSON.parse(read('app.json'));

assert.deepStrictEqual(app.requiredPrivateInfos, ['chooseLocation'], '上门距离计费只声明主动地图选点能力');
assert(js.includes('chooseShopLocation()') && wxml.includes('bindchoose="chooseShopLocation"'), '店铺管理接入用户主动地图选点');
assert(!js.includes("if (!latitude || !longitude) { wx.showToast({ title: '请选择地图位置'"), '地图位置必须为可选项，不能阻止保存店铺');
assert(wxml.includes('<nb-switch checked="{{guidanceEnabled}}" bindchange="toggleGuidanceEnabled" label="启用到店指引"/>') && !wxml.includes('disabled="{{!detailAddress}}"'), '到店指引开关不能依赖地址或指引内容才能操作');
assert(!js.includes('if (value && !this.data.detailAddress)') && js.includes('this.setData({ guidanceEnabled: e.detail.value })'), '到店指引开关只控制入口展示状态');
assert(/\.switch-track\s*\{[^}]*background:var\(--nb-secondary\)/.test(switchWxss)
  && /\.switch-track\.is-on\s*\{[^}]*background:var\(--nb-success\)/.test(switchWxss), '所有开关必须统一为关闭灰色、开启绿色');
assert(wxml.includes('form-section-title">基本信息') && wxml.includes('form-section-title">经营设置'), '店铺编辑表单必须按基本信息和经营设置分组');
assert(wxml.includes('class="form-item guidance-setting form-item-last"') && wxml.includes('按到店顺序添加文字和图片'), '到店指引入口必须与开关形成清晰的设置分组');
assert(wxml.includes('class="bh-row"') && wxml.includes('class="bh-time-btn"'), '营业时间必须采用紧凑且可扫读的单行结构');
assert(/\.sheet-title \{[^}]*font-size: var\(--font-lg\);/.test(wxss) && /\.form-section-title \{[^}]*font-size:var\(--font-md\);/.test(wxss), '弹窗标题与分组标题必须建立明确字号层级');
assert(/\.label\s*\{[^}]*font-size:\s*var\(--font-sm\);[^}]*font-weight:\s*var\(--weight-medium\);/.test(wxss), '字段标签必须使用紧凑表单文字层级');
assert(wxml.includes('<form-field outlined required label="店铺名称"') && !wxml.includes('<input'), '店铺字段必须使用共用表单组件');
assert(wxml.includes('<location-field') && wxml.includes('bindchoose="chooseShopLocation"'), '店铺地图使用共用位置选择组件');
assert(wxml.includes('<bottom-action-bar class="page-actions" fixed="{{false}}"') && wxml.includes('bindsecondary="closeModal"'), '弹层取消与保存使用内联底部操作组件');
const footerCss=read('components/bottom-action-bar/index.wxss');
assert(footerCss.includes('safe-area-inset-bottom'), '共用底部操作必须适配安全区');
assert(wxml.includes('<page-meta page-style="{{showAddModal ? \'overflow: hidden;\' : \'\'}}"/>'), '弹窗打开时必须锁定背景页面滚动');
assert(/\.container \{[^}]*box-sizing: border-box;/.test(wxss), '页面最小高度必须包含底部留白，避免单卡片页面产生空白滚动');
assert(js.includes("wx.pageScrollTo({ scrollTop: 0, duration: 0 })"), '关闭弹窗后必须恢复店铺卡片的可见位置');
assert(wxml.includes('class="shop-address-flow"') && wxml.includes('class="shop-inline-link"'), '地址后方必须连续展示地图和到店指引');
assert(/\.card-settings\s*\{[^}]*margin-top:\s*var\(--space-sm\);/.test(wxss) && /\.card-actions\s*\{[^}]*margin-top:\s*var\(--space-sm\);/.test(wxss), '店铺卡片模块使用紧凑的统一间距');
assert(wxml.includes('class="card-title-area"') && wxml.includes('接受到店预约'), '店铺卡片必须分开展示店铺身份与预约状态');
assert(/\.shop-enabled-sub\s*\{[^}]*width:\s*100%;[^}]*white-space:\s*nowrap;/.test(wxss), '店铺开关说明必须保持单行展示');
assert(wxml.includes('class="fab" bindtap="openAdd" role="button" aria-label="添加店铺"'), '添加店铺悬浮按钮必须提供无障碍标签');
assert(/\.fab-icon::before,\s*\.fab-icon::after\s*\{[^}]*left:\s*50%;[^}]*top:\s*50%;[^}]*transform:\s*translate\(-50%, -50%\);/.test(wxss), '悬浮按钮加号必须使用中心定位绘制');
assert(wxml.includes('bindtap="deleteShop"') && !wxml.includes('showShopActions') && wxml.includes('分享店铺') && wxml.includes('预览店铺'), '删除直接展示，底部保留编辑、分享、预览');
assert(/\.card-edit, \.delete-card-action\s*\{[^}]*flex:\s*1;[^}]*height:\s*44px;[^}]*font-size:\s*var\(--font-sm\);[^}]*border-radius:\s*8px/.test(wxss), '店铺卡片底部操作必须使用预约卡片的紧凑按钮标准');
assert(/\.delete-card-action\s*\{[^}]*background:\s*var\(--nb-danger-surface\)/.test(wxss), '删除店铺必须使用独立危险操作样式');

assert(wxml.includes('<swiper ') && wxml.includes('autoplay=') && wxml.includes('bindtap="previewShopPhoto"'), '环境照片使用支持自动切换及预览的轮播');
console.log('店铺编辑弹窗与首发无位置权限检查通过');
