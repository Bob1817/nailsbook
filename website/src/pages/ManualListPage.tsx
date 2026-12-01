import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Copy,
  MessageSquarePlus,
  Search,
  Sparkles,
  Video,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import { Meta } from '../components/Meta'
import {
  MANUAL_ARTICLES,
  MANUAL_CATEGORIES,
  MANUAL_FEEDBACK_ITEMS,
  MANUAL_GLOBAL_FAQS,
  buildManualHubSchemas,
  getManualCategory,
  type FeedbackStatus,
  type FeedbackType,
  type ManualCategoryKey,
  type ManualFeedbackItem,
} from '../content/manual'

const FEEDBACK_STATUS_FILTERS: Array<'全部' | FeedbackStatus> = ['全部', '已上线', '优化中', '规划中']

export default function ManualListPage() {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ManualCategoryKey>('all')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'全部' | FeedbackStatus>('全部')

  const [feedbackType, setFeedbackType] = useState<FeedbackType>('功能需求')
  const [feedbackTitle, setFeedbackTitle] = useState('')
  const [feedbackDesc, setFeedbackDesc] = useState('')
  const [feedbackContact, setFeedbackContact] = useState('')
  const [submittedItems, setSubmittedItems] = useState<ManualFeedbackItem[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [submitNotice, setSubmitNotice] = useState('')

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase()
    return MANUAL_ARTICLES.filter((article) => {
      if (selectedCategory !== 'all' && article.category !== selectedCategory) return false
      if (!q) return true
      return (
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.keywords.toLowerCase().includes(q) ||
        article.designPurpose.painPoint.toLowerCase().includes(q)
      )
    }).sort((a, b) => a.order - b.order)
  }, [selectedCategory, query])

  const allFeedbackItems = useMemo(
    () => [...submittedItems, ...MANUAL_FEEDBACK_ITEMS],
    [submittedItems],
  )

  const filteredFeedback = useMemo(() => {
    if (statusFilter === '全部') return allFeedbackItems
    return allFeedbackItems.filter((item) => item.status === statusFilter)
  }, [allFeedbackItems, statusFilter])

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanTitle = feedbackTitle.trim()
    const cleanDesc = feedbackDesc.trim()
    if (!cleanTitle || !cleanDesc) return

    const newItem: ManualFeedbackItem = {
      id: `local-${Date.now()}`,
      type: feedbackType,
      status: '规划中',
      title: cleanTitle,
      description: cleanDesc,
      officialReply: feedbackContact.trim()
        ? `已记录你的建议（联系方式：${feedbackContact.trim()}）。你也可以点击右侧复制整段反馈，直接发给独立开发者微信加快排期。`
        : '已整理成结构化反馈。点击下方「复制内容」发给官方微信，即可直接进入迭代排期。',
      updatedAt: new Date().toISOString().slice(0, 10),
    }

    setSubmittedItems((prev) => [newItem, ...prev])
    setFeedbackTitle('')
    setFeedbackDesc('')
    setFeedbackContact('')
    setStatusFilter('全部')
    setSubmitNotice('已整理到下方列表！建议复制后发给官方微信，确保第一时间跟进。')
  }

  const handleCopyFeedback = async (item: ManualFeedbackItem) => {
    const text = `【OnlyNail 用户反馈 - ${item.type}】\n标题：${item.title}\n详情：${item.description}\n日期：${item.updatedAt}`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(item.id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      setCopiedId(null)
    }
  }

  return (
    <div className="recruitment-site">
      <Meta
        rawTitle="OnlyNail 用户手册与问题反馈中心 - 注册教程、功能说明与三平台导出指南"
        description="OnlyNail 独立美甲师工作台官方用户手册：3 分钟注册冷启动、美甲师高定主页、作品库、极速报价单、智能排班、客户档案、微信/小红书/抖音防限流导出完整步骤与问题反馈迭代看板。"
        keywords="OnlyNail用户手册,独立美甲师工作台教程,美甲小程序怎么用,美甲报价单教程,小红书美甲海报防限流,OnlyNail问题反馈"
        canonicalPath="/manual"
        jsonLd={buildManualHubSchemas()}
      />

      <NavBar />

      <main id="main" className="site-container py-10 sm:py-14">
        <nav aria-label="面包屑" className="mb-6 text-xs text-ink-muted">
          <Link to="/" className="hover:text-ink hover:underline">
            首页
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink">用户手册与问题反馈</span>
        </nav>

        <header className="mb-10 max-w-4xl">
          <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            User Manual & Feedback Hub
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            OnlyNail 用户手册与问题反馈中心
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            从 3 分钟注册发出第一张名片，到作品分类、透明报价、防撞单排班与微信 / 小红书 / 抖音三平台防限流海报导出。每篇说明都写清了
            <strong className="font-semibold text-ink">具体操作步骤</strong>与
            <strong className="font-semibold text-ink">背后的产品设计目的</strong>，帮助你用得顺手，也欢迎直接在这里提交使用问题。
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a href="#manual-list" className="site-button small">
              浏览全部操作手册（{MANUAL_ARTICLES.length} 篇）
            </a>
            <a href="#feedback" className="site-button small secondary">
              查看问题反馈与迭代清单
            </a>
            <Link
              to="/register"
              className="text-sm font-medium text-ink underline-offset-4 hover:underline"
            >
              还没有账号？基础版免费注册 →
            </Link>
          </div>
        </header>

        <section
          aria-label="3 步快速上手"
          className="mb-12 rounded-2xl border border-line bg-surface p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">新美甲师 3 步快速上手路径</h2>
            <Link
              to="/manual/getting-started"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline"
            >
              查看完整新手教程
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-line p-4">
              <span className="text-xs font-semibold text-ink-muted">STEP 01</span>
              <h3 className="mt-1 text-sm font-semibold text-ink">先逛工作台，2 步完成建档</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                打开小程序免登录先体验，确认顺手后填好主理人称呼、接单方式与 1～3 张代表作。
              </p>
            </div>
            <div className="rounded-xl border border-line p-4">
              <span className="text-xs font-semibold text-ink-muted">STEP 02</span>
              <h3 className="mt-1 text-sm font-semibold text-ink">配齐三平台账号与参考价</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                在主页设置一次录入微信、小红书、抖音账号与名片码，并配置常用报价项与可约档期。
              </p>
            </div>
            <div className="rounded-xl border border-line p-4">
              <span className="text-xs font-semibold text-ink-muted">STEP 03</span>
              <h3 className="mt-1 text-sm font-semibold text-ink">按平台一键导出安全海报</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                私域用微信带码版，小红书用 3:4 防限流版，抖音用 9:16 安全区版，直接开始接单。
              </p>
            </div>
          </div>
        </section>

        <section id="manual-list" className="mb-16">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-ink">核心功能使用说明</h2>
              <p className="mt-1 text-sm text-ink-muted">
                每篇均包含「分步操作 + 设计目的解读 + 演示讲解参考」
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索功能，如：报价、排班、小红书..."
                aria-label="搜索用户手册"
                className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="手册分类">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'border-ink bg-brand-bg text-inverse'
                  : 'border-line bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              全部手册（{MANUAL_ARTICLES.length}）
            </button>
            {MANUAL_CATEGORIES.map((cat) => {
              const count = MANUAL_ARTICLES.filter((a) => a.category === cat.key).length
              const active = selectedCategory === cat.key
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.key)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-ink bg-brand-bg text-inverse'
                      : 'border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {cat.label}（{count}）
                </button>
              )
            })}
          </div>

          {filteredArticles.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-8 text-center">
              <p className="text-sm text-ink-muted">没有找到匹配「{query}」的使用说明。</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setSelectedCategory('all')
                }}
                className="mt-3 text-xs font-semibold text-ink underline"
              >
                重置筛选条件
              </button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredArticles.map((article) => {
                const cat = getManualCategory(article.category)
                return (
                  <article
                    key={article.slug}
                    className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 transition-colors hover:bg-[var(--nb-pressed)]"
                  >
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="rounded-full border border-line px-2.5 py-0.5 font-medium text-ink">
                          {String(article.order).padStart(2, '0')} · {cat.label}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {article.duration}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold leading-snug text-ink">
                        <Link
                          to={`/manual/${article.slug}`}
                          className="after:content-[''] hover:underline"
                        >
                          {article.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        {article.summary}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-line pt-3.5">
                      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          含设计目的解读
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          含视频演示提纲
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-muted">入口：{article.entryPath}</span>
                        <Link
                          to={`/manual/${article.slug}`}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-ink hover:underline"
                        >
                          阅读步骤
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <section id="feedback" className="mb-16 scroll-mt-24">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                Feedback & Public Roadmap
              </p>
              <h2 className="text-2xl font-bold text-ink">问题反馈与功能迭代清单</h2>
              <p className="mt-1 text-sm text-ink-muted">
                独立开发透明迭代：每条美甲师真实反馈的跟进状态都会在这里公开同步。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_STATUS_FILTERS.map((st) => {
                const active = statusFilter === st
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-ink bg-brand-bg text-inverse'
                        : 'border-line bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {st}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              {filteredFeedback.map((item) => (
                <div key={item.id} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-ink px-2.5 py-0.5 font-semibold text-ink">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {item.status}
                      </span>
                      <span className="rounded-full border border-line px-2.5 py-0.5 text-ink-muted">
                        {item.type}
                      </span>
                    </div>
                    <span className="text-ink-muted">更新于 {item.updatedAt}</span>
                  </div>
                  <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {item.description}
                  </p>
                  <div className="mt-3 rounded-xl border border-line bg-[var(--nb-pressed)] p-3 text-xs leading-relaxed text-ink">
                    <span className="font-semibold">官方回复：</span>
                    {item.officialReply}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {item.relatedSlug ? (
                      <Link
                        to={`/manual/${item.relatedSlug}`}
                        className="font-medium text-ink underline-offset-4 hover:underline"
                      >
                        查看相关功能说明 →
                      </Link>
                    ) : (
                      <span className="text-ink-muted">新提交反馈</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyFeedback(item)}
                      className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copiedId === item.id ? '已复制' : '复制内容'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5">
              <form
                onSubmit={handleFeedbackSubmit}
                className="sticky top-24 rounded-2xl border border-line bg-surface p-5 sm:p-6"
              >
                <h3 className="text-lg font-semibold text-ink">提交使用问题或功能建议</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  遇到卡点、报错或有顺手的新想法都可以写下来。提交后会生成结构化反馈卡片，可直接复制发给开发者微信跟进。
                </p>

                <div className="mt-4 space-y-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">反馈类型</label>
                    <div className="flex flex-wrap gap-2">
                      {(['功能需求', '体验优化', '问题修复'] as FeedbackType[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setFeedbackType(t)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            feedbackType === t
                              ? 'border-ink bg-brand-bg text-inverse'
                              : 'border-line bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="fb-title" className="mb-1 block text-xs font-medium text-ink">
                      一句话概括问题或建议 *
                    </label>
                    <input
                      id="fb-title"
                      type="text"
                      required
                      maxLength={80}
                      value={feedbackTitle}
                      onChange={(e) => setFeedbackTitle(e.target.value)}
                      placeholder="例如：希望作品导出增加自定义水印位置"
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="fb-desc" className="mb-1 block text-xs font-medium text-ink">
                      具体使用场景与期望效果 *
                    </label>
                    <textarea
                      id="fb-desc"
                      required
                      rows={4}
                      maxLength={500}
                      value={feedbackDesc}
                      onChange={(e) => setFeedbackDesc(e.target.value)}
                      placeholder="描述你在哪个页面操作、遇到了什么不便，或者希望怎么改更顺手..."
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="fb-contact" className="mb-1 block text-xs font-medium text-ink">
                      微信号或称呼（选填，方便上线后通知你）
                    </label>
                    <input
                      id="fb-contact"
                      type="text"
                      maxLength={40}
                      value={feedbackContact}
                      onChange={(e) => setFeedbackContact(e.target.value)}
                      placeholder="选填"
                      className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
                    />
                  </div>

                  <button type="submit" className="site-button w-full justify-center">
                    生成反馈记录
                  </button>

                  {submitNotice && (
                    <p className="rounded-xl border border-line bg-[var(--nb-pressed)] p-3 text-xs leading-relaxed text-ink">
                      {submitNotice}
                    </p>
                  )}

                  <p className="pt-1 text-center text-xs text-ink-muted">
                    急需 1 对 1 排查？前往{' '}
                    <Link to="/contact" className="font-semibold text-ink underline">
                      联系我们
                    </Link>{' '}
                    直接对接开发者
                  </p>
                </div>
              </form>
            </div>
          </div>
        </section>

        <section id="manual-faq" className="mb-12">
          <h2 className="mb-4 text-2xl font-bold text-ink">关于使用手册的常见疑问</h2>
          <div className="space-y-3">
            {MANUAL_GLOBAL_FAQS.map((item) => (
              <details key={item.q} className="rounded-2xl border border-line bg-surface p-5">
                <summary className="cursor-pointer text-base font-semibold text-ink">
                  {item.q}
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
