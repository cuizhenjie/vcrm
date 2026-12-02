/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 启用启动期钩子（启动时执行 src/instrumentation.ts，强制校验生产环境 AUTH_SECRET）
  experimental: {
    instrumentationHook: true,
    // coze-coding-dev-sdk 自带 node: 模块与重依赖，不能被打进 server bundle（会触发
    // "ev.v.add is not a function" 构建崩溃），改为运行时外部 require
    serverComponentsExternalPackages: ["coze-coding-dev-sdk"],
  },
};
export default nextConfig;
