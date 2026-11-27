const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const wxml = fs.readFileSync(path.join(root, 'components/work-card/index.wxml'), 'utf8');
const js = fs.readFileSync(path.join(root, 'components/work-card/index.js'), 'utf8');
const wxss = fs.readFileSync(path.join(root, 'components/work-card/index.wxss'), 'utf8');
const technicianHomeJs = fs.readFileSync(path.join(root, 'pages/technician/home/index.js'), 'utf8');
const technicianHomeWxml = fs.readFileSync(path.join(root, 'pages/technician/home/index.wxml'), 'utf8');
const technicianWorksJs = fs.readFileSync(path.join(root, 'pages/technician/works/index.js'), 'utf8');
const technicianWorksWxml = fs.readFileSync(path.join(root, 'pages/technician/works/index.wxml'), 'utf8');

function expect(source, pattern, message) {
  if (!pattern.test(source)) throw new Error(message);
}

expect(wxml, /wx:if="\{\{manageable\}\}" class="wc-manage"[\s\S]*catchtap="onActionTap"/, '技师端应保留右上角管理入口');
expect(wxml, /wx:if="\{\{showActions && \(showClientActions \|\| showBookSame\)\}\}" class="wc-client-actions"/, '客户端应展示作品操作区');
expect(wxml, /wx:if="\{\{showClientActions\}\}" class="wc-client-tools"/, '客户端卡片应展示点赞收藏区');
expect(js, /showClientActions: !manageable,/, '点赞收藏应对所有客户端作品展示');
expect(js, /showBookSame: !manageable,/, '预约同款应对所有客户端作品开放');
expect(js, /'work, manageable, promotion, variant, featured': function \(work, manageable, promotion, variant, featured\)/, '作品卡片应在观察器中接收 featured 属性');
expect(wxml, /!manageable && !showArtist \? 'wc-title-only'/, '仅显示标题的作品卡应使用独立样式');
expect(wxml, /catchtap="onLikeTap"[\s\S]*catchtap="onFavoriteTap"[\s\S]*catchtap="onBookTap"/, '客户端操作顺序应为点赞、收藏、预约同款');
expect(js, /url: '\/pages\/client\/create-order\/index\?workId=' \+ work\.id/, '预约同款应携带作品 ID 进入下单页');
expect(wxss, /\.wc-manage \{[^}]*width:88rpx;[^}]*height:88rpx;/, '技师管理入口应满足 44px 触控尺寸');
expect(wxss, /\.wc-status-icons \{[^}]*left:12rpx;/, '作品状态胶囊左侧应使用统一卡片边距');
expect(wxss, /\.wc-manage \{[^}]*padding:17rpx 12rpx 0 0;[^}]*justify-content:flex-end;/, '管理图标右侧可见边距应与状态胶囊左侧一致');
expect(wxss, /\.wc-book-same \{[^}]*min-height:88rpx;/, '预约同款应满足 44px 触控尺寸');
expect(wxss, /\.wc-editorial-copy\.wc-title-only \{ padding:var\(--space-sm\) 18rpx; \}/, '仅显示标题的作品卡上下内边距应保持一致');
expect(js, /function publicationStatusText\(w\)/, '美甲师作品卡片应按审核状态生成发布文案');
expect(js, /pending:\s*'待审核'/, '待审核作品不得显示为已发布');
expect(js, /rejected:\s*'已驳回'/, '驳回作品应显示明确状态');
if (/work\.isVisible === false \? '已隐藏' : '已发布'/.test(js)) {
  throw new Error('作品卡片不得仅按可见开关判断已发布状态');
}
expect(js, /standardPriceFen \|\| w\.serviceSubtotalFen \|\| w\.priceCents/, '作品卡片应兼容服务标准价格字段');
expect(wxml, /class="wc-editorial-artist"[^>]*catchtap="onArtistTap"[^>]*aria-label="查看\{\{work\.technicianName \|\| '美甲师'\}\}的主页"/, '编辑式作品卡片的头像和名称应提供主页入口');
expect(wxml, /class="wc-tech-pill"[^>]*catchtap="onArtistTap"[^>]*aria-label="查看\{\{work\.technicianName \|\| '美甲师'\}\}的主页"/, '网格式作品卡片的头像和名称应提供主页入口');
expect(technicianHomeWxml, /bind:artisttap="openArtistHome"/, '美甲师首页作品应接入主页跳转事件');
if (/bind:artisttap="openArtistHome"/.test(technicianWorksWxml)) throw new Error('美甲师作品管理卡不应重复提供本人主页入口');
expect(technicianHomeJs, /openArtistHome\(e\)[\s\S]*\/pages\/client\/artist-home\/index\?id=/, '美甲师首页头像和名称应进入对应主页');
expect(technicianHomeJs, /\.map\(\(w\) => \(\{\s*\.\.\.w,/, '美甲师首页应保留接口返回的完整作品价格字段');
if (/priceText: w\.price \? '¥' \+ w\.price : ''/.test(technicianHomeJs)) {
  throw new Error('美甲师首页不应使用旧 price 字段覆盖统一价格口径');
}
expect(wxss, /\.wc-book-label \{[^}]*height:64rpx;/, '预约同款可见按钮高度应保持紧凑');
expect(wxml, /class="wc-client-tools"[\s\S]*onLikeTap[\s\S]*onFavoriteTap[\s\S]*onBookTap/, '点赞和收藏应位于紧凑操作组，预约按钮独立靠右');
expect(wxss, /\.wc-client-tools \{[^}]*gap:2rpx;/, '点赞和收藏之间应使用紧凑间距');
expect(wxss, /\.wc-client-action \{[^}]*width:64rpx;[^}]*min-width:64rpx;/, '点赞和收藏应使用固定紧凑宽度');
expect(wxss, /\.wc-client-actions \{[^}]*gap:var\(--space-xs\);[^}]*box-sizing:border-box;/, '收藏与预约同款之间应使用固定紧凑间距');
expect(wxss, /\.wc-book-same \{[^}]*flex:1;[^}]*min-width:112rpx;/, '预约按钮应填满剩余宽度，避免操作之间产生弹性空白');
expect(wxss, /\.wc-status-pill \{[^}]*border:0;/, '作品状态胶囊不应显示边框');
expect(wxss, /\.wc-status-icons \{[^}]*flex-direction:column;[^}]*align-items:flex-start;/, '作品状态胶囊应纵向排列');
expect(wxss, /\.wc-manage \{[^}]*background:transparent;[^}]*border:0;/, '技师管理按钮应使用透明热区');
expect(wxss, /\.wc-manage-icon \{[^}]*width:28rpx;[^}]*height:28rpx;/, '技师管理图标应使用紧凑尺寸');
expect(wxss, /\.wc-price-pill \{[^}]*background:rgba\(0,\s*0,\s*0,\s*\.62\);[^}]*backdrop-filter:blur\(18rpx\) saturate\(135%\);/, '价格胶囊应使用中性高对比半透明背景');
expect(wxss, /\.wc-price-pill \{[^}]*border:0;/, '价格毛玻璃胶囊不应显示边框');
expect(wxss, /\.wc-price-pill \{[^}]*color:var\(--nb-surface\);[^}]*font-weight:800;/, '价格文字应保持高对比亮色');
expect(fs.readFileSync(path.join(root, 'pages/technician/home/index.js'), 'utf8'), /'删除作品'[\s\S]*confirmDeleteWork\(id\)[\s\S]*works\.delete\(id\)/, '首页作品菜单应提供二次确认删除');

