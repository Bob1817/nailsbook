import { Link } from 'react-router-dom'
import { GUIDE_CATEGORIES } from '../content/guides'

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
              面向独立美甲师与预约制个人工作室的经营系统：把豆包 9 合 1 AI 技能、36 份实战表卡与永久免费的微信预约小程序连成一体。不碰资金、0 抽成，客户资产 100% 归你本人。
            </p>
            <p className="mt-3 text-xs text-ink-muted">
              OnlyNail 为产品名称，NailBook 为官方微信公众号。
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold text-ink">产品与免费工具</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link to="/assistant" className="hover:text-ink transition">
                  AI 技能与资料库
                </Link>
              </li>
              <li>
                <Link to="/features" className="hover:text-ink transition">
                  小程序工作台
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-ink transition">
                  版本与价格
                </Link>
              </li>
              <li>
                <Link to="/quote" className="hover:text-ink transition">
                  10 秒报价单
                </Link>
              </li>
              <li>
                <Link to="/tools/companion" className="hover:text-ink transition">
                  算账与 4 行档案卡
                </Link>
              </li>
              <li>
                <Link to="/demo" className="hover:text-ink transition">
                  小程序在线演示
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

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold text-ink">学习与经营指南</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link to="/guides" className="font-medium text-ink hover:underline">
                  全部经营指南
                </Link>
              </li>
              {GUIDE_CATEGORIES.slice(0, 4).map((cat) => (
                <li key={cat.key}>
                  <Link to={`/guides#${cat.key}`} className="hover:text-ink transition">
                    {cat.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/manual" className="hover:text-ink transition">
                  用户使用手册
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold text-ink">关于与支持</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-ink-muted">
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
                <Link to="/model-artists" className="hover:text-ink transition">
                  前期 1 对 1 指导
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
          <span>© 2026 OnlyNail · 独立美甲师经营系统</span>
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
