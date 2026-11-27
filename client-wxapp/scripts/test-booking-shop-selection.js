const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const file = path.join(__dirname, '../pages/client/create-order/index.js');
let definition;
vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
  Page: value => { definition = value; },
  getApp: () => ({ globalData: {} }),
  require: name => name.includes('services/api') ? { public: {} } : createRequire(file)(name),
  console
});
const page = { ...definition, data: { ...definition.data },
  setData(value) { Object.assign(this.data, value); }, loadTechWorks() {} };
function choose(shops) {
  page.data.technicians = [{ id: 7, shopService: true, shopAddresses: shops, serviceItems: [] }];
  page.selectTech({ currentTarget: { dataset: { id: 7 } } });
}
choose([{ name: '唯一店', bookingSelected: true }, { bookingSelected: true, name: '停用店', enabled: false }]);
assert.equal(page.data.selectedShopName, '唯一店');
assert.equal(page.data.serviceType, '到店美甲');
assert.equal(page.data.selectedServiceOptionKey, 'shop:0:唯一店');
choose([{ name: '唯一店', bookingSelected: true }]);
page.data.startTime = '10:00';
page.selectServiceType({ currentTarget: { dataset: { value: '到店美甲' } } });
assert.equal(page.data.startTime, '10:00', '重复点击已选类型不清空预约时间');
page.selectServiceType({ currentTarget: { dataset: { value: '未开放服务' } } });
assert.equal(page.data.serviceType, '到店美甲', '不能选中未开放类型');
page._bookingDraft = { selectedTechId: 7, selectedShopName: '' };
page.restoreDraft();
assert.equal(page.data.selectedShopName, '唯一店', '空草稿不覆盖唯一门店');
choose([{ name: '甲店', bookingSelected: true }, { name: '乙店', bookingSelected: true }]);
assert.equal(page.data.selectedShopName, '', '多店不擅自选中');
assert.equal(page.data.serviceType, '到店美甲', '只有到店一种形式时默认展示，但多门店仍需主动选择');
page._draftRestored = false;
page._bookingDraft = { selectedTechId: 7, selectedShopName: '乙店' };
page.restoreDraft();
assert.equal(page.data.selectedShopName, '乙店', '保留有效草稿门店');
page._draftRestored = false;
page._bookingDraft.selectedShopName = '已删除店';
page.restoreDraft();
assert.equal(page.data.selectedShopName, '', '不恢复失效门店');
choose([{ name:'未选店铺', bookingSelected:false }]);
assert.equal(page.data.selectedShopName,'','已启用但未配置的店铺不可预约');
choose([]);
assert.equal(page.data.selectedShopName, '');
page.data.activeServiceItems = [{ id: 1, price: 198, durationMinutes: 60 }, { id: 2, price: 498, durationMinutes: 120 }];
page.toggleService({ currentTarget: { dataset: { id: 1 } } });
assert.equal(page.data.selectedServiceMap[1], true, '选中服务显示勾选');
assert.equal(page.data.selectedServiceTotal, 198);
page.toggleService({ currentTarget: { dataset: { id: 2 } } });
assert.equal(page.data.selectedServiceMap[2], true);
assert.equal(page.data.selectedServiceTotal, 696);
page.toggleService({ currentTarget: { dataset: { id: 1 } } });
assert.equal(page.data.selectedServiceMap[1], undefined, '取消服务清除勾选');
assert.equal(page.data.selectedServiceTotal, 498);
choose([{ name: '新门店' }]);
assert.equal(Object.keys(page.data.selectedServiceMap).length, 0, '切换美甲师清除旧选择');
page._draftRestored = false;
page._bookingDraft = { selectedTechId: 7, selectedServiceIds: [2] };
page.restoreDraft();
assert.equal(page.data.selectedServiceMap[2], true, '草稿恢复勾选状态');
const template = fs.readFileSync(path.join(__dirname, '../pages/client/create-order/index.wxml'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../pages/client/create-order/index.wxss'), 'utf8');
assert(!template.includes('selectedServiceIds.indexOf('), 'WXML禁止调用数组方法判断服务选中');
assert(template.includes('selectedServiceMap[item.id]'));
assert(!template.includes('<text class=\"type-duration\">约 {{item.durationMinutes}} 分钟</text>'), '服务卡片仅展示名称与价格，时长保留在无障碍说明和排班计算中');
assert(/\.service-list\s*\{[^}]*grid-template-columns:\s*repeat\(2/.test(css), '服务选择使用双列卡片');
assert(/\.service-card-active\s*\{[^}]*background:\s*var\(--nb-action\);[^}]*color:\s*var\(--nb-inverse\)/.test(css), '选中服务使用黑底白字');
assert(
  (template.includes('<radio-group') && template.includes('bindchange="selectServiceOption"')) ||
  template.includes('shop-info-card'),
  '服务形式使用原生单选组或统一店铺卡片'
);
assert(
  (template.includes('service-option-check') && template.includes('service-option-check-active')) ||
  (template.includes('shop-info-card') && fs.readFileSync(path.join(__dirname, '../components/shop-info-card/index.wxml'), 'utf8').includes('sic-check')),
  '服务形式使用清晰的勾选反馈'
);
assert.match(css, /\.service-option-check\s*\{[^}]*width:\s*40rpx;[^}]*height:\s*40rpx;/s, '服务形式选择图标应保持紧凑尺寸');
assert.match(css, /\.service-option-check\s*\{[^}]*margin-top:\s*2rpx;/s, '服务形式选择图标应与首行标题垂直对齐');
assert.match(css, /\.service-option-check-active\s*\{[^}]*background:\s*var\(--nb-action\);[^}]*color:\s*var\(--nb-inverse\)/s, '服务形式选中图标应提供高对比反馈');
assert.match(css, /\.addr-card-active\s*\{[^}]*background:\s*var\(--nb-active-surface\);/s, '服务形式选中状态应提供背景反馈');
assert.doesNotMatch(css, /\.addr-card-active\s*\{[^}]*border(?:-color)?:/s, '服务形式选中状态不应显示卡片描边');
assert(
  (template.includes('{{item.title}}') && template.includes('{{item.detail}}')) ||
  template.includes('shop-info-card'),
  '每个服务形式同时展示类型和对应地址'
);
page.data.technicians = [{ id: 8, shopService: true, homeService: true, shopAddresses: [{ name: '门店 A', bookingSelected:true }], serviceItems: [] }];
page.selectTech({ currentTarget: { dataset: { id: 8 } } });
assert.equal(page.data.serviceOptions.length, 2, '同时支持到店与上门时提供并列二选一');
assert.equal(page.data.serviceType, '', '多种服务形式并列时需客户单选');
page.selectServiceOption({ detail: { value: 'home:service' } });
assert.equal(page.data.serviceType, '上门美甲', '可选中上门美甲服务');
assert.equal(page.data.selectedShopName, '', '上门美甲不绑定到店门店');
page.selectServiceOption({ detail: { value: 'shop:0:门店 A' } });
assert.equal(page.data.serviceType, '到店美甲', '可切换为到店美甲');
assert.equal(page.data.selectedShopName, '门店 A', '到店美甲绑定对应门店');
assert(/\.addr-guidance-link\s*\{[^}]*min-height: 88rpx;[^}]*margin: -16rpx 0 -16rpx;/.test(css));
console.log('到店与上门双轨服务形式、草稿恢复和选择标记检查通过');