const clientHomeJs = fs.readFileSync(path.join(root, 'pages/client/home/index.js'), 'utf8');
const artistHomeJs = fs.readFileSync(path.join(root, 'pages/client/artist-home/index.js'), 'utf8');
expect(clientHomeJs, /api\.client\.featuredWorks\([\s\S]*\{ silent: true \}/, '客户端首页应通过登录客户专用接口读取精选作品');
if (/needAuth:\s*false/.test(clientHomeJs)) {
  throw new Error('客户端首页不得以游客身份请求作品');
}
expect(clientHomeJs, /viewWork\(e\)[\s\S]*\/pages\/client\/work-detail\/index\?id=/, '首页精选作品应进入与列表同口径的客户端作品详情');
if (/api\.public\.works\.list\(\{ page: page, limit: 10 \}\)/.test(clientHomeJs)) {
  throw new Error('客户端首页不应使用通用公开作品流替代精选作品接口');
}
expect(artistHomeJs, /api\.public\.artists\.detail[\s\S]*api\.client\.works\.list\([\s\S]*techId: this\.data\.artistId/, '美甲师主页应分别读取公开资料和登录客户可见作品');
if (/api\.client\.works\.list\([\s\S]{0,160}needAuth:\s*false/.test(artistHomeJs)) {
  throw new Error('美甲师主页不得匿名读取作品');
}
expect(artistHomeJs, /sourceWorks\.filter\(\(item\) => item\.isFeatured\)/, '美甲师主页应在标准化前筛选精选标记');

const detailWxss = fs.readFileSync(path.join(root, 'pages/client/work-detail/index.wxss'), 'utf8');
expect(detailWxss, /\.container \{[^}]*padding: 0;[^}]*background: var\(--bg-card\);/, '作品详情页应清除全局容器间距和黑色边框');
expect(detailWxss, /\.info-panel \{[^}]*margin-top: -40rpx;[^}]*border-radius: 40rpx 40rpx 0 0;/, '作品详情信息面板应以双侧圆弧覆盖图片');
const publicDetailWxss = fs.readFileSync(path.join(root, 'pages/client/public-work/index.wxss'), 'utf8');
expect(publicDetailWxss, /\.container \{[^}]*padding: 0;[^}]*background: var\(--bg-card\);/, '公开作品详情页也应清除全局容器间距和黑色边框');
expect(publicDetailWxss, /\.info-panel \{[^}]*margin-top: -40rpx;[^}]*border-radius: 40rpx 40rpx 0 0;/, '公开作品详情信息面板应保持相同圆弧过渡');

