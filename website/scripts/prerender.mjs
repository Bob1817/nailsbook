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

const BASE_ROUTES = [
  '/',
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
  '/quote',
  '/assistant',
  '/admin/assistant',
  '/404',
]

function buildSitemapXml(publishedGuides) {
  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const staticUrls = [
    { loc: `${siteOrigin}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${siteOrigin}/manual`, lastmod: MANUAL_UPDATED_AT, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/demo`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/register`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/apply`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/guides`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${siteOrigin}/assistant`, lastmod: '2026-12-24', changefreq: 'weekly', priority: '0.9' },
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

  // 动态路由（如 /q/:token）没有预渲染页面：Nginx 对这类路径回退到空壳，由浏览器端渲染，
  // 其余未知路径直接返回 404.html，避免返回首页内容后与浏览器端渲染不一致
  fs.writeFileSync(path.join(distDir, 'spa.html'), template)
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
      if (head.includes('rel="canonical"')) {
        pageHtml = pageHtml.replace(/<link\s+rel="canonical"[^>]*>/g, '')
      }
      for (const attr of [
        'name="description"',
        'name="keywords"',
        'property="og:title"',
        'property="og:description"',
        'property="og:type"',
        'property="og:url"',
        'name="twitter:title"',
        'name="twitter:description"',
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
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8')
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf-8')
  console.log(`Generated sitemap.xml (${publishedGuides.length + 10} URLs)`)

  fs.rmSync(ssrDir, { recursive: true, force: true })
}

main().catch((err) => {
  console.error('Prerender failed:', err)
  process.exit(1)
})
