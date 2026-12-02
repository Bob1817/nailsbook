export type ServiceCategory =
  | 'basic_care'
  | 'color_style'
  | 'extension_reinforcement'
  | 'removal'
  | 'surcharge_home'
  | 'surcharge_night'
  | 'surcharge_holiday';

export type DefaultServiceItem = {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  price: number;
  durationMinutes: number;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

/**
 * 独立美甲师冷启动通用基础服务模板（带参考价与预计时长，便于注册后 30 秒内生成首张报价单）。
 */
export const DEFAULT_SERVICE_ITEMS: DefaultServiceItem[] = [
  {
    id: 'svc_tpl_solid',
    name: '纯色美甲',
    description: '模板参考价，可随时修改（含基础修形与护理）',
    category: 'color_style',
    price: 168,
    durationMinutes: 60,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'svc_tpl_cateye',
    name: '猫眼 / 渐变',
    description: '模板参考价，可随时修改',
    category: 'color_style',
    price: 228,
    durationMinutes: 90,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'svc_tpl_removal',
    name: '本甲卸甲',
    description: '模板参考价，可随时修改',
    category: 'removal',
    price: 30,
    durationMinutes: 20,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'svc_tpl_french',
    name: '法式 / 晕染',
    description: '模板参考价，可随时修改',
    category: 'color_style',
    price: 268,
    durationMinutes: 90,
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'svc_tpl_reinforce',
    name: '建构加固',
    description: '模板参考价，可随时修改',
    category: 'extension_reinforcement',
    price: 50,
    durationMinutes: 20,
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'svc_tpl_extension',
    name: '延长甲',
    description: '模板参考价，可随时修改',
    category: 'extension_reinforcement',
    price: 120,
    durationMinutes: 45,
    isActive: true,
    sortOrder: 6,
  },
];

export function buildDefaultServiceItems(): DefaultServiceItem[] {
  const now = new Date().toISOString();
  return DEFAULT_SERVICE_ITEMS.map((item) => ({
    ...item,
    createdAt: now,
    updatedAt: now,
  }));
}
