# VCRM · 短信触达 MVP（Next.js 轻量全栈）

基于产品 PRD「5G 互动营销触达平台」的 **Phase 1 短信触达** 落地骨架。
零额外基础设施：Next.js 14 App Router + Prisma + SQLite + 通道适配层。
未配联麓凭证也能用 **mock 通道** 跑通「导入 → 检测 → 发送 → 回执 → 短链 → 上行」完整闭环。

## 技术栈
- **Next.js 14（App Router）** — 前端 + API 一体，单进程
- **TypeScript + Tailwind CSS**
- **Prisma + SQLite** — 零配置本地库，可平滑切 PostgreSQL
- **通道适配层** `SmsChannelProvider` — 联麓为其中一种实现，可多通道/切换
- **轻量任务处理器** — 限速分批发送（生产升级 BullMQ + Redis）

## UI / 动效架构（2026-10 重构）

全站视觉由**零依赖 WebGL 着色器体系**驱动（无 Three.js，First Load ~99kB）：

- `src/components/shaders/ShaderCanvas.tsx` — 手写 WebGL fragment shader 画布。性能策略：滚出视口/切后台暂停 rAF（IntersectionObserver + visibilitychange）、devicePixelRatio ≤1.75 且总像素预算 2.6MP、`prefers-reduced-motion` 只渲染静态一帧、WebGL 不可用/上下文丢失降级 CSS 渐变
- `src/components/shaders/ShaderBackground.tsx` — 全站单实例背景，随路由自适应变体：**silk**（应用内页浅色流光）/ **nebula**（登录/注册/收银台深空沉浸式）
- `src/components/shaders/ParticleField.tsx` — **3D 粒子场**：WebGL POINTS + 手写 vertex/fragment shader（波动流带 + 环境星尘、透视衰减、加色混合、品牌三色），动效由 **GSAP** 编排——入场 timeline（散布球面→汇聚流带）、`quickTo` 指针视差、ScrollTrigger 滚动编排（hero 滚出旋转渐隐 / section 滚入汇聚）。性能策略与 ShaderCanvas 一致；工作台经 `LazyParticleField` 懒加载（水合后再拉 GSAP chunk，不阻塞首屏）
- `src/components/motion/TiltCard.tsx` — 指针跟随 3D 倾斜卡（工作台统计卡、定价卡）；触屏与 reduced-motion 自动禁用
- `src/components/motion/CountUp.tsx` — 数字滚动动画（easeOutExpo）
- `src/app/template.tsx` — 路由级入场转场；动效全部 transform/opacity 合成层，CSS stagger（`--d` 延迟变量）
- 响应式：侧边栏移动抽屉（汉堡菜单，`<lg` 隐藏）、全部表格 `overflow-x-auto` 横滚、断点内边距 `p-4 md:p-6`
- `gui-test-screenshots/` — 浏览器实测证据（桌面 1440×900 全路由 + 移动 390×844）

## 快速开始
```bash
cp .env.example .env        # 默认 SMS_PROVIDER=mock，开箱即用
npm install
npm run setup               # prisma db push + 种子数据
npm run dev                 # http://localhost:3000
```

## 目录结构
```
src/
  app/                      页面 + API 路由
    api/customers           客户列表 / 导入 / 号码检测
    api/templates           短信模板
    api/campaigns           任务 列表/新建/详情/发送
    api/webhooks/delivery   联麓状态报告回调（靠 extno 回填送达）
    api/webhooks/mo         联麓上行回复回调（关键词→意图标签）
    api/leads               线索池：列表(筛选+分页)/跟进状态更新/CSV导出
    api/leads/logs          跟进操作日志：线索时间线 / 全局最近动态
    api/analytics           看板：汇总 + 转化漏斗 + 趋势 + 活动排行 + 跟进动态
    s/[code]                短链跳转 + 点击追踪
    customers/ templates/ campaigns/ leads/ analytics/   业务页面
  lib/
    sms/                    通道适配层：types / provider / lianlu / mock / index
    db.ts risk.ts shortlink.ts tasks.ts leads.ts(线索仓储)
    funnel.ts(转化漏斗) follow-logs.ts(跟进日志) roi.ts(ROI归因)
prisma/schema.prisma        数据模型
```

## 切换到真实短信通道
1. 控制台核对 `console/document/api_4_2` 的真实 **发送路径 / 参数名 / 签名算法 / 回执字段**
2. 修改 `src/lib/sms/lianlu.ts` 中带 `⚠` 注释处的占位实现
3. `.env` 设 `SMS_PROVIDER=lianlu` 并填 `LIANLU_*` 凭证
4. 把 `/api/webhooks/delivery`、`/api/webhooks/mo` 的公网地址在联麓后台配为回调 URL

