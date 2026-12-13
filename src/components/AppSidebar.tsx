"use client";

import { usePathname, useRouter } from "next/navigation";
import { Nav } from "@douyinfe/semi-ui";
import {
  IconActivity,
  IconEdit,
  IconHistogram,
  IconImage,
  IconKey,
  IconMail,
  IconPhone,
  IconColorPalette,
  IconPaperclip,
  IconSend,
  IconSetting,
  IconShield,
  IconStar,
  IconPriceTag,
  IconUser,
  IconUserGroup,
  IconExit,
  IconCoinMoney,
} from "@douyinfe/semi-icons";

/** 导航分组：与原 shadcn 侧边栏结构一一对应 */
const groups: { label: string; items: { href: string; name: string; icon: React.ReactNode }[] }[] = [
  {
    label: "工作台",
    items: [{ href: "/", name: "概览", icon: <IconHistogram /> }],
  },
  {
    label: "客户管理",
    items: [
      { href: "/customers", name: "客户导入", icon: <IconUserGroup /> },
      { href: "/customers/check", name: "手机号检测", icon: <IconPhone /> },
    ],
  },
  {
    label: "内容与话术",
    items: [
      { href: "/templates", name: "短信模板", icon: <IconMail /> },
      { href: "/signatures", name: "短信签名", icon: <IconEdit /> },
    ],
  },
  {
    label: "营销触达",
    items: [
      { href: "/campaigns", name: "触达任务", icon: <IconSend /> },
      { href: "/leads", name: "线索池", icon: <IconStar /> },
      { href: "/video", name: "视频生成", icon: <IconPaperclip /> },
      { href: "/image", name: "图片生成", icon: <IconImage /> },
      { href: "/canvas", name: "创意画布", icon: <IconColorPalette /> },
    ],
  },
  {
    label: "数据中心",
    items: [
      { href: "/analytics", name: "转化概览", icon: <IconHistogram /> },
      { href: "/reports", name: "消息回执", icon: <IconActivity /> },
    ],
  },
  {
    label: "商业化",
    items: [
      { href: "/settings", name: "租户与计费", icon: <IconCoinMoney /> },
      { href: "/pricing", name: "套餐定价", icon: <IconPriceTag /> },
      { href: "/recharge", name: "额度充值", icon: <IconKey /> },
    ],
  },
  {
    label: "团队与系统",
    items: [
      { href: "/members", name: "成员管理", icon: <IconUser /> },
      { href: "/sensitive-words", name: "敏感词库", icon: <IconShield /> },
      { href: "/intent-keywords", name: "意图词库", icon: <IconPriceTag /> },
      { href: "/webhooks", name: "Webhook 配置", icon: <IconSetting /> },
      { href: "/health", name: "系统健康", icon: <IconActivity /> },
    ],
  },
];

export default function AppSidebar() {
  const path = usePathname();
  const router = useRouter();

  // sendBeacon：页面跳转期间也能可靠送达的同源登出请求（fire-and-forget）
  const logout = () => {
    navigator.sendBeacon("/api/logout");
    window.location.href = "/login";
  };

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  // Nav items：分组用 Nav.Sub 展开；选中态走 Semi 的 selectedKeys（受控）
  const items = groups.map((g) => ({
    itemKey: g.label,
    text: g.label,
    items: g.items.map((it) => ({
      itemKey: it.href,
      text: it.name,
      icon: it.icon,
    })),
  }));

  // 当前路由对应的 itemKey；根路径 "/" 精确匹配，其余前缀匹配
  const selectedKey = groups.flatMap((g) => g.items).find((it) => active(it.href))?.href;

  // 默认展开当前路由所属分组，避免选中项藏在折叠分组里
  const currentGroup = groups.find((g) => g.items.some((it) => active(it.href)));
  const openKeys = currentGroup ? [currentGroup.label] : [];

  return (
    <Nav
      className="h-full"
      style={{ height: "100%" }}
      bodyStyle={{ height: "calc(100% - 52px)", overflow: "auto" }}
      items={items}
      selectedKeys={selectedKey ? [selectedKey] : []}
      openKeys={openKeys}
      onSelect={(data) => {
        const href = String(data.itemKey ?? "");
        if (href.startsWith("/") && href !== selectedKey) router.push(href);
      }}
      header={{
        logo: (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
            V
          </div>
        ),
        text: "VCRM",
      }}
      footer={{
        collapseButton: false,
        children: (
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            title="退出登录"
          >
            <IconExit />
            <span>退出登录</span>
          </button>
        ),
      }}
    />
  );
}
