import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { LanguageProvider } from '../i18n/LanguageContext'
import HomePage from './HomePage'

function renderHome() {
  return render(
    <HelmetProvider>
      <LanguageProvider>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </LanguageProvider>
    </HelmetProvider>,
  )
}

describe('HomePage (multi-page pure beginner companion funnel)', () => {
  it('answers who/what/why in hero, uses real multi-page routes, and switches stages', async () => {
    const user = userEvent.setup()
    renderHome()

    expect(
      screen.getByRole('heading', { level: 1, name: /24 小时陪你成长的专业助理/ }),
    ).toBeInTheDocument()

    // Primary CTAs go to real independent pages (zero #hash jumps)
    expect(screen.getAllByRole('link', { name: /先做 30 秒起步自测/ })[0]).toHaveAttribute(
      'href',
      '/tools/self-check',
    )
    expect(screen.getByRole('link', { name: /免费做 10 秒报价单/ })).toHaveAttribute(
      'href',
      '/quote',
    )

    // Switch stage tabs
    await user.click(screen.getByRole('tab', { name: '练手接单' }))
    expect(screen.getByRole('link', { name: /免费做一张 10 秒报价单/ })).toHaveAttribute(
      'href',
      '/quote',
    )

    await user.click(screen.getByRole('tab', { name: '独立开店' }))
    expect(screen.getByRole('link', { name: /免费做排期与放假公告/ })).toHaveAttribute(
      'href',
      '/tools/schedule-poster',
    )
  })

  it('highlights the two assistant pillars, 6 free tools, and early-bird permanent membership', () => {
    renderHome()

    // Two assistant pillars
    expect(
      screen.getByRole('heading', { name: /懂美甲行业门道，对每条输出严格把关/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /记住你的成长轨迹，24 小时越用越懂你/ }),
    ).toBeInTheDocument()

    // 6 free tools
    expect(screen.getByRole('heading', { name: '30 秒起步阶段自测' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '10 秒美甲报价单' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '排期日历与放假公告' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '店铺价目表设计器' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '活动与招手模海报' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '时薪与房租红线体检' })).toBeInTheDocument()

    // Two-track SKU pricing & risk reversal
    expect(screen.getByRole('heading', { name: '小程序进阶版' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /技能 \/ 资料版/ })).toBeInTheDocument()
    expect(screen.getByText('付款后即刻自动发货')).toBeInTheDocument()
  })
})
