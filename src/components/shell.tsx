"use client";

import NotificationBell from "./NotificationBell";
import { StatusTag } from "@/components/ui/semi";

/**
 * 全站顶栏。
 * 侧边栏折叠开关已上移到 AppShell（固定定位），这里只保留标题区与右侧动作位，
 * 避免与 Shell 层的固定按钮重叠。
 */
export function Topbar({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/85 px-4 pl-14 backdrop-blur-md md:h-[58px] md:px-6 md:pl-14 lg:pl-[268px]">
      <div className="flex min-w-0 items-baseline gap-2">
        <h1 className="truncate text-base font-semibold tracking-tight">{title}</h1>
        {sub && <span className="hidden truncate text-sm text-muted-foreground sm:inline">{sub}</span>}
      </div>
      <div className="flex-1" />
      {children}
      <NotificationBell />
    </header>
  );
}

/**
 * 状态标签：复用共享层的 StatusTag（中文文案与语义色同源），
 * 保证 shell.Tag 与页面内 StatusTag 渲染一致。
 */
export function Tag({ s }: { s: string }) {
  return <StatusTag status={s} />;
}
