"use client";
import { useEffect, useMemo, useState } from "react";
import { Topbar } from "@/components/shell";
import {
  DataTable,
  PageBody,
  Section,
  Select,
  StatusTag,
  Tabs,
  Tag,
} from "@/components/ui/semi";

/* 意图匹配 → 语义标签键（StatusTag 负责语义色） */
const MATCH_TAG_KEY: Record<string, string> = { positive: "有意向", negative: "无意向", default: "未表态" };
const MATCH_OPTIONS: { value: string; label: string }[] = [
  { value: "positive", label: "有意向" },
  { value: "negative", label: "无意向" },
  { value: "default", label: "未表态" },
];
/* 送达状态 → 中文文案（与旧版 Tag 文案保持一致） */
const DELIVERY_LABEL: Record<string, string> = {
  delivered: "已送达",
  undelivered: "未送达",
  sent: "已发送",
  failed: "失败",
  pending: "待处理",
};
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("zh-CN") : "—");

/* Select 不接受空字符串 value，用哨兵值表示「全部」 */
const NONE = "__none__";

export default function ReportsPage() {
  const [tab, setTab] = useState<"delivery" | "mo">("delivery");
  const [delivery, setDelivery] = useState<any[]>([]);
  const [mo, setMo] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [moFilter, setMoFilter] = useState("");

  const loadDelivery = async () => {
    setLoading(true);
    const r = await fetch("/api/delivery-reports").then((r) => r.json());
    setDelivery(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  const loadMo = async () => {
    setLoading(true);
    const r = await fetch(`/api/mo-messages${moFilter ? `?matched=${moFilter}` : ""}`).then((r) => r.json());
    setMo(Array.isArray(r) ? r : []);
    setLoading(false);
  };

  useEffect(() => {
    if (tab === "delivery") loadDelivery();
    else loadMo();
  }, [tab, moFilter]);

  const deliveryColumns = useMemo(
    () => [
      {
        title: "时间",
        dataIndex: "reportedAt",
        width: 180,
        render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
      },
      {
        title: "手机号",
        dataIndex: "recipient",
        width: 150,
        render: (_: unknown, row: any) => (
          <span className="font-mono text-xs">{row.recipient?.mobile ?? "—"}</span>
        ),
      },
      {
        title: "状态",
        dataIndex: "status",
        width: 120,
        render: (s: string) => <StatusTag status={s} label={DELIVERY_LABEL[s] ?? s} />,
      },
    ],
    [],
  );

  const moColumns = useMemo(
    () => [
      {
        title: "时间",
        dataIndex: "receivedAt",
        width: 180,
        render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
      },
      {
        title: "手机号",
        dataIndex: "mobile",
        width: 150,
        render: (v: string) => <span className="font-mono text-xs">{v}</span>,
      },
      {
        title: "回复内容",
        dataIndex: "content",
        ellipsis: true,
      },
      {
        title: "意图",
        dataIndex: "matchedAttr",
        width: 120,
        render: (v: string) => (
          <StatusTag status={MATCH_TAG_KEY[v] ?? v ?? ""} label={MATCH_TAG_KEY[v] ?? v ?? ""} />
        ),
      },
    ],
    [],
  );

  return (
    <>
      <Topbar title="消息回执" sub="送达状态报告 · 上行回复查看" />
      <PageBody>
        <Tabs
          type="button"
          activeKey={tab}
          onChange={(k) => setTab(k as "delivery" | "mo")}
          tabList={[
            { itemKey: "delivery", tab: `送达回执（${delivery.length}）` },
            { itemKey: "mo", tab: `上行回复（${mo.length}）` },
          ]}
        >
          {/* ---------------- 送达回执 ---------------- */}
          <Tabs.TabPane itemKey="delivery">
            <Section
              title="送达回执"
              description="通道回调上报的送达状态"
              noBodyPadding
              extra={<Tag size="small" type="light" color="grey">{delivery.length} 条</Tag>}
            >
              <DataTable
                columns={deliveryColumns}
                dataSource={delivery}
                rowKey="id"
                loading={loading}
                pagination={false}
                scroll={{ x: 640 }}
                emptyText="暂无送达回执（需配置通道回调）"
              />
            </Section>
          </Tabs.TabPane>

          {/* ---------------- 上行回复 ---------------- */}
          <Tabs.TabPane itemKey="mo">
            <div className="space-y-4">
              <Section
                title="意图筛选"
                description="按上行回复命中的意图过滤"
                extra={<Tag size="small" type="light" color="grey">{mo.length} 条</Tag>}
              >
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Select
                    value={moFilter || NONE}
                    onChange={(v) => setMoFilter(v === NONE ? "" : String(v))}
                    style={{ width: 160 }}
                    aria-label="意图筛选"
                  >
                    <Select.Option value={NONE}>全部意图</Select.Option>
                    {MATCH_OPTIONS.map((o) => (
                      <Select.Option key={o.value} value={o.value}>{o.label}</Select.Option>
                    ))}
                  </Select>
                </div>
              </Section>

              <Section title="上行回复" description="客户主动回复的短信内容与命中意图" noBodyPadding>
                <DataTable
                  columns={moColumns}
                  dataSource={mo}
                  rowKey="id"
                  loading={loading}
                  pagination={false}
                  scroll={{ x: 760 }}
                  emptyText="暂无上行回复（需配置通道回调）"
                />
              </Section>
            </div>
          </Tabs.TabPane>
        </Tabs>
      </PageBody>
    </>
  );
}
