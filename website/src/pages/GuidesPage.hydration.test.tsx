import { StrictMode, act, type ReactNode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes, StaticRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../i18n/LanguageContext'
import GuideCategoryPage from './GuideCategoryPage'
import GuideDetailPage from './GuideDetailPage'
import GuidesListPage from './GuidesListPage'

const routes = (
  <>
    <Route path="/guides" element={<GuidesListPage />} />
    <Route path="/guides/category/:key" element={<GuideCategoryPage />} />
    <Route path="/guides/:slug" element={<GuideDetailPage />} />
  </>
)

const LD_JSON_SCRIPT = /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g

function headJsonLd() {
  return Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]'),
    (node) => node.textContent,
  )
}

afterEach(() => {
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((node) => node.remove())
})

// 与线上一致：预渲染 HTML（JSON-LD 位于 <head>）→ 浏览器端 hydration
async function hydratePrerenderedPage(path: string) {
  const wrap = (router: ReactNode) => (
    <StrictMode>
      <HelmetProvider>
        <LanguageProvider>{router}</LanguageProvider>
      </HelmetProvider>
    </StrictMode>
  )

  vi.stubGlobal('document', undefined)
  let serverHtml: string
  try {
    serverHtml = renderToString(
      wrap(
        <StaticRouter location={path}>
          <Routes>{routes}</Routes>
        </StaticRouter>,
      ),
    )
  } finally {
    vi.unstubAllGlobals()
  }

  const hoisted = serverHtml.match(LD_JSON_SCRIPT) || []
  const container = document.createElement('div')
  container.innerHTML = serverHtml.replace(LD_JSON_SCRIPT, '')
  document.body.appendChild(container)
  hoisted.forEach((html) => document.head.insertAdjacentHTML('beforeend', html))

  const onRecoverableError = vi.fn()
  let root: ReturnType<typeof hydrateRoot> | undefined
  await act(async () => {
    root = hydrateRoot(
      container,
      wrap(
        <MemoryRouter initialEntries={[path]}>
          <Routes>{routes}</Routes>
        </MemoryRouter>,
      ),
      { onRecoverableError },
    )
  })

  return {
    hoistedCount: hoisted.length,
    onRecoverableError,
    unmount: async () => {
      await act(async () => {
        root?.unmount()
      })
      container.remove()
    },
  }
}

describe('Guides pages hydration', () => {
  it.each([
    ['/guides'],
    ['/guides/category/orders'],
    ['/guides/no-store-orders'],
  ])('%s 按预渲染后的 HTML hydration 不报错，且保留 <head> 中的结构化数据', async (path) => {
    const page = await hydratePrerenderedPage(path)

    expect(page.hoistedCount).toBeGreaterThan(0)
    expect(page.onRecoverableError).not.toHaveBeenCalled()
    expect(headJsonLd()).toHaveLength(page.hoistedCount)

    await page.unmount()
  })
})