const technicianDetailWxml = fs.readFileSync(path.join(root, 'pages/technician/work-detail/index.wxml'), 'utf8');
const technicianDetailWxss = fs.readFileSync(path.join(root, 'pages/technician/work-detail/index.wxss'), 'utf8');
const technicianDetailJs = fs.readFileSync(path.join(root, 'pages/technician/work-detail/index.js'), 'utf8');
const clientDetailWxml = fs.readFileSync(path.join(root, 'pages/client/work-detail/index.wxml'), 'utf8');
const publicDetailWxml = fs.readFileSync(path.join(root, 'pages/client/public-work/index.wxml'), 'utf8');
const publicDetailJs = fs.readFileSync(path.join(root, 'pages/client/public-work/index.js'), 'utf8');
const sharedDetailWxml = fs.readFileSync(path.join(root, 'components/work-detail-view/index.wxml'), 'utf8');
const sharedDetailJs = fs.readFileSync(path.join(root, 'components/work-detail-view/index.js'), 'utf8');
const sharedDetailWxss = fs.readFileSync(path.join(root, 'components/work-detail-view/index.wxss'), 'utf8');
expect(technicianDetailWxml, /<work-detail-view[^>]*isAuthor[^>]*bind:manage="showWorkActions"/, '美甲师作品详情页应以作者权限接入共享管理菜单');
expect(sharedDetailWxml, /<slot[^>]*name="after-detail"[^>]*><\/slot>[\s\S]*class="pd-section shop-section[^"]*"/, '共享作品详情必须提供详情区之后的扩展内容插槽');
expect(sharedDetailJs, /Component\(\{\s*options:\s*\{\s*multipleSlots:\s*true\s*\}/, '共享作品详情必须在 Component options 中启用命名插槽');
if (/marketing-card|handleMarketingAction/.test(technicianDetailWxml)) throw new Error('作品详情页不得再堆叠与底部分享重复的生成素材功能按钮');
expect(technicianDetailWxml, /bind:share="openMarketingSheet"/, '作品详情必须由底部分享入口统一承接分发');
expect(technicianDetailJs, /function getMarketingState\(work\)[\s\S]*审核中[\s\S]*调整范围[\s\S]*完善公开素材[\s\S]*完善公开授权/, '获客助手必须解释审核、可见范围、素材和授权状态');
expect(technicianDetailJs, /handleMarketingAction\(\)[\s\S]*state\.available[\s\S]*openMarketingSheet\(\)[\s\S]*editWork\(\)/, '不可用但可完善的作品必须提供编辑入口');
expect(technicianDetailWxml, /showBookSame="\{\{showBookSame\}\}"/, '美甲师作品详情页应动态受控预约同款操作');
expect(technicianDetailJs, /showBookSame:\s*false/, '美甲师作品详情页默认状态下不得向作者展示预约同款操作');
expect(technicianDetailWxml, /canRetryShare="\{\{shareEligible\}\}"/, '只有满足完整公开条件的作品才能重试生成分享入口');
expect(technicianDetailJs, /work\.publicationStatus === 'approved'[\s\S]*work\.visibilityScope === 'public'[\s\S]*work\.assetStatus === 'public'[\s\S]*work\.publicAuthorizationStatus === 'authorized'[\s\S]*!work\.archivedAt/, '待审核、非公开、未授权或已归档作品不得请求公开详情接口探测分享状态');
expect(clientDetailWxml, /<work-detail-view[^>]*bind:like="toggleLike"/, '客户端作品详情页应复用共享组件');
expect(publicDetailWxml, /<work-detail-view[^>]*shopInfo="\{\{shopInfo\}\}"[^>]*recommendedWorks="\{\{recommendedWorks\}\}"/, '公开作品详情页应复用共享组件并接入店铺信息与推荐作品');
expect(publicDetailJs, /api\.public\.works\.detail\(this\.workId\)/, '分享落地普通 ID 应使用公开接口，不被登录用户已有绑定范围限制');
expect(publicDetailJs, /this\.shareToken[\s\S]*api\.public\.works\.shared\(this\.shareToken\)/, '限时分享令牌仍应使用公开分享接口');
expect(publicDetailJs, /contactArtist\(\)[\s\S]*buildClientLoginUrl\(returnPath/, '游客浏览公开作品后，联系美甲师时才应登录并保留返回路径');
expect(publicDetailJs, /viewMoreWorks\(\)[\s\S]*\/pages\/client\/artist-home\/index\?id=/, '游客应可从作品继续浏览美甲师公开主页');
expect(publicDetailWxml, /isOwnerView="\{\{isOwnerView\}\}"/, '公开作品详情应把本人查看状态传给共享详情组件');
expect(publicDetailJs, /role === 'technician'[\s\S]*String\(currentTechnicianId\) === String\(techId\)/, '美甲师只能在作品属于本人时进入本人查看状态');
expect(publicDetailJs, /bookSameStyle\(\)[\s\S]*this\.data\.isOwnerView[\s\S]*this\.editWork\(\)/, '本人点击右下角主操作时应进入作品编辑流程');
expect(publicDetailJs, /editWork\(\)[\s\S]*\/pages\/technician\/work-edit\/index\?id=\$\{workId\}/, '本人作品编辑入口应携带当前作品 ID');
expect(sharedDetailWxml, /class="title-row"[\s\S]*wx:if="\{\{isAuthor\}\}" class="manage-button"[^>]*aria-label="管理作品"[\s\S]*more-horizontal\.svg/, '共享详情组件应在标题右侧仅向作者展示三点管理入口');
const hasPricingCard = /class="work-pricing-card"[\s\S]*class="work-price-row"[\s\S]*作品报价/.test(sharedDetailWxml) &&
  (sharedDetailWxml.includes('work-quote-card') || /服务合计|基础服务原价/.test(sharedDetailWxml));
if (!hasPricingCard) {
  throw new Error('基本信息显示作品报价，服务卡中展示合计及价格差额');
}
expect(technicianDetailJs, /editWork\(\)[\s\S]*\/pages\/technician\/work-edit\/index\?id=\$\{this\.workId\}/, '作品详情编辑入口应携带当前作品 ID');
expect(technicianDetailJs, /showWorkActions\(e\)[\s\S]*隐藏作品[\s\S]*置顶作品[\s\S]*加入主页精选[\s\S]*推荐至客户首页[\s\S]*编辑作品[\s\S]*删除作品/, '详情页三点菜单必须使用一致、明确的动作加对象文案，并将删除放在最后');
expect(sharedDetailJs, /heroSlot: work\.heroSlot \|\| null/, '作品详情管理事件应携带客户首页推荐状态');
const introIndex = sharedDetailWxml.indexOf('class="intro-section');
const artistIndex = sharedDetailWxml.indexOf('class="pd-section artist-section');
const descIndex = sharedDetailWxml.indexOf('class="pd-section description-section');
const shopIndex = sharedDetailWxml.indexOf('class="pd-section shop-section');
const recommendIndex = sharedDetailWxml.indexOf('class="pd-section recommended-section');
const barIndex = sharedDetailWxml.indexOf('class="product-bottom-bar"');
if (!(introIndex > 0 && introIndex < artistIndex && artistIndex < descIndex && descIndex < shopIndex && shopIndex < recommendIndex && recommendIndex < barIndex)) {
  throw new Error('作品商品详情页顺序必须为：作品标题报价、独立美甲师卡片、作品介绍、店铺与环境、推荐作品、底部操作栏');
}
if (/work-comments|comments-section|composer-section|写评论/.test(sharedDetailWxml)) {
  throw new Error('作品详情页不得再保留评论功能');
}
if (sharedDetailWxml.includes('pd-artist-bar')) {
  throw new Error('美甲师卡片应独立于作品信息下方，不再嵌套在店铺卡片底部');
}
const hasShopEnv = /class="pd-shop-env-wrap"[\s\S]*shopInfo\.environmentPhotos[\s\S]*previewShopPhoto/.test(sharedDetailWxml) ||
  (sharedDetailWxml.includes('shop-info-card') && sharedDetailWxml.includes('show-images="{{true}}"'));
if (!hasShopEnv) {
  throw new Error('店铺卡片必须支持展示并预览店铺环境照片');
}
expect(sharedDetailWxml, /class="pd-recommend-grid"[\s\S]*<work-card[^>]*variant="editorial"[^>]*showArtist="\{\{true\}\}"/, '详情页底部必须复用完整 editorial 作品卡片网格');
expect(sharedDetailWxss, /\.pd-section\.recommended-section\s*\{[^}]*margin-top:\s*56rpx;/, '更多推荐作品区块上方必须保留充足间隔');
expect(sharedDetailWxss, /\.info-panel \{[^}]*padding-bottom:\s*24rpx;/, '详情面板应保留清晰底边距');
expect(sharedDetailWxml, /class="visitor-bar-btn visitor-bar-btn-primary booking-action"[^>]*bindtap="bookSame"/, '游客作品详情底部预约入口必须接入统一按钮标准');
expect(sharedDetailWxml, /disabled="\{\{!isOwnerView && visitorInfo\.acceptingBookings === false\}\}"[^>]*>\{\{isOwnerView \? '编辑作品'/, '本人作品主操作应显示编辑作品且不受接单状态影响');
expect(sharedDetailWxss, /@import ['"]\.\.\/\.\.\/styles\/booking-actions\.wxss['"];/, '共享作品详情组件必须引入统一按钮样式');
expect(sharedDetailWxss, /\.visitor-bar-btn\.booking-action\s*\{\s*min-height:\s*44px;\s*height:\s*44px;\s*border-radius:\s*8px;\s*font-size:\s*var\(--font-sm\);\s*box-shadow:\s*none;\s*\}/, '游客作品详情底部预约入口必须使用紧凑按钮规格');
expect(sharedDetailWxml, /<button[^>]*open-type="share"[^>]*>分享给好友<\/button>/, '分享给好友必须使用支持 open-type 的原生 button');
if (/work-share-poster/.test(sharedDetailWxml)) throw new Error('作品详情页不应在互动栏下方展示海报、文案或二维码营销区块');

expect(sharedDetailWxml, /class="product-bottom-bar"[\s\S]*data-event="like"[\s\S]*data-event="favorite"[\s\S]*class="product-action-btn product-share-btn"[\s\S]*class="product-primary-btn booking-action"/, '商品详情页底栏必须包含点赞、收藏、分享及主预约/编辑按钮');
expect(sharedDetailWxss, /\.image-swiper\.client-image-swiper \{[^}]*height:\s*55vh;/, '商品详情首图应为55vh，为报价及服务信息留出空间');
expect(clientDetailWxml, /<work-detail-view[\s\S]*isClientView/, '客户端作品详情页必须显式启用作品优先布局');
expect(sharedDetailWxml, /class="image-count[\s\S]*>\{\{currentImageIndex \+ 1\}\} \/ \{\{imageUrls\.length\}\}/, '多图作品必须显示当前张数和总张数');
expect(sharedDetailWxss, /\.product-action-btn \{[^}]*flex:\s*0 0 44px;[^}]*width:\s*44px;[^}]*min-width:\s*44px;[^}]*height:\s*44px;/, '底部互动按钮尺寸必须锁定为 44px 固定触控区域');
expect(sharedDetailWxss, /\.product-share-btn\.product-share-btn \{[^}]*flex:\s*0 0 44px;[^}]*width:\s*44px;[^}]*min-width:\s*44px;[^}]*max-width:\s*44px;/, '底部原生分享 button 必须覆盖默认宽度并锁定为 44px');
expect(sharedDetailWxss, /\.product-primary-btn(?:\.product-primary-btn)? \{[^}]*height:\s*44px;[^}]*min-height:\s*44px;/, '底栏主操作按钮高度不得小于 44px');

console.log('作品卡片角色交互检查通过');
