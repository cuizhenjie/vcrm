"use client";

import { useEffect, useMemo, useState } from "react";
import { Topbar } from "@/components/shell";
import Link from "next/link";
import { Card, DataTable, PageBody, Section, StatCard, Tag } from "@/components/ui/semi";

const FOLLOW_LABELS: Record<string, string> = { new: "待跟进", following: "跟进中", won: "已成交", lost: "已流失" };
const pct = (n: number) => Math.round(n * 100) + "%";
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("zh-CN") : "—");
const money = (n?: number | null) =>
  n == null ? "—" : `¥${n.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signedMoney = (n?: number | null) =>
  n == null ? "—" : `${n < 0 ? "-" : ""}¥${Math.abs(n).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ratioPct = (n?: number | null) => (n == null ? "—" : Math.round(n * 100) + "%");
const multiple = (n?: number | null) => (n == null ? "—" : `${n.toFixed(2)}x`);
const logTitle = (log: any) =>
  log.fromStatus && log.toStatus
    ? `${FOLLOW_LABELS[log.fromStatus] ?? log.fromStatus} → ${FOLLOW_LABELS[log.toStatus] ?? log.toStatus}`
    : "更新备注";

export default function Analytics() {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then(setD);
  }, []);

  const campaignColumns = useMemo(
    () => [
      {
        title: "活动",
        dataIndex: "name",
        render: (name: string, row: any) => (
          <Link href={`/campaigns/${row.id}`} className="font-medium text-foreground hover:text-primary hover:underline">
            {name}
          </Link>
        ),
      },
      { title: "发送", dataIndex: "sent", width: 90, render: (v: number) => <span className="tabular-nums">{v}</span> },
      {
        title: "点击率",
        dataIndex: "ctr",
        width: 100,
        sorter: (a: any, b: any) => a.ctr - b.ctr,
        render: (v: number) => <b className="tabular-nums text-primary">{Math.round(v * 100)}%</b>,
      },
      { title: "成交", dataIndex: "wonCount", width: 90, render: (v: number) => <span className="tabular-nums">{v}</span> },
      { title: "营收", dataIndex: "revenue", width: 120, render: (v: number) => <span className="tabular-nums">{money(v)}</span> },
      {
        title: "成本",
        dataIndex: "cost",
        width: 120,
        render: (v: number) => <span className="tabular-nums text-muted-foreground">{money(v)}</span>,
      },
      {
        title: "ROI",
        dataIndex: "roi",
        width: 100,
        sorter: (a: any, b: any) => (a.roi ?? -Infinity) - (b.roi ?? -Infinity),
        render: (v: number | null) => (
          <b className={v == null || v >= 0 ? "tabular-nums text-primary" : "tabular-nums text-danger"}>{ratioPct(v)}</b>
        ),
      },
      {
        title: "操作",
        width: 80,
        render: (_: unknown, row: any) => (
          <Link href={`/campaigns/${row.id}`} className="text-xs text-primary hover:underline">
            详情
          </Link>
        ),
      },
    ],
    [],
  );


  if (!d) {
    return (
      <>
        <Topbar title="数据中心" sub="组织级转化概览" />
        <PageBody>
          <Card>
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">加载中…</div>
          </Card>
        </PageBody>
      </>
    );
  }

  const { summary, days, topCampaigns, funnel = [], recentFollowLogs = [], roi } = d;
  const maxSent = Math.max(1, ...days.map((x: any) => x.sent));
  const maxFunnel = Math.max(1, ...funnel.map((x: any) => x.count));

  const cards = [
    { k: "有效客户", v: summary.totalCustomers },
    { k: "触达任务", v: summary.totalCampaigns },
    { k: "累计发送", v: summary.totalSent },
    { k: "累计点击", v: summary.totalVisited },
    { k: "整体点击率", v: Math.round(summary.overallCtr * 100) + "%" },
  ];

  const roiCards = roi
    ? [
        { k: "成交营收", v: money(roi.revenue), s: `成交 ${roi.wonCount} 单`, tone: "ok" as const },
        { k: "短信成本", v: money(roi.cost), s: `单价 ${money(roi.unitCost)}/条`, tone: "info" as const },
        {
          k: "利润",
          v: signedMoney(roi.profit),
          s: "营收 − 成本",
          tone: (roi.profit >= 0 ? "ok" : "danger") as "ok" | "danger",
        },
        {
          k: "ROI",
          v: ratioPct(roi.roi),
          s: `ROAS ${multiple(roi.roas)}`,
          tone: (roi.roi == null || roi.roi >= 0 ? "info" : "danger") as "info" | "danger",
        },
        { k: "客单价", v: money(roi.avgDeal), s: "营收 / 成交", tone: "info" as const },
        { k: "获客成本", v: money(roi.cac), s: "成本 / 成交", tone: "info" as const },
      ]
    : [];

  return (
    <>
      <Topbar title="数据中心" sub="组织级转化概览" />
      <PageBody>
        <div className="space-y-5">
          {/* 总览指标 */}
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-5">
            {cards.map((c) => (
              <StatCard key={c.k} label={c.k} value={<span className="stat-num">{c.v}</span>} tone="info" />
            ))}
          </div>

          {/* ROI 指标 */}
          {roi && (
            <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
              {roiCards.map((c) => (
                <StatCard key={c.k} label={c.k} value={c.v} hint={c.s} tone={c.tone} />
              ))}
            </div>
          )}

          {/* 趋势图 */}
          <Section title="近 14 天发送 / 点击趋势" description="浅色为发送量，深色为点击量">
            <div className="flex h-40 items-end gap-1.5">
              {days.map((day: any) => (
                <div key={day.date} className="group flex flex-1 flex-col items-center gap-1">
                  <div className="relative flex w-full flex-col items-center justify-end" style={{ height: "130px" }}>
                    <div className="relative w-full rounded-t bg-primary/20" style={{ height: `${(day.sent / maxSent) * 100}%` }}>
                      <div
                        className="absolute inset-x-0 bottom-0 rounded-t bg-primary"
                        style={{ height: `${day.sent ? (day.clicks / day.sent) * 100 : 0}%` }}
                      />
                    </div>
                    <div className="absolute -top-5 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                      {day.sent}发/{day.clicks}点
                    </div>
                  </div>
                  <div className="text-[10px] text-muted-foreground">{day.date}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-sm bg-primary/20" />发送
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-sm bg-primary" />点击
              </span>
            </div>
          </Section>

          {/* 转化漏斗 */}
          <Section
            title="组织级转化漏斗"
            description="口径：触及的最深档（回复即代表已触及）· 环比=相对上一档，总转化=相对发送"
          >
            {funnel.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">暂无漏斗数据</div>
            ) : (
              <div className="space-y-3">
                {funnel.map((f: any, idx: number) => (
                  <div key={f.key} className="grid grid-cols-[56px_1fr_140px] items-center gap-3 [&>*]:min-w-0">
                    <div>
                      <div className="text-sm font-medium">{f.label}</div>
                      <div className="text-xs text-muted-foreground">第{idx + 1}档</div>
                    </div>
                    <div className="h-8 overflow-hidden rounded bg-muted">
                      <div
                        className="flex h-full items-center rounded bg-primary px-2 text-xs font-medium text-primary-foreground transition-all"
                        style={{ width: `${Math.max((f.count / maxFunnel) * 100, f.count ? 5 : 0)}%` }}
                      >
                        {f.count}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <div>
                        环比 <b className="text-foreground">{idx === 0 ? "—" : pct(f.stepRate)}</b>
                      </div>
                      <div>
                        总转化 <b className="text-foreground">{pct(f.totalRate)}</b>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* 活动表现表 */}
          <Section
            title="活动表现"
            description="按 ROI 排序查看各触达任务的转化质量"
            extra={<Tag size="small" type="light" color="grey">{topCampaigns.length} 个活动</Tag>}
            noBodyPadding
          >
            <DataTable
              columns={campaignColumns}
              dataSource={topCampaigns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 880 }}
              emptyText="暂无已发送活动"
            />
          </Section>

          {/* 跟进动态 */}
          <Section title="最近跟进动态" description="团队对线索的最新处理记录">
            {recentFollowLogs.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">暂无跟进动态</div>
            ) : (
              <div className="space-y-3">
                {recentFollowLogs.map((log: any) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 border-b border-border-soft pb-3 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {log.recipient.customerName ?? log.recipient.mobile}
                        <span className="font-normal text-muted-foreground"> · {log.recipient.campaignName}</span>
                      </div>
                      <div className="mt-0.5 text-sm text-muted-foreground">{logTitle(log)}</div>
                      {log.note !== null && (
                        <div className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{log.note || "（清空）"}</div>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-xs text-muted-foreground">
                      <div>{log.actor}</div>
                      <div>{fmt(log.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      </PageBody>
    </>
  );
}
