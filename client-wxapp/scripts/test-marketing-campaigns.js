const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function read(file) {
  return fs.readFileSync(path.join(root, file), 'utf8');
}

console.log('--- 开始营销运营工具（通知发布与活动发布）全流程检查 ---');

// 1. 营销工具首页入口检查
const toolsSource = read('pages/technician/marketing-materials/index.js');
assert.match(toolsSource, /["']?key["']?:\s*['"]notices['"]/, '营销工具页必须包含通知发布入口');
assert.match(toolsSource, /["']?key["']?:\s*['"]activities['"]/, '营销工具页必须包含活动发布入口');
assert.match(toolsSource, /pages\/technician\/notice-management\/index/, '通知发布入口必须指向 notice-management');
assert.match(toolsSource, /pages\/technician\/activity-management\/index/, '活动发布入口必须指向 activity-management');

// 2. 路由登记检查
const appJson = JSON.parse(read('app.json'));
const clientSub = appJson.subPackages.find(p => p.root === 'pages/client');
const techSub = appJson.subPackages.find(p => p.root === 'pages/technician');

assert(clientSub.pages.includes('activity-detail/index'), '客户端分包必须包含 activity-detail/index');
assert(techSub.pages.includes('notice-management/index'), '美甲师端分包必须包含 notice-management/index');
assert(techSub.pages.includes('notice-edit/index'), '美甲师端分包必须包含 notice-edit/index');
assert(techSub.pages.includes('activity-management/index'), '美甲师端分包必须包含 activity-management/index');
assert(techSub.pages.includes('activity-edit/index'), '美甲师端分包必须包含 activity-edit/index');

// 3. 通知发布与管理功能检查
const noticeEditSource = read('pages/technician/notice-edit/index.js');
assert.match(noticeEditSource, /isScheduled/, '通知必须支持定时发布选项');
assert.match(noticeEditSource, /saveAsDraft/, '通知必须支持存为草稿');
assert.match(noticeEditSource, /publishNow/, '通知必须支持立即发布');

const noticeMgmtSource = read('pages/technician/notice-management/index.js');
assert.match(noticeMgmtSource, /coverageCount/, '通知管理必须展示覆盖客户数');

// 4. 活动发布与管理功能检查
const actEditSource = read('pages/technician/activity-edit/index.js');
assert.match(actEditSource, /recommendToHero/, '活动必须支持推荐到客户端首页 Hero 开关');
assert.match(actEditSource, /addTextBlock/, '活动富文本必须支持添加文本段落');
assert.match(actEditSource, /addImageBlock/, '活动富文本必须支持添加细节插图');
assert.match(actEditSource, /navigateToHistory/, '活动编辑页必须提供历史活动展示入口');

const actMgmtSource = read('pages/technician/activity-management/index.js');
assert.match(actMgmtSource, /copyActivity/, '活动管理必须支持历史活动复制再发');
assert.match(actMgmtSource, /toggleHero/, '活动管理必须支持在列表中切换 Hero 推荐');

// 5. 客户端首页 Hero 融合检查
const clientHomeWxml = read('pages/client/home/index.wxml');
const clientHomeJs = read('pages/client/home/index.js');
assert.match(clientHomeWxml, /hero-badge-activity/, '客户端首页必须渲染活动徽标');
assert.match(clientHomeJs, /isActivity/, '客户端首页必须兼容解析活动项');
assert.match(clientHomeJs, /pages\/client\/activity-detail\/index/, '客户端点击活动 Hero 项必须导航至活动详情');

// 6. 客户端消息中心展示检查
const chatJs = read('pages/client/chat/index.js');
const chatWxml = read('pages/client/chat/index.wxml');
assert.match(chatJs, /活动消息/, '客户端消息列表必须支持活动消息标签');
assert.match(chatJs, /消息通知/, '客户端消息列表必须支持消息通知标签');
assert.match(chatWxml, /viewRelatedActivity/, '消息中心必须提供查看活动详情操作');
assert.match(chatWxml, /contactTechnician/, '通知弹窗必须提供联系美甲师操作');

// 7. 客户端活动详情页检查
const actDetailJs = read('pages/client/activity-detail/index.js');
const actDetailWxml = read('pages/client/activity-detail/index.wxml');
assert.match(actDetailJs, /validPeriodText/, '活动详情必须计算并展示有效期');
assert.match(actDetailWxml, /contactTechnician/, '活动详情底部必须提供咨询美甲师按钮');
assert.match(actDetailWxml, /bookNow/, '活动详情底部必须提供立即预约按钮');

console.log('✅ 营销运营工具（通知发布与活动发布）全流程检查全部通过！');
