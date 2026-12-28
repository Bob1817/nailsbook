import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { LanguageProvider } from './i18n/LanguageContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import HomePage from './pages/HomePage'
import WorksGalleryPage from './pages/WorksGalleryPage'
import FAQPage from './pages/FAQPage'
import ContactPage from './pages/ContactPage'
import AboutPage from './pages/AboutPage'
import ApplicationInfoPage from './pages/ApplicationInfoPage'
import ModelArtistCampaignPage from './pages/ModelArtistCampaignPage'
import DemoPage from './pages/DemoPage'
import RegisterPage from './pages/RegisterPage'
import GuidesListPage from './pages/GuidesListPage'
import GuideCategoryPage from './pages/GuideCategoryPage'
import GuideDetailPage from './pages/GuideDetailPage'
import ManualListPage from './pages/ManualListPage'
import ManualDetailPage from './pages/ManualDetailPage'
import NotFoundPage from './pages/NotFoundPage'
import AssistantPage from './pages/AssistantPage'
import AssistantClaimPage from './pages/AssistantClaimPage'
import AssistantDeliverPage from './pages/AssistantDeliverPage'
import AssistantPackageDetailPage from './pages/AssistantPackageDetailPage'
import AssistantOrdersPage from './pages/AssistantOrdersPage'
import PricingPage from './pages/PricingPage'
import FeaturesPage from './pages/FeaturesPage'
import { QuoteCalculatorPage } from './pages/quote/QuoteCalculatorPage'
import { QuoteDetailPage } from './pages/quote/QuoteDetailPage'
import CompanionToolPage from './pages/CompanionToolPage'
import SchedulePosterPage from './pages/tools/SchedulePosterPage'
import PriceListToolPage from './pages/tools/PriceListToolPage'
import PromoPosterPage from './pages/tools/PromoPosterPage'
import SelfCheckToolPage from './pages/tools/SelfCheckToolPage'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '')
      const el = document.getElementById(id)
      if (el) {
        const timer = setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth' })
        }, 50)
        return () => clearTimeout(timer)
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function AdminAssistantRedirect() {
  useEffect(() => {
    const adminOrigin = ['https:', '', 'admin.lunails.cn'].join('/')
    window.location.replace(`${adminOrigin}/admin/assistant`)
  }, [])
  return null
}

export function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/features/:module" element={<FeaturesPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/apply" element={<ModelArtistCampaignPage />} />
        <Route path="/model-artists" element={<ModelArtistCampaignPage />} />
        <Route path="/campaign" element={<ModelArtistCampaignPage />} />
        <Route path="/gallery" element={<WorksGalleryPage />} />
        <Route path="/faq" element={<FAQPage />} />
        <Route path="/manual" element={<ManualListPage />} />
        <Route path="/manual/:slug" element={<ManualDetailPage />} />
        <Route path="/guides" element={<GuidesListPage />} />
        <Route path="/guides/category/:key" element={<GuideCategoryPage />} />
        <Route path="/guides/:slug" element={<GuideDetailPage />} />
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/application-info" element={<ApplicationInfoPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/assistant/claim" element={<AssistantClaimPage />} />
        <Route path="/assistant/orders" element={<AssistantOrdersPage />} />
        <Route path="/assistant/packages/:id" element={<AssistantPackageDetailPage />} />
        <Route path="/assistant/deliver/:token" element={<AssistantDeliverPage />} />
        <Route path="/admin/assistant" element={<AdminAssistantRedirect />} />
        <Route path="/tools" element={<Navigate to="/quote" replace />} />
        <Route path="/tools/quote" element={<Navigate to="/quote" replace />} />
        <Route path="/tools/self-check" element={<SelfCheckToolPage />} />
        <Route path="/tools/schedule-poster" element={<SchedulePosterPage />} />
        <Route path="/tools/price-list" element={<PriceListToolPage />} />
        <Route path="/tools/promo-poster" element={<PromoPosterPage />} />
        <Route path="/tools/companion" element={<CompanionToolPage />} />
        <Route path="/tools/demo" element={<Navigate to="/demo" replace />} />
        <Route path="/quote" element={<QuoteCalculatorPage />} />
        <Route path="/q/:token" element={<QuoteDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}

function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

function App() {
  return (
    <LanguageProvider>
      <ErrorBoundary>
        <AppRouter />
      </ErrorBoundary>
    </LanguageProvider>
  )
}

export default App
