export interface SkillCardSet {
  code: string
  cover: string
  features: string
  usage: string
  items: Array<{
    key: 'cover' | 'features' | 'usage'
    label: string
    src: string
  }>
}

const KNOWN_SKILL_CODES = new Set([
  // v3.2 · 1 flagship 9-in-1 router + 9 business-scenario skills
  'onlynail-master',
  'onlynail-start',
  'onlynail-career',
  'onlynail-pricing',
  'onlynail-solo-plan',
  'onlynail-studio',
  'onlynail-growth',
  'onlynail-service',
  'onlynail-clients',
  'onlynail-styles',
])

const LEGACY_TO_V3_CODE: Record<string, string> = {
  'onlynail-entry': 'onlynail-start',
  'onlynail-training': 'onlynail-start',
  'onlynail-selflearn': 'onlynail-start',
  'onlynail-skillgap': 'onlynail-career',
  'onlynail-portfolio': 'onlynail-career',
  'onlynail-interview': 'onlynail-career',
  'onlynail-improve': 'onlynail-career',
  'onlynail-quote': 'onlynail-pricing',
  'onlynail-income': 'onlynail-pricing',
  'onlynail-solo': 'onlynail-solo-plan',
  'onlynail-save': 'onlynail-solo-plan',
  'onlynail-location': 'onlynail-studio',
  'onlynail-cost': 'onlynail-studio',
  'onlynail-decor': 'onlynail-studio',
  'onlynail-brand': 'onlynail-growth',
  'onlynail-ops': 'onlynail-growth',
  'onlynail-comm': 'onlynail-service',
  'onlynail-retain': 'onlynail-clients',
}

const NAME_TO_SKILL_CODE: Array<[string, string]> = [
  ['全能管家', 'onlynail-master'],
  ['全家桶', 'onlynail-master'],
  ['9合1', 'onlynail-master'],
  ['入门与自学', 'onlynail-start'],
  ['入行决策', 'onlynail-start'],
  ['培训避坑', 'onlynail-start'],
  ['自学路线', 'onlynail-start'],
  ['进阶与求职', 'onlynail-career'],
  ['技能差距', 'onlynail-career'],
  ['作品集', 'onlynail-career'],
  ['面试', 'onlynail-career'],
  ['提升计划', 'onlynail-career'],
  ['定价与报价', 'onlynail-pricing'],
  ['图片报价', 'onlynail-pricing'],
  ['报价', 'onlynail-pricing'],
  ['收入规划', 'onlynail-pricing'],
  ['独立与过渡', 'onlynail-solo-plan'],
  ['独立评估', 'onlynail-solo-plan'],
  ['过渡攒钱', 'onlynail-solo-plan'],
  ['开店与选址', 'onlynail-studio'],
  ['选址竞品', 'onlynail-studio'],
  ['选址', 'onlynail-studio'],
  ['开店成本', 'onlynail-studio'],
  ['装修陈列', 'onlynail-studio'],
  ['获客与运营', 'onlynail-growth'],
  ['个人品牌', 'onlynail-growth'],
  ['平台运营', 'onlynail-growth'],
  ['沟通与服务', 'onlynail-service'],
  ['客户沟通', 'onlynail-service'],
  ['老客与复购', 'onlynail-clients'],
  ['客户维护', 'onlynail-clients'],
  ['选款与配胶', 'onlynail-styles'],
  ['配胶', 'onlynail-styles'],
  ['选款', 'onlynail-styles'],
]

export function resolveSkillCode(
  skillCode?: string | null,
  name?: string | null,
): string | null {
  const code = (skillCode || '').trim().toLowerCase()
  if (code && KNOWN_SKILL_CODES.has(code)) {
    return code
  }
  if (code && LEGACY_TO_V3_CODE[code]) {
    return LEGACY_TO_V3_CODE[code]
  }

  const normalizedName = (name || '').trim()
  if (!normalizedName) return null

  for (const [keyword, mappedCode] of NAME_TO_SKILL_CODE) {
    if (normalizedName.includes(keyword)) {
      return mappedCode
    }
  }
  return null
}

export function getSkillCardSet(
  skillCode?: string | null,
  name?: string | null,
): SkillCardSet | null {
  const code = resolveSkillCode(skillCode, name)
  if (!code) return null
  const base = `/images/skill-cards/${code}`
  const cover =
    code === 'onlynail-master'
      ? '/images/persona-v4.1/01-cover-full-bundle.jpg'
      : `${base}/01-cover.png`
  const features = `${base}/02-features.png`
  const usage = `${base}/03-usage.png`
  return {
    code,
    cover,
    features,
    usage,
    items: [
      { key: 'cover', label: '主图', src: cover },
      { key: 'features', label: '内容说明', src: features },
      { key: 'usage', label: '使用说明', src: usage },
    ],
  }
}
