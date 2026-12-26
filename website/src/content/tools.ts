export type ToolKey = 'quote' | 'companion' | 'demo'

export interface FreeToolItem {
  key: ToolKey
  to: string
  label: string
  shortLabel: string
  desc: string
  badge?: string
}

/**
 * 免费工具统一注册表：
 * 顶部导航栏「免费工具」下拉菜单与工具页内顶部切换条共用此数据源，
 * 后续新增免费工具只需在此数组追加一项即可全站同步。
 */
export const TOOLS_REGISTRY: FreeToolItem[] = [
  {
    key: 'quote',
    to: '/quote',
    label: '10 秒美甲报价单',
    shortLabel: '10 秒报价单',
    desc: '免登录在线生成微信报价凭单与高清海报',
    badge: '免费',
  },
  {
    key: 'companion',
    to: '/tools/companion',
    label: '算账与 4 行档案卡',
    shortLabel: '算账与档案卡',
    desc: '测时薪与开店红线，一键复制个人档案贴给豆包',
    badge: 'AI 伴侣',
  },
  {
    key: 'demo',
    to: '/demo',
    label: '小程序在线演示',
    shortLabel: '小程序演示',
    desc: '无需扫码直接体验双端联动接单全流程',
  },
]

export const TOOLS_MATCH_PREFIXES = ['/tools', '/quote', '/demo']
