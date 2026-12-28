import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createQuickQuote } from '../../services/api';
import { Meta } from '../../components/Meta';
import ToolsLayout from '../../components/ToolsLayout';
import { PosterModal } from './components/PosterModal';
import type { QuoteDraft } from './quoteTypes';
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Share2,
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Heart,
  ShieldCheck,
} from 'lucide-react';

interface QuickItem {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  enabled: boolean;
}

const DEFAULT_ITEMS: QuickItem[] = [
  { id: '1', name: '基础纯色美甲', price: 180, durationMinutes: 60, enabled: true },
  { id: '2', name: '深度卸甲清洁', price: 60, durationMinutes: 30, enabled: false },
  { id: '3', name: '建构加固找平', price: 80, durationMinutes: 20, enabled: false },
  { id: '4', name: '日式晕染手绘款', price: 280, durationMinutes: 90, enabled: false },
];

const THEMES = [
  {
    code: 'minimal-white',
    name: '极简黑白画廊',
    desc: '冷调克制 现代艺术',
    bg: '#FFFFFF',
    accent: '#1D1D1F',
    symbol: '✦',
  },
  {
    code: 'morandi',
    name: '法式莫兰迪',
    desc: '低饱和度 静谧沙龙',
    bg: '#ECECEF',
    accent: '#48484D',
    symbol: '❖',
  },
  {
    code: 'cherry-blossom',
    name: '日系柔粉奶油',
    desc: '温润裸粉 治愈手作',
    bg: '#FAECEE',
    accent: '#B42332',
    symbol: '✿',
  },
  {
    code: 'vintage-emerald',
    name: '复古墨绿金奢',
    desc: '典雅墨绿 尊享私定',
    bg: '#EAF4EE',
    accent: '#287A4B',
    symbol: '⚜',
  },
];

const SCENARIO_PRESETS = [
  {
    name: '纯色建构款',
    items: [
      { name: '本甲单色美甲', price: 168, durationMinutes: 60 },
      { name: '建构平整找平', price: 60, durationMinutes: 20 },
    ],
  },
  {
    name: '日系冰透猫眼',
    items: [
      { name: '冰透裸色打底', price: 168, durationMinutes: 50 },
      { name: '宽光晶石猫眼', price: 60, durationMinutes: 20 },
      { name: '深层指皮修护', price: 50, durationMinutes: 20 },
    ],
  },
  {
    name: '法式气质延长',
    items: [
      { name: '高定甲片延长', price: 228, durationMinutes: 80 },
      { name: '极细手工法式', price: 80, durationMinutes: 30 },
    ],
  },
  {
    name: '重工手绘排钻',
    items: [
      { name: '纸托光疗延长', price: 288, durationMinutes: 90 },
      { name: '手绘晕染款式', price: 120, durationMinutes: 40 },
      { name: '异形轻奢排钻', price: 80, durationMinutes: 20 },
    ],
  },
];

