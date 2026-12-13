"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Layout, SideSheet } from "@douyinfe/semi-ui";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import AppSidebar from "@/components/AppSidebar";

const { Sider, Content } = Layout;

/** 独立页（登录/注册/官网/收银台）：不套用后台壳层 */
const STANDALONE = ["/login", "/register", "/pay/mock", "/landing"];

/** 侧边栏展开宽度 / 折叠宽度（与原 shadcn sidebar 尺寸对齐） */
const WIDTH = 232;
const COLLAPSED_WIDTH = 56;

/**
 * 窄屏判定（< 1024px，与 Tailwind lg 断点一致）。
 * 窄屏下侧边栏改为 SideSheet 抽屉：固定 232px 侧栏会把内容区挤到只剩 ~150px，
 * 导致标题截断、表格不可读。
 */
function useIsNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return narrow;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const narrow = useIsNarrow();

  // 路由切换后自动收起抽屉（移动端点导航后应立刻看到内容）
  useEffect(() => {
    setDrawerOpen(false);
  }, [path]);

  if (path && STANDALONE.some((p) => path.startsWith(p))) return <>{children}</>;

  return (
    <Layout className="min-h-screen" style={{ minHeight: "100vh" }}>
      {/* 桌面端：常驻侧边栏 */}
      {!narrow && (
        <Sider
          className="border-r border-border bg-card"
          style={{
            width: collapsed ? COLLAPSED_WIDTH : WIDTH,
            minWidth: collapsed ? COLLAPSED_WIDTH : WIDTH,
            maxWidth: collapsed ? COLLAPSED_WIDTH : WIDTH,
            transition: "width 200ms cubic-bezier(0.2, 0, 1)",
            overflow: "hidden",
          }}
        >
          <div style={{ width: collapsed ? COLLAPSED_WIDTH : WIDTH }} className="h-full">
            <AppSidebar />
          </div>
        </Sider>
      )}

      <Content className="min-w-0" style={{ background: "transparent" }}>
        {/* 桌面折叠开关：常驻左上角（与顶栏标题靠 padding 错开） */}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="fixed left-3 top-3 z-40 hidden size-7 items-center justify-center rounded-md border border-border bg-background/90 text-muted-foreground backdrop-blur transition-colors hover:text-foreground lg:flex"
          style={{ left: collapsed ? COLLAPSED_WIDTH + 8 : WIDTH + 8 }}
          aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"}
          title={collapsed ? "展开侧边栏" : "收起侧边栏"}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>

        {/* 窄屏菜单开关：与顶栏同高对齐，点击拉出侧边栏抽屉 */}
        <button
          onClick={() => setDrawerOpen(true)}
          className="fixed left-3 top-[14px] z-40 flex size-7 items-center justify-center rounded-md border border-border bg-background/90 text-muted-foreground backdrop-blur transition-colors hover:text-foreground lg:hidden"
          aria-label="打开导航菜单"
          title="打开导航菜单"
        >
          <Menu className="size-4" />
        </button>

        {children}
      </Content>

      {/* 窄屏：侧边栏改为抽屉 */}
      {narrow && (
        <SideSheet
          visible={drawerOpen}
          onCancel={() => setDrawerOpen(false)}
          afterVisibleChange={(v) => !v && setDrawerOpen(false)}
          placement="left"
          width={WIDTH}
          closable
          headerStyle={{ display: "none" }}
          bodyStyle={{ padding: 0, height: "100%", overflow: "hidden" }}
        >
          <div style={{ width: WIDTH, height: "100%" }}>
            <AppSidebar />
          </div>
        </SideSheet>
      )}
    </Layout>
  );
}
