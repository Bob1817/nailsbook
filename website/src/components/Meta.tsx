import { createElement, useEffect, type ReactNode } from 'react'
import { Helmet } from 'react-helmet-async'
import { useLang } from '../i18n/LanguageContext'

interface MetaProps {
  title?: string
  rawTitle?: string
  description?: string
  keywords?: string
  canonicalPath?: string
  image?: string
  type?: 'website' | 'article'
  noIndex?: boolean
  jsonLd?: Array<Record<string, unknown>>
  children?: ReactNode
}

const DEFAULT_KEYWORDS =
  '独立美甲师,自由美甲师,美甲工具,美甲工作台,美甲师管理后台,美甲预约管理,美甲客户档案,美甲报价工具,上门美甲预约,OnlyNail'

const SITE_ORIGIN = ['https:', '', 'lunails.cn'].join('/')
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/onlynail-logo.jpg`

export function Meta({
  title,
  rawTitle,
  description,
  keywords,
  canonicalPath,
  image,
  type = 'website',
  noIndex = false,
  jsonLd,
  children,
}: MetaProps) {
  const { t } = useLang()

  const siteTitle = t.meta?.siteTitle || 'OnlyNail - 独立美甲师与自由美甲师专属美甲工作台'
  const defaultDescription =
    t.meta?.description ||
    'OnlyNail 为独立美甲师、自由美甲师提供作品管理、客户档案、微信预约与智能报价经营工具'

  const pageTitle = rawTitle || (title ? `${title} | ${siteTitle}` : siteTitle)
  const pageDescription = description || defaultDescription
  const pageKeywords = keywords || DEFAULT_KEYWORDS
  const canonicalUrl = canonicalPath ? `${SITE_ORIGIN}${canonicalPath}` : undefined
  const absoluteImage = image
    ? image.startsWith('http')
      ? image
      : `${SITE_ORIGIN}${image}`
    : DEFAULT_OG_IMAGE

  // 以字符串作为副作用依赖，避免每次渲染传入新数组时反复执行
  const jsonLdText = jsonLd?.map((schema) => JSON.stringify(schema)).join('\n')

  // 预渲染时 scripts/prerender.mjs 会把组件树内输出的 JSON-LD 脚本移到 <head>。
  // 浏览器端若再把它渲染回组件树，会与服务端 HTML 不一致（Minified React error #418），
  // 因此客户端只补写 <head> 中缺少的部分。
  useEffect(() => {
    if (!jsonLdText) return
    const present = Array.from(
      document.head.querySelectorAll('script[type="application/ld+json"]'),
      (node) => node.textContent,
    )
    const added = jsonLdText
      .split('\n')
      .filter((text) => !present.includes(text))
      .map((text) => {
        const node = document.createElement('script')
        node.type = 'application/ld+json'
        node.textContent = text
        document.head.appendChild(node)
        return node
      })
    return () => added.forEach((node) => node.remove())
  }, [jsonLdText])

  return (
    <Helmet>
      <title>{pageTitle}</title>
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
      <meta name="description" content={pageDescription} />
      <meta name="keywords" content={pageKeywords} />
      {!noIndex && canonicalUrl && <link rel="canonical" href={canonicalUrl} />}

      <meta property="og:site_name" content="OnlyNail" />
      <meta property="og:locale" content="zh_CN" />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDescription} />
      <meta property="og:type" content={type} />
      {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
      <meta property="og:image" content={absoluteImage} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDescription} />
      <meta name="twitter:image" content={absoluteImage} />
      {typeof document === 'undefined' &&
        jsonLd?.map((schema, idx) =>
          createElement('script', { key: `jsonld-${idx}`, type: 'application/ld+json' }, JSON.stringify(schema)),
        )}
      {children}
    </Helmet>
  )
}
