"use client";

/**
 * 触达任务列表表格（客户端组件）
 * ---------------------------------------------------------------------------
 * 列定义含 render 函数，不能从服务端组件传入客户端组件；
 * 因此把「列定义」与「表格渲染」整体放在客户端侧，服务端只传纯数据行。
 */

import Link from "next/link";
import SemiDataTable from "@/components/semi-data-table";
import { StatusTag, Tag } from "@/components/ui/semi";

const TYPE_LABEL: Record<string, string> = {
  text_sms: "文本短信",
  video_sms: "视频短信",
  flash: "闪信",
  text: "文本",
  mms: "彩信",
};

export default function CampaignsTable({ rows }: { rows: any[] }) {
  const columns = [
    {
      title: "任务名称",
      dataIndex: "name",
      render: (name: string, row: any) => (
        <Link href={`/campaigns/${row.id}`} className="font-medium text-foreground hover:text-primary hover:underline">
          {name}
        </Link>
      ),
    },
    {
      title: "类型",
      dataIndex: "type",
      width: 110,
      render: (t: string) => (
        <Tag size="small" type="light" color="grey">
          {TYPE_LABEL[t] ?? t}
        </Tag>
      ),
    },
    { title: "状态", dataIndex: "status", width: 110, render: (s: string) => <StatusTag status={s} /> },
    {
      title: "发送进度",
      dataIndex: "total",
      width: 190,
      render: (_: unknown, row: any) => {
        const total = row.total ?? 0;
        const sent = row.sent ?? 0;
        const pct = total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0;
        return (
          <div className="min-w-[150px]">
            <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
              <span className="tabular-nums">
                {sent} / {total}
              </span>
              <span className="tabular-nums">{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      title: "创建时间",
      dataIndex: "createdAt",
      width: 170,
      render: (v: string) => <span className="text-xs text-muted-foreground">{new Date(v).toLocaleString("zh-CN")}</span>,
    },
    {
      title: "操作",
      width: 90,
      render: (_: unknown, row: any) => (
        <Link href={`/campaigns/${row.id}`} className="text-xs text-primary hover:underline">
          详情
        </Link>
      ),
    },
  ];

  return (
    <SemiDataTable
      columns={columns}
      dataSource={rows}
      rowKey="id"
      pagination={false}
      scroll={{ x: 900 }}
      emptyText="暂无任务，点击右上角新建一次触达"
    />
  );
}
