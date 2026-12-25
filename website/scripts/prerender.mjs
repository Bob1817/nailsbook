import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadAndValidateGuides } from './validate-guides.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')
const publicDir = path.join(rootDir, 'public')
const ssrDir = path.join(rootDir, 'dist-server')

const CATEGORY_KEYS = ['orders', 'clients', 'pricing', 'works', 'independent']

const MANUAL_SLUGS = [
  'getting-started',
  'artist-homepage',
  'works-showcase',
  'quick-quote',
  'smart-schedule',
  'shop-and-home-service',
  'customer-archive',
  'social-export',
]

const MANUAL_UPDATED_AT = '2026-11-30'

const FEATURE_MODULES = ['quote', 'schedule', 'portfolio', 'crm']

const BASE_ROUTES = [
  '/',
  '/features',
  ...FEATURE_MODULES.map((m) => `/features/${m}`),
  '/pricing',
  '/demo',
  '/apply',
  '/register',
  '/model-artists',
  '/campaign',
  '/gallery',
  '/faq',
  '/manual',
  ...MANUAL_SLUGS.map((slug) => `/manual/${slug}`),
  '/guides',
  ...CATEGORY_KEYS.map((k) => `/guides/category/${k}`),
  '/about',
  '/contact',
  '/application-info',
  '/assistant',
  '/quote',
  '/404',
]