## 模拟回调（本地测试回执 / 上行）
```bash
# 送达回执（extno 在任务详情表里）
curl -X POST localhost:3000/api/webhooks/delivery \
  -H 'Content-Type: application/json' \
  -d '{"reports":[{"extno":"<填明细里的流水号>","status":"DELIVRD"}]}'

# 上行回复（命中关键词→写意图标签）
curl -X POST localhost:3000/api/webhooks/mo \
  -H 'Content-Type: application/json' \
  -d '{"mobile":"13800138001","content":"我有兴趣，了解一下"}'
```

## 落地路线
- ✅ **Phase 1（本仓库）**：客户管理 + 短信/彩信触达 + 短链 + 数据看板(转化漏斗 + ROI 归因) + 线索池(上行回复→转化跟进，成交额 + 操作日志审计)
- ⏭ **Phase 2**：内容创作引擎（视频编辑器 + 话术编排 + TTS/数字人/合成）
- ⏭ **Phase 3**：5G 视频外呼（需运营商 5G 视频线路 + SP 资质，短信通道不覆盖）

> ⚠ 合规硬门槛：发送前必须完成 **签名报备 + 模板报备**；营销短信需含退订方式与频控。

## 新增能力（v0.2）

### 定时发送 + 避扰时段
- 新建任务可设 `scheduledAt`，未来时间 → 状态 `scheduled`，到点由调度触发
- 避扰时段（默认 22:00–08:00，`.env` 的 `QUIET_START/END` 可调）内顺延，防投诉封号
- 调度走标准外部 cron：让平台每分钟调用 `GET /api/cron/tick`（可用 `CRON_SECRET` 头校验）
  - 本地测试：`while true; do curl -s localhost:3000/api/cron/tick; sleep 60; done`
  - 生产：Vercel Cron / 系统 crontab / 云函数定时器

### 客户分群圈选
- 新建任务时按「归属地 / 运营商 / 仅历史有意向客户」筛选人群，实时显示匹配人数
- `GET /api/customers/facets` 取可选维度；`POST /api/customers/segment` 预览匹配数

### 短信通道强化
- `LianluProvider` 端点/签名算法/成功字段全部抽到 `.env`（对接时改配置即可，⚠ 以 api_4_2 文档为准）
- 新增 `queryStatus`（主动查回执，回调兜底）、`balance`（余额）
- 通道自检：`GET /api/health/channel` 返回当前通道、配置完整性、余额

> ⚠ 已知 Next.js 坑：读库/读环境的 GET 路由必须 `export const dynamic = "force-dynamic"`，否则被静态预渲染返回构建时快照。

### A/B 统计显著性（v0.3）
- 自动放量前做**双比例 z 检验**：样本不足（每组 < `AB_MIN_SAMPLE`，默认 30）或差异不显著（置信度 < 95%）时**拦截放量**（HTTP 409），避免把整批名单投给小样本「假赢家」
- 详情页展示置信度与原因；不显著时可人工 `force` 强制放量
- 纯函数实现（`src/lib/significance.ts`），无第三方依赖

## v1.0 — 完整可运行系统 ✅

至此短信触达 MVP 形成端到端闭环，可直接部署运行：

**登录认证**：全站中间件鉴权，登录页 + 会话 Cookie；放行短链/回调/cron 等公开路径（`.env` 的 `APP_PASSWORD`/`AUTH_SECRET`）

**完整功能闭环**
1. 登录 → 工作台概览
2. 客户管理：粘贴/Excel 导入 → 号码检测（剔除空号/黑名单）
3. 短信模板：维护 + 变量 `{name}{link}{自定义列}` + 报备状态
4. 触达任务：分群圈选 + A/B 多变体 + 定时/避扰 + 自动放量(含显著性闸门)
5. 发送：千人千面渲染 + 专属短链 + 限速 + **中途可停止**
6. 回执/上行回调回填 → 转化漏斗 + 意图标签
7. 数据中心：组织级总览 + 14 天趋势 + 活动 CTR 排行
8. **导出**活动明细 CSV（UTF-8 BOM，Excel 直接打开）

**部署**
```bash
cp .env.example .env   # 改 APP_PASSWORD / AUTH_SECRET / 联麓凭证
npm install && npm run setup
npm run build && npm start   # 或 npm run dev
# 定时任务：让 cron 每分钟 curl /api/cron/tick
```

**仅剩对外依赖**：接通真实短信通道（`LianluProvider` 已配置化，待 api_4_2 文档字段）；其余功能软件侧已完整。

### 再营销（v1.1）
- 活动详情页一键从响应人群圈人做二次触达：**有意向（热）/ 点击过（温）/ 已触达未点击（冷）**
- 可换更有针对性的文案，对温热人群投放（转化率远高于冷名单）——「钱在跟进里」
- `POST /api/campaigns` 传 `source:{fromCampaignId,audience}` 即从源活动结果建跟进活动

