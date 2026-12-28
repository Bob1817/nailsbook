import { Link } from 'react-router-dom'

const CREATOR_CENTER_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

export default function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-xs font-bold tracking-tight text-inverse"
                aria-hidden="true"
              >
                ON
              </span>
              <strong className="font-display text-lg font-bold tracking-tight text-ink">
                OnlyNail
              </strong>
            </div>
            <p className="mt-3.5 text-sm leading-[1.75] text-ink-muted max-w-sm">
              面向纯小白与独立美甲师的全周期陪伴助理：从入门避坑、免费手机工具到永久免费的微信预约小程序，0 抽成、不碰资金，客户与作品归你本人。
            </p>
            <p className="mt-3 text-xs text-ink-muted">
              OnlyNail 为产品名称，NailBook 为官方微信公众号。
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold text-ink">免费起步</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link to="/tools/self-check" className="hover:text-ink transition">
                  30 秒起步自测
                </Link>
              </li>
              <li>
                <Link to="/quote" className="hover:text-ink transition">
                  10 秒报价单
                </Link>
              </li>
              <li>
                <Link to="/tools/schedule-poster" className="hover:text-ink transition">
                  排期与放假公告
                </Link>
              </li>
              <li>
                <Link to="/tools/price-list" className="hover:text-ink transition">
                  店铺价目表
                </Link>
              </li>
              <li>
                <Link to="/tools/promo-poster" className="hover:text-ink transition">
                  活动与招手模海报
                </Link>
              </li>
              <li>
                <Link to="/tools/companion" className="hover:text-ink transition">
                  时薪与房租体检
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold text-ink">助理与工作台</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link to="/assistant" className="hover:text-ink transition">
                  OnlyNail 美甲助理
                </Link>
              </li>
              <li>
                <Link to="/features" className="hover:text-ink transition">
                  小程序工作台
                </Link>
              </li>
              <li>
                <Link to="/demo" className="hover:text-ink transition">
                  小程序在线演示
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-ink transition">
                  版本与价格
                </Link>
              </li>
              <li>
                <Link to="/guides" className="hover:text-ink transition">
                  独立美甲师指南
                </Link>
              </li>
              <li>
                <a
                  href={CREATOR_CENTER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-ink transition"
                >
                  美甲师网页后台
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold text-ink">关于与支持</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link to="/manual" className="hover:text-ink transition">
                  使用手册
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-ink transition">
                  常见问题
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-ink transition">
                  关于我们
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-ink transition">
                  公众号咨询
                </Link>
              </li>
              <li>
                <Link to="/application-info" className="hover:text-ink transition">
                  信息收集说明
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-line pt-6 text-xs text-ink-muted">
          <span>© 2026 OnlyNail · 纯小白美甲师的全周期陪伴助理</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link to="/manual#feedback" className="hover:text-ink transition">
              问题反馈
            </Link>
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink transition"
            >
              浙ICP备2026038278号-1
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
