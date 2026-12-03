import { BadGatewayException, Injectable } from '@nestjs/common';
import { WechatPlatformConfigService } from '../wechat-platform-config/wechat-platform-config.service';

@Injectable()
export class WorkShareCodeService {
  private token?: { value: string; expiresAt: number };
  private pendingToken?: Promise<string>;
  private readonly codes = new Map<string, string>();
  private readonly pendingCodes = new Map<string, Promise<{ imageBase64: string }>>();
  private readonly launchLinks = new Map<string, { url: string; expiresAt: number }>();
  private readonly pendingLaunchLinks = new Map<string, Promise<{ url: string; expiresAt: number } | null>>();
  private readonly launchSchemes = new Map<string, { url: string; expiresAt: number }>();
  private readonly pendingLaunchSchemes = new Map<string, Promise<{ url: string; expiresAt: number } | null>>();

  private static readonly ALLOWED_LAUNCH_PATHS = new Set([
    'pages/login/index',
    'pages/client/artist-home/index',
    'pages/client/public-work/index',
    'pages/client/quote-confirm/index',
    'pages/client/shop-guidance/index',
    'pages/technician/home/index',
  ]);
  private static readonly LAUNCH_LINK_CACHE_MS = 25 * 24 * 60 * 60 * 1000;

  constructor(private readonly platform: WechatPlatformConfigService) {}

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    if (this.pendingToken) return this.pendingToken;
    this.pendingToken = (async () => {
      const credentials = await this.platform.getLoginCredentials();
      const query = new URLSearchParams({ grant_type: 'client_credential', appid: credentials.appId, secret: credentials.appSecret });
      const response = await fetch(`https://api.weixin.qq.com/cgi-bin/token?${query}`, { signal: AbortSignal.timeout(8000) });
      const result = await response.json();
      if (!response.ok || result.errcode || !result.access_token) throw new Error('token unavailable');
      this.token = { value: result.access_token, expiresAt: Date.now() + Math.max(60, (result.expires_in || 7200) - 300) * 1000 };
      return this.token.value;
    })().finally(() => { this.pendingToken = undefined; });
    return this.pendingToken;
  }

  // 调用方必须先校验作品和授权；缓存图片不代表授权仍有效。
  async generate(workId: number, shareToken?: string) {
    const scene = shareToken ? Buffer.from(shareToken, 'hex').toString('base64url') : `w${workId}`;
    return this.generateForScene(scene, 'pages/client/public-work/index');
  }

  // 报价单下载图内嵌的小程序码，扫码直达报价确认页。调用方必须先校验报价归属。
  async generateForQuote(publicToken: string) {
    return this.generateForScene(Buffer.from(publicToken, 'hex').toString('base64url'), 'pages/client/quote-confirm/index');
  }

  // 美甲师主页海报内嵌的小程序码，扫码直达公开美甲师主页。
  async generateForArtist(artistId: number) {
    return this.generateForScene(`a${artistId}`, 'pages/client/artist-home/index');
  }

  // 店铺主页海报内嵌的小程序码，扫码直达公开店铺主页。
  async generateForShop(techId: number, shopIndex?: number) {
    const scene = Number.isInteger(shopIndex) && shopIndex! >= 0 ? `s${techId}_${shopIndex}` : `s${techId}`;
    return this.generateForScene(scene, 'pages/client/shop-guidance/index');
  }

  private async generateForScene(scene: string, page: string) {
    const configured = process.env.WECHAT_SHARE_CODE_ENV;
    const envVersion = configured === 'trial' || configured === 'develop' ? configured : 'release';
    const key = `${envVersion}:${page}:${scene}`;
    const cached = this.codes.get(key);
    if (cached) return { imageBase64: cached };
    const pending = this.pendingCodes.get(key);
    if (pending) return pending;
    const request = this.generateCode(scene, key, envVersion, page).finally(() => this.pendingCodes.delete(key));
    this.pendingCodes.set(key, request);
    return request;
  }

  async generateInviteLink(inviteCode: string) {
    try {
      const token = await this.accessToken();
      const configured = process.env.WECHAT_SHARE_CODE_ENV;
      const envVersion = configured === 'trial' || configured === 'develop' ? configured : 'release';
      const response = await fetch(`https://api.weixin.qq.com/wxa/generate_urllink?access_token=${encodeURIComponent(token)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'pages/login/index', query: `invite=${encodeURIComponent(inviteCode)}&source=invite`, env_version: envVersion, expire_type: 1, expire_interval: 30 }),
        signal: AbortSignal.timeout(8000),
      });
      const result = await response.json();
      if (!response.ok || result.errcode || typeof result.url_link !== 'string' || !result.url_link.startsWith('https://')) throw new Error('link unavailable');
      return { url: result.url_link, expiresAt: new Date(Date.now() + 30 * 86400000).toISOString() };
    } catch {
      throw new BadGatewayException('邀请链接暂时无法生成，请确认小程序已开通链接能力，或使用发送给微信好友');
    }
  }

  /**
   * 为官网 / 网页后台移动端提供拉起小程序的自适应链接：
   * - urlLink：微信服务端签发的加密 URL Link（微信内与外部浏览器全场景通吃，按 25 天缓存复用）
   * - schemeUrl：微信服务端签发的加密 URL Scheme（weixin://dl/business/?t=TICKET，无需在公众平台手动声明明文白名单）
   */
  async generateLaunchLink(options?: { path?: string; query?: string }) {
    const rawPath = String(options?.path || '').trim().replace(/^\/+/, '');
    const path = WorkShareCodeService.ALLOWED_LAUNCH_PATHS.has(rawPath)
      ? rawPath
      : 'pages/login/index';
    const query = String(options?.query || '').trim().slice(0, 256);
    const configured = process.env.WECHAT_SHARE_CODE_ENV;
    const envVersion = configured === 'trial' || configured === 'develop' ? configured : 'release';

    let appId: string | null = null;
    try {
      const credentials = await this.platform.getLoginCredentials();
      appId = credentials.appId || null;
    } catch {
      appId = null;
    }

    const [cachedBaseLink, cachedBaseScheme] = await Promise.all([
      this.getCachedBaseLaunchLink(envVersion, path),
      this.getCachedBaseLaunchScheme(envVersion, path),
    ]);

    let urlLink: string | null = cachedBaseLink?.url ?? null;
    if (urlLink && query) {
      const sep = urlLink.includes('?') ? '&' : '?';
      urlLink = `${urlLink}${sep}cq=${encodeURIComponent(query)}`;
    }

    let schemeUrl: string | null = cachedBaseScheme?.url ?? null;
    if (schemeUrl && query) {
      const sep = schemeUrl.includes('?') ? '&' : '?';
      schemeUrl = `${schemeUrl}${sep}cq=${encodeURIComponent(query)}`;
    }

    const expiresAtMs = cachedBaseLink?.expiresAt ?? cachedBaseScheme?.expiresAt ?? null;
    return {
      appId,
      path,
      urlLink,
      schemeUrl,
      expiresAt: expiresAtMs ? new Date(expiresAtMs).toISOString() : null,
    };
  }

  private async getCachedBaseLaunchScheme(
    envVersion: string,
    path: string,
  ): Promise<{ url: string; expiresAt: number } | null> {
    const cacheKey = `${envVersion}:${path}`;
    const cached = this.launchSchemes.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached;

    const pending = this.pendingLaunchSchemes.get(cacheKey);
    if (pending) return pending;

    const request = (async () => {
      try {
        const token = await this.accessToken();
        const response = await fetch(
          `https://api.weixin.qq.com/wxa/generatescheme?access_token=${encodeURIComponent(token)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jump_wxa: {
                path,
                query: '',
                env_version: envVersion,
              },
              is_expire: true,
              expire_type: 1,
              expire_interval: 30,
            }),
            signal: AbortSignal.timeout(8000),
          },
        );
        const result = await response.json();
        if (
          !response.ok ||
          result.errcode ||
          typeof result.openlink !== 'string' ||
          !result.openlink.startsWith('weixin://')
        ) {
          if (result?.errcode === 40001 || result?.errcode === 42001) {
            this.token = undefined;
          }
          return null;
        }
        const entry = {
          url: result.openlink,
          expiresAt: Date.now() + WorkShareCodeService.LAUNCH_LINK_CACHE_MS,
        };
        this.launchSchemes.set(cacheKey, entry);
        return entry;
      } catch {
        return null;
      }
    })().finally(() => {
      this.pendingLaunchSchemes.delete(cacheKey);
    });

    this.pendingLaunchSchemes.set(cacheKey, request);
    return request;
  }

  private async getCachedBaseLaunchLink(
    envVersion: string,
    path: string,
  ): Promise<{ url: string; expiresAt: number } | null> {
    const cacheKey = `${envVersion}:${path}`;
    const cached = this.launchLinks.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached;

    const pending = this.pendingLaunchLinks.get(cacheKey);
    if (pending) return pending;

    const request = (async () => {
      try {
        const token = await this.accessToken();
        const response = await fetch(
          `https://api.weixin.qq.com/wxa/generate_urllink?access_token=${encodeURIComponent(token)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              path,
              env_version: envVersion,
              expire_type: 1,
              expire_interval: 30,
            }),
            signal: AbortSignal.timeout(8000),
          },
        );
        const result = await response.json();
        if (
          !response.ok ||
          result.errcode ||
          typeof result.url_link !== 'string' ||
          !result.url_link.startsWith('https://')
        ) {
          if (result?.errcode === 40001 || result?.errcode === 42001) {
            this.token = undefined;
          }
          return null;
        }
        const entry = {
          url: result.url_link,
          expiresAt: Date.now() + WorkShareCodeService.LAUNCH_LINK_CACHE_MS,
        };
        this.launchLinks.set(cacheKey, entry);
        return entry;
      } catch {
        return null;
      }
    })().finally(() => {
      this.pendingLaunchLinks.delete(cacheKey);
    });

    this.pendingLaunchLinks.set(cacheKey, request);
    return request;
  }

  private async generateCode(scene: string, key: string, envVersion: string, page: string) {
    try {
      const token = await this.accessToken();
      const response = await fetch(`https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene, page, width: 430, check_path: envVersion === 'release', env_version: envVersion }),
        signal: AbortSignal.timeout(8000),
      });
      const buffer = Buffer.from(await response.arrayBuffer());
      const isPng = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const isJpeg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
      if (!response.ok || (!isPng && !isJpeg)) {
        this.token = undefined;
        throw new Error('code unavailable');
      }
      const imageBase64 = buffer.toString('base64');
      if (this.codes.size >= 100) this.codes.delete(this.codes.keys().next().value!);
      this.codes.set(key, imageBase64);
      return { imageBase64 };
    } catch {
      // 不回传微信请求 URL、令牌或凭据；也不能生成无有效小程序码的假海报。
      throw new BadGatewayException('小程序码暂时无法生成，请稍后重试');
    }
  }
}