export const QuoteCalculatorPage: React.FC = () => {
  const navigate = useNavigate();

  // 1. 服务明细（单次配置，不持久化专属库）
  const [items, setItems] = useState<QuickItem[]>(DEFAULT_ITEMS);

  // 2. 最终报价输入
  const [customFinalPrice, setCustomFinalPrice] = useState<string>('');
  const [adjustmentNote, setAdjustmentNote] = useState<string>('');

  // 3. 美甲师信息与情绪价值定制（选填）
  const [techName, setTechName] = useState<string>('');
  const [techPhone, setTechPhone] = useState<string>('');
  const [shopName, setShopName] = useState<string>('');
  const [moodMotto, setMoodMotto] = useState<string>('每一副指甲，都是指尖绽放的微型艺术。');

  // 4. 主题代码
  const [selectedTheme, setSelectedTheme] = useState<string>('minimal-white');

  // 状态
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [isPosterOpen, setIsPosterOpen] = useState(false);
  const [resultModal, setResultModal] = useState<{
    token: string;
    quoteNo: string;
    finalPriceFen: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedScriptKey, setCopiedScriptKey] = useState<string | null>(null);
  const [materialCost, setMaterialCost] = useState<number>(20);

  const goStep = (next: 1 | 2 | 3) => {
    setStep(next);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // 计算组合原价
  const enabledItems = items.filter((i) => i.enabled);
  const sumPrice = enabledItems.reduce((acc, cur) => acc + (Number(cur.price) || 0), 0);
  const totalDuration = enabledItems.reduce(
    (acc, cur) => acc + (Number(cur.durationMinutes) || 0),
    0,
  );

  // 最终报价
  const finalPrice = customFinalPrice !== '' ? Number(customFinalPrice) : sumPrice;

  // 实时真实时薪体检（扣完耗材后的净时薪）
  const safeHours = Math.max(0.25, totalDuration / 60);
  const netProfit = Math.max(0, finalPrice - materialCost);
  const hourlyRate = Number((netProfit / safeHours).toFixed(1));
  const targetPrice35 = Math.ceil(35 * safeHours + materialCost);
  const hourlyStatus: 'ok' | 'warn' | 'danger' =
    hourlyRate < 20 ? 'danger' : hourlyRate < 35 ? 'warn' : 'ok';

  // 动态生成 3 档可直接复制发给客人的微信话术
  const itemSummaryText = enabledItems.map((i) => `${i.name}¥${i.price}`).join(' + ');
  const wechatScripts = [
    {
      key: 'warm',
      label: '温柔亲和版',
      text: `宝子好呀～帮你按明细算好啦：${itemSummaryText}，预计需要 ${totalDuration} 分钟左右，合计 ¥${finalPrice.toFixed(0)}（含基础修型和 7 天内非人为掉钻/起翘免费修补）。具体以到店看本甲状态为准，你看这个安排合适吗？`,
    },
    {
      key: 'pro',
      label: '专业明细版',
      text: `您好，本次美甲明细如下：${itemSummaryText}，总计 ¥${finalPrice.toFixed(0)}，预估时长约 ${totalDuration} 分钟。我们坚持一客一消毒和精细建构，提前发您确认，没问题我就帮您预留档期～`,
    },
    {
      key: 'firm',
      label: '守价防砍版',
      text: `亲，这款做下来要 ${totalDuration} 分钟左右，光细节打磨和材料就很花功夫，明细是 ${itemSummaryText}，总共 ¥${finalPrice.toFixed(0)} 已经是透明一口价啦～如果预算想控制在低一点，我可以帮你减掉部分钻饰或简化款式哦。`,
    },
  ];

  const handleCopyScript = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedScriptKey(key);
    setTimeout(() => {
      setCopiedScriptKey((cur) => (cur === key ? null : cur));
    }, 2000);
  };

  // 自动调平逻辑
  let adjustmentType: 'NONE' | 'OTHER' | 'DISCOUNT' = 'NONE';
  let adjustmentVal = 0;
  if (finalPrice > sumPrice) {
    adjustmentType = 'OTHER';
    adjustmentVal = finalPrice - sumPrice;
  } else if (finalPrice < sumPrice) {
    adjustmentType = 'DISCOUNT';
    adjustmentVal = sumPrice - finalPrice;
  }

  // 当前所选主题的高定设计参数映射 (深度贯穿凭单底色、边框、顶栏缎带、字体与价格色彩)
  const themeDetails = {
    'minimal-white': {
      pageBg: 'bg-[#F5F5F7]',
      cardBg: 'bg-white',
      cardBorder: 'border-2 border-[#1D1D1F]',
      cardShadow: 'shadow-md',
      watermarkText: 'GALLERY RECEIPT',
      watermarkColor: 'text-[#F5F5F7]',
      topRibbonBg: 'bg-[#1D1D1F]',
      topRibbonText: 'text-white',
      topRibbonTitle: '✦ ATELIER MINIMALIST · 极简黑白画廊',
      headerTitleColor: 'text-[#1D1D1F]',
      headerSubtitleColor: 'text-[#6E6E73]',
      badgeBg: 'bg-[#1D1D1F]',
      badgeText: 'text-white',
      badgeBorder: 'border border-[#1D1D1F]',
      accentColor: '#1D1D1F',
      sealBg: 'bg-[#1D1D1F]',
      sealText: 'text-white',
      sealBorder: 'border border-[#1D1D1F]',
      sealSymbol: '✦',
      themeName: '极简黑白画廊',
      mottoTag: '现代先锋艺术',
      mottoBoxBg: 'bg-[#F5F5F7]',
      mottoBoxBorder: 'border-[#E5E5EA]',
      mottoTextColor: 'text-[#48484D]',
      mottoHeartColor: 'text-[#1D1D1F]',
      itemTitleColor: 'text-[#1D1D1F]',
      itemPriceColor: 'text-[#1D1D1F]',
      itemDurationColor: 'text-[#8A8A8F]',
      itemDividerColor: 'border-[#F5F5F7]',
      summaryLineColor: 'border-[#E5E5EA]',
      summaryLabelColor: 'text-[#6E6E73]',
      finalPriceColor: 'text-[#1D1D1F]',
      guaranteeBg: 'bg-[#F5F5F7]',
      guaranteeBorder: 'border-[#E5E5EA]',
      guaranteeTextColor: 'text-[#6E6E73]',
      guaranteeTitleColor: 'text-[#1D1D1F]',
      ticketHoleBg: 'bg-[#F5F5F7]',
      ticketHoleBorder: 'border-[#E5E5EA]',
      ticketDashColor: 'border-[#E5E5EA]',
    },
    morandi: {
      pageBg: 'bg-[#ECECEF]',
      cardBg: 'bg-[#FFFFFF]',
      cardBorder: 'border-2 border-[#8A8A8F]',
      cardShadow: 'shadow-md',
      watermarkText: 'SALON DE BEAUTÉ',
      watermarkColor: 'text-[#ECECEF]',
      topRibbonBg: 'bg-[#48484D]',
      topRibbonText: 'text-white',
      topRibbonTitle: '❖ SALON PRIVÉ · 法式艺术莫兰迪',
      headerTitleColor: 'text-[#1D1D1F]',
      headerSubtitleColor: 'text-[#6E6E73]',
      badgeBg: 'bg-[#ECECEF]',
      badgeText: 'text-[#48484D]',
      badgeBorder: 'border border-[#8A8A8F]',
      accentColor: '#48484D',
      sealBg: 'bg-[#48484D]',
      sealText: 'text-white',
      sealBorder: 'border border-[#48484D]',
      sealSymbol: '❖',
      themeName: '法式艺术莫兰迪',
      mottoTag: '法式静谧沙龙',
      mottoBoxBg: 'bg-[#ECECEF]',
      mottoBoxBorder: 'border-[#8A8A8F]/40',
      mottoTextColor: 'text-[#48484D]',
      mottoHeartColor: 'text-[#48484D]',
      itemTitleColor: 'text-[#1D1D1F]',
      itemPriceColor: 'text-[#48484D]',
      itemDurationColor: 'text-[#8A8A8F]',
      itemDividerColor: 'border-[#ECECEF]',
      summaryLineColor: 'border-[#8A8A8F]/30',
      summaryLabelColor: 'text-[#6E6E73]',
      finalPriceColor: 'text-[#1D1D1F]',
      guaranteeBg: 'bg-[#ECECEF]',
      guaranteeBorder: 'border-[#8A8A8F]/30',
      guaranteeTextColor: 'text-[#6E6E73]',
      guaranteeTitleColor: 'text-[#48484D]',
      ticketHoleBg: 'bg-[#ECECEF]',
      ticketHoleBorder: 'border-[#8A8A8F]',
      ticketDashColor: 'border-[#8A8A8F]/40',
    },
    'cherry-blossom': {
      pageBg: 'bg-[#FAECEE]',
      cardBg: 'bg-white',
      cardBorder: 'border-2 border-[#B42332]',
      cardShadow: 'shadow-lg shadow-[#FAECEE]',
      watermarkText: 'SAKURA BLOOM',
      watermarkColor: 'text-[#FAECEE]',
      topRibbonBg: 'bg-[#FAECEE]',
      topRibbonText: 'text-[#B42332]',
      topRibbonTitle: '✿ ATELIER JAPONAIS · 日系柔粉奶油',
      headerTitleColor: 'text-[#1D1D1F]',
      headerSubtitleColor: 'text-[#6E6E73]',
      badgeBg: 'bg-[#FAECEE]',
      badgeText: 'text-[#B42332]',
      badgeBorder: 'border border-[#B42332]/40',
      accentColor: '#B42332',
      sealBg: 'bg-[#FAECEE]',
      sealText: 'text-[#B42332]',
      sealBorder: 'border-2 border-[#B42332]',
      sealSymbol: '✿',
      themeName: '日系柔粉奶油',
      mottoTag: '日系治愈手作',
      mottoBoxBg: 'bg-[#FAECEE]',
      mottoBoxBorder: 'border-[#B42332]/30',
      mottoTextColor: 'text-[#B42332]',
      mottoHeartColor: 'text-[#B42332]',
      itemTitleColor: 'text-[#1D1D1F]',
      itemPriceColor: 'text-[#B42332]',
      itemDurationColor: 'text-[#8A8A8F]',
      itemDividerColor: 'border-[#FAECEE]',
      summaryLineColor: 'border-[#B42332]/25',
      summaryLabelColor: 'text-[#6E6E73]',
      finalPriceColor: 'text-[#B42332]',
      guaranteeBg: 'bg-[#FAECEE]',
      guaranteeBorder: 'border-[#B42332]/20',
      guaranteeTextColor: 'text-[#6E6E73]',
      guaranteeTitleColor: 'text-[#B42332]',
      ticketHoleBg: 'bg-[#FAECEE]',
      ticketHoleBorder: 'border-[#B42332]/30',
      ticketDashColor: 'border-[#B42332]/30',
    },
    'vintage-emerald': {
      pageBg: 'bg-[#EAF4EE]',
      cardBg: 'bg-[#1D1D1F]',
      cardBorder: 'border-2 border-[#D4A017]',
      cardShadow: 'shadow-xl shadow-black/40',
      watermarkText: 'HAUTE JOAILLERIE',
      watermarkColor: 'text-[#343438]',
      topRibbonBg: 'bg-[#287A4B]',
      topRibbonText: 'text-[#F4C95D]',
      topRibbonTitle: '⚜ HAUTE COUTURE · 复古墨绿金奢',
      headerTitleColor: 'text-white',
      headerSubtitleColor: 'text-[#8A8A8F]',
      badgeBg: 'bg-[#287A4B]',
      badgeText: 'text-[#F4C95D]',
      badgeBorder: 'border border-[#D4A017]',
      accentColor: '#D4A017',
      sealBg: 'bg-[#287A4B]',
      sealText: 'text-[#F4C95D]',
      sealBorder: 'border-2 border-[#D4A017]',
      sealSymbol: '⚜',
      themeName: '复古墨绿金奢',
      mottoTag: '尊享私定高定',
      mottoBoxBg: 'bg-[#343438]',
      mottoBoxBorder: 'border-[#D4A017]/40',
      mottoTextColor: 'text-[#F4C95D]',
      mottoHeartColor: 'text-[#D4A017]',
      itemTitleColor: 'text-white',
      itemPriceColor: 'text-[#F4C95D]',
      itemDurationColor: 'text-[#8A8A8F]',
      itemDividerColor: 'border-[#343438]',
      summaryLineColor: 'border-[#D4A017]/40',
      summaryLabelColor: 'text-[#8A8A8F]',
      finalPriceColor: 'text-[#F4C95D]',
      guaranteeBg: 'bg-[#343438]',
      guaranteeBorder: 'border-[#287A4B]',
      guaranteeTextColor: 'text-[#EAF4EE]',
      guaranteeTitleColor: 'text-[#F4C95D]',
      ticketHoleBg: 'bg-[#EAF4EE]',
      ticketHoleBorder: 'border-[#D4A017]',
      ticketDashColor: 'border-[#D4A017]/40',
    },
  }[selectedTheme] || {
    pageBg: 'bg-[#F5F5F7]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E5E5EA]',
    cardShadow: 'shadow-xs',
    watermarkText: 'RECEIPT',
    watermarkColor: 'text-[#F5F5F7]',
    topRibbonBg: 'bg-[#1D1D1F]',
    topRibbonText: 'text-white',
    topRibbonTitle: '✦ 经典定制单据',
    headerTitleColor: 'text-[#1D1D1F]',
    headerSubtitleColor: 'text-[#6E6E73]',
    badgeBg: 'bg-[#1D1D1F]',
    badgeText: 'text-white',
    badgeBorder: 'border border-[#1D1D1F]',
    accentColor: '#1D1D1F',
    sealBg: 'bg-[#1D1D1F]',
    sealText: 'text-white',
    sealBorder: 'border border-[#1D1D1F]',
    sealSymbol: '✦',
    themeName: '经典定制单据',
    mottoTag: '专业美甲沙龙',
    mottoBoxBg: 'bg-[#F5F5F7]',
    mottoBoxBorder: 'border-[#E5E5EA]',
    mottoTextColor: 'text-[#48484D]',
    mottoHeartColor: 'text-[#1D1D1F]',
    itemTitleColor: 'text-[#1D1D1F]',
    itemPriceColor: 'text-[#1D1D1F]',
    itemDurationColor: 'text-[#8A8A8F]',
    itemDividerColor: 'border-[#F5F5F7]',
    summaryLineColor: 'border-[#E5E5EA]',
    summaryLabelColor: 'text-[#6E6E73]',
    finalPriceColor: 'text-[#1D1D1F]',
    guaranteeBg: 'bg-[#F5F5F7]',
    guaranteeBorder: 'border-[#E5E5EA]',
    guaranteeTextColor: 'text-[#6E6E73]',
    guaranteeTitleColor: 'text-[#1D1D1F]',
    ticketHoleBg: 'bg-[#F5F5F7]',
    ticketHoleBorder: 'border-[#E5E5EA]',
    ticketDashColor: 'border-[#E5E5EA]',
  };

  // 切换服务启用
  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item)),
    );
  };

  const updateItemName = (id: string, name: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name } : item)),
    );
  };

  const updateItemPrice = (id: string, price: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, price } : item)),
    );
  };

  const addItem = () => {
    const newItem: QuickItem = {
      id: Date.now().toString(),
      name: '自定义美甲项目',
      price: 50,
      durationMinutes: 30,
      enabled: true,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const applyPreset = (preset: typeof SCENARIO_PRESETS[0]) => {
    setItems(
      preset.items.map((it, idx) => ({
        id: `${Date.now()}_${idx}`,
        name: it.name,
        price: it.price,
        durationMinutes: it.durationMinutes,
        enabled: true,
      })),
    );
    setCustomFinalPrice('');
  };

  const removeItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async () => {
    if (enabledItems.length === 0) {
      alert('请至少勾选一项美甲服务');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        items: enabledItems.map((item) => ({
          name: item.name.trim() || '未命名服务',
          priceFen: Math.round(Number(item.price || 0) * 100),
          durationMinutes: item.durationMinutes || 30,
        })),
        finalPriceFen: Math.round(finalPrice * 100),
        themeCode: selectedTheme,
        technicianName: techName.trim() || undefined,
        technicianPhone: techPhone.trim() || undefined,
        shopName: shopName.trim() || undefined,
        adjustmentNote: adjustmentNote.trim() || undefined,
      };

      const res = await createQuickQuote(payload);
      setResultModal({
        token: res.publicToken,
        quoteNo: res.quoteNo,
        finalPriceFen: res.finalPriceFen,
      });
    } catch (err: any) {
      alert(err.message || '生成报价单失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (!resultModal) return;
    const url = `${window.location.origin}/q/${resultModal.token}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 构造 Poster 渲染所需草稿对象
  const posterDraft: QuoteDraft = {
    id: resultModal?.quoteNo || 'DRAFT',
    technician: {
      name: techName.trim() || '高定美甲师',
      title: '手作美甲创作者',
      shopName: shopName.trim() || '私人订制美甲工作室',
      phone: techPhone.trim(),
      tags: ['审美契合', '一客一消毒', '7天修补保障'],
      isRegistered: false,
    },
    items: enabledItems.map((it) => ({
      id: it.id,
      category: 'style',
      name: it.name,
      price: it.price,
      unit: '整手',
      count: 1,
      durationMinutes: it.durationMinutes,
    })),
    customNote: moodMotto,
    themeCode: selectedTheme,
    createdAt: Date.now(),
  };

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/');
  const quoteJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: '10 秒美甲报价试算', item: `${siteOrigin}/quote` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'OnlyNail 美甲在线报价单生成器',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      url: `${siteOrigin}/quote`,
      description: '免登录在线生成高定美甲报价单与高清长图海报，支持基础款、卸甲、建构、饰品自动汇总与价格调平。',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
    },
  ];

  return (
    <ToolsLayout
      activeTool="quote"
      progress={step === 1 ? 33 : step === 2 ? 66 : 100}
      stepLabel={`第 ${step} / 3 步`}
      bottomSpacerClassName={step < 3 ? 'pb-28' : 'pb-12'}
    >
      <Meta
        title="10 秒美甲在线报价单生成器 — 免费生成微信报价单与高清海报"
        description="无需注册，3 步免费生成高定美甲明细报价单与高清长图海报。支持基础款、卸甲、延长与钻饰自动算价调平，发图问价不扯皮。"
        keywords="美甲报价单生成器,美甲在线报价工具,美甲算价器,微信美甲报价单,独立美甲师报价,OnlyNail"
        canonicalPath="/quote"
        jsonLd={quoteJsonLd}
      />

      {/* 第 1 步：你的信息（选填，一屏一步） */}
      {step === 1 && (
        <section className="py-2 sm:py-6">
          <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink text-balance">
            填写你的工作室信息
          </h1>
          <p className="mt-2 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
            以下均为选填，会印在报价单和海报上；留空也可以直接下一步。
          </p>

          <div className="mt-7 rounded-2xl border border-line bg-surface p-5 space-y-4">
            <label className="block border-b border-line pb-3">
              <span className="block text-xs font-medium text-ink-muted">美甲师称呼</span>
              <input
                type="text"
                value={techName}
                onChange={(e) => setTechName(e.target.value)}
                placeholder="如：Amy / 琪琪"
                className="mt-1.5 w-full bg-transparent text-base sm:text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none"
              />
            </label>

            <label className="block border-b border-line pb-3">
              <span className="block text-xs font-medium text-ink-muted">工作室名称</span>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="如：听栖美甲工作室"
                className="mt-1.5 w-full bg-transparent text-base sm:text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none"
              />
            </label>

            <label className="block border-b border-line pb-3">
              <span className="block text-xs font-medium text-ink-muted">联系电话 / 微信</span>
              <input
                type="text"
                value={techPhone}
                onChange={(e) => setTechPhone(e.target.value)}
                placeholder="方便客人联系你（选填）"
                className="mt-1.5 w-full bg-transparent text-base sm:text-sm text-ink placeholder:text-ink-muted/60 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-ink-muted">手作寄语</span>
              <input
                type="text"
                value={moodMotto}
                onChange={(e) => setMoodMotto(e.target.value)}
                placeholder="如：每一副指甲，都是指尖绽放的微型艺术。"
                className="mt-1.5 w-full rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-base sm:text-sm text-ink focus:outline-none"
              />
            </label>
          </div>
        </section>
      )}

      {/* 第 2 步：选项目与定价格（无任何营销打扰） */}
      {step === 2 && (
        <section className="py-2 sm:py-6 space-y-6">
          <div>
            <button
              type="button"
              onClick={() => goStep(1)}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink mb-3"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>返回上一步</span>
            </button>
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
                勾选本次项目与报价
              </h1>
              <span className="text-xs text-ink-muted tabular-nums shrink-0">
                {enabledItems.length} 项 · 约 {totalDuration} 分钟
              </span>
            </div>
          </div>

          {/* 常见款式一键套用 */}
          <div>
            <div className="text-xs font-medium text-ink-muted mb-2">常见款式一键套用</div>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {SCENARIO_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="min-h-[36px] px-3.5 rounded-full border border-line bg-surface text-xs font-medium text-ink whitespace-nowrap hover:bg-sand transition"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* 项目明细清单 */}
          <div className="rounded-2xl border border-line bg-surface p-4 space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                  item.enabled
                    ? 'border-line bg-brand-bg/40'
                    : 'border-line/60 bg-brand-bg/20 opacity-55'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-label={item.enabled ? `取消选择 ${item.name}` : `选择 ${item.name}`}
                  className={`h-6 w-6 shrink-0 rounded-md flex items-center justify-center border text-xs font-bold transition ${
                    item.enabled
                      ? 'bg-ink border-ink text-inverse'
                      : 'border-ink/30 bg-surface text-transparent'
                  }`}
                >
                  ✓
                </button>

                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => updateItemName(item.id, e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-base sm:text-sm font-medium text-ink focus:outline-none"
                  placeholder="项目名称"
                />

                <div className="flex items-center rounded-lg border border-line bg-surface px-2 py-1 w-24 shrink-0">
                  <span className="text-xs font-semibold text-ink-muted mr-1">¥</span>
                  <input
                    type="number"
                    value={item.price}
                    onChange={(e) => updateItemPrice(item.id, Number(e.target.value))}
                    className="w-full bg-transparent text-right text-base sm:text-sm font-semibold tabular-nums text-ink focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label={`删除 ${item.name}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-danger transition"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={addItem}
              className="w-full min-h-[44px] rounded-xl border border-dashed border-ink/25 text-xs font-medium text-ink-muted hover:bg-brand-bg hover:text-ink flex items-center justify-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>添加自定义项目</span>
            </button>
          </div>

          {/* 最终报价与实时时薪体检 */}
          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-ink">最终报价</span>
              <span className="text-xs text-ink-muted tabular-nums">
                原价小计 ¥{sumPrice.toFixed(0)}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-ink bg-brand-bg/30 px-4 py-2.5">
              <span className="font-display text-2xl font-bold text-ink">¥</span>
              <input
                type="number"
                value={customFinalPrice}
                onChange={(e) => setCustomFinalPrice(e.target.value)}
                placeholder={sumPrice.toString()}
                className="w-full bg-transparent font-display text-2xl font-bold tabular-nums text-ink focus:outline-none"
              />
            </div>

            {adjustmentType === 'OTHER' && (
              <div className="space-y-2 rounded-xl bg-sand p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-ink">
                  <span>自动补平【其他附加】</span>
                  <span className="tabular-nums">+¥{adjustmentVal.toFixed(2)}</span>
                </div>
                <input
                  type="text"
                  value={adjustmentNote}
                  onChange={(e) => setAdjustmentNote(e.target.value)}
                  placeholder="可选备注（如：夜间加班 / 特殊钻饰）"
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-xs text-ink focus:outline-none"
                />
              </div>
            )}

            {adjustmentType === 'DISCOUNT' && (
              <div className="flex items-center justify-between rounded-xl bg-success-surface px-3.5 py-2.5 text-xs font-semibold text-success">
                <span>自动生成【宠粉优惠】</span>
                <span className="tabular-nums">-¥{adjustmentVal.toFixed(2)}</span>
              </div>
            )}

            <div
              className={`rounded-xl p-3.5 space-y-2 text-xs ${
                hourlyStatus === 'danger'
                  ? 'bg-danger-surface text-danger'
                  : hourlyStatus === 'warn'
                    ? 'bg-sand text-ink'
                    : 'bg-success-surface text-success'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span>
                  {hourlyStatus === 'danger'
                    ? '红牌提醒：扣完耗材低于 ¥20/时'
                    : hourlyStatus === 'warn'
                      ? '提醒：扣完耗材低于 ¥35/时'
                      : '健康：这单真实时薪可控'}
                </span>
                <span className="tabular-nums">约 ¥{hourlyRate}/时</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-85">
                <span>
                  耗材 ¥{materialCost} · {totalDuration} 分钟
                  {hourlyStatus !== 'ok' ? ` · 建议 ≥¥${targetPrice35}` : ''}
                </span>
                <div className="flex items-center gap-1">
                  {[
                    { label: '纯色¥12', val: 12 },
                    { label: '款式¥20', val: 20 },
                    { label: '重工¥38', val: 38 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setMaterialCost(opt.val)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        materialCost === opt.val
                          ? 'bg-ink text-inverse'
                          : 'bg-surface/80 text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 第 3 步：放大结果预览 + 顺手保存分享 + 唯一后置会员钩子 */}
      {step === 3 && (
        <section className="py-2 sm:py-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goStep(2)}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>返回修改项目</span>
            </button>
            <span className="text-xs text-ink-muted tabular-nums">
              {enabledItems.length} 项 · 约 {totalDuration} 分钟
            </span>
          </div>

          <div>
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
              你的专属报价单已就绪
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              切换喜欢的风格主题，直接保存高清海报或生成微信链接发给客人。
            </p>
          </div>

          {/* 4 套主题轻量切换 */}
          <div className="grid grid-cols-4 gap-2">
            {THEMES.map((t) => {
              const active = selectedTheme === t.code;
              return (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => setSelectedTheme(t.code)}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-medium transition ${
                    active
                      ? 'border-ink bg-ink text-inverse'
                      : 'border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.name.slice(0, 4)}
                </button>
              );
            })}
          </div>

          {/* 占满宽度的报价单大预览 */}
          <div
            className={`relative rounded-2xl overflow-hidden ${themeDetails.cardBg} ${themeDetails.cardBorder}`}
          >
            <div
              className={`px-5 py-2.5 ${themeDetails.topRibbonBg} ${themeDetails.topRibbonText} flex items-center justify-between text-[11px] font-semibold tracking-wider`}
            >
              <span>{themeDetails.topRibbonTitle}</span>
              <span className="opacity-80 font-mono">QUOTE</span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-11 w-11 rounded-xl flex items-center justify-center text-base font-bold ${themeDetails.sealBg} ${themeDetails.sealText} ${themeDetails.sealBorder}`}
                  >
                    {themeDetails.sealSymbol}
                  </div>
                  <div>
                    <div className={`font-bold text-base ${themeDetails.headerTitleColor}`}>
                      {shopName.trim() || techName.trim() || '高定美甲沙龙'}
                    </div>
                    <div className={`text-xs mt-0.5 ${themeDetails.headerSubtitleColor}`}>
                      {techName ? `主理人：${techName}` : '艺术手作美甲'} · 预估 {totalDuration} 分钟
                    </div>
                  </div>
                </div>
              </div>

              {moodMotto.trim() ? (
                <div
                  className={`p-3 rounded-xl border flex items-center gap-2 ${themeDetails.mottoBoxBg} ${themeDetails.mottoBoxBorder}`}
                >
                  <Heart size={13} className={`shrink-0 ${themeDetails.mottoHeartColor}`} />
                  <span className={`text-xs leading-relaxed ${themeDetails.mottoTextColor}`}>
                    “{moodMotto.trim()}”
                  </span>
                </div>
              ) : null}

              <div className="space-y-2 border-t border-dashed border-line pt-4">
                {enabledItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex justify-between items-center py-1.5 text-sm border-b ${themeDetails.itemDividerColor}`}
                  >
                    <span className={`font-medium ${themeDetails.itemTitleColor}`}>
                      {item.name}
                    </span>
                    <span className={`font-semibold tabular-nums ${themeDetails.itemPriceColor}`}>
                      ¥{item.price.toFixed(0)}
                    </span>
                  </div>
                ))}

                {adjustmentType === 'OTHER' && (
                  <div className="flex justify-between items-center py-1.5 text-sm text-ink">
                    <span>其他附加{adjustmentNote ? `（${adjustmentNote}）` : ''}</span>
                    <span className="font-semibold tabular-nums">+¥{adjustmentVal.toFixed(0)}</span>
                  </div>
                )}

                {adjustmentType === 'DISCOUNT' && (
                  <div className="flex justify-between items-center py-1.5 text-sm text-success">
                    <span>专属优惠减免</span>
                    <span className="font-semibold tabular-nums">-¥{adjustmentVal.toFixed(0)}</span>
                  </div>
                )}
              </div>

              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <span className={`text-sm font-semibold ${themeDetails.headerTitleColor}`}>
                  最终应付金额
                </span>
                <span className={`font-display text-3xl font-bold tabular-nums ${themeDetails.finalPriceColor}`}>
                  ¥{finalPrice.toFixed(2)}
                </span>
              </div>

              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${themeDetails.guaranteeBg} ${themeDetails.guaranteeBorder} ${themeDetails.guaranteeTextColor}`}
              >
                <ShieldCheck size={14} className="shrink-0 text-success" />
                <span>健康环保树脂胶 · 医用级一客一消毒 · 7 天免费修补</span>
              </div>
            </div>
          </div>

          {/* 顺手的导出与分享主动作 */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={enabledItems.length === 0}
              onClick={() => setIsPosterOpen(true)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed disabled:opacity-50"
            >
              <ImageIcon size={16} aria-hidden="true" />
              <span>保存高清报价海报发微信</span>
            </button>

            <button
              type="button"
              disabled={submitting || enabledItems.length === 0}
              onClick={handleSubmit}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-ink/20 bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand disabled:opacity-50"
            >
              <Share2 size={15} aria-hidden="true" />
              <span>{submitting ? '正在生成链接…' : '生成 2 小时微信只读网页链接'}</span>
            </button>
          </div>

          {/* 网页链接生成结果（内联呈现，清爽不遮挡） */}
          {resultModal && (
            <div className="rounded-2xl border border-line bg-surface p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">
                  单据编号 {resultModal.quoteNo} 已生成
                </span>
                <span className="text-danger font-medium">2 小时内只读有效</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? '已复制链接' : '复制网页链接'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/q/${resultModal.token}`)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink"
                >
                  <ExternalLink size={14} />
                  <span>打开客户视角</span>
                </button>
              </div>
            </div>
          )}

          {/* 附赠发客微信话术 */}
          <div className="rounded-2xl border border-line bg-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-ink">顺手复制一段发客话术</h2>
            <div className="space-y-2.5">
              {wechatScripts.map((s) => (
                <div key={s.key} className="rounded-xl bg-brand-bg p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{s.label}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyScript(s.key, s.text)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-surface border border-line px-3 text-xs font-medium text-ink hover:bg-sand"
                    >
                      {copiedScriptKey === s.key ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedScriptKey === s.key ? '已复制' : '复制'}</span>
                    </button>
                  </div>
                  <p className="text-xs leading-[1.7] text-ink-muted">{s.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 仅在出图/结果页出现一次的后置会员钩子 */}
          <div className="rounded-2xl bg-ink p-6 text-inverse">
            <div className="text-sm font-semibold text-inverse">
              不想每次重新敲项目价格？
            </div>
            <p className="mt-2 text-sm leading-[1.7] text-inverse/80">
              保存你的专属价目库下次一键调用，还能让 24 小时美甲助理看图帮你拆工时、防砍价。小程序进阶版 ¥19.9/月（年付 ¥199 免 2 个月），买 ¥49.9 技能资料版直赠首年免费。
            </p>
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
              <Link
                to="/pricing"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-surface px-5 text-sm font-semibold text-ink transition hover:opacity-90"
              >
                <span>查看早鸟永久会员</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link
                to="/assistant"
                className="inline-flex min-h-[44px] items-center justify-center text-sm text-inverse/80 hover:text-inverse hover:underline underline-offset-4 px-2"
              >
                了解美甲助理
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 第 1、2 步吸底栏：只留 1 个全宽主按钮 + 上方一行小字摘要 */}
      {step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-brand-bg/95 backdrop-blur-md px-4 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-xl">
            <p className="mb-2 text-center text-xs text-ink-muted tabular-nums truncate">
              {step === 1
                ? '选填信息，留空也可以直接下一步'
                : `最终报价 ¥${finalPrice.toFixed(2)} · 共 ${enabledItems.length} 项 · 约 ${totalDuration} 分钟`}
            </p>
            <button
              type="button"
              disabled={step === 2 && enabledItems.length === 0}
              onClick={() => goStep(step === 1 ? 2 : 3)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99] disabled:opacity-45"
            >
              <span>{step === 1 ? '下一步：勾选本次项目' : '下一步：预览与出图'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <PosterModal
        isOpen={isPosterOpen}
        onClose={() => setIsPosterOpen(false)}
        draft={posterDraft}
      />
    </ToolsLayout>
  );
};
