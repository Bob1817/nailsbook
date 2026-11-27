const { normalizeWork } = require('../../../utils/normalize-work');

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/**
 * Format a shop address record into a single display string.
 */
function formatShopAddress(shop) {
  if (!shop) return '';
  return [shop.province, shop.city, shop.district, shop.detailAddress || shop.address]
    .filter((part) => typeof part === 'string' && part.trim())
    .join(' ');
}

/**
 * Format shop weekly schedule into the same summary string used on artist-home.
 */
function formatShopBusinessHours(hours) {
  if (!Array.isArray(hours) || !hours.length) return '';
  const open = hours.filter((item) => item && !item.closed);
  if (!open.length) return '';
  const groups = new Map();
  open.forEach((item) => {
    const day = WEEKDAYS[Number(item.weekday)];
    if (!day || !item.start || !item.end) return;
    const range = `${item.start}–${item.end}`;
    if (!groups.has(range)) groups.set(range, new Set());
    groups.get(range).add(day);
  });
  return Array.from(groups, ([range, days]) =>
    `${days.size === 7 ? '每日' : Array.from(days).join('、')} ${range}`
  ).join('；');
}

/**
 * Select the primary shop aligned with the artist homepage featured shop rule.
 */
function selectAlignedShop(artist, brand) {
  const shops = Array.isArray(artist && artist.shopAddresses) ? artist.shopAddresses : [];
  const enabledShops = shops.filter((item) => item && item.enabled !== false);
  const featuredShopKey = (brand && brand.featuredShopKey) || '';
  if (featuredShopKey) {
    const matched = enabledShops.find(
      (s) => `${s.name || ''}||${s.detailAddress || s.address || ''}` === featuredShopKey
    );
    if (matched) return matched;
  }
  return enabledShops.find((item) => item.detailAddress || item.address)
    || enabledShops[0]
    || null;
}

/**
 * Build unified artist snapshot for normalizing work cards and detail headers.
 */
function buildTechSnapshot(artistRes, brandRes, fallbackWork) {
  const artist = (artistRes && (artistRes.artist || artistRes.technician || artistRes)) || {};
  const brand = (brandRes && (brandRes.brand || brandRes)) || {};
  const rawTech = (fallbackWork && fallbackWork.technician) || {};
  const id = String(artist.id || rawTech.id || (fallbackWork && fallbackWork.technicianId) || '');
  const styleTags = (artist.styleTags || brand.specialties || rawTech.styleTags || rawTech.specialties || []).slice(0, 5);
  return {
    id,
    technicianId: id,
    name: String(artist.name || rawTech.name || (fallbackWork && fallbackWork.technicianName) || '美甲师').trim(),
    avatarUrl: artist.avatarUrl || rawTech.avatarUrl || (fallbackWork && fallbackWork.technicianAvatarUrl) || '',
    city: brand.city || artist.city || rawTech.city || '',
    experienceYears: Number(brand.experienceYears || artist.experienceYears || rawTech.experienceYears || 0),
    specialtiesText: artist.specialtiesText || (styleTags.length ? styleTags.slice(0, 2).join(' · ') : '') || rawTech.specialtiesText || '',
    specialties: styleTags,
    styleTags
  };
}

/**
 * Build shop information aligned with artist-home, including environment photos.
 */
function buildShopInfo(artistRes, brandRes, fallbackShops, fallbackWork) {
  const artist = (artistRes && (artistRes.artist || artistRes.technician || artistRes)) || {};
  const brand = (brandRes && (brandRes.brand || brandRes)) || {};
  const rawTech = (fallbackWork && fallbackWork.technician) || {};
  const selected = selectAlignedShop(artist, brand);
  const fallbackList = Array.isArray(fallbackShops) ? fallbackShops : [];
  const shop = selected || fallbackList[0] || {};
  const address = formatShopAddress(shop) || shop.address || '';
  const detailAddress = shop.detailAddress || shop.address || '';
  const businessHours = typeof shop.businessHours === 'string'
    ? shop.businessHours
    : formatShopBusinessHours(shop.businessHours);
  const environmentPhotos = (Array.isArray(shop.photos) ? shop.photos : []).filter(Boolean);
  const latitude = parseFloat(shop.latitude) || 0;
  const longitude = parseFloat(shop.longitude) || 0;
  const shopName = shop.name || brand.name || '';
  const hasShopContent = Boolean(shopName || address || environmentPhotos.length || businessHours);

  const styleTags = (artist.styleTags || brand.specialties || rawTech.styleTags || rawTech.specialties || []).slice(0, 5);
  const experienceYears = Number(brand.experienceYears || artist.experienceYears || rawTech.experienceYears || 0);
  const specialtiesText = artist.specialtiesText || (styleTags.length ? styleTags.slice(0, 2).join(' · ') : '') || rawTech.specialtiesText || '';

  return {
    technicianId: String(artist.id || rawTech.id || (fallbackWork && fallbackWork.technicianId) || ''),
    artistName: String(artist.name || rawTech.name || (fallbackWork && fallbackWork.technicianName) || '美甲师').trim(),
    artistAvatar: artist.avatarUrl || rawTech.avatarUrl || (fallbackWork && fallbackWork.technicianAvatarUrl) || '',
    city: brand.city || artist.city || rawTech.city || '',
    experienceYears,
    specialtiesText,
    bio: brand.introduction || artist.bio || rawTech.bio || '',
    acceptingBookings: artist.acceptingBookings !== false && rawTech.acceptingBookings !== false,
    shopName,
    detailAddress,
    address,
    businessHours,
    phone: shop.phone || '',
    latitude,
    longitude,
    hasNavigation: Boolean(latitude || longitude || address),
    hasGuidance: Boolean(shop.guidance && shop.guidance.enabled),
    hasShopPage: Boolean(shop.name),
    hasShopContent,
    environmentPhotos
  };
}

/**
 * Filter, normalize, and cap recommended works excluding the currently viewed work.
 */
function buildRecommendedWorks(rawList, currentWorkId, techSnapshot, limit = 6, shopInfo = null) {
  const list = Array.isArray(rawList) ? rawList : [];
  const filtered = list.filter((item) => item && item.id != null && String(item.id) !== String(currentWorkId));
  filtered.sort((a, b) => (
    Number(!!b.heroSlot) - Number(!!a.heroSlot)
    || Number(!!b.isFeatured) - Number(!!a.isFeatured)
    || new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  ));
  return filtered
    .map((item, index) => {
      const normalized = normalizeWork(item, techSnapshot, { index });
      if (!normalized.technicianShopName && shopInfo && shopInfo.shopName) {
        normalized.technicianShopName = shopInfo.shopName;
      }
      if (!normalized.technicianShopAddress && shopInfo && shopInfo.address) {
        normalized.technicianShopAddress = shopInfo.address;
      }
      return normalized;
    })
    .filter((item) => item && item.coverUrl)
    .slice(0, limit);
}

/**
 * Extract work array from heterogeneous API responses.
 */
function extractWorksList(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  return res.items || res.works || res.list || res.data || [];
}

module.exports = {
  formatShopAddress,
  formatShopBusinessHours,
  selectAlignedShop,
  buildTechSnapshot,
  buildShopInfo,
  buildRecommendedWorks,
  extractWorksList
};
