"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  DataTable,
  Notice,
  PageBody,
  Progress,
  Section,
  StatCard,
  StatusTag,
  STATUS_LABEL,
} from "@/components/ui/semi";
import CountUp from "@/components/motion/CountUp";

const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("zh-CN") : "—");
const fen = (n?: number | null) => n == null ? "—" : `¥${(n / 100).toFixed(2)}`;

export default function SettingsPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  useEffect(() => {
    fetch("/api/tenant/overview").then((r) => r.json()).then(setData);
    fetch("/api/invoices").then((r) => r.json()).then((d) => setInvoices(Array.isArray(d) ? d : []));
  }, []);

  if (!data) {
    return (
      <>
        <Topbar title="租户与计费" sub="商业化运营 · 套餐 / 额度 / 发送审计" />
        <PageBody>
          <Notice type="info" title="加载中…" description="正在获取租户概览、额度账本与发送审计数据" />
        </PageBody>
      </>
    );
  }

  const plan = data.subscription?.plan;
  const subStatus = data.subscription?.status;

  return (
    <>
      <Topbar title="租户与计费" sub="商业化运营 · 套餐 / 额度 / 发送审计">
        <ButtonOutline onClick={() => router.push("/pricing")}>套餐升级</ButtonOutline>
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push("/recharge")}>
          充值额度
        </Button>
      </Topbar>
      <PageBody>
        <div className="space-y-5">
          {/* 商业化概览 */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <StatCard label="租户" value={data.tenant.name} hint={data.tenant.slug} tone="info" />
            <StatCard
              label="短信余额"
              value={<CountUp to={data.balance} />}
              hint="发送前实时预扣"
              tone="ok"
            />
            <StatCard
              label="当前套餐"
              value={plan?.name ?? "—"}
              hint={`含 ${plan?.smsIncluded ?? 0} 条`}
              tone="info"
            />
            <StatCard
              label="订阅状态"
              value={
                subStatus ? (
                  <StatusTag status={subStatus} />
                ) : (
                  "—"
                )
              }
              hint={`单价 ${fen(plan?.unitPriceFen)}/条`}
              tone={subStatus === "active" ? "ok" : subStatus ? "warn" : "neutral"}
            />
          </div>

          {/* 额度与发送 */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Section title="额度账本" description="充值 / 预扣 / 释放流水" noBodyPadding>
              <DataTable
                columns={[
                  {
                    title: "时间",
                    dataIndex: "createdAt",
                    render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
                  },
                  {
                    title: "变动",
                    dataIndex: "delta",
                    render: (v: number) => (
                      <span className={v >= 0 ? "font-semibold text-success" : "font-semibold text-danger"}>
                        {v}
                      </span>
                    ),
                  },
                  {
                    title: "余额",
                    dataIndex: "balanceAfter",
                    render: (v: number) => <span className="tabular-nums">{v ?? "—"}</span>,
                  },
                  {
                    title: "原因",
                    dataIndex: "reason",
                    render: (v: string) => <StatusTag status={v} />,
                  },
                ]}
                dataSource={data.ledger ?? []}
                rowKey="id"
                pagination={false}
                scroll={{ y: 300 }}
                emptyText="暂无账本"
              />
            </Section>

            <Section title="最近发送尝试" description="通道回执与失败原因" noBodyPadding>
              <DataTable
                columns={[
                  {
                    title: "时间",
                    dataIndex: "createdAt",
                    render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
                  },
                  {
                    title: "通道",
                    dataIndex: "provider",
                    render: (v: string) => <span className="text-foreground">{STATUS_LABEL[v] ?? v}</span>,
                  },
                  {
                    title: "状态",
                    dataIndex: "status",
                    render: (v: string) => <StatusTag status={v} />,
                  },
                  {
                    title: "错误",
                    dataIndex: "errorCode",
                    render: (v: string) => <span className="text-xs text-muted-foreground">{v ?? "—"}</span>,
                  },
                ]}
                dataSource={data.attempts ?? []}
                rowKey="id"
                pagination={false}
                scroll={{ y: 300 }}
                emptyText="暂无发送尝试"
              />
            </Section>
          </div>

          {/* 任务与名单 */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Section title="发送任务" description="批次阶段与执行进度" noBodyPadding>
              <DataTable
                columns={[
                  {
                    title: "创建时间",
                    dataIndex: "createdAt",
                    render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
                  },
                  {
                    title: "阶段",
                    dataIndex: "phase",
                    render: (v: string) => <span className="text-foreground">{v ? (STATUS_LABEL[v] ?? v) : "全部人群"}</span>,
                  },
                  {
                    title: "状态",
                    dataIndex: "status",
                    render: (v: string) => <StatusTag status={v} />,
                  },
                  {
                    title: "进度",
                    dataIndex: "processed",
                    render: (_: unknown, row: any) => {
                      const pct = row.total ? Math.round(((row.processed || 0) / row.total) * 100) : 0;
                      return (
                        <div className="flex items-center gap-2">
                          <div className="w-24">
                            <Progress percent={pct} showInfo={false} />
                          </div>
                          <span className="tabular-nums text-xs text-muted-foreground">
                            {row.processed}/{row.total}
                          </span>
                        </div>
                      );
                    },
                  },
                ]}
                dataSource={data.jobs ?? []}
                rowKey="id"
                pagination={false}
                scroll={{ y: 300 }}
                emptyText="暂无任务"
              />
            </Section>

            <Section title="退订/抑制名单" description="不再接收触达的号码" noBodyPadding>
              <DataTable
                columns={[
                  {
                    title: "手机号",
                    dataIndex: "mobile",
                    render: (v: string) => <span className="font-mono text-foreground">{v}</span>,
                  },
                  {
                    title: "原因",
                    dataIndex: "reason",
                    render: (v: string) => <StatusTag status={v} />,
                  },
                  {
                    title: "来源",
                    dataIndex: "source",
                    render: (v: string) => (
                      <span className="text-xs text-muted-foreground">{v ? (STATUS_LABEL[v] ?? v) : "—"}</span>
                    ),
                  },
                  {
                    title: "时间",
                    dataIndex: "createdAt",
                    render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
                  },
                ]}
                dataSource={data.suppressions ?? []}
                rowKey="id"
                pagination={false}
                scroll={{ y: 300 }}
                emptyText="暂无抑制号码"
              />
            </Section>
          </div>

          <Section title="外部事件队列" description="Webhook / 回执等外部事件的投递与重试" noBodyPadding>
            <DataTable
              columns={[
                {
                  title: "时间",
                  dataIndex: "createdAt",
                  render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
                },
                {
                  title: "事件",
                  dataIndex: "type",
                  render: (v: string) => <span className="text-foreground">{STATUS_LABEL[v] ?? v}</span>,
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (v: string) => <StatusTag status={v} />,
                },
                {
                  title: "尝试",
                  dataIndex: "attempts",
                  render: (v: number) => <span className="tabular-nums">{v}</span>,
                },
              ]}
              dataSource={data.events ?? []}
              rowKey="id"
              pagination={false}
              scroll={{ y: 300 }}
              emptyText="暂无外部事件"
            />
          </Section>

          <Section title="账单记录" description="订阅周期账单与支付状态" noBodyPadding>
            <DataTable
              columns={[
                {
                  title: "账单周期",
                  dataIndex: "periodStart",
                  render: (v: string, row: any) => (
                    <span className="text-xs text-muted-foreground">{fmt(v)} ~ {fmt(row.periodEnd)}</span>
                  ),
                },
                {
                  title: "金额",
                  dataIndex: "amountYuan",
                  render: (v: number) => <span className="font-semibold">¥{v}</span>,
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (v: string) => <StatusTag status={v} />,
                },
                {
                  title: "支付时间",
                  dataIndex: "paidAt",
                  render: (v: string) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
                },
              ]}
              dataSource={invoices}
              rowKey="id"
              pagination={false}
              scroll={{ y: 300 }}
              emptyText="暂无账单"
            />
          </Section>
        </div>
      </PageBody>
    </>
  );
}
