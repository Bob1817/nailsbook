import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Clock, Compass, Lightbulb, Video } from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import { Meta } from '../components/Meta'
import NotFoundPage from './NotFoundPage'
import {
  MANUAL_ARTICLES,
  getManualBySlug,
  getManualCategory,
  buildManualDetailSchemas,
} from '../content/manual'

export default function ManualDetailPage() {
  const { slug = '' } = useParams()
  const article = getManualBySlug(slug)

  if (!article) {
    return <NotFoundPage />
  }

  const category = getManualCategory(article.category)
  const ordered = [...MANUAL_ARTICLES].sort((a, b) => a.order - b.order)
  const currentIndex = ordered.findIndex((item) => item.slug === article.slug)
  const prevArticle = currentIndex > 0 ? ordered[currentIndex - 1] : null
  const nextArticle = currentIndex < ordered.length - 1 ? ordered[currentIndex + 1] : null

  return (
    <div className="recruitment-site">
      <Meta
        rawTitle={`${article.title} - OnlyNail 用户手册`}
        description={article.summary}
        keywords={article.keywords}
        canonicalPath={`/manual/${article.slug}`}
        type="article"
        jsonLd={buildManualDetailSchemas(article)}
      />

      <NavBar />

      <main id="main" className="site-container py-10 sm:py-14">
        <nav aria-label="面包屑" className="mb-6 text-xs text-ink-muted">
          <Link to="/" className="hover:text-ink hover:underline">
            首页
          </Link>
          <span className="mx-2">/</span>
          <Link to="/manual" className="hover:text-ink hover:underline">
            用户手册
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink">{article.shortTitle}</span>
        </nav>

        <article className="mx-auto max-w-3xl">
          <header className="mb-8 border-b border-line pb-6">
            <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
              <span className="rounded-full border border-line px-2.5 py-0.5 font-medium text-ink">
                第 {String(article.order).padStart(2, '0')} 篇 · {category.label}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {article.duration}
              </span>
              <span>更新于 {article.updatedAt}</span>
            </div>

            <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
              {article.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-ink-muted">{article.summary}</p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs text-ink">
              <Compass className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <span>
                <strong className="font-semibold">功能入口：</strong>
                {article.entryPath}
              </span>
            </div>
          </header>

          <section aria-labelledby="steps-heading" className="mb-10">
            <h2 id="steps-heading" className="mb-4 text-xl font-bold text-ink">
              具体操作步骤
            </h2>
            <ol className="space-y-4">
              {article.steps.map((step, index) => (
                <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-bg text-xs font-bold text-inverse">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-semibold text-ink">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                        {step.detail}
                      </p>
                      {step.tip && (
                        <p className="mt-2.5 rounded-xl border border-line bg-[var(--nb-pressed)] px-3.5 py-2 text-xs leading-relaxed text-ink">
                          <strong className="font-semibold">实用小贴士：</strong>
                          {step.tip}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section
            aria-labelledby="design-purpose-heading"
            className="mb-10 rounded-2xl border border-line bg-surface p-6"
          >
            <h2
              id="design-purpose-heading"
              className="mb-4 inline-flex items-center gap-2 text-xl font-bold text-ink"
            >
              <Lightbulb className="h-5 w-5" aria-hidden="true" />
              这个功能为什么这么设计？
            </h2>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="font-semibold text-ink">真实痛点</dt>
                <dd className="mt-1 leading-relaxed text-ink-muted">
                  {article.designPurpose.painPoint}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">设计思路</dt>
                <dd className="mt-1 leading-relaxed text-ink-muted">
                  {article.designPurpose.whyDesignedThisWay}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">带来的确定性</dt>
                <dd className="mt-1 leading-relaxed text-ink-muted">
                  {article.designPurpose.certaintyValue}
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="video-outline-heading"
            className="mb-10 rounded-2xl border border-line bg-surface p-6"
          >
            <h2
              id="video-outline-heading"
              className="mb-3 inline-flex items-center gap-2 text-lg font-bold text-ink"
            >
              <Video className="h-5 w-5" aria-hidden="true" />
              功能演示与短视频讲解提纲
            </h2>
            <p className="mb-4 text-xs text-ink-muted">
              如果你正在用小红书或抖音分享独立美甲师工作流，可直接参考以下真机录屏结构：
            </p>
            <div className="space-y-3 text-sm">
              <div>
                <span className="font-semibold text-ink">开头钩子：</span>
                <span className="text-ink-muted">{article.videoOutline.hook}</span>
              </div>
              <div>
                <span className="font-semibold text-ink">关键演示画面：</span>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-muted">
                  {article.videoOutline.keyShots.map((shot) => (
                    <li key={shot}>{shot}</li>
                  ))}
                </ul>
              </div>
              <div>
                <span className="font-semibold text-ink">收尾观点：</span>
                <span className="text-ink-muted">{article.videoOutline.closingAngle}</span>
              </div>
              <p className="rounded-xl border border-line bg-[var(--nb-pressed)] px-3.5 py-2 text-xs text-ink">
                <strong className="font-semibold">平台合规提示：</strong>
                {article.videoOutline.platformNote}
              </p>
            </div>
          </section>

          {article.faqs.length > 0 && (
            <section aria-labelledby="article-faq-heading" className="mb-10">
              <h2 id="article-faq-heading" className="mb-4 text-xl font-bold text-ink">
                本功能常见问题
              </h2>
              <div className="space-y-3">
                {article.faqs.map((faq) => (
                  <details key={faq.q} className="rounded-2xl border border-line bg-surface p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-ink">
                      {faq.q}
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">{faq.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section className="mb-10 rounded-2xl border border-line bg-surface p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">这篇说明有没讲清楚的地方？</h2>
              <p className="mt-1 text-xs text-ink-muted">
                欢迎在问题反馈区告诉我们，或者直接免费注册上手体验。
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5 sm:mt-0 sm:shrink-0">
              <Link to="/manual#feedback" className="site-button small secondary">
                去提问题反馈
              </Link>
              <Link to="/register" className="site-button small">
                免费注册体验
              </Link>
            </div>
          </section>

          <nav
            aria-label="上一篇与下一篇"
            className="grid gap-3 border-t border-line pt-6 sm:grid-cols-2"
          >
            {prevArticle ? (
              <Link
                to={`/manual/${prevArticle.slug}`}
                className="flex items-center gap-2 rounded-xl border border-line bg-surface p-4 text-sm hover:bg-[var(--nb-pressed)]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs text-ink-muted">上一篇</div>
                  <div className="truncate font-semibold text-ink">{prevArticle.shortTitle}</div>
                </div>
              </Link>
            ) : (
              <div />
            )}

            {nextArticle ? (
              <Link
                to={`/manual/${nextArticle.slug}`}
                className="flex items-center justify-end gap-2 rounded-xl border border-line bg-surface p-4 text-right text-sm hover:bg-[var(--nb-pressed)]"
              >
                <div className="min-w-0">
                  <div className="text-xs text-ink-muted">下一篇</div>
                  <div className="truncate font-semibold text-ink">{nextArticle.shortTitle}</div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to="/manual"
                className="flex items-center justify-end gap-2 rounded-xl border border-line bg-surface p-4 text-right text-sm hover:bg-[var(--nb-pressed)]"
              >
                <div className="min-w-0">
                  <div className="text-xs text-ink-muted">已看完最后一篇</div>
                  <div className="truncate font-semibold text-ink">返回用户手册目录</div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            )}
          </nav>
        </article>
      </main>

      <SiteFooter />
    </div>
  )
}
