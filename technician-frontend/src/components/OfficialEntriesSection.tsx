import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  detectMobileEnv,
  fetchMiniprogramLaunchLinks,
  pickLaunchUrl,
  type MobileEnv,
} from '../utils/openMiniprogram';

const OFFICIAL_WECHAT_ID = 'nailbook';
const SUPPORT_WECHAT = 'nailbook-service';
const SUPPORT_PHONE = '400-800-1234';

interface OfficialEntriesSectionProps {
  phone?: string;
  isWelcome?: boolean;
  onDismissWelcome?: () => void;
}

export const OfficialEntriesSection: React.FC<OfficialEntriesSectionProps> = ({
  phone,
  isWelcome = false,
  onDismissWelcome,
}) => {
  const navigate = useNavigate();
  const [env, setEnv] = useState<MobileEnv>({ isMobile: false, isWeChat: false });
  const [mpLaunchUrl, setMpLaunchUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'mp' | 'support' | null>(null);

  useEffect(() => {
    const nextEnv = detectMobileEnv();
    setEnv(nextEnv);
    if (!nextEnv.isMobile) return;

    let cancelled = false;
    fetchMiniprogramLaunchLinks({ target: 'login', phone }).then((links) => {
      if (!cancelled) {
        setMpLaunchUrl(pickLaunchUrl(links, nextEnv));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [phone]);

  const handleCopy = async (text: string, key: 'mp' | 'support') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {isWelcome && (
            <span className="inline-flex items-center rounded-full bg-[var(--nb-action)] px-3 py-1 text-xs font-semibold text-[var(--nb-inverse)]">
              注册成功 · 已自动开通 30 天高阶版体验
            </span>
          )}
          <h3 className="mt-2 text-base sm:text-lg font-semibold text-[var(--nb-ink)]">
            {isWelcome ? '欢迎进入 OnlyNail 美甲师工作台' : '官方入口与服务支持'}
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[var(--nb-secondary)]">
            平时用微信小程序接单、发报价单和记熟客；网页后台随时批量管理作品与开通续费，数据实时同步。
          </p>
        </div>
        {isWelcome && onDismissWelcome && (
          <button
            type="button"
            onClick={onDismissWelcome}
            className="min-h-[36px] rounded-lg border border-[var(--nb-line)] bg-[var(--nb-page)] px-3 text-xs font-medium text-[var(--nb-secondary)] hover:text-[var(--nb-ink)]"
          >
            收起提示
          </button>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* 1. 微信小程序入口 */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[var(--nb-ink)]">微信小程序 · OnlyNail</h4>
              <span className="rounded-full border border-[var(--nb-line)] bg-[var(--nb-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--nb-secondary)]">
                日常接单
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--nb-secondary)]">
              用当前注册手机号登录小程序，手机上 10 秒发报价单、管档期和老客档案。
            </p>
          </div>

          {env.isMobile ? (
            <div className="mt-4 space-y-2.5">
              {mpLaunchUrl && (
                <a
                  href={mpLaunchUrl}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--nb-action)] px-4 text-xs font-semibold text-[var(--nb-inverse)]"
                >
                  一键打开 OnlyNail 小程序
                </a>
              )}
              {env.isWeChat ? (
                <div className="flex flex-col items-center rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-3">
                  <img
                    src="/miniprogram-code.jpg"
                    alt="OnlyNail 小程序码"
                    width={128}
                    height={128}
                    className="h-32 w-32 rounded-lg bg-white object-contain p-1"
                  />
                  <span className="mt-1.5 text-[11px] text-[var(--nb-muted)]">
                    也可长按上方小程序码进入
                  </span>
                </div>
              ) : (
                <p className="text-center text-[11px] text-[var(--nb-muted)]">
                  也可打开微信搜索「OnlyNail」进入
                </p>
              )}
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-3">
              <img
                src="/miniprogram-code.jpg"
                alt="OnlyNail 小程序码"
                width={140}
                height={140}
                className="h-[140px] w-[140px] rounded-lg bg-white object-contain p-1"
              />
              <span className="mt-2 text-[11px] text-[var(--nb-muted)]">
                微信「扫一扫」打开小程序
              </span>
            </div>
          )}
        </div>

        {/* 2. 官方公众号入口 */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[var(--nb-ink)]">官方公众号 · NailBook</h4>
              <span className="rounded-full border border-[var(--nb-line)] bg-[var(--nb-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--nb-secondary)]">
                消息通知
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--nb-secondary)]">
              关注后接收新预约提醒、功能更新动态与官方运营活动通知。
            </p>
          </div>

          <div className="mt-4 flex flex-col items-center rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-3">
            <img
              src="/wechat-mp-qrcode.jpg"
              alt="NailBook 官方公众号二维码"
              width={140}
              height={140}
              className="h-[140px] w-[140px] rounded-lg bg-white object-contain p-1"
            />
            <span className="mt-2 text-[11px] text-[var(--nb-muted)]">
              {env.isWeChat ? '长按二维码关注公众号' : '微信扫码关注「NailBook」'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy(OFFICIAL_WECHAT_ID, 'mp')}
            className="mt-2.5 min-h-[40px] w-full rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] px-3 text-xs font-medium text-[var(--nb-ink)] hover:bg-[var(--nb-active-surface)]"
          >
            {copiedKey === 'mp' ? '已复制公众号：nailbook' : '复制公众号名：nailbook'}
          </button>
        </div>

        {/* 3. 官方客服入口 */}
        <div className="flex flex-col justify-between rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[var(--nb-ink)]">官方客服与协助</h4>
              <span className="rounded-full border border-[var(--nb-line)] bg-[var(--nb-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--nb-secondary)]">
                9:00–21:00
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--nb-secondary)]">
              配置价目表、作品主页或套餐订阅遇到问题，随时联系官方客服 1 对 1 解答。
            </p>

            <div className="mt-4 space-y-2.5 rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--nb-muted)]">客服微信</span>
                <span className="font-mono font-semibold text-[var(--nb-ink)]">{SUPPORT_WECHAT}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--nb-line)] pt-2.5">
                <span className="text-[var(--nb-muted)]">客服电话</span>
                <a
                  href={`tel:${SUPPORT_PHONE}`}
                  className="font-mono font-semibold text-[var(--nb-ink)] hover:underline"
                >
                  {SUPPORT_PHONE}
                </a>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => void handleCopy(SUPPORT_WECHAT, 'support')}
              className="min-h-[44px] w-full rounded-xl bg-[var(--nb-action)] px-4 text-xs font-semibold text-[var(--nb-inverse)]"
            >
              {copiedKey === 'support' ? '已复制客服微信号' : '复制官方客服微信'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/help-feedback')}
              className="min-h-[40px] w-full rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] px-4 text-xs font-medium text-[var(--nb-ink)] hover:bg-[var(--nb-active-surface)]"
            >
              查看帮助与常见问题
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
