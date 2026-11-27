const api = require('../../services/api');
const colors = require('../../utils/colors');
const { trackConversion } = require('../../utils/conversion-tracking');
const {
  buildWorkShareTitle,
  buildWorkTimelineTitle,
  buildWorkXhsCopy,
  buildArtistShareTitle,
  buildArtistTimelineTitle,
  buildArtistMomentsCopy,
  buildShopChatTitle,
  buildShopTimelineTitle,
  buildShopMomentsCopy
} = require('../../utils/share-copy');

function getCoverCrop(sourceWidth, sourceHeight, targetWidth, targetHeight) {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = targetWidth / targetHeight;
  if (sourceRatio > targetRatio) {
    const width = sourceHeight * targetRatio;
    return { x: (sourceWidth - width) / 2, y: 0, width, height: sourceHeight };
  }
  const height = sourceWidth / targetRatio;
  return { x: 0, y: (sourceHeight - height) / 2, width: sourceWidth, height };
}

function fitText(ctx, text, max) {
  let result = String(text || '');
  if (ctx.measureText(result).width <= max) return result;
  while (result && ctx.measureText(result + '…').width > max) result = result.slice(0, -1);
  return result + '…';
}

function formatMoney(fen) {
  return (Number(fen || 0) / 100).toFixed(2);
}

function formatDuration(minutes) {
  const value = Number(minutes || 0);
  if (!value) return '';
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return `${hours ? hours + '小时' : ''}${rest ? rest + '分钟' : ''}`;
}

