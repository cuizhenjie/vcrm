"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Badge, Button, Empty, Popover } from "@douyinfe/semi-ui";

/**
 * 顶栏通知铃铛。统一走 Semi：Button + Badge 计数 + Popover 浮层，
 * 失焦/点击外部时自动关闭（clickToHide），无需手写 document 级 mousedown 监听。
 */
export default function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [list, setList] = useState<any[]>([]);
  const [visible, setVisible] = useState(false);

  const load = async () => {
    try {
      const r = await fetch("/api/notifications").then((r) => r.json());
      setUnread(r.unreadCount ?? 0);
      setList(r.list ?? []);
    } catch {
      // 轮询失败静默降级：通知不阻塞主流程
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // 30s 轮询未读数
    return () => clearInterval(t);
  }, []);

  const markAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH" });
    setUnread(0);
    setList(list.map((n: any) => ({ ...n, read: true })));
  };

  const onVisibleChange = (v: boolean) => {
    setVisible(v);
    if (v && unread > 0) markAllRead();
  };

  const panel = (
    <div className="w-80 max-w-[80vw]">
      <div className="flex items-center justify-between border-b border-[var(--semi-color-border)] px-4 py-2.5">
        <span className="text-sm font-semibold text-[var(--semi-color-text-0)]">通知</span>
        {unread > 0 && (
          <span className="text-xs text-[var(--semi-color-link)]">{unread} 条未读</span>
        )}
      </div>
      {list.length === 0 ? (
        <Empty title="暂无通知" className="py-6" />
      ) : (
        <ul className="max-h-80 divide-y divide-[var(--semi-color-border)] overflow-y-auto">
          {list.map((n: any) => (
            <li key={n.id} className="px-4 py-2.5">
              <div className="text-sm font-medium text-[var(--semi-color-text-0)]">
                {n.title ?? n.type}
              </div>
              <div className="mt-0.5 text-xs text-[var(--semi-color-text-3)]">
                {n.body ?? n.message ?? ""}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <Popover
      visible={visible}
      onVisibleChange={onVisibleChange}
      trigger="click"
      clickToHide={false}
      position="bottomRight"
      content={panel}
      showArrow={false}
    >
      <Badge type="danger" theme="solid" count={unread} overflowCount={9} position="rightTop" className="notif-badge">
        <Button
          theme="borderless"
          size="small"
          aria-label="通知"
          icon={<Bell className="size-4" />}
        />
      </Badge>
    </Popover>
  );
}
