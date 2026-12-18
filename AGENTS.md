## 项目概述

VCRM 短信触达（vcrm-touch）—— 5G 互动营销触达平台 Phase 1 MVP。核心闭环：客户导入 → 号码检测 → 短信发送 → 回执回填 → 短链追踪 → 上行回复意图聚合。含登录/注册、租户、充值支付、A/B 实验、避扰时段、频控合规等商业化配套。入口路由 `/landing` 为 shader 驱动的产品宣传页。

## 技术栈

- Next.js 14（App Router，前端 + API 一体，单进程）+ TypeScript + Tailwind CSS
- 后台 UI：Semi Design 2（`@douyinfe/semi-ui`，`src/app/semi.css` 主题桥接 Primer 蓝、`src/components/ui/semi.tsx` 共享封装）；营销页保留原视觉
- Prisma + SQLite（schema provider 为字面量 `sqlite`，生产切 PostgreSQL 需改 `prisma/schema.prisma` 第 8 行并重新生成迁移）
- 短信通道适配层：mock / lianlu（联麓）/ volcengine（火山引擎）
- 支付：mock / wechat（微信支付 V3）/ alipay
- 包管理器：npm（`package-lock.json`；注意与平台 Node 项目默认 pnpm 的约定不同，如需迁移需另行确认）
- 视频：HappyWan 双通道（`src/lib/happywan.ts`，百炼 Model Studio 直连优先 / Wan API 网关其次）+ LibTV CLI 场景分镜工作流（`src/lib/libtv-cli.ts`，CLI 装在 `~/.libtv/libtv`）；AI 图片生成 `ark-image`
- UI 动效：零依赖 WebGL shader（`src/components/shaders/`）+ 3D 倾斜卡 + 数字滚动

## 目录结构

```
src/
  app/                      页面 + API 路由
    api/                     customers / templates / campaigns / leads / analytics / auth / cron / webhooks / payment / health / video / image / libtv 等
    s/[code]                短链跳转 + 点击追踪
  lib/                      sms/ 通道适配；auth.ts edge-auth.ts db.ts tasks.ts happywan.ts libtv-cli.ts video-scenes.ts 等
  components/               shaders/ motion/ ui/（含 semi.tsx 共享封装）
prisma/schema.prisma        数据模型；migrations/0_init（SQLite 方言）
.cozeproj/scripts/          deploy_build.sh / deploy_run.sh（部署入口）
```

## 关键入口 / 核心模块

- 构建：`prisma generate && next build`；启动：`next start`
- 启动期强校验：`src/instrumentation.ts`（生产环境强制 AUTH_SECRET / CRON_SECRET / APP_PASSWORD，短信接入真实通道时强制 webhook secret；不满足直接 `process.exit(1)`）
- 会话：无状态 HMAC token（`src/lib/auth.ts`），cookie `vcrm_session`
- 重活（发送）为轻量定时任务 `src/lib/tasks.ts`，避扰时段在 `src/lib/scheduler.ts`

## 运行与预览

- 本地：`cp .env.example .env` → `npm run setup`（prisma db push + seed）→ `npm run dev`
- `.coze` 位于工作区根：`project_type = "web"`，preview_enable = "enabled"，已生成 `.preview`（expose_port=5000）与 `[dev]`（`scripts/build.sh` / `scripts/run.sh`，`next dev --hostname 0.0.0.0 --port 5000`，已拉起验证存活）
- 部署：`.coze [deploy]` → `.cozeproj/scripts/deploy_build.sh`（npm ci + build）、`deploy_run.sh`（`next start --port ${DEPLOY_RUN_PORT:-5000}`），端口固定 5000
- Coze 资源组件：对象存储组件已接入视频转存（`src/lib/video-storage.ts` 优先使用平台注入的 `COZE_BUCKET_*`，无需外部 S3 凭证；SDK 依赖 `coze-coding-dev-sdk`）。Supabase 数据库组件尚未开通（无 `COZE_SUPABASE_URL` 注入），接入 PostgreSQL 需先平台开通再改 `prisma/schema.prisma` provider
- LibTV 场景工作流（/video 页面）依赖 `~/.libtv/libtv` CLI 安装 + 登录：预览环境安装后 `/api/libtv` 返回 installed=true；部署环境需在 deploy 脚本里补装，否则 POST /api/libtv 返回 503（GET 状态接口正常）。LibTV 路由受登录保护（middleware 拦截），匿名 curl 返回 401 属预期

## 用户偏好与长期约束

- 未配置外部凭证时默认 SMS_PROVIDER=mock、PAYMENT_PROVIDER=mock 可跑通闭环；生产环境 mock 支付自动禁用
- 生产切 PostgreSQL：改 schema provider + 重新生成迁移（不要沿用 SQLite 迁移）
- 平台约束：对外只暴露 5000；不 kill 9000；Node 项目原则上用 pnpm（本项目存量为 npm，迁移需用户确认）

## 常见问题和预防

- 生产启动失败：多为 instrumentation 强校验——AUTH_SECRET 不足 32 字符、CRON_SECRET 未配、APP_PASSWORD 仍为 admin、lianlu/volcengine 未配 webhook secret
- 生产构建崩溃 `ev.v.add is not a function`（/api/video/[id] page data 收集失败）：coze-coding-dev-sdk 必须保持 `next.config.mjs` 中 `experimental.serverComponentsExternalPackages` 外部化，否则被 webpack 内联打包即崩；改 SDK 依赖后必须跑 `next build` 验证（dev server 通过不代表生产构建通过）
- dev 预览出现 `/landing 500` + `Cannot find module './vendor-chunks/@douyinfe.js'`：多为 dev server 复用了生产构建残留的 `.next`（Semi Design vendor chunk 冲突）；清掉 `.next` 重启 dev 即可
- 部署 404 排查链：先本地 `rm -rf .next && NODE_ENV=production npx next build` 复现构建 → 再 `next start` 验证根路由；构建产物须含 `.next/BUILD_ID`
- SQLite 在无持久化存储的部署环境会丢数据，生产建议 PostgreSQL