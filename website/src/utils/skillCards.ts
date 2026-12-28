export interface SkillCardSet {
  code: string
  cover: string
  features: string
  usage: string
  items: Array<{
    key: 'cover' | 'value' | 'stages' | 'steps' | 'tools'
    label: string
    src: string
  }>
}

type CanonicalSkuKey = 'bundle' | 'stage1' | 'stage2' | 'stage3'

const SKU_COVER_MAP: Record<CanonicalSkuKey, string> = {
  bundle: '/images/sku-v4.1/01-bundle-3in1.webp',
  stage1: '/images/sku-v4.1/02-stage1-start.webp',
  stage2: '/images/sku-v4.1/03-stage2-upgrade.webp',
  stage3: '/images/sku-v4.1/04-stage3-studio.webp',
}

const CODE_TO_SKU: Record<string, CanonicalSkuKey> = {
  // v4.1 canonical 3+1 codes
  'onlynail-master': 'bundle',
  'onlynail-bundle': 'bundle',
  'onlynail-stage1': 'stage1',
  'onlynail-stage2': 'stage2',
  'onlynail-stage3': 'stage3',
  // v3.2 & legacy code fallbacks (map cleanly to 3+1 covers, never broken paths)
  'onlynail-start': 'stage1',
  'onlynail-entry': 'stage1',
  'onlynail-training': 'stage1',
  'onlynail-selflearn': 'stage1',
  'onlynail-styles': 'stage1',
  'onlynail-career': 'stage2',
  'onlynail-pricing': 'stage2',
  'onlynail-service': 'stage2',
  'onlynail-growth': 'stage2',
  'onlynail-skillgap': 'stage2',
  'onlynail-portfolio': 'stage2',
  'onlynail-interview': 'stage2',
  'onlynail-improve': 'stage2',
  'onlynail-quote': 'stage2',
  'onlynail-income': 'stage2',
  'onlynail-comm': 'stage2',
  'onlynail-brand': 'stage2',
  'onlynail-ops': 'stage2',
  'onlynail-studio': 'stage3',
  'onlynail-solo-plan': 'stage3',
  'onlynail-clients': 'stage3',
  'onlynail-solo': 'stage3',
  'onlynail-save': 'stage3',
  'onlynail-location': 'stage3',
  'onlynail-cost': 'stage3',
  'onlynail-decor': 'stage3',
  'onlynail-retain': 'stage3',
}

const NAME_TO_SKU: Array<[string, CanonicalSkuKey]> = [
  ['三合一', 'bundle'],
  ['全周期', 'bundle'],
  ['全能', 'bundle'],
  ['全家桶', 'bundle'],
  ['9合1', 'bundle'],
  ['入门', 'stage1'],
  ['避坑', 'stage1'],
  ['自学', 'stage1'],
  ['选款', 'stage1'],
  ['配胶', 'stage1'],
  ['接单', 'stage2'],
  ['提升', 'stage2'],
  ['成长', 'stage2'],
  ['进阶', 'stage2'],
  ['求职', 'stage2'],
  ['定价', 'stage2'],
  ['报价', 'stage2'],
  ['沟通', 'stage2'],
  ['获客', 'stage2'],
  ['开店', 'stage3'],
  ['经营', 'stage3'],
  ['选址', 'stage3'],
  ['独立', 'stage3'],
  ['老客', 'stage3'],
  ['复购', 'stage3'],
]

export function resolveSkillCode(
  skillCode?: string | null,
  name?: string | null,
): CanonicalSkuKey | null {
  const code = (skillCode || '').trim().toLowerCase()
  if (code && CODE_TO_SKU[code]) {
    return CODE_TO_SKU[code]
  }

  const normalizedName = (name || '').trim()
  if (!normalizedName) return null

  for (const [keyword, skuKey] of NAME_TO_SKU) {
    if (normalizedName.includes(keyword)) {
      return skuKey
    }
  }
  return null
}

export function getSkillCardSet(
  skillCode?: string | null,
  name?: string | null,
): SkillCardSet | null {
  const skuKey = resolveSkillCode(skillCode, name)
  if (!skuKey) return null
  const cover = SKU_COVER_MAP[skuKey]
  const value = '/images/sku-v4.1/detail-01-value.webp'
  const stages = '/images/sku-v4.1/detail-02-stages.webp'
  const steps = '/images/sku-v4.1/detail-03-steps.webp'
  const tools = '/images/sku-v4.1/detail-04-tools.webp'
  return {
    code: skuKey,
    cover,
    features: value,
    usage: steps,
    items: [
      { key: 'cover', label: '商品主图', src: cover },
      { key: 'value', label: '价值总账', src: value },
      { key: 'stages', label: '对号入座', src: stages },
      { key: 'steps', label: '3 步上手', src: steps },
      { key: 'tools', label: '免费工具', src: tools },
    ],
  }
}
