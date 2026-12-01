import { QUOTE_H5_URL } from './official-menu-definition';
import {
  REGISTER_URL,
  TECHNICIAN_CONSOLE_URL,
} from './official-menu.service';

/**
 * 公众号消息自动回复规则。
 *
 * 规则按数组顺序匹配，**负向意图（取消/退款/投诉）排在正向之前**，
 * 避免"取消预约"被"预约"规则抢占。
 *
 * 注意：微信关键词回复无法直接下发小程序卡片，回复文案统一引导用户点击底部菜单或网页链接。
 */

export interface KeywordRule {
  id: string;
  /** full = 与用户消息完全一致；contains = 消息中包含任一关键词即命中 */
  match: 'full' | 'contains';
  keywords: string[];
  reply: string;
}

const BOOKING_ENTRY = '点击底部菜单【立即预约】';

export const KEYWORD_RULES: KeywordRule[] = [
  {
    id: 'cancel',
    match: 'contains',
    keywords: ['取消', '退订', '不去了'],
    reply: `取消预约：进入【我的服务】→【我的预约】→ 打开预约记录 → 取消预约。
平台仅提供预约记录工具，具体取消规则请与对应美甲师直接沟通确认。需要协助请回复"人工"。`,
  },
  {
    id: 'refund',
    match: 'contains',
    keywords: ['退款', '退钱', '退费'],
    reply: `OnlyNail 是美甲师工作台工具，不做在线收款，也不触碰或抽成任何服务资金。
所有美甲服务费用均由你与美甲师线下直接结算，涉及退费请直接联系对应美甲师协商处理。`,
  },
  {
    id: 'complaint',
    match: 'contains',
    keywords: ['投诉', '不满意', '差评'],
    reply: `非常抱歉给你带来不好的体验。
请把具体情况发给我们，客服会在 24 小时内跟进核实并协助处理。`,
  },
  {
    id: 'reschedule',
    match: 'contains',
    keywords: ['改期', '改时间', '换时间', '延期'],
    reply: `改期：进入【我的服务】→【我的预约】→ 打开预约记录 → 申请改期，美甲师确认后自动更新排期。`,
  },
  {
    id: 'technician_console',
    match: 'contains',
    keywords: ['美甲师后台', '管理后台', '工作台', '后台', '创作者中心', '网页版', '电脑端'],
    reply: `💅【OnlyNail 美甲师管理后台】
点击链接直接进入网页端工作台：
👉 ${TECHNICIAN_CONSOLE_URL}

• 手机/电脑浏览器均可打开，也可以点底部菜单【美甲师专区】→【美甲师后台】进入
• 纯工具记录数据与管理客户，不碰资金、不抽成
• 还没账号？免费注册：${REGISTER_URL}`,
  },
  {
    id: 'quick_quote_tool',
    match: 'contains',
    keywords: ['快捷报价', '我要报价', '美甲师报价', '出单', '报价器', '做报价单'],
    reply: `💅【美甲师主题快捷出单】
点击链接立即打开 30 秒快捷出单工具：
👉 ${QUOTE_H5_URL}

• 免登录即开即用
• 自动调平【其他/优惠】差价
• 多款艺术视觉主题
• 支持生成网页链接或高清海报图片发给客户`,
  },
  {
    id: 'price',
    match: 'contains',
    keywords: ['价格', '报价', '多少钱', '价目', '收费', '贵'],
    reply: `OnlyNail 是纯美甲师工作台工具，不统一收款也不抽成；具体服务项目与报价由各位美甲师自行设定并线下结算。
${BOOKING_ENTRY} 可查看美甲师公示的参考价目。

美甲师如需给客户出单，请点击底部菜单【美甲师专区】→【快捷报价】。`,
  },
  {
    id: 'booking',
    match: 'contains',
    keywords: ['预约', '怎么约', '下单', '预定', 'booking'],
    reply: `${BOOKING_ENTRY}，选择你的专属美甲师与服务后可查看可约时段并提交预约记录，具体费用由你与美甲师线下结算。`,
  },
  {
    id: 'deposit',
    match: 'contains',
    keywords: ['定金', '订金', '押金'],
    reply: `OnlyNail 不做在线支付也不经手任何交易资金。
是否需要定金及结算方式均由美甲师与客户线下自行约定，系统仅做预约与数据记录。`,
  },
  {
    id: 'address',
    match: 'contains',
    keywords: ['地址', '门店', '位置', '在哪', '导航', '怎么去', '停车'],
    reply: `可在小程序内进入对应美甲师主页查看其工作室地址、到店指引或上门服务范围。`,
  },
  {
    id: 'home_service',
    match: 'contains',
    keywords: ['上门', '到家', '家里做'],
    reply: `是否支持上门服务以及上门范围、交通说明由每位美甲师自行设置，可在美甲师主页或预约页查看。`,
  },
  {
    id: 'opening_hours',
    match: 'contains',
    keywords: ['营业时间', '几点', '什么时候', '休息'],
    reply: `平台工具客服在线时间 10:00–21:00；美甲师个人接单时段请直接在小程序排期日历中查看。`,
  },
  {
    id: 'human_service',
    match: 'contains',
    keywords: ['人工', '客服', '在线吗', '在吗', '你好', 'hi', 'hello'],
    reply: `你好，人工客服在线时间 10:00–21:00。
你可以直接在对话框描述问题，客服看到会立即回复；回复"后台"可获取美甲师管理后台入口。`,
  },
  {
    id: 'phone',
    match: 'contains',
    keywords: ['电话', '手机号', '联系方式', '微信'],
    reply: `客服联系方式：请在【我的服务】→【联系客服】留言，或直接在公众号对话框发送消息，我们会尽快回复。`,
  },
  {
    id: 'invoice',
    match: 'contains',
    keywords: ['发票', '开票', '报销'],
    reply: `OnlyNail 不经手美甲服务交易资金，美甲服务消费发票请直接联系对应美甲师咨询开具。`,
  },
  {
    id: 'promotion',
    match: 'contains',
    keywords: ['优惠', '活动', '折扣', '便宜', '券', '代金券'],
    reply: `美甲师专属活动与优惠信息会在美甲师个人主页及小程序中展示，平台本身不经手任何交易资金。`,
  },
  {
    id: 'member',
    match: 'contains',
    keywords: ['会员', '充值', '储值'],
    reply: `OnlyNail 是纯美甲师工作台工具，不做资金储值或在线收款，仅提供客户档案、预约与经营数据记录功能。`,
  },
  {
    id: 'works',
    match: 'contains',
    keywords: ['作品', '案例', '款式', '样式', '效果图'],
    reply: `作品精选请点【美甲师专区】→【作品精选】，看到喜欢的款式可直接联系对应美甲师预约同款。`,
  },
  {
    id: 'artist',
    match: 'contains',
    keywords: ['美甲师', '技师', '师傅', '谁做'],
    reply: `OnlyNail 是面向独立美甲师的工作台工具。
• 客户可在【我的服务】→【我的美甲师】查看已关联的美甲师主页
• 美甲师可点击【美甲师专区】→【美甲师后台】管理客户、作品与排期：${TECHNICIAN_CONSOLE_URL}`,
  },
  {
    id: 'durability',
    match: 'contains',
    keywords: ['保持', '掉色', '脱落', '会不会掉'],
    reply: `常规甲油胶一般可保持 3–4 周，具体售后与补修政策请直接联系为你服务的美甲师确认。`,
  },
  {
    id: 'allergy',
    match: 'contains',
    keywords: ['过敏', '敏感', '皮肤'],
    reply: `如你有过敏史或皮肤敏感，请在预约备注中说明或提前告知你的美甲师，美甲师会在客户档案中为你记录避忌事项。`,
  },
  {
    id: 'recruit',
    match: 'contains',
    keywords: ['招募', '招聘', '入驻', '我想做美甲师', '注册'],
    reply: `欢迎使用 OnlyNail 美甲师工作台（纯工具，不碰资金、不抽成，免费注册即用）：
• 免费注册：${REGISTER_URL}
• 美甲师后台：${TECHNICIAN_CONSOLE_URL}
也可直接点击底部菜单【美甲师专区】→【美甲师后台】进入。`,
  },
  {
    id: 'cooperation',
    match: 'contains',
    keywords: ['加盟', '合作', '渠道', '代理', '商务'],
    reply: `商务合作请回复"合作 + 你的城市 + 联系方式"，我们会在 1–2 个工作日内联系你。`,
  },
  {
    id: 'feedback',
    match: 'contains',
    keywords: ['建议', '反馈', '意见'],
    reply: `感谢你的反馈。可直接回复内容，或在小程序【意见反馈】提交，我们会逐条查看并跟进。`,
  },
  {
    id: 'faq',
    match: 'contains',
    keywords: ['常见问题', 'faq', '帮助'],
    reply: `常见问题：美甲师后台 → 回复"后台"；快捷报价 → 回复"快捷报价"；预约/改期/取消 → 回复对应关键词；联系客服 → 回复"人工"。`,
  },
  {
    id: 'thanks',
    match: 'full',
    keywords: ['谢谢', '感谢', '好的', '哦', '嗯'],
    reply: `不客气，有需要随时找我们。`,
  },
];