## AI 图片生成（v1.2 · 火山方舟 Seedream）

- **Agent Plan 套餐接口**：默认 `https://ark.cn-beijing.volces.com/api/plan/v3/images/generations`（套餐内按次计费），与视频共用 `ARK_API_KEY`；按量付费可设 `ARK_IMAGE_BASE_URL` 切回 `/api/v3`
- 模型默认 `doubao-seedream-5.0-lite`（`ARK_IMAGE_MODEL` 可换 doubao-seedream-4-0 等），支持 1K/2K/4K/自适应尺寸、水印开关、seed 复现、最多 10 张参考图（图生图/垫图）
- 页面：`/image`（侧边栏「营销触达 → 图片生成」），画廊式展示，点击看大图/下载
- 计费：复用租户短信额度账本（1K=2 条 / 2K=4 条 / 4K=8 条，`IMAGE_CREDIT_*` 可调）；生成失败自动全额退还（幂等）
- API：`GET/POST /api/image`、`DELETE /api/image/[id]`（视频 `ARK_VIDEO_API_PREFIX=/api/plan/v3` 同样可切套餐接口）
- 图片 URL 有时效，请及时下载；需要永久转存可复用视频的 `VIDEO_S3_*` 转存体系


## 后台 UI 改造：Semi Design（v1.3）

- **组件库**：Semi Design（字节跳动 `@douyinfe/semi-ui` 2.105.2）接管全部**后台数据页**（工作台 / 触达 / 客户 / 画布 / 分析 / 线索 / 报表 / 会员 / 敏感词 / 意图词 / Webhook / 健康 / 设置 / 充值 / 视频 / 图片）；营销页（落地页 / 登录 / 注册 / 收银台）保留原有视觉
- **主题桥接层**：`src/app/semi.css` 把项目 Primer 蓝 token（#0969da）单向映射到 Semi CSS 变量（--semi-blue-5）、灰阶/语义色/圆角/字体统一同源——**不另起炉灶**，全站色彩圆角字体一致
  - 实现约束：`semi.min.css` 把调色板变量定义在 `body`（非 `:root`）且为非层叠样式，优先级高于 Tailwind `@layer base`；因此覆盖必须写在 `body` 作用域并**在 globals.css 之后加载**（见 `src/app/layout.tsx` 的 import 顺序）
  - 同时必须显式接管 `body` 的 `font-family`，否则 Semi 的 Inter 会改写全站字体
- **共享封装层**：`src/components/ui/semi.tsx` 收敛 `PageBody / Section / Card / StatCard / DataTable / StatusTag / Notice / Toolbar / Button / Form / Modal / Drawer`，业务页只从这里取组件，避免风格漂移
- **壳层**：`AppShell` + `AppSidebar` 用 Semi `Layout / Sider / Nav` 重写（受控 selectedKeys + openKeys，路由跳转走 useRouter().push）；顶栏 `NotificationBell` 用 Semi `Popover + Badge`
- **RSC 边界**：表格列含 render 函数，不能在服务端组件里定义 → 列定义下沉到客户端组件（`src/components/semi-data-table.tsx` + `src/components/campaigns-table.tsx`），服务端只传纯数据 rows
- **本次新增未纳入版本管理的文件**：`src/app/semi.css`、`src/components/ui/semi.tsx`、`src/components/semi-data-table.tsx`、`src/components/campaigns-table.tsx`

## AI 视频：HappyWan 一键直出 45 秒（v1.3）

- **新增 provider**：`src/lib/happywan.ts`，双通道按 env 自动选择
  - 通道 A（优先）阿里云百炼 Model Studio 直连：`DASHSCOPE_API_KEY` + `DASHSCOPE_WORKSPACE_ID` + `DASHSCOPE_REGION`；端点 `https://{ws}.{region}.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis`
    - HappyWan 系列**必须走 workspace 专属域名**（通用 dashscope 域名不支持）
    - HTTP 侧**仅支持异步**：请求必须带 `X-DashScope-Async: enable`，再轮询 `/api/v1/tasks/{task_id}`
  - 通道 B Wan API 网关：`WAN_API_KEY` + `WAN_API_BASE`（默认 `https://wanapi.app`）→ `POST /happywan/v1/videos/generations` + 轮询 `/happywan/v1/tasks/{id}`
- **能力矩阵**：时长 2–45s（含 `duration=-1` 智能时长）、分辨率 480P/720P/1080P、画幅 adaptive/21:9/16:9/4:3/1:1/3:4/9:16、`reference_task_type`（auto/reference/edit/extend）、提示词扩写、原生音频、seed、返回尾帧；**70 个全模态参考**（50 图 / 10 视频 / 10 音频）
  - 约束：**首尾帧与参考素材互斥**；`edit` / `extend` 强制 adaptive 画幅且需参考视频
