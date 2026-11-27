const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const profile = fs.readFileSync(path.join(__dirname, '../pages/technician/profile/index.js'), 'utf8');
const share = vm.runInNewContext('({' + profile.slice(profile.indexOf('  onShareAppMessage(e) {'), profile.indexOf('  // ---------- 引导入口')) + '})', { require: () => ({ buildArtistShareTitle: () => '美甲师主页' }) });
for (const invitationCode of ['', 'INV 7']) {
  const result = share.onShareAppMessage.call({ data:{ userInfo:{ id:7, invitationCode } } });
  assert(result.path.startsWith('/pages/client/artist-home/index?id=7&source=artist_share'));
}
const artist = fs.readFileSync(path.join(__dirname, '../pages/client/artist-home/index.js'), 'utf8');
let target;
const entry = vm.runInNewContext('({' + artist.slice(artist.indexOf('  openShopHome() {'), artist.indexOf('  openGuidance() {')) + '})', { wx:{ navigateTo: options => { target = options.url; } } });
for (const address of ['地址A', '地址B']) {
  entry.openShopHome.call({ data:{ artistId:7, artist:{ hasShopPage:true, shopName:'同名店铺', _shopDetailAddress:address } } });
  const params = new URLSearchParams(target.split('?')[1]);
  assert.equal(params.get('view'), 'shop');
  assert.equal(params.get('shopName'), '同名店铺');
  assert.equal(params.get('address'), address);
}
console.log('主页分享及同名店铺主页跳转检查通过');
const orderSource = fs.readFileSync(path.join(__dirname, '../pages/client/order-detail/index.js'), 'utf8');
const orderEntry = vm.runInNewContext('({' + orderSource.slice(orderSource.indexOf('  openShopHome() {'), orderSource.indexOf('  openShopGuidance() {')) + '})', { wx:{ navigateTo: options => { target = options.url; } } });
orderEntry.openShopHome.call({data:{order:{techId:7,shopName:'预约店铺',address:'预约地址'}}});
assert.equal(new URLSearchParams(target.split('?')[1]).get('view'),'shop');
assert.equal(new URLSearchParams(target.split('?')[1]).get('address'),'预约地址');
