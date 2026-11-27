const assert = require('assert');

let pageConfig;
global.getApp = () => ({ globalData: {} });
global.Page = (config) => { pageConfig = config; };
global.wx = {
  getStorageSync: () => null,
  setStorageSync: () => {},
  removeStorageSync: () => {},
  pageScrollTo: () => {},
  showToast: () => {}
};

require('../pages/technician/work-edit/index');

function createPage() {
  const page = {
    ...pageConfig,
    data: JSON.parse(JSON.stringify(pageConfig.data)),
    setData(patch, callback) {
      Object.keys(patch).forEach((key) => { this.data[key] = patch[key]; });
      if (callback) callback();
    }
  };
  return page;
}

// 当前作品录入由基础服务推导报价，提交前必须校验必填与授权。
const page = createPage();
page.markDirty = () => {};
assert.strictEqual(page.validate(), false, '缺少标题不得提交');
Object.assign(page.data, { title:'春日法式', coverUrl:'/uploads/cover.jpg' });
assert.strictEqual(page.validate(), false, '必须选择基础服务');
Object.assign(page.data, { selectedServiceIds:['1'], availableServices:[{id:1,configurationValid:true}], standardPrice:'128' });
assert.strictEqual(page.validate(), true);
page.data.standardPrice='0';assert.strictEqual(page.validate(), false,'报价必须有效');
page.data.standardPrice='128';page.data.visibilityScope='authorized_clients';
assert.strictEqual(page.validate(),false,'限定客户作品必须指定授权客户');
page.data.accessGrants=[{customerId:3}];assert.strictEqual(page.validate(),true);
page.data.promotionEnabled=true;page.data.promotionDiscount='129';
assert.strictEqual(page.validate(),false,'优惠不能超过报价');
page.data.promotionDiscount='20';assert.strictEqual(page.validate(),true);
console.log('作品录入必填、价格、授权与优惠校验通过');