- **计费**：`src/lib/video-billing.ts` 对 `provider=happywan` 改按秒计价（480P 0.3 元/秒、720P 0.6、1080P 1.2，输入视频秒数另计）换算短信额度；ark 保持原「档位价 × 时长倍率」口径
- **API**：`POST /api/video` 接受 `provider`（ark/happywan），references 按 provider 分别校验；`GET /api/video` 远端对账按 provider 分流；`GET /api/video/capabilities` 返回各引擎配置状态与 HappyWan 参数上限
- **页面**：`/video` 双引擎选择（含未配置禁用与提示）、**45s 一键直出**、参考素材管理（首帧/尾帧/参考图/参考视频/参考音频）、原生音频与提示词扩写开关

## LibTV 画布工作流（v1.3 · 官方 CLI）

- **接入方式**：官方命令行 `libtv`（技能 `libtv-cli`），已安装到 `~/.libtv/libtv`（v1.0.2）。
  官方一键安装脚本：`~/.agents/skills/libtv-cli/scripts/install-libtv-cli.sh`（幂等；会自动在 shell profile 追加 PATH 并带标记行，不会重复写）
- **核心链路**（已封装为产品内可执行工作流）：
  - `libtv node create -t script --prompt ... --set model=aurora-3-prime --run` → 生成结构化分镜行
  - `libtv script storyboard <脚本节点> -s model=seedream-4 -s aspectRatio=16:9` → 按分镜行派生图片节点并逐张出图
- **封装层**：`src/lib/libtv-cli.ts`
  - 以**参数数组**方式 spawn，**不经 shell**，避免用户输入被当作命令执行
  - `GET /api/libtv` → CLI 安装 / 登录 / 画布项目 / 可用模型状态
  - `POST /api/libtv` → 派发场景任务（后台执行，两步可能耗时数分钟，前端按 taskId 轮询）
- **场景映射**：`src/lib/video-scenes.ts` 的 `LIBTV_SCENE_PROFILES`，逐场景给出脚本模型、分镜图模型、张数与比例。
  模型取自 `libtv model search --type script` 的实际 supportModels：
  - scriptText：`aurora-3-prime`（GVLM 3.1 Pro，多模态文本）
  - scriptImage：`nebula-ultra`（跨镜头一致性最好，适合角色/产品一致）、`seedream-4`（支持中文文字与海报）、`nebula-2-flash`（出图快）、`z-image`（真实感）
- **产品内入口**：`/video` →「场景模板」弹窗 → 选择画布项目 + 填主体 → 点「生成分镜 N 张」；卡片点击仍为套用提示词到 HappyWan 直出
- **登录**：官方 CLI 用自有凭据文件，需先在终端执行 `libtv login web`（或 `libtv login phone`）；未登录时前端与接口均给出明确提示，不会静默失败


### 响应式与状态文案（v1.3 收口）

- **窄屏（<1024px）侧边栏改抽屉**：固定 232px 侧栏会把内容区挤到 ~150px，导致标题截断、表格不可读 → `AppShell` 用 `matchMedia`（与 Tailwind `lg` 断点一致）判定窄屏，改为 Semi `SideSheet` 抽屉 + 顶栏汉堡按钮；路由切换自动收起
- **顶栏让位**：`Topbar` 的 `md:pl-[268px]` 改为 `pl-14 md:pl-14 lg:pl-[268px]`（窄屏 56px 让出菜单按钮，桌面让出折叠开关）
- **状态文案全站同源**：`STATUS_LABEL` 收敛到 `src/components/ui/semi.tsx`，覆盖状态 / 额度账本原因 / 短信通道 / 事件来源 / Webhook 事件类型 / 触达阶段；`StatusTag` 默认查表，页面不再各自维护副本
- **删除死代码**：`src/components/ui/sidebar.tsx`（773 行 shadcn 侧边栏）已无引用，随 Semi `Nav` 重写一并移除

### 验收证据（本地生产构建，2026-12-13）

- `npx tsc --noEmit` → 0 error；`npm run build` → 33 页静态生成成功
- 生产模式起服（3100）逐页截图核对：工作台 / 触达任务 / 线索池 / 视频 / 分析 / 客户 / 模板 / 设置 / 报表 / 画布 / 落地页
- 交互验证：场景模板弹窗可开，选中「TVC 商业广告片」自动填充 1080P / 30s / 16:9 + 完整脚本；通知铃铛走 Semi `Popover + Badge`
- 窄屏 390px 验证：内容全宽、标题完整、抽屉可拉出
- 浏览器控制台：无 JS 报错（仅 1 条 a11y 提示：表单字段缺 id/name）
