# OnlyNail 官网设计系统与反 AI 味规范（DESIGN.md）

> 适用范围：`nailBook/website/` 全部页面与组件。所有后续设计、重构与新增页面均需遵循本文件，确保全站视觉、交互与可读性保持一致。

## 1. 视觉基调（Editorial Salon Craft）
- **定位**：克制、温暖、可信赖的手艺人经营工作台与资料品牌——像一家审美在线的现代买手店/工作室画册，而不是冷冰冰的通用 SaaS 模板。
- **核心色板（Light-First 统一浅色画布）**：
  - 画布底色 `--nb-page`: `#FAF9F6`（温润米白纸感，替代刺眼纯白与冰冷蓝灰）
  - 卡片表层 `--nb-surface`: `#FFFFFF`
  - 悬浮/轻底 `--nb-active-surface`: `#F2EFE9`
  - 细线边框 `--nb-line`: `#E7E5E0`（低对比暖灰细线，拒绝粗黑框堆砌）
  - 主文字 `--nb-ink`: `#181715`（深炭黑，柔和不刺眼）
  - 次级文字 `--nb-secondary`: `#57534E`（高可读暖灰，保证 WCAG AA 对比度）
  - 辅助文字 `--nb-muted`: `#78716C`（仅用于元信息、注脚、版本号）
  - 强调色 `--nb-accent`: `#9F3A38`（克制砖红/玫瑰木色，仅用于核心价格标签、高危红牌预警与关键强调，全页占比 < 5%）

## 2. 排版与可读性硬底线（Readability Floor）
- **正文下限**：主介绍段落 `15px–16px`（`text-[15px] sm:text-base`），行高 `1.7–1.75`；卡片与列表正文不低于 `14px`（`text-sm leading-relaxed`）。**禁止用 `11px–12px` 写多行说明文字。**
- **单行长度控制**：说明段落最大宽度 `max-w-2xl`（约 36–42 个汉字），避免超宽屏文字拉成一条长线。
- **标题平衡**：所有 `h1`、`h2`、`h3` 启用 `text-wrap: balance`，字重用 `font-semibold` / `font-bold`（避免全站滥用 `font-extrabold` 导致视觉发沉）。
- **数字对齐**：所有价格、时长、占比、数量统一加 `tabular-nums`。

## 3. 反 AI 味硬禁忌（Anti-AI-Slop Rules）
1. **禁用 `Sparkles`（✨）图标**：禁止在标题、按钮、标签、横幅中堆砌星星/闪光装饰图标。
2. **禁用无意义英文大写眉毛标签**：禁止在中文页面写 `WHO IT IS FOR`、`ALL-IN-ONE SYSTEM`、`TRANSPARENT COMPARISON`、`01 / ...` 这类 AI 模板英文眉标；直接用清晰的中文小标题或自然留白分段。
3. **禁止“胶囊标签 + 图标方框 + 卡片套卡片”叠罗汉**：不要在每个 `h1`/`h2` 上方都放一个 `rounded-full border` 胶囊，也不要在 `rounded-3xl` 大卡片里再嵌套一层 `rounded-2xl` 边框卡片。
4. **打破对称三栏/四栏卡片墙**：相邻两个区块禁止连续使用相同列数的边框卡片网格；交替使用「留白分段 + 细线列表」「1 主 + 2 辅非对称布局」「2×2 细线矩阵」与「真实界面/对比图」建立阅读节奏。
5. **禁止炫技装饰动效**：禁用渐变文字、发光脉冲、浮动漂移、大面积毛玻璃与夸张悬停缩放；交互反馈只用轻柔颜色/边框过渡（`150ms–200ms`）。

## 4. 交互与移动端一致性规范
- **统一圆角层级**：主容器与卡片 `rounded-2xl`（16px），输入框与内嵌轻提示 `rounded-xl`（12px），主/次操作按钮与切换 Tab `rounded-full`。
- **触控与表单标准**：所有可点元素最小高度 `min-h-[44px]`；移动端 `<input>` / `<select>` 字号至少 `16px`（`text-base sm:text-sm`）防止 iOS 自动放大。
- **吸顶与安全区**：固定底栏必须适配 `env(safe-area-inset-bottom)` 且不遮挡页脚；免费工具统一通过 `ToolsLayout` 共享顶部导航与横向可滑工具切换条。
- **焦点与无障碍**：保留清晰的 `:focus-visible` 外框，装饰图标加 `aria-hidden="true"`，遵循 `prefers-reduced-motion`。
