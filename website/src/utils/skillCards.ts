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
  'onlynail-entry',
  'onlynail-training',
  'onlynail-selflearn',
  'onlynail-skillgap',
  'onlynail-portfolio',
  'onlynail-interview',
  'onlynail-improve',
  'onlynail-comm',
  'onlynail-income',
  'onlynail-solo',
  'onlynail-save',
  'onlynail-brand',
  'onlynail-location',
  'onlynail-cost',
  'onlynail-decor',
  'onlynail-quote',
  'onlynail-ops',
  'onlynail-retain',
])

const NAME_TO_SKILL_CODE: Array<[string, string]> = [
  ['入行决策', 'onlynail-entry'],
  ['培训避坑', 'onlynail-training'],
  ['自学路线', 'onlynail-selflearn'],
  ['技能差距', 'onlynail-skillgap'],
  ['作品集', 'onlynail-portfolio'],
  ['面试', 'onlynail-interview'],
  ['提升计划', 'onlynail-improve'],
  ['客户沟通', 'onlynail-comm'],
  ['收入规划', 'onlynail-income'],
  ['独立评估', 'onlynail-solo'],
  ['过渡攒钱', 'onlynail-save'],
  ['个人品牌', 'onlynail-brand'],
  ['选址竞品', 'onlynail-location'],
  ['选址', 'onlynail-location'],
  ['开店成本', 'onlynail-cost'],
  ['装修陈列', 'onlynail-decor'],
  ['图片报价', 'onlynail-quote'],
  ['报价', 'onlynail-quote'],
  ['平台运营', 'onlynail-ops'],
  ['客户维护', 'onlynail-retain'],
]

export function resolveSkillCode(
  skillCode?: string | null,
  name?: string | null,
): string | null {
  const code = (skillCode || '').trim().toLowerCase()
  if (code && KNOWN_SKILL_CODES.has(code)) {
    return code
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
  const cover = `${base}/01-cover.png`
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
