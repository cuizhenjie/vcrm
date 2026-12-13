import "@douyinfe/semi-ui/dist/css/semi.min.css";
import "./globals.css";
import "./semi.css";
import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import ShaderBackground from "@/components/shaders/ShaderBackground";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "VCRM · 短信触达", description: "5G 互动营销触达平台 — 短信触达 MVP" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={cn(GeistSans.variable, GeistMono.variable)}>
      <body>
        {/* 全站共享单实例 WebGL 流光背景（随路由自适应变体，WebGL 不可用时 CSS 渐变兜底） */}
        <ShaderBackground />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
