function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function clamp(value, maxLength) {
  const text = clean(value);
  return text.length > maxLength ? text.slice(0, maxLength - 1) + '…' : text;
}

function buildArtistShareTitle(artist, customTitle) {
  const source = artist || {};
  const name = clean(source.name) || '美甲师';
  const custom = clean(customTitle);
  // 只沿用明确带有当前昵称的标题，避免改名后继续分享历史名称。
  if (custom.startsWith(name + '｜') && custom.length >= name.length + 3) {
    return clamp(custom, 28);
  }

  const specialties = clean(source.specialtiesText) || (Array.isArray(source.styleTags)
    ? source.styleTags.map(clean).filter(Boolean).slice(0, 2).join('·')
    : '');
  const descriptor = specialties
    ? (specialties.includes('美甲') ? specialties : specialties + '美甲')
    : '一对一私人美甲';
  return clamp(name + '｜' + descriptor + '·作品与预约', 28);
}

function buildWorkShareTitle(work, artist) {
  const source = work || {};
  const technician = artist || source.technician || {};
  const workTitle = clean(source.title) || '美甲灵感';
  const artistName = clean(source.technicianName || technician.name);
  const suffix = artistName ? artistName + '美甲·预约同款' : '查看作品·预约同款';
  return clamp(workTitle + '｜' + suffix, 28);
}

function buildWorkXhsCopy(work, artist) {
  const source = work || {};
  const technician = artist || source.technician || {};
  const workTitle = clean(source.title) || '今日美甲灵感';
  const artistName = clean(source.technicianName || technician.name) || '美甲师';
  let rawTags = [];
  if (Array.isArray(source.tags)) {
    rawTags = source.tags;
  } else if (typeof source.tags === 'string') {
    try { rawTags = JSON.parse(source.tags); } catch (_) { rawTags = []; }
  }
  const tagList = rawTags.length
    ? rawTags.map(t => '#' + clean(t).replace(/^#/, ''))
    : ['#美甲', '#美甲灵感', '#显白美甲', '#高级感美甲', '#日常美甲'];
  const tagStr = tagList.join(' ');
  const desc = source.description ? `\n\n${clean(source.description)}` : '';
  const priceText = source.priceFen ? `\n💰 参考报价：¥${(source.priceFen / 100).toFixed(0)}` : '';
  return `✨ ${workTitle} | ${artistName}${desc}${priceText}\n\n🏷️ 灵感标签：\n${tagStr}\n\n💅 喜欢同款或想定制同款的小姐姐，微信搜索同名小程序即可在线查看作品并预约同款~ 欢迎保存原图！`;
}

function buildWorkTimelineTitle(work, artist) {
  const source = work || {};
  const technician = artist || source.technician || {};
  const workTitle = clean(source.title) || '今日美甲灵感';
  const artistName = clean(source.technicianName || technician.name);
  const priceText = source.priceFen ? `¥${Math.round(source.priceFen / 100)}` : '';
  const tail = [priceText, artistName ? `${artistName}作品` : '同款可约'].filter(Boolean).join(' · ');
  return clamp(`${workTitle}｜${tail}`, 28);
}

function buildArtistTimelineTitle(artist, customTitle) {
  const source = artist || {};
  const name = clean(source.name) || '美甲师';
  const custom = clean(customTitle);
  if (custom.startsWith(name + '｜') && custom.length >= name.length + 3) {
    return clamp(custom, 28);
  }
  const city = clean(source.city);
  const specialties = clean(source.specialtiesText) || (Array.isArray(source.styleTags)
    ? source.styleTags.map(clean).filter(Boolean).slice(0, 2).join('·')
    : '');
  const parts = [city, specialties || '私人美甲定制', '作品集与在线预约'].filter(Boolean);
  return clamp(`${name}｜${parts.join(' · ')}`, 28);
}

function buildArtistMomentsCopy(artist) {
  const source = artist || {};
  const name = clean(source.name) || '美甲师';
  const city = clean(source.city);
  const specialties = clean(source.specialtiesText) || (Array.isArray(source.styleTags)
    ? source.styleTags.map(clean).filter(Boolean).slice(0, 3).join(' / ')
    : '');
  const intro = clean(source.brandTagline || source.bio || source.aestheticPhilosophy);
  const lines = [
    `${name}${city ? `（${city}）` : ''}｜私人美甲工作室`,
    specialties ? `擅长风格：${specialties}` : '',
    intro || '坚持一对一精做与审美沟通，欢迎长按识别海报小程序码查看最新作品与可约档期。'
  ].filter(Boolean);
  return lines.join('\n');
}

function buildShopChatTitle(shopName, technicianName, isShopView) {
  const name = clean(shopName) || clean(technicianName) || '美甲工作室';
  return clamp(`${name}｜${isShopView ? '门店位置与营业时间' : '详细到店指引与路线'}`, 28);
}

function buildShopTimelineTitle(shopName, address, technicianName, isShopView) {
  const name = clean(shopName) || clean(technicianName) || '美甲工作室';
  const addr = clean(address);
  if (isShopView && addr) return clamp(`${name}｜${addr}`, 28);
  return clamp(`${name}｜${isShopView ? '门店环境与到店预约' : '到店路线指引'}`, 28);
}

function buildShopMomentsCopy(shop) {
  const source = shop || {};
  const name = clean(source.name || source.shopName) || '美甲工作室';
  const address = clean(source.address || source.shopAddress);
  const hours = clean(source.hoursSummary);
  const lines = [
    `${name}｜欢迎到店变美`,
    address ? `门店地址：${address}` : '',
    hours ? `营业时间：${hours}` : '',
    '识别海报小程序码即可查看门店环境、一键地图导航与预约档期。'
  ].filter(Boolean);
  return lines.join('\n');
}

function buildQuoteChatTitle(quote, booked) {
  const q = quote || {};
  const techName = clean(q.technicianName) || '美甲师';
  if (booked) return clamp(`${techName} · 专属预约邀请卡`, 28);
  const price = Number(q.totalPriceFen) > 0 ? ` ¥${(Number(q.totalPriceFen) / 100).toFixed(0)}` : '';
  return clamp(`${techName} 为你准备了专属报价${price}`, 28);
}

module.exports = {
  buildArtistShareTitle,
  buildWorkShareTitle,
  buildWorkXhsCopy,
  buildWorkTimelineTitle,
  buildArtistTimelineTitle,
  buildArtistMomentsCopy,
  buildShopChatTitle,
  buildShopTimelineTitle,
  buildShopMomentsCopy,
  buildQuoteChatTitle
};

