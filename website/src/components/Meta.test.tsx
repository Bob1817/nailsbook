import { StrictMode, act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { HelmetProvider } from 'react-helmet-async'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../i18n/LanguageContext'
import { Meta } from './Meta'

const jsonLd = [{ '@context': 'https://schema.org', '@type': 'HowTo', name: '测试手册' }]
const jsonLdHtml = `<script type="application/ld+json">${JSON.stringify(jsonLd[0])}</script>`

// 与线上一致：同一棵组件树先预渲染成 HTML，再在浏览器端 hydration
function buildApp() {
  return (
    <StrictMode>
      <HelmetProvider>
        <LanguageProvider>
          <Meta rawTitle="测试页面" jsonLd={jsonLd} />
          <p>页面内容</p>
        </LanguageProvider>
      </HelmetProvider>
    </StrictMode>
  )
}

// jsdom 中做服务端渲染时 document 仍然存在，这里还原为 Node 预渲染环境
function renderServerHtml() {
  vi.stubGlobal('document', undefined)
  try {
    return renderToString(buildApp())
  } finally {
    vi.unstubAllGlobals()
  }
}

// 与 scripts/prerender.mjs 一致：预渲染会把组件树内输出的 JSON-LD 脚本移到 <head>
function prerenderedRootHtml() {
  return renderServerHtml().replace(
    /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g,
    '',
  )
}

function headJsonLd() {
  return Array.from(document.head.querySelectorAll('script[type="application/ld+json"]')).map(
    (node) => node.textContent,
  )
}

async function hydratePrerenderedPage() {
  const container = document.createElement('div')
  container.innerHTML = prerenderedRootHtml()
  document.body.appendChild(container)
  document.head.insertAdjacentHTML('beforeend', jsonLdHtml)

  const onRecoverableError = vi.fn()
  let root: ReturnType<typeof hydrateRoot> | undefined
  await act(async () => {
    root = hydrateRoot(container, buildApp(), { onRecoverableError })
  })

  return {
    container,
    onRecoverableError,
    unmount: async () => {
      await act(async () => {
        root?.unmount()
      })
      container.remove()
    },
  }
}

afterEach(() => {
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((node) => node.remove())
})

describe('Meta jsonLd', () => {
  it('服务端输出 JSON-LD，供预渲染脚本放入 <head>', () => {
    expect(renderServerHtml()).toContain(jsonLdHtml)
  })

  it('按预渲染后的 HTML hydration 时不再把 JSON-LD 渲染回组件树', async () => {
    const page = await hydratePrerenderedPage()

    expect(page.onRecoverableError).not.toHaveBeenCalled()
    expect(page.container.querySelector('script')).toBeNull()
    expect(headJsonLd()).toEqual([JSON.stringify(jsonLd[0])])

    await page.unmount()
  })

  it('客户端路由进入页面时把 JSON-LD 补写到 <head>，离开时移除', async () => {
    // 客户端路由进入页面时没有预渲染的 <head> 内容，需要由组件补写
    const container = document.createElement('div')
    document.body.appendChild(container)
    let root: ReturnType<typeof createRoot> | undefined
    await act(async () => {
      root = createRoot(container)
      root?.render(buildApp())
    })

    expect(headJsonLd()).toEqual([JSON.stringify(jsonLd[0])])
    expect(container.querySelector('script')).toBeNull()

    await act(async () => {
      root?.unmount()
    })
    expect(headJsonLd()).toEqual([])
    container.remove()
  })
})