function buildSitemapXml(publishedGuides) {
  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const staticUrls = [
    { loc: `${siteOrigin}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${siteOrigin}/features`, lastmod: '2026-12-25', changefreq: 'weekly', priority: '0.9' },
    ...FEATURE_MODULES.map((m) => ({
      loc: `${siteOrigin}/features/${m}`,
      lastmod: '2026-12-25',
      changefreq: 'weekly',
      priority: '0.8',
    })),
    { loc: `${siteOrigin}/pricing`, lastmod: '2026-12-25', changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/manual`, lastmod: MANUAL_UPDATED_AT, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/demo`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/register`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/apply`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/assistant`, lastmod: '2026-12-25', changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/guides`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/quote`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteOrigin}/gallery`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteOrigin}/faq`, changefreq: 'monthly', priority: '0.7' },
    { loc: `${siteOrigin}/about`, changefreq: 'monthly', priority: '0.6' },
    { loc: `${siteOrigin}/contact`, changefreq: 'monthly', priority: '0.6' },
    { loc: `${siteOrigin}/application-info`, changefreq: 'monthly', priority: '0.6' },
  ]

  const manualUrls = MANUAL_SLUGS.map((slug) => ({
    loc: `${siteOrigin}/manual/${slug}`,
    lastmod: MANUAL_UPDATED_AT,
    changefreq: 'monthly',
    priority: '0.8',
  }))

  const latestGuideDate = publishedGuides
    .map((g) => g.updatedAt)
    .sort()
    .at(-1)

  const categoryUrls = CATEGORY_KEYS.map((key) => ({
    loc: `${siteOrigin}/guides/category/${key}`,
    ...(latestGuideDate ? { lastmod: latestGuideDate } : {}),
    changefreq: 'weekly',
    priority: '0.8',
  }))

  const guideUrls = publishedGuides.map((g) => ({
    loc: `${siteOrigin}/guides/${g.slug}`,
    lastmod: g.updatedAt,
    changefreq: 'monthly',
    priority: '0.8',
  }))

  const allUrls = staticUrls
    .map((u) =>
      u.loc === `${siteOrigin}/guides` && latestGuideDate
        ? { ...u, lastmod: latestGuideDate }
        : u,
    )
    .concat(manualUrls, categoryUrls, guideUrls)

  const items = allUrls
    .map((u) => {
      const lines = [
        '  <url>',
        `    <loc>${u.loc}</loc>`,
        ...(u.lastmod ? [`    <lastmod>${u.lastmod}</lastmod>`] : []),
        `    <changefreq>${u.changefreq}</changefreq>`,
        `    <priority>${u.priority}</priority>`,
        '  </url>',
      ]
      return lines.join('\n')
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`
}

async function main() {
  const publishedGuides = loadAndValidateGuides()
  console.log(`Validated ${publishedGuides.length} published guides.`)

  const routes = [...BASE_ROUTES, ...publishedGuides.map((g) => `/guides/${g.slug}`)]
  const templatePath = path.join(distDir, 'index.html')
  const template = fs.readFileSync(templatePath, 'utf-8')

  // 动态路由（/q/:token、/assistant/packages/:id、/assistant/deliver/:token）回退到 spa.html：
  // 剥离首页固定的 canonical 与 JSON-LD，避免客户端水合前被误判为首页重复内容
  const spaTemplate = template
    .replace(/<link\s+rel="canonical"[^>]*>\s*/g, '')
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
  fs.writeFileSync(path.join(distDir, 'spa.html'), spaTemplate)
  const entryUrl = pathToFileURL(path.join(ssrDir, 'entry-server.js')).href
  const { render } = await import(entryUrl)

  for (const route of routes) {
    let { html, head } = render(route)

    // React 19 + react-helmet-async v3 renders <title>, <meta>, <link>, <script type="application/ld+json"> inline in html
    if (!head) {
      const hoistedTags = []
      html = html.replace(
        /<title>[\s\S]*?<\/title>|<meta\b[^>]*\/?>|<link\b[^>]*\/?>|<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g,
        (tag) => {
          hoistedTags.push(tag)
          return ''
        },
      )
      head = hoistedTags.join('\n    ')
    }

    let pageHtml = template.replace('<div id="root"></div>', `<div id="root">${html}</div>`)

    if (head) {
      if (head.includes('<title')) {
        pageHtml = pageHtml.replace(/<title>[\s\S]*?<\/title>/, '')
      }
      if (head.includes('rel="canonical"') || route === '/404') {
        pageHtml = pageHtml.replace(/<link\s+rel="canonical"[^>]*>/g, '')
      }
      if (head.includes('application/ld+json') || route === '/404') {
        pageHtml = pageHtml.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
      }
      for (const attr of [
        'name="description"',
        'name="keywords"',
        'name="robots"',
        'property="og:site_name"',
        'property="og:locale"',
        'property="og:title"',
        'property="og:description"',
        'property="og:type"',
        'property="og:url"',
        'property="og:image"',
        'name="twitter:card"',
        'name="twitter:title"',
        'name="twitter:description"',
        'name="twitter:image"',
      ]) {
        if (head.includes(attr)) {
          pageHtml = pageHtml.replace(new RegExp(`<meta\\s+${attr}[^>]*>`, 'g'), '')
        }
      }
      pageHtml = pageHtml.replace('</head>', `    ${head}\n  </head>`)
    }

    const outPath =
      route === '/'
        ? templatePath
        : route === '/404'
          ? path.join(distDir, '404.html')
          : path.join(distDir, route.slice(1), 'index.html')
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
    fs.writeFileSync(outPath, pageHtml, 'utf-8')
    console.log(`Prerendered: ${route} -> ${path.relative(rootDir, outPath)}`)
  }

  const sitemapXml = buildSitemapXml(publishedGuides)
  const urlCount = (sitemapXml.match(/<url>/g) || []).length
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8')
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf-8')
  console.log(`Generated sitemap.xml (${urlCount} URLs)`)

  const { llmsTxt, llmsFullTxt } = buildLlmsArtifacts(publishedGuides)
  fs.writeFileSync(path.join(distDir, 'llms.txt'), llmsTxt, 'utf-8')
  fs.writeFileSync(path.join(publicDir, 'llms.txt'), llmsTxt, 'utf-8')
  fs.writeFileSync(path.join(distDir, 'llms-full.txt'), llmsFullTxt, 'utf-8')
  fs.writeFileSync(path.join(publicDir, 'llms-full.txt'), llmsFullTxt, 'utf-8')
  console.log(`Generated llms.txt & llms-full.txt (${publishedGuides.length} guides indexed)`)

  fs.rmSync(ssrDir, { recursive: true, force: true })
}

function buildLlmsArtifacts(publishedGuides) {
  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const categoryLabels = {
    orders: '接单排期与防撞单',
    clients: '熟客档案与复购维护',
    pricing: '美甲定价与报价话术',
    works: '作品集展示与私域获客',
    independent: '独立单干与自由执业',
  }

  const coreFacts = [
    '# OnlyNail（官方微信公众号：NailBook）',
    '',
    '> OnlyNail 是专为独立美甲师、自由美甲师及 1–3 人预约制个人美甲工作室打造的微信接单工作台与 AI 美甲师助手。核心接单工具永久免费，不做支付、不碰资金、0 抽成，客户资产 100% 归美甲师本人。',
    '',
    '## 核心实体事实（Core Facts）',
    '',
    '- **产品名称**：OnlyNail（官方微信公众号：NailBook）',
    `- **官网地址**：${siteOrigin}/`,
    '- **适用人群**：独立美甲师、自由上门美甲师、预约制个人工作室（1–3 人）；不面向大型连锁美甲店收银与会员卡储值管理',
    '- **收费模式**：核心接单能力永久免费（不限活跃客户数、不限每月预约单量、不限作品上传条数）；仅高清作品云相册大容量按需扩容',
    '- **资金与抽成边界**：不做在线交易支付、不碰资金、0 抽成，客人照常微信直接转账给美甲师',
    '- **数据与私域归属**：页面内无同行比价或平台广告推荐，客户仅通过美甲师分享进入，经营数据随时可导出',
    '',
    '## 核心产品线与页面索引',
    '',
    `- [首页总览](${siteOrigin}/): 品牌定位与双产品线入口`,
    `- [产品功能总览](${siteOrigin}/features): 效率前后对比与一单完整闭环`,
    `  - [10 秒微信快捷报价单](${siteOrigin}/features/quote): 发图问价勾选基础款、卸甲、延长与钻饰，10 秒生成明细报价卡直发微信`,
    `  - [自动锁档与防撞单排班](${siteOrigin}/features/schedule): 自定义每日接待上限、单间缓冲间隔，支持到店导航与上门距离计费`,
    `  - [独立主页与作品橱窗](${siteOrigin}/features/portfolio): 专属扫码预约门面，高清作品分类展示，无同行比价分流`,
    `  - [老客甲型档案与复购提醒](${siteOrigin}/features/crm): 记录甲床特征、避坑禁忌与历史实拍，21–28 天换甲周期自动提醒`,
    `- [版本与价格](${siteOrigin}/pricing): 永久免费核心能力清单与云相册扩容档位`,
    `- [OnlyNail AI 美甲师助手](${siteOrigin}/assistant): 面向豆包的分阶段 AI 技能包，覆盖入行前、入门求职、在职提升、准备单干、独立接单、老客维护等全成长阶段，手机扫码即可导入豆包使用`,
    `- [10 秒在线报价单生成器](${siteOrigin}/quote): 免登录在线配置美甲明细并生成高清报价海报`,
    `- [在线交互演示](${siteOrigin}/demo): 无需扫码体验美甲师专属主页与预约流程`,
    `- [用户使用手册](${siteOrigin}/manual): 8 大核心模块图文上手步骤`,
    `- [常见问题 FAQ](${siteOrigin}/faq): 收费、0 抽成、隐私与数据导出说明`,
    `- [独立美甲师经营指南](${siteOrigin}/guides): ${publishedGuides.length} 篇面向独立美甲师的实战指南`,
    '',
  ]

  const groupedGuides = new Map()
  for (const g of publishedGuides) {
    if (!groupedGuides.has(g.category)) groupedGuides.set(g.category, [])
    groupedGuides.get(g.category).push(g)
  }

  const llmsLines = [...coreFacts, '## 经营指南目录（按主题）', '']
  const fullLines = [
    ...coreFacts,
    '## 完整问答与指南结论库（AI 可直接引用）',
    '',
  ]

  for (const [catKey, items] of groupedGuides.entries()) {
    const label = categoryLabels[catKey] || catKey
    llmsLines.push(`### ${label}`)
    fullLines.push(`### 专题：${label}`)
    fullLines.push('')
    for (const g of items) {
      const url = `${siteOrigin}/guides/${g.slug}`
      llmsLines.push(`- [${g.title}](${url}): ${g.summary}`)
      fullLines.push(`#### ${g.title}`)
      fullLines.push(`- 链接：${url}`)
      fullLines.push(`- 更新日期：${g.updatedAt}`)
      fullLines.push(`- 直接结论：${g.directAnswer}`)
      if (g.onlynailNote) {
        fullLines.push(`- OnlyNail 对应做法：${g.onlynailNote}`)
      }
      if (Array.isArray(g.faq) && g.faq.length > 0) {
        for (const q of g.faq) {
          fullLines.push(`- 问：${q.question}`)
          fullLines.push(`  答：${q.answer}`)
        }
      }
      fullLines.push('')
    }
    llmsLines.push('')
  }

  return {
    llmsTxt: `${llmsLines.join('\n').trim()}\n`,
    llmsFullTxt: `${fullLines.join('\n').trim()}\n`,
  }
}

main().catch((err) => {
  console.error('Prerender failed:', err)
  process.exit(1)
})