export const DEFAULT_WELCOME_REPLY = `欢迎来到 OnlyNail（NailBook）美甲师工作台。

平台仅提供纯工具服务（客户档案、预约排期、作品展示、经营数据记录），不做交易收款、不抽成、不碰资金。

常用入口：
1. 美甲师管理后台：${TECHNICIAN_CONSOLE_URL}（或点底部【美甲师专区】→【美甲师后台】）
2. 30秒快捷报价单：${QUOTE_H5_URL}
3. 客户预约与进度：点底部【立即预约】或【我的服务】

回复"后台"获取工作台入口，回复"人工"联系客服（10:00–21:00）。`;

export const DEFAULT_FALLBACK_REPLY = `收到，暂时没能自动回答你的问题。
你可以回复：后台 / 快捷报价 / 预约 / 改期 / 取消 / 人工
或点击底部菜单【我的服务】→【联系客服】，人工在线 10:00–21:00。`;

/**
 * 匹配关键词规则。负向规则已在数组前部，直接按序返回首个命中项。
 */
export function matchKeywordRule(content: string): KeywordRule | null {
  const text = content.trim().toLowerCase();
  if (!text) {
    return null;
  }
  for (const rule of KEYWORD_RULES) {
    for (const keyword of rule.keywords) {
      const target = keyword.toLowerCase();
      if (rule.match === 'full' ? text === target : text.includes(target)) {
        return rule;
      }
    }
  }
  return null;
}