function normalizeImageUrls(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch (_) {}
  }
  return [];
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const chars = Array.from(String(text || '').trim());
  const lines = [];
  let line = '';
  let index = 0;
  while (index < chars.length && lines.length < maxLines) {
    const char = chars[index];
    if (char === '\n') {
      lines.push(line);
      line = '';
      index++;
      continue;
    }
    if (line && ctx.measureText(line + char).width > maxWidth) {
      lines.push(line);
      line = '';
      continue;
    }
    line += char;
    index++;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (index < chars.length && lines.length) lines[lines.length - 1] = fitText(ctx, lines[lines.length - 1] + '…', maxWidth);
  return lines;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const lines = wrapText(ctx, text, maxWidth, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function fillCard(ctx, x, y, width, height, radius = 12, color) {
  ctx.save();
  roundedRectPath(ctx, x, y, width, height, radius);
  ctx.setFillStyle(color || colors.surface || '#FFFFFF');
  ctx.fill();
  ctx.restore();
}

function fillTopRoundedPanel(ctx, x, y, width, height, radius = 22, color) {
  ctx.save();
  roundedRectPath(ctx, x, y, width, height + 40, radius);
  ctx.setFillStyle(color || colors.surface || '#FFFFFF');
  ctx.fill();
  ctx.restore();
}

function drawDivider(ctx, y, x1 = 32, x2 = 568) {
  ctx.save();
  ctx.setFillStyle(colors.line || '#E5E5EA');
  ctx.fillRect(x1, y, Math.max(0, x2 - x1), 1);
  ctx.restore();
}

function drawSectionBar(ctx, x, y, width = 3, height = 13, color) {
  ctx.save();
  ctx.setFillStyle(color || colors.ink || '#1D1D1F');
  ctx.fillRect(x, y, width, height);
  ctx.restore();
}

function drawPill(ctx, text, x, y, paddingX = 8, height = 20, bgColor, textColor, fontSize = 10) {
  ctx.save();
  ctx.setFontSize(fontSize);
  const textWidth = ctx.measureText(text).width;
  const pillWidth = Math.round(textWidth + paddingX * 2);
  const radius = height / 2;
  roundedRectPath(ctx, x, y, pillWidth, height, radius);
  ctx.setFillStyle(bgColor || colors.pressed || '#ECECEF');
  ctx.fill();
  ctx.setFillStyle(textColor || colors.secondary || '#48484D');
  ctx.fillText(text, x + paddingX, y + height * 0.72);
  ctx.restore();
  return pillWidth;
}

function drawFitImage(ctx, image, boxX, boxY, boxWidth, boxHeight, radius = 0, bgColor) {
  if (!image) {
    fillCard(ctx, boxX, boxY, boxWidth, boxHeight, radius, colors.pressed || '#ECECEF');
    ctx.setFillStyle(colors.muted || '#6E6E73');
    ctx.setFontSize(14);
    ctx.fillText('ONLYNAIL', boxX + 20, boxY + boxHeight / 2);
    return;
  }

  ctx.save();
  if (radius) {
    roundedRectPath(ctx, boxX, boxY, boxWidth, boxHeight, radius);
    ctx.clip();
  }

  // 1. 底层沉浸式展厅深色背景
  ctx.setFillStyle(bgColor || colors.ink || '#1D1D1F');
  ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

  // 2. 软焦原画氛围底衬（5 参数平铺 + 柔暗遮罩，消除左右黑边违和感）
  ctx.drawImage(image.path, boxX, boxY, boxWidth, boxHeight);
  ctx.setFillStyle('rgba(0, 0, 0, 0.82)');
  ctx.fillRect(boxX, boxY, boxWidth, boxHeight);

  // 3. Aspect Fit 居中完整绘制原图，零裁剪任何指尖与微雕细节
  const imgW = Number(image.width) || 1;
  const imgH = Number(image.height) || 1;
  const imgRatio = imgW / imgH;
  const boxRatio = boxWidth / boxHeight;

  let drawW, drawH, drawX, drawY;
  if (imgRatio > boxRatio) {
    drawW = boxWidth;
    drawH = Math.round(boxWidth / imgRatio);
    drawX = boxX;
    drawY = boxY + Math.round((boxHeight - drawH) / 2);
  } else {
    drawH = boxHeight;
    drawW = Math.round(boxHeight * imgRatio);
    drawX = boxX + Math.round((boxWidth - drawW) / 2);
    drawY = boxY;
  }

  // 4. 5 参数安全绘制整张原图，杜绝任何像素尺度的错位、截断或黑边
  ctx.drawImage(image.path, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function drawCroppedImage(ctx, image, x, y, width, height, radius = 0) {
  if (!image) {
    fillCard(ctx, x, y, width, height, radius, colors.pressed || '#ECECEF');
    ctx.setFillStyle(colors.muted || '#6E6E73');
    ctx.setFontSize(14);
    ctx.fillText('ONLYNAIL', x + 20, y + height / 2);
    return;
  }
  ctx.save();
  if (radius) {
    roundedRectPath(ctx, x, y, width, height, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
  }
  const imgW = Number(image.width) || 1;
  const imgH = Number(image.height) || 1;
  const imgRatio = imgW / imgH;
  const boxRatio = width / height;
  let drawW, drawH, drawX, drawY;
  if (imgRatio > boxRatio) {
    drawH = height;
    drawW = Math.round(height * imgRatio);
    drawX = x - Math.round((drawW - width) / 2);
    drawY = y;
  } else {
    drawW = width;
    drawH = Math.round(width / imgRatio);
    drawX = x;
    drawY = y - Math.round((drawH - height) / 2);
  }
  ctx.drawImage(image.path, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function drawAvatar(ctx, image, x, y, size, initial) {
  if (image) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    const imgW = Number(image.width) || 1;
    const imgH = Number(image.height) || 1;
    let drawW, drawH, drawX, drawY;
    if (imgW > imgH) {
      drawH = size;
      drawW = Math.round(size * (imgW / imgH));
      drawX = x - Math.round((drawW - size) / 2);
      drawY = y;
    } else {
      drawW = size;
      drawH = Math.round(size * (imgH / imgW));
      drawX = x;
      drawY = y - Math.round((drawH - size) / 2);
    }
    ctx.drawImage(image.path, drawX, drawY, drawW, drawH);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.setFillStyle(colors.pressed || '#ECECEF');
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.setFillStyle(colors.secondary || '#48484D');
  ctx.setFontSize(Math.max(14, size * 0.34));
  ctx.fillText(String(initial || '美').slice(0, 1), x + size * 0.34, y + size * 0.64);
  ctx.restore();
}

function loadImage(src) {
  if (!src || typeof src !== 'string') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      wx.getImageInfo({
        src,
        success: (res) => resolve(res),
        fail: () => resolve(null)
      });
    } catch (_) {
      resolve(null);
    }
  });
}

Component({
  properties: {
    shareType: { type: String, value: 'work' },
    sharePath: { type: String, value: '' },
    show: { type: Boolean, value: false },
    work: { type: Object, value: null },
    artist: { type: Object, value: null },
    shop: { type: Object, value: null },
    quote: { type: Object, value: null },
    imageUrls: { type: Array, value: [] },
    shopInfo: { type: Object, value: null },
    works: { type: Array, value: [] },
    coverUrl: { type: String, value: '' },
    brandTagline: { type: String, value: '' },
    brandIntroduction: { type: String, value: '' },
    cleanExport: { type: Boolean, value: false },
    showXhs: { type: Boolean, value: true },
    chatTitle: { type: String, value: '' },
    timelineTitle: { type: String, value: '' },
    mode: { type: String, value: 'sheet' }
  },
  data: {
    busy: false,
    shareToken: '',
    sheetTitle: '作品分享与推广',
    sheetSubtitle: '区分微信对话与朋友圈渠道 · 客户扫码自动关联美甲师',
    chatDesc: '转发小程序卡片给客户或好友，点开直接查看作品并预约同款',
    momentsDesc: '生成 1200×1600 高清作品海报，自带你的专属小程序码与门店信息',
    displayChatTitle: '',
    displayTimelineTitle: '',
    displayShopAddress: '',
    showCleanPreview: false,
    cleanPosterPath: ''
  },
  observers: {
    sharePath(path) {
      const match = /[?&]shareToken=([a-f0-9]{48})(?:&|$)/.exec(path || '');
      this.setData({ shareToken: match ? match[1] : '' });
    },
    'shareType, work, artist, shop, chatTitle, timelineTitle, show'() {
      this.syncShareMeta();
    }
  },
  lifetimes: {
    attached() {
      this.syncShareMeta();
    }
  },
  methods: {
    syncShareMeta() {
      const type = this.properties.shareType || 'work';
      const work = this.properties.work || {};
      const artist = this.properties.artist || {};
      const shop = this.properties.shop || {};
      const customChat = this.properties.chatTitle;
      const customTimeline = this.properties.timelineTitle;

      if (type === 'artist') {
        this.setData({
          sheetTitle: '美甲师主页分享',
          sheetSubtitle: '区分微信对话名片与朋友圈海报 · 扫码直达预约',
          chatDesc: '以个人名片卡片发送给好友，点开直达主页看款与预约',
          momentsDesc: '生成 1200×1600 美甲师名片海报，自带代表作、简介与专属小程序码',
          displayChatTitle: customChat || buildArtistShareTitle(artist, artist.customShareTitle),
          displayTimelineTitle: customTimeline || buildArtistTimelineTitle(artist, artist.customShareTitle),
          displayShopAddress: ''
        });
        return;
      }

      if (type === 'shop') {
        const shopName = shop.name || shop.shopName || '';
        const address = shop.address || shop.shopAddress || '';
        const techName = shop.technicianName || '';
        const isShopView = shop.shopView !== false;
        this.setData({
          sheetTitle: '店铺信息分享',
          sheetSubtitle: '区分微信对话指路与朋友圈门店海报 · 支持一键导航',
          chatDesc: '以门店位置卡片发送给好友，点开可查看地图导航与到店指引',
          momentsDesc: '生成 1200×1600 门店海报，自带门店环境图、地址与导航小程序码',
          displayChatTitle: customChat || buildShopChatTitle(shopName, techName, isShopView),
          displayTimelineTitle: customTimeline || buildShopTimelineTitle(shopName, address, techName, isShopView),
          displayShopAddress: address
        });
        return;
      }

      this.setData({
        sheetTitle: '作品分享与推广',
        sheetSubtitle: '区分微信对话与朋友圈渠道 · 客户扫码自动关联美甲师',
        chatDesc: '以小程序卡片发送给好友，点开即刻查看作品并预约同款',
        momentsDesc: '生成 1200×1600 高清作品海报，自带专属小程序码与门店信息',
        displayChatTitle: customChat || buildWorkShareTitle(work, artist),
        displayTimelineTitle: customTimeline || buildWorkTimelineTitle(work, artist),
        displayShopAddress: ''
      });
    },

    closeSheet() {
      this.triggerEvent('close');
    },
    preventBubble() {},

    copyShopAddress() {
      const shop = this.properties.shop || {};
      const address = shop.address || shop.shopAddress || '';
      if (!address) return;
      const name = shop.name || shop.shopName || '';
      const text = name ? `${name}\n地址：${address}` : address;
      wx.setClipboardData({
        data: text,
        success: () => wx.showToast({ title: '已复制店铺地址', icon: 'success' })
      });
    },

    async copyCaption() {
      if (this.data.busy) return;
      this.setData({ busy: true });
      try {
        const type = this.properties.shareType || 'work';
        let caption = '';
        if (type === 'artist') {
          caption = buildArtistMomentsCopy(this.properties.artist || {});
        } else if (type === 'shop') {
          caption = buildShopMomentsCopy(this.properties.shop || {});
        } else {
          const work = await this.loadShareWork();
          caption = `${work.title || '美甲作品'}｜${(work.technician || {}).name || '美甲师'}\n喜欢这款美甲，可以识别海报中的小程序码查看作品并预约。`;
        }
        await wx.setClipboardData({ data: caption });
        wx.showToast({ title: '已复制朋友圈文案', icon: 'success' });
      } catch (err) {
        wx.showToast({ title: err.message || '暂时无法复制文案', icon: 'none' });
      } finally {
        this.setData({ busy: false });
      }
    },

    async copyXhsNote() {
      if (this.data.busy) return;
      this.setData({ busy: true });
      try {
        const work = await this.loadShareWork();
        const note = buildWorkXhsCopy(work);
        await wx.setClipboardData({ data: note });
        trackConversion({ eventType: 'work_share_intent', workId: work.id, technicianId: (work.technician || {}).id, channel: 'xiaohongshu', touchpoint: 'work_share' });
        wx.showToast({ title: '小红书文案已复制', icon: 'success' });
      } catch (err) {
        wx.showToast({ title: err.message || '暂时无法复制文案', icon: 'none' });
      } finally {
        this.setData({ busy: false });
      }
    },

    async saveWorkImages() {
      if (this.data.busy) return;
      this.setData({ busy: true });
      try {
        const work = await this.loadShareWork();
        let urls = work.imageUrls || [];
        if (typeof urls === 'string') {
          try { urls = JSON.parse(urls); } catch (_) { urls = []; }
        }
        if (!urls.length && work.images) {
          if (typeof work.images === 'string') {
            try { urls = JSON.parse(work.images); } catch (_) { urls = []; }
          } else if (Array.isArray(work.images)) {
            urls = work.images;
          }
        }
        if (!urls.length && work.coverUrl) urls = [work.coverUrl];
        if (!urls.length) throw new Error('作品暂无可保存的图片');

        wx.showLoading({ title: '正在导出原图...', mask: true });
        let savedCount = 0;
        for (const url of urls) {
          try {
            const photo = await wx.getImageInfo({ src: url });
            await wx.saveImageToPhotosAlbum({ filePath: photo.path });
            savedCount++;
          } catch (err) {
            const message = err.message || err.errMsg || '';
            if (/auth deny|auth denied|authorize|permission/i.test(message)) {
              wx.hideLoading();
              const result = await wx.showModal({ title: '需要相册权限', content: '允许保存图片后，可将作品原图保存到相册发布到小红书。', confirmText: '去设置' });
              if (result.confirm) wx.openSetting();
              return;
            }
          }
        }
        wx.hideLoading();
        if (savedCount > 0) {
          trackConversion({ eventType: 'work_share_intent', workId: work.id, technicianId: (work.technician || {}).id, channel: 'xiaohongshu_export_images', touchpoint: 'work_share' });
          wx.showToast({ title: `已保存 ${savedCount} 张原图到相册`, icon: 'success' });
        } else {
          wx.showToast({ title: '保存图片失败，请重试', icon: 'none' });
        }
      } catch (err) {
        wx.hideLoading();
        wx.showToast({ title: err.message || '导出图片失败', icon: 'none' });
      } finally {
        this.setData({ busy: false });
      }
    },

    loadShareWork() {
      const idMatch = /[?&]id=([1-9][0-9]*)(?:&|$)/.exec(this.properties.sharePath);
      if (this.data.shareToken) return api.public.works.shared(this.data.shareToken);
      if (idMatch) return api.public.works.detail(idMatch[1]);
      if (this.properties.work && this.properties.work.id) return Promise.resolve(this.properties.work);
      return Promise.reject(new Error('分享链接尚未就绪'));
    },

    async buildPosterData() {
      const type = this.properties.shareType || 'work';
      if (type === 'artist') {
        const artist = this.properties.artist || {};
        const artistId = Number(artist.id || artist.artistId || 0);
        if (!artistId) throw new Error('美甲师信息尚未就绪');
        const code = await api.public.artists.shareCode(artistId);
        const cover = artist.coverUrl || artist.heroImageUrl || artist.avatarUrl || (artist.bannerImages && artist.bannerImages[0]) || '';
        const specialties = artist.specialtiesText || (Array.isArray(artist.styleTags) ? artist.styleTags.slice(0, 3).join(' · ') : '');
        return {
          tag: '美甲师主页',
          coverUrl: cover,
          headline: artist.name || '美甲师',
          subline1: specialties || artist.brandTagline || '私人美甲定制',
          subline2: artist.city || '',
          ctaTitle: '扫码查看主页与档期',
          ctaSubtitle: '浏览作品集 · 在线预约档期',
          qrLabel: '查看主页',
          footerNote: '',
          avatarUrl: artist.avatarUrl || '',
          wechatQrCodeUrl: (artist.socialMedia && artist.socialMedia.wechatQrCodeUrl) || '',
          codeBase64: code.imageBase64,
          trackPayload: { technicianId: artistId, channel: 'wechat_moments' }
        };
      }

      if (type === 'shop') {
        const shop = this.properties.shop || {};
        const techId = Number(shop.techId || shop.technicianId || 0);
        if (!techId) throw new Error('店铺信息尚未就绪');
        const code = await api.public.artists.shopShareCode(techId, shop.shopIndex);
        const cover = shop.coverUrl || (shop.photos && shop.photos[0]) || shop.technicianAvatar || '';
        return {
          tag: '门店指引',
          coverUrl: cover,
          headline: shop.name || shop.shopName || '美甲工作室',
          subline1: shop.address || shop.shopAddress || '点击或扫码查看门店位置',
          subline2: shop.hoursSummary || '',
          ctaTitle: '扫码查看门店与导航',
          ctaSubtitle: '到店指引 · 营业时间 · 在线预约',
          qrLabel: '到店导航',
          footerNote: '',
          avatarUrl: shop.technicianAvatar || '',
          wechatQrCodeUrl: '',
          codeBase64: code.imageBase64,
          trackPayload: { technicianId: techId, channel: 'wechat_moments' }
        };
      }

      const path = this.properties.sharePath;
      const idMatch = /[?&]id=([1-9][0-9]*)(?:&|$)/.exec(path);
      const token = this.data.shareToken;
      if (!token && !idMatch) throw new Error('分享链接尚未就绪');
      const work = await this.loadShareWork();
      const code = await api.public.works.shareCode(work.id, token);
      const cover = work.coverUrl || (work.imageUrls || [])[0];
      if (!cover) throw new Error('作品暂无可分享图片');
      const shops = work.shops || [];
      const shopText = shops.length === 1 ? shops[0].name : (work.technician || {}).city || '';
      const socialMedia = (work.technician && work.technician.socialMedia) || {};
      let wechatQrCodeUrl = '';
      if (socialMedia.wechatQrCodeUrl) wechatQrCodeUrl = socialMedia.wechatQrCodeUrl;
      return {
        tag: '作品灵感',
        coverUrl: cover,
        headline: work.title || '美甲作品',
        subline1: (work.technician || {}).name || '美甲师',
        subline2: shopText,
        ctaTitle: '扫码查看作品',
        ctaSubtitle: '游客可查看 · 预约时自动关联美甲师',
        qrLabel: '查看并预约',
        footerNote: token ? '分享内容以扫码时状态为准' : '',
        avatarUrl: (work.technician && work.technician.avatarUrl) || '',
        wechatQrCodeUrl,
        codeBase64: code.imageBase64,
        trackPayload: { workId: work.id, technicianId: (work.technician || {}).id, shareToken: token, channel: 'wechat_moments' }
      };
    },

    async savePoster() {
      if (this.data.busy) return;
      this.setData({ busy: true });
      let codePath;
      try {
        const poster = await this.buildPosterData();
        let photo = null;
        if (poster.coverUrl) {
          try { photo = await wx.getImageInfo({ src: poster.coverUrl }); } catch (_) { photo = null; }
        }
        let brandLogo = null;
        try { brandLogo = await wx.getImageInfo({ src: '/static/onlynail-wordmark.jpg' }); } catch (_) {}
        let avatar = null;
        if (poster.avatarUrl) {
          try { avatar = await wx.getImageInfo({ src: poster.avatarUrl }); } catch (_) {}
        }
        let wechatQrCode = null;
        if (poster.wechatQrCodeUrl) {
          try { wechatQrCode = await wx.getImageInfo({ src: poster.wechatQrCodeUrl }); } catch (_) {}
        }

        codePath = wx.env.USER_DATA_PATH + '/share-code-' + Date.now() + '.png';
        await new Promise((resolve, reject) => wx.getFileSystemManager().writeFile({
          filePath: codePath,
          data: poster.codeBase64,
          encoding: 'base64',
          success: resolve,
          fail: reject
        }));

        const ctx = wx.createCanvasContext('work-poster', this);
        ctx.setFillStyle(colors.page || '#F5F5F7');
        ctx.fillRect(0, 0, 600, 800);

        ctx.setFillStyle(colors.surface || '#FFFFFF');
        ctx.fillRect(20, 20, 560, 760);

        if (brandLogo) ctx.drawImage(brandLogo.path, 40, 32, 112, 40);
        else {
          ctx.setFillStyle(colors.ink || '#1D1D1F');
          ctx.setFontSize(18);
          ctx.fillText('OnlyNail', 40, 54);
        }
        ctx.setFillStyle(colors.secondary || '#48484D');
        ctx.setFontSize(14);
        ctx.fillText(poster.tag, 496, 53);

        const photoBox = { x: 40, y: 76, width: 520, height: 420 };
        if (photo) {
          const crop = getCoverCrop(photo.width, photo.height, photoBox.width, photoBox.height);
          ctx.drawImage(photo.path, crop.x, crop.y, crop.width, crop.height, photoBox.x, photoBox.y, photoBox.width, photoBox.height);
        } else {
          ctx.setFillStyle(colors.page || '#F5F5F7');
          ctx.fillRect(photoBox.x, photoBox.y, photoBox.width, photoBox.height);
          ctx.setFillStyle(colors.secondary || '#6E6E73');
          ctx.setFontSize(22);
          ctx.fillText('OnlyNail', 258, 294);
        }

        ctx.setFillStyle(colors.ink || '#1D1D1F');
        ctx.setFontSize(30);
        ctx.fillText(fitText(ctx, poster.headline, 340), 40, 548);

        ctx.setFontSize(18);
        if (avatar) ctx.drawImage(avatar.path, 40, 570, 34, 34);
        ctx.fillText(fitText(ctx, poster.subline1, avatar ? 250 : 300), avatar ? 86 : 40, 595);
        ctx.setFillStyle(colors.secondary || '#6E6E73');
        ctx.setFontSize(15);
        if (poster.subline2) ctx.fillText(fitText(ctx, poster.subline2, 300), 40, 626);

        ctx.setFillStyle(colors.ink || '#1D1D1F');
        ctx.setFontSize(20);
        ctx.fillText(poster.ctaTitle, 40, 682);
        ctx.setFillStyle(colors.secondary || '#48484D');
        ctx.setFontSize(15);
        ctx.fillText(poster.ctaSubtitle, 40, 714);
        if (poster.footerNote) {
          ctx.setFontSize(12);
          ctx.fillText(poster.footerNote, 40, 744);
        }

        ctx.setFillStyle(colors.surface || '#FFFFFF');
        if (wechatQrCode) {
          ctx.fillRect(278, 568, 132, 154);
          ctx.fillRect(424, 568, 132, 154);
          ctx.drawImage(codePath, 286, 576, 116, 116);
          ctx.drawImage(wechatQrCode.path, 432, 576, 116, 116);
          ctx.setFillStyle(colors.secondary || '#48484D');
          ctx.setFontSize(12);
          ctx.fillText(poster.qrLabel, 314, 712);
          ctx.fillText('添加美甲师微信', 438, 712);
        } else {
          ctx.fillRect(400, 566, 152, 152);
          ctx.drawImage(codePath, 410, 576, 132, 132);
          ctx.setFillStyle(colors.secondary || '#48484D');
          ctx.setFontSize(12);
          ctx.fillText(poster.qrLabel, 446, 734);
        }

        await new Promise(resolve => ctx.draw(false, resolve));
        const file = await new Promise((resolve, reject) => wx.canvasToTempFilePath({
          canvasId: 'work-poster',
          width: 600,
          height: 800,
          destWidth: 1200,
          destHeight: 1600,
          success: resolve,
          fail: reject
        }, this));
        trackConversion({ eventType: 'poster_generated', ...poster.trackPayload });
        await wx.saveImageToPhotosAlbum({ filePath: file.tempFilePath });
        trackConversion({ eventType: 'poster_saved', ...poster.trackPayload });
        wx.showToast({ title: '已保存，请到朋友圈发布', icon: 'none' });
      } catch (err) {
        const message = err.message || err.errMsg || '';
        if (/auth deny|auth denied|authorize|permission/i.test(message)) {
          const result = await wx.showModal({ title: '需要相册权限', content: '允许保存图片后，可将海报分享至朋友圈。', confirmText: '去设置' });
          if (result.confirm) wx.openSetting();
        } else {
          wx.showToast({ title: err.message || '海报生成或保存失败，请重试', icon: 'none' });
        }
      } finally {
        if (codePath) wx.getFileSystemManager().unlink({ filePath: codePath, fail() {} });
        this.setData({ busy: false });
      }
    },

    async buildCleanPosterData() {
      const type = this.properties.shareType || 'work';
      if (type === 'artist') {
        const artist = this.properties.artist || {};
        const works = (this.properties.works || []).slice(0, 3).map(item => ({
          title: item.title || '美甲作品',
          coverUrl: item.coverUrl || normalizeImageUrls(item.imageUrls)[0] || ''
        }));
        const cover = this.properties.coverUrl || artist.heroImageUrl || artist.coverUrl || (works[0] && works[0].coverUrl) || artist.avatarUrl || '';
        const techId = Number(artist.id || artist.artistId || artist.technicianId || 0);
        return {
          type,
          coverUrl: cover,
          avatarUrl: artist.avatarUrl || '',
          artistName: artist.name || '美甲师',
          artistMeta: [artist.city, Number(artist.experienceYears) ? `从业${artist.experienceYears}年` : ''].filter(Boolean).join(' · '),
          specialties: artist.specialtiesText || (Array.isArray(artist.styleTags) ? artist.styleTags.slice(0, 3).join(' · ') : ''),
          tagline: this.properties.brandTagline || artist.brandTagline || artist.servicePhilosophy || '',
          introduction: this.properties.brandIntroduction || artist.brandIntroduction || artist.bio || '',
          shopName: artist.shopName || '',
          shopAddress: artist.shopAddress || '',
          businessHours: artist.businessHours || '',
          works,
          trackPayload: techId > 0 ? { technicianId: techId, channel: 'clean_poster', touchpoint: 'artist_home' } : null
        };
      }

      if (type === 'shop') {
        const shop = this.properties.shop || {};
        const techId = Number(shop.techId || shop.technicianId || 0);
        return {
          type,
          coverUrl: this.properties.coverUrl || shop.coverUrl || (shop.photos && shop.photos[0]) || shop.technicianAvatar || '',
          shopName: shop.name || shop.shopName || '美甲工作室',
          address: shop.address || shop.shopAddress || '',
          hours: shop.hoursSummary || shop.businessHoursText || '',
          artistName: shop.technicianName || '店铺主理美甲师',
          avatarUrl: shop.technicianAvatar || '',
          artistBio: shop.technicianBio || '',
          addressGuidance: shop.addressGuidance || shop.guidanceText || '',
          trackPayload: techId > 0 ? { technicianId: techId, channel: 'clean_poster', touchpoint: 'shop_page' } : null
        };
      }

      if (type === 'quote') {
        const quote = this.properties.quote || {};
        const sourceLines = Array.isArray(quote.lines) ? quote.lines : [];
        const techId = Number(quote.technicianId || 0);
        return {
          type,
          coverUrl: this.properties.coverUrl || '',
          avatarUrl: quote.technicianAvatarUrl || '',
          artistName: quote.technicianName || '美甲师',
          serviceType: quote.serviceType || '到店美甲',
          shopName: quote.serviceType === '上门美甲' ? '' : (quote.shopName || '美甲工作室'),
          priceText: quote.priceText || formatMoney(quote.finalPriceFen),
          linesTotalText: quote.linesTotalText || formatMoney(sourceLines.reduce((sum, line) => sum + Number(line.subtotalFen || 0), 0)),
          discountText: quote.discountText || '',
          durationText: quote.durationText || formatDuration(quote.totalDurationMinutes),
          lines: sourceLines.slice(0, 4).map(line => ({
            name: `${line.nameSnapshot || line.name || '服务项目'}${Number(line.quantity) > 1 ? ' × ' + line.quantity : ''}`,
            priceText: line.priceText || formatMoney(line.subtotalFen || line.unitPriceFen)
          })),
          remainingCount: Math.max(0, sourceLines.length - 4),
          trackPayload: techId > 0 ? { technicianId: techId, channel: 'clean_poster', touchpoint: 'quote_page' } : null
        };
      }

      const work = this.properties.work && this.properties.work.id
        ? this.properties.work
        : await this.loadShareWork();
      const technician = work.technician || {};
      const shop = this.properties.shopInfo || (work.shops && work.shops[0]) || {};
      const images = this.properties.imageUrls && this.properties.imageUrls.length
        ? this.properties.imageUrls
        : normalizeImageUrls(work.imageUrls).concat(normalizeImageUrls(work.images));
      const description = String(work.description || '').trim();
      const designIdea = String(work.designIdea || '').trim();
      const scenes = Array.isArray(work.scenes) ? work.scenes : normalizeImageUrls(work.scenes);
      const tags = (Array.isArray(work.tags) ? work.tags : []).concat(scenes).filter((item, index, list) => item && list.indexOf(item) === index).slice(0, 5);
      const serviceLines = (Array.isArray(work.serviceLines) ? work.serviceLines : []).slice(0, 2).map(line => ({
        name: line.name || line.nameSnapshot || '服务项目',
        priceText: line.priceText || (Number(line.subtotalFen || line.unitPriceFen) ? `¥${formatMoney(line.subtotalFen || line.unitPriceFen)}` : ''),
        durationText: line.durationText || formatDuration(line.durationMinutes)
      }));
      const workTechId = Number(technician.id || work.technicianId || 0);
      return {
        type: 'work',
        coverUrl: this.properties.coverUrl || images[0] || work.coverUrl || '',
        title: work.title || '未命名作品',
        priceText: work._priceText || work.priceText || (Number(work.standardPriceFen || work.priceFen) ? `¥${formatMoney(work.standardPriceFen || work.priceFen)}` : '待报价'),
        durationText: formatDuration(work.totalDurationMinutes) || work.durationText || '',
        artistName: work.technicianName || technician.name || '主理美甲师',
        avatarUrl: work.technicianAvatarUrl || technician.avatarUrl || '',
        artistMeta: [shop.city || technician.city, Number(technician.experienceYears) ? `从业${technician.experienceYears}年` : '', shop.specialtiesText || technician.specialtiesText || ''].filter(Boolean).join(' · '),
        description,
        designIdea: designIdea && designIdea !== description ? designIdea : '',
        outfit: String(work.outfitSuggestion || '').trim(),
        tags,
        serviceLines,
        serviceTotal: Number(work.serviceSubtotalFen) ? `服务合计 ¥${formatMoney(work.serviceSubtotalFen)}` : '',
        shopName: shop.shopName || shop.name || '',
        shopAddress: shop.address || shop.shopAddress || '',
        businessHours: shop.businessHours || shop.hoursSummary || '',
        trackPayload: { workId: work.id, technicianId: workTechId, channel: 'clean_poster', touchpoint: 'work_detail' }
      };
    },

    async generateCleanPoster() {
      const poster = await this.buildCleanPosterData();
      const brandLogo = await loadImage('/static/onlynail-wordmark.jpg');
      const cover = await loadImage(poster.coverUrl);
      const avatar = await loadImage(poster.avatarUrl);
      const workImages = [];
      for (const item of poster.works || []) workImages.push(await loadImage(item.coverUrl));
      const ctx = wx.createCanvasContext('work-poster', this);
      ctx.setFillStyle(colors.page || '#F5F5F7');
      ctx.fillRect(0, 0, 600, 800);
      const images = { brandLogo, cover, avatar, workImages };
      if (poster.type === 'artist') this.drawCleanArtistPoster(ctx, poster, images);
      else if (poster.type === 'shop') this.drawCleanShopPoster(ctx, poster, images);
      else if (poster.type === 'quote') this.drawCleanQuotePoster(ctx, poster, images);
      else this.drawCleanWorkPoster(ctx, poster, images);
      await new Promise(resolve => ctx.draw(false, resolve));
      const file = await new Promise((resolve, reject) => wx.canvasToTempFilePath({
        canvasId: 'work-poster', width: 600, height: 800, destWidth: 1200, destHeight: 1600,
        success: resolve, fail: reject
      }, this));
      this._cleanTrackPayload = poster.trackPayload;
      if (poster.trackPayload && poster.trackPayload.technicianId > 0) {
        const eventType = poster.trackPayload.workId ? 'poster_generated' : 'artist_share_intent';
        trackConversion({ eventType, ...poster.trackPayload });
      }
      return file.tempFilePath;
    },

    async openCleanExport() {
      if (this.data.busy) return;
      this.setData({ busy: true });
      wx.showLoading({ title: '正在生成海报', mask: true });
      try {
        const cleanPosterPath = await this.generateCleanPoster();
        this.setData({ cleanPosterPath, showCleanPreview: true });
      } catch (err) {
        wx.showToast({ title: err.message || '海报生成失败，请重试', icon: 'none' });
      } finally {
        wx.hideLoading();
        this.setData({ busy: false });
      }
    },

    closeCleanPreview() {
      if (!this.data.busy) this.setData({ showCleanPreview: false });
    },

    async saveCleanPoster() {
      if (this.data.busy || !this.data.cleanPosterPath) return;
      this.setData({ busy: true });
      try {
        await wx.saveImageToPhotosAlbum({ filePath: this.data.cleanPosterPath });
        if (this._cleanTrackPayload && this._cleanTrackPayload.technicianId > 0) {
          const eventType = this._cleanTrackPayload.workId ? 'poster_saved' : 'artist_share_intent';
          trackConversion({ eventType, ...this._cleanTrackPayload });
        }
        wx.showToast({ title: '海报已保存到相册', icon: 'success' });
      } catch (err) {
        const message = err.message || err.errMsg || '';
        if (/auth deny|auth denied|authorize|permission/i.test(message)) {
          const result = await wx.showModal({ title: '需要相册权限', content: '允许保存图片后，可将海报保存到相册。', confirmText: '去设置' });
          if (result.confirm) wx.openSetting();
        } else {
          wx.showToast({ title: '保存失败，请重试', icon: 'none' });
        }
      } finally {
        this.setData({ busy: false });
      }
    },

    drawCleanWorkPoster(ctx, poster, images) {
      // 1. 顶部沉浸式作品大图 (0, 0, 600, 360) Aspect Fit 完整无损展现美甲细节
      drawFitImage(ctx, images.cover, 0, 0, 600, 360, 0, colors.ink || '#1D1D1F');
      drawPill(ctx, '精选作品', 506, 304, 8, 22, 'rgba(0, 0, 0, 0.58)', '#FFFFFF', 11);

      // 2. 白色主面板（向上弧度覆盖大图底部，形成真实移动端抽屉层级）
      fillTopRoundedPanel(ctx, 0, 336, 600, 464, 20, colors.surface || '#FFFFFF');

      // 3. 作品标题与报价核心信息
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(20);
      const titleLines = wrapText(ctx, poster.title, 536, 2);
      titleLines.forEach((line, index) => {
        ctx.fillText(line, 32, 366 + index * 26);
      });

      const priceY = 366 + titleLines.length * 26 + 10;
      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText('作品报价', 32, priceY);

      ctx.setFillStyle(colors.money || '#B42332');
      ctx.setFontSize(22);
      ctx.fillText(fitText(ctx, poster.priceText, 240), 88, priceY + 1);

      if (poster.durationText) {
        drawPill(ctx, `预计用时 ${poster.durationText}`, 416, priceY - 17, 8, 22, colors.page || '#F5F5F7', colors.secondary || '#48484D', 11);
      }

      drawDivider(ctx, 440);

      // 4. 主理美甲师栏（还原真机 pd-artist-card）
      drawAvatar(ctx, images.avatar, 32, 450, 40, poster.artistName);
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(15);
      ctx.fillText(fitText(ctx, poster.artistName, 260), 82, 466);

      const artistNameWidth = Math.min(ctx.measureText(poster.artistName).width, 260);
      drawPill(ctx, '接单中', 82 + artistNameWidth + 8, 452, 6, 18, colors.pressed || '#ECECEF', colors.secondary || '#48484D', 9);

      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, poster.artistMeta || '独立美甲师 · 原创定制', 470), 82, 484);

      drawDivider(ctx, 498);

      // 5. 作品介绍与设计理念（还原真机 work-story）
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('作品介绍', 32, 516);

      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      const story = [poster.description, poster.designIdea && `设计思路：${poster.designIdea}`, poster.outfit && `穿搭建议：${poster.outfit}`].filter(Boolean).join('  ');
      drawWrappedText(ctx, story || '以作品呈现美甲师的设计灵感与手艺质感。', 32, 534, 536, 17, 2);

      if (poster.tags && poster.tags.length) {
        let tagX = 32;
        poster.tags.slice(0, 4).forEach(tag => {
          if (tagX < 520) {
            const pillW = drawPill(ctx, `#${tag}`, tagX, 572, 8, 18, colors.page || '#F5F5F7', colors.muted || '#6E6E73', 10);
            tagX += pillW + 8;
          }
        });
      }

      drawDivider(ctx, 598);

      // 6. 包含服务明细（还原真机 work-services-block）
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('包含服务明细', 32, 616);

      if (poster.serviceLines && poster.serviceLines.length) {
        poster.serviceLines.slice(0, 2).forEach((line, index) => {
          const y = 636 + index * 20;
          ctx.setFillStyle(colors.secondary || '#48484D');
          ctx.setFontSize(11);
          ctx.fillText(fitText(ctx, line.name, 310), 32, y);

          ctx.setFillStyle(colors.muted || '#6E6E73');
          ctx.setFontSize(10);
          if (line.durationText) ctx.fillText(fitText(ctx, line.durationText, 80), 360, y);

          ctx.setFillStyle(colors.ink || '#1D1D1F');
          ctx.setFontSize(11);
          ctx.fillText(fitText(ctx, line.priceText, 100), 480, y);
        });
      }

      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, poster.serviceTotal || poster.priceText, 260), 32, 674);

      drawDivider(ctx, 686);

      // 7. 店铺/工作室信息（还原真机 pd-shop-card）
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(13);
      ctx.fillText(fitText(ctx, poster.shopName || '独立美甲工作室', 400), 32, 706);

      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, poster.shopAddress || poster.businessHours || '店铺信息以预约确认指引为准', 536), 32, 728);

      // 8. 品牌落款
      ctx.setFillStyle(colors.control || '#8A8A8F');
      ctx.setFontSize(10);
      ctx.fillText('ONLYNAIL · 自由美甲师独立工作台', 32, 776);
    },

    drawCleanArtistPoster(ctx, poster, images) {
      // 1. 顶部 Hero 主理人横幅 (0, 0, 600, 240)
      drawFitImage(ctx, images.cover, 0, 0, 600, 240, 0, colors.ink || '#1D1D1F');
      ctx.setFillStyle('rgba(255, 255, 255, 0.88)');
      ctx.setFontSize(11);
      ctx.fillText('ONLYNAIL · 美甲主理人', 32, 36);

      // 2. 主面板
      fillTopRoundedPanel(ctx, 0, 210, 600, 590, 22, colors.surface || '#FFFFFF');

      // 3. 美甲师大头像（外带纯白描边悬浮在横幅与白底之间）
      drawAvatar(ctx, images.avatar, 32, 176, 64, poster.artistName);

      // 4. 身份信息区
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(20);
      ctx.fillText(fitText(ctx, poster.artistName, 260), 108, 232);

      const nameWidth = Math.min(ctx.measureText(poster.artistName).width, 260);
      drawPill(ctx, '独立手艺人', 108 + nameWidth + 8, 218, 6, 18, colors.pressed || '#ECECEF', colors.secondary || '#48484D', 9);

      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, poster.artistMeta || '独立美甲师', 450), 108, 254);

      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, poster.tagline || poster.specialties || '私人美甲定制 · 原创设计', 450), 108, 274);

      drawDivider(ctx, 296);

      // 5. 主理人简介（还原真机 about-card）
      drawSectionBar(ctx, 32, 310, 3, 13);
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('主理人简介', 42, 321);

      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      drawWrappedText(ctx, poster.introduction || poster.tagline || '专注原创美甲设计与一对一深度定制服务。', 32, 340, 536, 18, 2);

      drawDivider(ctx, 384);

      // 6. 精选代表作画廊（还原真机 featured-work-grid）
      drawSectionBar(ctx, 32, 398, 3, 13);
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('精选代表作', 42, 409);

      const workWidth = 168;
      const workHeight = 168;
      const workXs = [32, 216, 400];
      (poster.works || []).forEach((item, index) => {
        if (index < 3) {
          drawFitImage(ctx, images.workImages[index], workXs[index], 422, workWidth, workHeight, 8, colors.page || '#F5F5F7');
          ctx.setFillStyle(colors.secondary || '#48484D');
          ctx.setFontSize(11);
          ctx.fillText(fitText(ctx, item.title, workWidth), workXs[index], 604);
        }
      });
      if (!poster.works || !poster.works.length) {
        fillCard(ctx, 32, 422, 536, 168, 8, colors.page || '#F5F5F7');
        ctx.setFillStyle(colors.muted || '#6E6E73');
        ctx.setFontSize(12);
        ctx.fillText('美甲师正在整理发布原创精选作品', 180, 510);
      }

      drawDivider(ctx, 632);

      // 7. 工作室与服务地点
      drawSectionBar(ctx, 32, 646, 3, 13);
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('工作室信息', 42, 657);

      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(13);
      ctx.fillText(fitText(ctx, poster.shopName || '独立美甲工作室', 420), 32, 682);

      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, [poster.shopAddress, poster.businessHours].filter(Boolean).join(' · ') || '支持提前预约与专属档期定制', 536), 32, 704);

      // 8. 品牌落款
      ctx.setFillStyle(colors.control || '#8A8A8F');
      ctx.setFontSize(10);
      ctx.fillText('ONLYNAIL · 自由美甲师独立工作台', 32, 776);
    },

    drawCleanShopPoster(ctx, poster, images) {
      // 1. 顶部店铺环境大图 (0, 0, 600, 270)
      drawFitImage(ctx, images.cover, 0, 0, 600, 270, 0, colors.ink || '#1D1D1F');
      drawPill(ctx, '工作室实景', 490, 228, 8, 22, 'rgba(0, 0, 0, 0.58)', '#FFFFFF', 11);

      // 2. 主面板
      fillTopRoundedPanel(ctx, 0, 244, 600, 556, 22, colors.surface || '#FFFFFF');

      // 3. 店铺名称与营业时间
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(22);
      ctx.fillText(fitText(ctx, poster.shopName, 536), 32, 282);

      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(12);
      ctx.fillText(fitText(ctx, poster.hours ? `营业时间：${poster.hours}` : '营业时间以提前预约沟通为准', 536), 32, 318);

      drawDivider(ctx, 344);

      // 4. 位置与到店指引
      drawSectionBar(ctx, 32, 358, 3, 13);
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('位置与到店', 42, 369);

      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(13);
      ctx.fillText(fitText(ctx, poster.address || '详细地址预约后确认', 536), 32, 394);

      fillCard(ctx, 32, 414, 536, 62, 8, colors.page || '#F5F5F7');
      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      drawWrappedText(ctx, `路线指引：${poster.addressGuidance || '提前预约享专属一对一手工美甲服务，支持提前沟通款式设计。'}`, 48, 436, 504, 18, 2);

      drawDivider(ctx, 502);

      // 5. 认识主理美甲师
      drawSectionBar(ctx, 32, 516, 3, 13);
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('主理美甲师', 42, 527);

      drawAvatar(ctx, images.avatar, 32, 544, 48, poster.artistName);

      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(15);
      ctx.fillText(fitText(ctx, poster.artistName, 260), 92, 564);

      const artistNameWidth = Math.min(ctx.measureText(poster.artistName).width, 260);
      drawPill(ctx, '主理手艺人', 92 + artistNameWidth + 8, 550, 6, 18, colors.pressed || '#ECECEF', colors.secondary || '#48484D', 9);

      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      drawWrappedText(ctx, poster.artistBio || '店铺主理美甲师 · 专注一对一品质手艺', 92, 584, 470, 16, 2);

      drawDivider(ctx, 646);

      // 6. 服务说明
      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText('工作室实行一对一定制服务 · 提前预约享专属档期', 32, 676);

      // 7. 品牌落款
      ctx.setFillStyle(colors.control || '#8A8A8F');
      ctx.setFontSize(10);
      ctx.fillText('ONLYNAIL · 自由美甲师独立工作台', 32, 776);
    },

    drawCleanQuotePoster(ctx, poster, images) {
      // 1. 顶部专属美甲方案封面 (0, 0, 600, 200)
      drawFitImage(ctx, images.cover, 0, 0, 600, 200, 0, colors.ink || '#1D1D1F');
      drawPill(ctx, 'ONLYNAIL · 专属方案', 32, 28, 8, 22, 'rgba(0, 0, 0, 0.65)', '#FFFFFF', 10);

      ctx.setFillStyle('#FFFFFF');
      ctx.setFontSize(20);
      ctx.fillText('1 对 1 专属报价确认单', 32, 84);

      // 2. 主面板
      fillTopRoundedPanel(ctx, 0, 175, 600, 625, 22, colors.surface || '#FFFFFF');

      // 3. 主理美甲师与服务形式
      drawAvatar(ctx, images.avatar, 32, 196, 42, poster.artistName);

      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(15);
      ctx.fillText(fitText(ctx, poster.artistName, 260), 84, 212);

      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, `${poster.serviceType} · ${poster.shopName || '专属方案'}`, 480), 84, 230);

      drawDivider(ctx, 254);

      // 4. 本次专属报价核心区
      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText('本次专属报价', 32, 282);

      ctx.setFillStyle(colors.money || '#B42332');
      ctx.setFontSize(34);
      ctx.fillText(fitText(ctx, `¥${poster.priceText}`, 400), 32, 326);

      if (Number(poster.discountText) > 0) {
        ctx.setFillStyle(colors.muted || '#6E6E73');
        ctx.setFontSize(11);
        ctx.fillText(fitText(ctx, `项目合计 ¥${poster.linesTotalText} · 已优惠 ¥${poster.discountText}`, 536), 32, 352);
      }

      drawDivider(ctx, 372);

      // 5. 服务明细清单
      ctx.setFillStyle(colors.ink || '#1D1D1F');
      ctx.setFontSize(12);
      ctx.fillText('服务明细', 32, 394);

      if (poster.durationText) {
        ctx.setFillStyle(colors.muted || '#6E6E73');
        ctx.setFontSize(11);
        ctx.fillText(fitText(ctx, `预计时长 ${poster.durationText}`, 200), 420, 394);
      }

      poster.lines.forEach((line, index) => {
        const y = 424 + index * 30;
        ctx.setFillStyle(colors.secondary || '#48484D');
        ctx.setFontSize(12);
        ctx.fillText(fitText(ctx, line.name, 360), 32, y);

        ctx.setFillStyle(colors.ink || '#1D1D1F');
        ctx.setFontSize(12);
        ctx.fillText(fitText(ctx, `¥${line.priceText}`, 120), 480, y);
      });

      if (poster.remainingCount) {
        ctx.setFillStyle(colors.muted || '#6E6E73');
        ctx.setFontSize(11);
        ctx.fillText(`另有 ${poster.remainingCount} 项服务，共 ${poster.lines.length + poster.remainingCount} 项`, 32, 556);
      }

      drawDivider(ctx, 590);

      // 6. 服务说明与温馨提示
      ctx.setFillStyle(colors.secondary || '#48484D');
      ctx.setFontSize(11);
      ctx.fillText(fitText(ctx, `预计服务时长：${poster.durationText || '以实际服务为准'}`, 536), 32, 618);

      ctx.setFillStyle(colors.muted || '#6E6E73');
      ctx.setFontSize(11);
      ctx.fillText('报价有效期以双方确认为准 · 一对一专属手工定制', 32, 642);

      // 7. 品牌落款
      ctx.setFillStyle(colors.control || '#8A8A8F');
      ctx.setFontSize(10);
      ctx.fillText('ONLYNAIL · 自由美甲师独立工作台', 32, 776);
    }
  }
});
