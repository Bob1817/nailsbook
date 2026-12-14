import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { LanguageProvider } from '../i18n/LanguageContext'
import FlagshipShowcaseSection from './FlagshipShowcaseSection'

function renderSection(onOpenScan = vi.fn()) {
  return render(
    <BrowserRouter>
      <LanguageProvider>
        <FlagshipShowcaseSection onOpenScan={onOpenScan} />
      </LanguageProvider>
    </BrowserRouter>
  )
}

describe('FlagshipShowcaseSection', () => {
  it('renders artist page preview example and triggers scan modal', async () => {
    const handleScan = vi.fn()
    renderSection(handleScan)

    expect(screen.getByText(/^演示样板间$/i)).toBeInTheDocument()
    expect(screen.getByText(/栖木美甲工作室 · Luna/i)).toBeInTheDocument()
    expect(screen.getByText(/自主上传作品、自由定价/i)).toBeInTheDocument()

    const scanButton = screen.getByRole('button', { name: /微信扫码预览效果/i })
    expect(scanButton).toBeInTheDocument()
    fireEvent.click(scanButton)
    expect(handleScan).toHaveBeenCalledWith('try')
  })

  it('falls back to jpg when showcase webp image fails to load', () => {
    renderSection()

    const img = screen.getByAltText('极光流金微波延长甲') as HTMLImageElement
    expect(img.getAttribute('src')).toBe('/images/showcase/showcase-work-20.webp')
    expect(img.dataset.fallbackSrc).toBe('/images/showcase/showcase-work-20.jpg')

    fireEvent.error(img)

    expect(img.getAttribute('src')).toBe('/images/showcase/showcase-work-20.jpg')
    expect(img.dataset.fallbackSrc).toBeUndefined()
  })
})
