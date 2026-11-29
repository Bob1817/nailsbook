import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ConfigProvider, unstableSetRender } from 'antd-mobile'
import zhCN from 'antd-mobile/es/locales/zh-CN'
import './index.css'
import App from './App.tsx'

type ContainerWithRoot = (Element | DocumentFragment) & { _reactRoot?: Root }

// Ant Design Mobile v5 兼容 React 19（修复 Toast / Dialog / Modal 等命令式 API 报 TypeError）
unstableSetRender((node, container) => {
  const target = container as ContainerWithRoot
  target._reactRoot ||= createRoot(container)
  const root = target._reactRoot
  root.render(node)
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
    root.unmount()
    delete target._reactRoot
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={zhCN}>
      <App />
    </ConfigProvider>
  </StrictMode>,
)
