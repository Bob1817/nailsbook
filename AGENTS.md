# AGENTS.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## 5. Project-Specific Product Rules

### 5.0 项目核心产品定位（核心基石，后续一切迭代的根本原则）
- **产品定位**：本项目定位为**美甲师线上独立工作台工具**，绝非传统实体美甲店铺管理系统，亦非中心化聚合电商平台。
- **服务对象**：面向**自由美甲师（Freelance）、美甲主理人（Studio Owner）、美甲手艺人（Artisan）**，非实体美甲店铺。
- **业务价值闭环（四大核心支柱）**：
  1. **自主经营规则**：美甲师自主管理自己的服务项目、阶梯定价、工作室信息与上门服务规则；
  2. **专属客户档案**：美甲师邀请专属客户后管理客户信息，对客户的甲型特征、色彩款式喜好、敏感禁忌等详细信息进行标注和沉淀；
  3. **预约提醒与避坑穿透**：客户发起预约时，系统自动向美甲师高亮提醒该客户的历史特征与注意事项；
  4. **作品管理与快捷报价**：美甲师自主展示管理原创作品，并在客户提出美甲诉求或款式图片时，使用工具中的“快捷报价”进行秒级灵活出单与确认。
- **研发迭代红线**：后续所有需求设计、页面文案、交互体验与架构演进，必须完全围绕“赋能独立手艺人个人 IP、经营规则与客户档案”展开，严禁套用实体大门店、多员工提成排班或强电商卖场逻辑。

- Mobile-first is the primary product constraint. Clients book services on phones; nail artists manage appointments, clients, schedules, and works on phones.
- Client and admin interfaces must be designed as WebApp screens first, then adapted upward to tablet and desktop.
- Every interactive control must be touch-friendly: minimum 44px height, clear pressed/focus states, no hover-only interaction, and safe-area awareness for fixed navigation.
- UI work must follow [DESIGN-airbnb.md](/Users/shibo/Documents/Codex/nailArt/DESIGN-airbnb.md) for the product baseline and [design-system/nailart-studio/MASTER.md](/Users/shibo/Documents/Codex/nailArt/design-system/nailart-studio/MASTER.md) for mobile UI quality checks.
- Color rules are overridden by [COLOR-STANDARD.md](design-system/nailbook/COLOR-STANDARD.md). Use the neutral palette in `design-system/nailbook/colors.json`; no warm or vivid decorative UI colors. Preserve real artwork colors and platform-required third-party branding. Run `python3 scripts/sync-colors.py --check` and `python3 scripts/check-colors.py` for color changes.
- For every non-trivial change, define the verifiable success criteria before editing and run the narrowest relevant tests/builds before claiming completion.
- 小程序统一风格遵循 `client-wxapp/docs/DESIGN-GOVERNANCE.md`，以已认可的预约卡片操作为基准，避免套用历史大字号胶囊按钮。

## 6. 当前版本发布范围（用户确认，2026-09-20）

- 当前上线产品是微信小程序。用户所称 `wx-client` 对应本仓库实际目录 `client-wxapp/`；用户所称 `admin-fronted` 对应 `admin-frontend/`，不因此重命名目录。
- 用户要求“提交更新、推送或部署到 ECS”时，范围仅为 `backend/` 和 `admin-frontend/` 的更新。按实际变更部署对应服务，不夹带其他端代码。
- 小程序代码提交、上传微信、提审和发布，与 ECS 部署分别处理；不得将 ECS 部署完成表述为小程序已更新。
- iOS、Flutter、客户 Web、美甲师 Web、官网等目录不在本轮发布范围，其改动和检查失败不得扩大任务范围或阻断本轮发布。不要使用 `git add -A` 混入其他目录。
- 必须修改共享构建、检查或部署文件时，只修改服务于上述发布范围的必要部分，不顺带处理其他端。
- ECS 为低内存服务器：在本地或 CI 构建镜像，服务器仅加载/拉取并运行；部署前检查资源和备份，串行更新服务并保留回滚版本。

## 7. 项目测试账号约定（用户确认，2026-11-27）

- **美甲师测试账号**：`19900000001`（非 Demo 账号，`isDemo = false`，用于真实链路与审核测试）
- **客户测试账号**：`19900000002`（非 Demo 账号，`isDemo = false`，用于真实链路与审核测试）
- 注意与 Demo 演示账号（如 `19900000012` / `19900000011` / `19900000099`）严格区分，不得将测试账号标记为 `isDemo`，也不得在 Demo 重置中清理或覆盖这两个测试账号。

## 8. ECS 低内存容量与防卡死部署红线（2026-12-26 复盘）

- **当前服务器容量基线（`47.96.159.106`）**：物理内存仅 `1.6 GiB`（运行 4 个常驻容器后可用约 `1.0 GiB`）+ `2.0 GiB Swap`。
- **历史卡死根因**：
  1. 并行执行 `docker compose build backend website` 同时编译两个 Node/TS 镜像，直接打满内存与 Swap 导致 OOM 与 `sshd` 失联。
  2. 即使**单独串行**在 ECS 上执行 `docker compose build admin-web`，`admin-frontend`（Ant Design + antd-mobile，4641 个模块）在 Vite/Rollup 打包压缩阶段也会耗尽 1.6 GiB 内存 + 2.0 GiB Swap 导致死锁。
- **每次给出部署命令必须遵守**：
  1. **严禁在 ECS 上构建 `admin-web`**：绝对禁止执行 `docker compose build admin-web`。`admin-web` 必须在 Mac 本机运行 `VITE_API_URL=/api/admin npx tsc -b && VITE_API_URL=/api/admin npx vite build` 产出 `dist`，通过 SSH `tar` 管道传到 ECS 仅用 `nginx:alpine` 封装镜像再 `docker compose up -d --no-build --force-recreate admin-web`（全程 3 秒、零 Node 内存占用）。
  2. **严禁并行构建多个服务**：禁止 `docker compose build backend website` 或无参 `build`；`backend` 与 `website` 如需在 ECS 构建，必须严格串行逐个构建并启动。
  3. **只构建本次实际改动的最小服务集**，构建前先检查 `free -h && df -h /`。
  4. **同步代码优先本机 `git bundle` 走 SSH 管道**，避免 ECS 直连 GitHub 443 超时或重置。
  5. 详细复盘与零内存静态部署命令见 `deploy/DEPLOY.md`。

