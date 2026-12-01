import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { OfficialAccessTokenService } from './official-access-token.service';
import { DEFAULT_OFFICIAL_MENU, MenuButton, QUOTE_H5_URL } from './official-menu-definition';
import { describeWechatError } from './official-error-hint';

const OFFICIAL_ORIGIN = new URL(QUOTE_H5_URL).origin;
export const TECHNICIAN_CONSOLE_URL = OFFICIAL_ORIGIN.replace('://', '://tech.');
export const REGISTER_URL = `${OFFICIAL_ORIGIN}/register`;

const WECHAT_API_BASE = 'https://api.weixin.qq.com';

export function buildOfficialMenuPayload() {
  return {
    button: DEFAULT_OFFICIAL_MENU.button.map((item: MenuButton) => {
      if (item.name !== '美甲师专区' || !Array.isArray(item.sub_button)) {
        return item;
      }
      const kept = item.sub_button.filter(
        (sub) => sub.name !== '美甲师招募' && sub.name !== '发现美甲师',
      );
      return {
        ...item,
        sub_button: [
          { type: 'view', name: '美甲师后台', url: TECHNICIAN_CONSOLE_URL },
          ...kept.slice(0, 1),
          { type: 'view', name: '免费注册', url: REGISTER_URL },
          ...kept.slice(1),
        ].slice(0, 5),
      };
    }),
  };
}

/** 微信开放接口通用返回结构。导出以便控制器公开方法能被声明文件正确引用。 */
export interface WechatApiResult {
  errcode?: number;
  errmsg?: string;
  [key: string]: unknown;
}

/** 自定义菜单的创建、查询与删除。 */
@Injectable()
export class OfficialMenuService {
  private readonly logger = new Logger(OfficialMenuService.name);

  constructor(private readonly accessToken: OfficialAccessTokenService) {}

  async createMenu(menu: unknown = buildOfficialMenuPayload()) {
    const result = await this.call('cgi-bin/menu/create', menu, 'POST');
    return { ok: true, result };
  }

  async getMenu() {
    const result = await this.call('cgi-bin/menu/get', null, 'GET');
    return result;
  }

  async deleteMenu() {
    const result = await this.call('cgi-bin/menu/delete', null, 'GET');
    return { ok: true, result };
  }

  private async call(
    path: string,
    body: unknown,
    method: 'GET' | 'POST',
  ): Promise<WechatApiResult> {
    const token = await this.accessToken.getAccessToken();
    const url = `${WECHAT_API_BASE}/${path}?access_token=${token}`;
    let payload: WechatApiResult;
    try {
      const response = await fetch(url, {
        method,
        ...(body
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {}),
      });
      payload = (await response.json()) as WechatApiResult;
    } catch (error) {
      this.logger.error(`调用菜单接口失败：${path} ${String(error)}`);
      throw new BadRequestException('调用微信菜单接口失败，请检查网络');
    }
    if (payload.errcode) {
      this.logger.error(
        `菜单接口返回错误 ${payload.errcode}: ${payload.errmsg ?? ''}`,
      );
      throw new BadRequestException(
        describeWechatError(payload.errcode, payload.errmsg),
      );
    }
    return payload;
  }
}
