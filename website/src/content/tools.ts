export type ToolKey =
  | 'self-check'
  | 'quote'
  | 'schedule'
  | 'price-list'
  | 'promo'
  | 'companion'
  | 'demo'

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
    key: 'self-check',
    to: '/tools/self-check',
    label: '30 秒起步阶段自测',
    shortLabel: '30 秒起步自测',
    desc: '选当前阶段、城市与预算，立刻拿专属避坑解读与行动路线',
    badge: '小白必测',
  },
  {
    key: 'quote',
    to: '/quote',
    label: '10 秒美甲报价单',
    shortLabel: '10 秒报价单',
    desc: '免登录在线生成微信报价凭单与高清海报',
    badge: '免费',
  },
  {
    key: 'schedule',
    to: '/tools/schedule-poster',
    label: '排期日历与放假公告',
    shortLabel: '排期与放假公告',
    desc: '点选每日约满/店休状态，一键出放假与预约公告图',
    badge: '新上线',
  },
  {
    key: 'price-list',
    to: '/tools/price-list',
    label: '店铺价目表设计器',
    shortLabel: '店铺价目表',
    desc: '免 PS 填项目价格，生成 A4/A5 可打印与朋友圈价目表',
    badge: '可打印',
  },
  {
    key: 'promo',
    to: '/tools/promo-poster',
    label: '活动与招手模海报',
    shortLabel: '活动与招手模',
    desc: '节假日特惠与招手模海报，支持朋友圈、桌牌与易拉宝',
    badge: '可打印',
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
