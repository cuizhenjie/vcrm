"use client";
import { useEffect, useState, useCallback } from "react";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  ButtonDanger,
  Card,
  DataTable,
  Notice,
  PageBody,
  Section,
  Select,
  StatCard,
  StatusTag,
  Tag,
} from "@/components/ui/semi";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Clock,
  Download,
  Lightbulb,
  Send,
  Square,
} from "lucide-react";

type Tpl = { id: string; name: string; reportStatus: string };

const money = (n?: number | null) =>
  n == null ? "—" : `¥${n.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signedMoney = (n?: number | null) =>
  n == null ? "—" : `${n < 0 ? "-" : ""}¥${Math.abs(n).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n?: number | null) => (n == null ? "—" : Math.round(n * 100) + "%");

export default function CampaignDetail({ params }: { params: { id: string } }) {
  const [data, setData] = useState<any>(null);
  const [sending, setSending] = useState(false);
  const [rtAudience, setRtAudience] = useState("intent");
  const [rtTpl, setRtTpl] = useState("");
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const load = useCallback(() => fetch(`/api/campaigns/${params.id}`).then((r) => r.json()).then(setData), [params.id]);
  const terminal = data?.campaign?.status === "done" || data?.campaign?.status === "stopped";
  useEffect(() => {
    load();
    if (terminal) return; // 终态(已完成/已停止)不再轮询，省去重复 funnel/roi 查询
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [load, terminal]);
  useEffect(() => { fetch("/api/templates").then((r) => r.json()).then((d) => setTpls((d as Tpl[]).filter((t) => t.reportStatus === "approved"))); }, []);
  // ⚠ 所有 hooks 必须在任何 early return 之前声明，否则违反 React Hooks 顺序规则
  if (!data?.campaign)
    return (
      <>
        <Topbar title="任务详情" sub="营销触达" />
        <PageBody>
          <Card>
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">加载中…</div>
          </Card>
        </PageBody>
      </>
    );
  const { campaign, stats } = data;

  const send = async () => {
    setSending(true);
    await fetch(`/api/campaigns/${params.id}/send`, { method: "POST" });
    setTimeout(load, 800);
  };
  const retarget = async () => {
    if (!rtTpl) return alert("请选择再营销文案");
    setSending(true);
    const r = await fetch("/api/campaigns", { method: "POST", body: JSON.stringify({
      name: `${campaign.name}·再营销`, type: "text_sms", templateId: rtTpl,
      source: { fromCampaignId: params.id, audience: rtAudience },
    }) }).then((r) => r.json());
    setSending(false);
    if (r.error) return alert(r.error);
    window.location.href = `/campaigns/${r.id}`;
  };
  const stop = async () => {
    if (!confirm("确定停止该任务？已发送的不可撤回，未发送的将不再发送。")) return;
    setSending(true);
    await fetch(`/api/campaigns/${params.id}/stop`, { method: "POST" });
    setSending(false); setTimeout(load, 600);
  };
  const rollout = async (force = false) => {
    setSending(true);
    const r = await fetch(`/api/campaigns/${params.id}/rollout`, { method: "POST", body: JSON.stringify({ force }) }).then((r) => r.json());
    if (r.error && !r.canForce) alert(r.error);
    setSending(false); setTimeout(load, 800);
  };
  const rate = (n: number) => (stats.total ? Math.round((n / stats.total) * 100) : 0);

  const recipientColumns = [
    { title: "手机号", dataIndex: "mobile", width: 130, render: (v: string) => <span className="font-mono">{v}</span> },
    {
      title: "流水号",
      dataIndex: "extno",
      width: 170,
      render: (v: string) => <span className="font-mono text-xs text-muted-foreground">{v}</span>,
    },
    { title: "发送状态", dataIndex: "sendStatus", width: 110, render: (v: string) => <StatusTag status={v} /> },
    {
      title: "送达",
      dataIndex: "deliveryStatus",
      width: 100,
      render: (v: string) => (v === "delivered" ? <StatusTag status="delivered" /> : <span className="text-muted-foreground">—</span>),
    },
    {
      title: "短链",
      dataIndex: "visited",
      width: 90,
      render: (v: boolean) => (v ? <span className="text-primary">已点击</span> : <span className="text-muted-foreground">—</span>),
    },
    { title: "意图标签", dataIndex: "intentTag", width: 110, render: (v: string | null) => v ?? "—" },
  ];
  const maxFunnel = Math.max(1, ...(data.funnel ?? []).map((f: any) => f.count));
  const metrics = [
    { k: "发送成功", v: stats.sent, s: `${rate(stats.sent)}%`, tone: "ok" as const },
    { k: "送达", v: stats.delivered, s: "回执确认", tone: "info" as const },
    { k: "短链点击", v: stats.visited, s: `${rate(stats.visited)}%`, tone: "info" as const },
    { k: "发送失败", v: stats.failed, s: "需重试", tone: "danger" as const },
    { k: "风控过滤", v: stats.filtered, s: "黑名单/敏感", tone: "warn" as const },
  ];
  return (
    <>
      <Topbar title={campaign.name} sub={campaign.scheduledAt ? `定时：${new Date(campaign.scheduledAt).toLocaleString("zh-CN")}` : "任务详情"}>
        <StatusTag status={campaign.status} />
        {["pending", "stopped"].includes(campaign.status) &&
          <Button onClick={send} disabled={sending} icon={<Send className="h-4 w-4" />} style={{ marginLeft: 8 }}>
            {sending ? "发送中…" : "开始发送"}
          </Button>}
        {campaign.status === "scheduled" &&
          <ButtonOutline onClick={send} disabled={sending} icon={<Send className="h-4 w-4" />} style={{ marginLeft: 8 }}>
            立即发送
          </ButtonOutline>}
        {["sending", "pending", "scheduled"].includes(campaign.status) &&
          <ButtonDanger onClick={stop} disabled={sending} icon={<Square className="h-4 w-4" />} style={{ marginLeft: 8 }}>
            停止任务
          </ButtonDanger>}
        <a
          href={`/api/campaigns/${params.id}/export`}
          className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary/50"
        >
          <Download className="h-4 w-4" />
          导出明细
        </a>
      </Topbar>
      <PageBody>
        {campaign.status === "scheduled" && (
          <Notice
            type="info"
            description={
              <span className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  已排期，将于 <b className="font-semibold">{new Date(campaign.scheduledAt).toLocaleString("zh-CN")}</b> 自动发送
                  {campaign.quietHours && <>（避扰时段顺延）</>}。调度器每分钟扫描一次。
                </span>
              </span>
            }
          />
        )}
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-5">
          {metrics.map((m) => (
            <StatCard key={m.k} label={m.k} value={m.v} hint={m.s} tone={m.tone} />
          ))}
        </div>
        {data.roi && (
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <StatCard label="活动营收" value={money(data.roi.revenue)} hint={`成交 ${data.roi.wonCount} 单`} tone="ok" />
            <StatCard label="活动成本" value={money(data.roi.cost)} hint={`已发送 × ${money(data.roi.unitCost)}`} tone="info" />
            <StatCard
              label="活动利润"
              value={signedMoney(data.roi.profit)}
              hint="营收 − 成本"
              tone={data.roi.profit >= 0 ? "ok" : "danger"}
            />
            <StatCard
              label="活动 ROI"
              value={pct(data.roi.roi)}
              hint={`ROAS ${data.roi.roas == null ? "—" : `${data.roi.roas.toFixed(2)}x`}`}
              tone={data.roi.roi == null || data.roi.roi >= 0 ? "info" : "danger"}
            />
          </div>
        )}
        {data.rollout && (
          <Card style={{ borderLeft: "4px solid var(--od-accent)" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-[280px] flex-1">
                <div className="mb-1 text-sm font-semibold text-foreground">
                  自动放量{data.campaign.rolledOut ? "（已放量）" : ""}
                </div>
                <div className="text-sm text-muted-foreground">
                  测试组 {data.rollout.testSent}/{data.rollout.testTotal} 已发送 · 放量组 {data.rollout.rolloutTotal} 人待投
                  {data.rollout.winnerLabel && <> · 当前赢家 <b className="text-success">变体 {data.rollout.winnerLabel}</b></>}
                </div>
                {data.rollout.reason && (
                  <div className={`mt-1 flex items-center gap-1 text-xs ${data.rollout.significant ? "text-success" : "text-warn"}`}>
                    {data.rollout.significant
                      ? <Check className="h-3.5 w-3.5 shrink-0" />
                      : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                    {data.rollout.reason}
                  </div>
                )}
                {/* P1-7 增强：显著性统计明细 */}
                {data.rollout.z !== undefined && (
                  <details className="mt-2 text-xs text-muted-foreground">
                    <summary className="flex cursor-pointer select-none items-center gap-1 hover:text-foreground">
                      <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                      查看显著性统计明细（z / p-value / 置信度）
                    </summary>
                    <div className="mt-2 grid grid-cols-2 gap-3 rounded bg-muted p-3 font-mono md:grid-cols-4">
                      <div>
                        <div className="text-[10px] text-muted-foreground">z 统计量</div>
                        <div className="text-sm font-semibold">{data.rollout.z.toFixed(4)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground">p-value</div>
                        <div className="text-sm font-semibold">{data.rollout.pValue.toFixed(4)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground">置信度</div>
                        <div className="text-sm font-semibold">{data.rollout.confidence}%</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground">最小样本</div>
                        <div className="text-sm font-semibold">{data.rollout.minSample}/组</div>
                      </div>
                      {data.rollout.winnerStats && data.rollout.runnerUpLabel && (
                        <>
                          <div className="col-span-2">
                            <div className="text-[10px] text-muted-foreground">赢家 {data.rollout.winnerLabel}</div>
                            <div className="text-sm">发送 {data.rollout.winnerStats.sent} · 点击 {data.rollout.winnerStats.visited} · CTR {pct(data.rollout.winnerStats.ctr)}</div>
                          </div>
                          <div className="col-span-2">
                            <div className="text-[10px] text-muted-foreground">亚军 {data.rollout.runnerUpLabel}</div>
                            <div className="text-sm">发送 {data.rollout.runnerUpStats?.sent ?? 0} · 点击 {data.rollout.runnerUpStats?.visited ?? 0} · CTR {pct(data.rollout.runnerUpStats?.ctr ?? 0)}</div>
                          </div>
                        </>
                      )}
                      <div className="col-span-2 flex items-start gap-1 text-[10px] leading-relaxed text-muted-foreground md:col-span-4">
                        <Lightbulb className="mt-px h-3 w-3 shrink-0" />
                        <span>
                          双比例 z 检验：p &lt; 0.05 + 样本量 ≥ {data.rollout.minSample}/组 才认为差异显著。
                          置信度 {data.rollout.confidence}% 表示「重复实验有多大概率重现此差异」。
                        </span>
                      </div>
                    </div>
                  </details>
                )}
              </div>
              {data.campaign.rolledOut ? (
                <Tag size="small" type="light" color="green">已放量赢家文案</Tag>
              ) : data.rollout.canRollout ? (
                data.rollout.significant ? (
                  <Button onClick={() => rollout(false)} disabled={sending}>
                    放量到赢家（{data.rollout.rolloutTotal} 人）
                  </Button>
                ) : (
                  <ButtonOutline onClick={() => { if (confirm("差异未达统计显著，仍要放量？可能选中假赢家。")) rollout(true); }} disabled={sending}>
                    仍要放量（不显著）
                  </ButtonOutline>
                )
              ) : (
                <span className="text-sm text-muted-foreground">测试阶段发送完成后可放量</span>
              )}
            </div>
          </Card>
        )}
        {data.variantStats?.length > 0 && (
          <Section
            title={
              <span>
                A/B 测试结果{" "}
                <span className="text-xs font-normal text-muted-foreground">点击率 = 点击 / 发送，绿色为当前领先</span>
              </span>
            }
          >
            <div className="space-y-3">
              {data.variantStats.map((v: any) => {
                const win = v.id === data.winnerId;
                const ctr = Math.round(v.ctr * 100);
                return (
                  <div key={v.id} className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${win ? "bg-success text-success-foreground" : "bg-primary/10 text-primary"}`}>{v.label}</span>
                    <div className="w-40 shrink-0">
                      <div className="truncate text-sm font-medium">{v.template}</div>
                      <div className="text-xs text-muted-foreground">发送 {v.sent} · 点击 {v.visited}</div>
                    </div>
                    <div className="h-7 flex-1 overflow-hidden rounded bg-muted">
                      <div className={`flex h-full items-center rounded px-2 text-xs font-medium text-primary-foreground transition-all ${win ? "bg-success" : "bg-primary"}`}
                        style={{ width: `${Math.max(ctr, ctr ? 8 : 0)}%` }}>{ctr}%</div>
                    </div>
                    {win && (
                      <Tag size="small" type="light" color="green" className="shrink-0">
                        领先
                      </Tag>
                    )}
                  </div>
                );
              })}
            </div>
          </Section>
        )}
        <Section
          title="转化漏斗"
          description="口径与数据中心一致：触及的最深档 · 环比=相对上一档，总转化=相对发送"
        >
          <div className="space-y-3">
            {(data.funnel ?? []).map((f: any, idx: number) => (
              <div key={f.key} className="grid grid-cols-[56px_1fr_140px] items-center gap-3 [&>*]:min-w-0">
                <div>
                  <div className="text-sm font-medium">{f.label}</div>
                  <div className="text-xs text-muted-foreground">第{idx + 1}档</div>
                </div>
                <div className="h-8 overflow-hidden rounded bg-muted">
                  <div className="flex h-full items-center rounded bg-primary px-2 text-xs font-medium text-primary-foreground transition-all"
                    style={{ width: `${Math.max((f.count / maxFunnel) * 100, f.count ? 5 : 0)}%` }}>{f.count}</div>
                </div>
                <div className="text-xs text-muted-foreground">
                  <div>环比 <b className="text-foreground">{idx === 0 ? "—" : pct(f.stepRate)}</b></div>
                  <div>总转化 <b className="text-foreground">{pct(f.totalRate)}</b></div>
                </div>
              </div>
            ))}
            {(data.funnel ?? []).length === 0 && <div className="text-sm text-muted-foreground">暂无漏斗数据</div>}
          </div>
        </Section>
        {data.audiences && stats.sent > 0 && (
          <Section
            title={
              <span>
                再营销{" "}
                <span className="text-xs font-normal text-muted-foreground">从本次响应人群圈出温热客户，二次触达提转化</span>
              </span>
            }
            style={{ borderLeft: "4px solid var(--od-accent)" }}
          >
            <div className="space-y-3">
              <div className="grid gap-2.5 md:grid-cols-3">
                {Object.entries(data.audiences).map(([key, a]: any) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRtAudience(key)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      rtAudience === key
                        ? "border-primary bg-info-soft"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-sm font-medium text-foreground">{a.label}</span>
                      <span className="text-lg font-bold tabular-nums text-primary">{a.count}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{a.desc}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={rtTpl}
                  onChange={(v) => setRtTpl(String(v))}
                  style={{ flex: 1, minWidth: 180 }}
                  placeholder="选择再营销文案（可换更有针对性的）"
                  aria-label="选择再营销文案"
                  showClear
                >
                  {tpls.map((t) => (
                    <Select.Option key={t.id} value={t.id}>
                      {t.name}
                    </Select.Option>
                  ))}
                </Select>
                <Button onClick={retarget} disabled={sending || !(data.audiences[rtAudience]?.count)}>
                  创建再营销活动（{data.audiences[rtAudience]?.count ?? 0} 人）
                </Button>
              </div>
            </div>
          </Section>
        )}
        <Section title="收件人明细" description="逐条查看发送、送达、点击与意图标签">
          <DataTable
            columns={recipientColumns}
            dataSource={campaign.recipients}
            rowKey="id"
            pagination={false}
            scroll={{ x: 760, y: 420 }}
            emptyText="暂无收件人记录"
          />
        </Section>
        <p className="text-xs text-muted-foreground">提示：状态报告 / 上行回复通过 <code>/api/webhooks/delivery</code>、<code>/api/webhooks/mo</code> 回填；可用 curl 模拟回调测试（见 README）。</p>
      </PageBody>
    </>
  );
}
