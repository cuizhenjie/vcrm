"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Topbar } from "@/components/shell";
import CountUp from "@/components/motion/CountUp";
import { IconDownload, IconHistory, IconRefresh, IconSearch } from "@douyinfe/semi-icons";
import {
  Button,
  ButtonOutline,
  DataTable,
  Empty,
  Input,
  Modal,
  Notice,
  PageBody,
  Pagination,
  Section,
  Select,
  StatCard,
  StatusTag,
  Tag,
  Toast,
  type Tone,
} from "@/components/ui/semi";

type FollowStatus = "new" | "following" | "won" | "lost";

interface Lead {
  id: string;
  mobile: string;
  customerName: string | null;
  campaignName: string;
  intentTag: string;
  followStatus: FollowStatus;
  dealValue: number | null;
  followNote: string | null;
  followedAt: string | null;
  assignedTo: string | null;
  nextFollowAt: string | null;
  followResult: string | null;
  visited: boolean;
  createdAt: string;
  latestReply: { content: string; matchedAttr: string | null; receivedAt: string } | null;
}

interface Counts {
  total: number;
  byStatus: Record<FollowStatus, number>;
  byIntent: { positive: number; negative: number; neutral: number };
}

interface FollowLog {
  id: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  actor: string;
  createdAt: string;
}

const FOLLOW_LABELS: Record<FollowStatus, string> = { new: "待跟进", following: "跟进中", won: "已成交", lost: "已流失" };
const INTENT_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "全部意图" },
  { value: "positive", label: "有意向" },
  { value: "negative", label: "无意向" },
  { value: "default", label: "未表态" },
];
const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "全部状态" },
  { value: "new", label: "待跟进" },
  { value: "following", label: "跟进中" },
  { value: "won", label: "已成交" },
  { value: "lost", label: "已流失" },
];
const RESULT_LABELS = ["", "interested", "no_answer", "invalid", "deal", "lost"];
const RESULT_TEXT: Record<string, string> = { interested: "有意向", no_answer: "未接通", invalid: "无效", deal: "成交", lost: "流失" };
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("zh-CN") : "—");
const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};
const logTitle = (log: FollowLog) =>
  log.fromStatus && log.toStatus
    ? `${FOLLOW_LABELS[log.fromStatus as FollowStatus] ?? log.fromStatus} → ${FOLLOW_LABELS[log.toStatus as FollowStatus] ?? log.toStatus}`
    : "更新备注";

/* Semi Select 不接受空字符串 value，用哨兵值表示「未选择」 */
const NONE = "__none__";

export default function LeadsPage() {
  const [rows, setRows] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [intent, setIntent] = useState("all");
  const [status, setStatus] = useState("all");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [deals, setDeals] = useState<Record<string, string>>({});
  const [owners, setOwners] = useState<Record<string, string>>({});
  const [nextTimes, setNextTimes] = useState<Record<string, string>>({});
  const [logLead, setLogLead] = useState<Lead | null>(null);
  const [logs, setLogs] = useState<FollowLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [error, setError] = useState("");

  const params = useCallback(
    (withPage: boolean) => {
      const p = new URLSearchParams();
      if (intent !== "all") p.set("intent", intent);
      if (status !== "all") p.set("status", status);
      if (q) p.set("q", q);
      if (withPage) p.set("page", String(page));
      return p;
    },
    [intent, status, q, page],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/leads?${params(true).toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "加载失败");
      setRows(data.items ?? []);
      setCounts(data.counts ?? null);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setPageSize(data.pageSize ?? 20);
      setNotes(Object.fromEntries((data.items ?? []).map((r: Lead) => [r.id, r.followNote ?? ""])));
      setDeals(Object.fromEntries((data.items ?? []).map((r: Lead) => [r.id, r.dealValue == null ? "" : String(r.dealValue)])));
      setOwners(Object.fromEntries((data.items ?? []).map((r: Lead) => [r.id, r.assignedTo ?? ""])));
      setNextTimes(Object.fromEntries((data.items ?? []).map((r: Lead) => [r.id, toLocalInput(r.nextFollowAt)])));
      setError("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "加载失败";
      setError(msg);
      Toast.error({ content: msg });
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { load(); }, [load]);

  const exportHref = useMemo(() => `/api/leads/export?${params(false).toString()}`, [params]);

  const patch = async (id: string, body: {
    followStatus?: string;
    followNote?: string;
    dealValue?: number | null;
    assignedTo?: string;
    nextFollowAt?: string | null;
    followResult?: string | null;
  }) => {
    setSaving(id);
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "更新失败");
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "更新失败";
      setError(msg);
      Toast.error({ content: msg });
    } finally {
      setSaving(null);
    }
  };

  const saveNote = (lead: Lead) => {
    const next = (notes[lead.id] ?? "").trim();
    if (next === (lead.followNote ?? "")) return;
    void patch(lead.id, { followNote: next });
  };

  const saveDeal = (lead: Lead) => {
    const raw = (deals[lead.id] ?? "").trim();
    const next = raw === "" ? null : Number(raw);
    if (next !== null && (!Number.isFinite(next) || next < 0)) {
      Toast.error({ content: "成交金额需为大于等于 0 的数字" });
      setDeals((m) => ({ ...m, [lead.id]: lead.dealValue == null ? "" : String(lead.dealValue) }));
      return;
    }
    const rounded = next === null ? null : Math.round((next + Number.EPSILON) * 100) / 100;
    if (rounded === (lead.dealValue ?? null)) return;
    void patch(lead.id, { dealValue: rounded });
  };

  const saveOwner = (lead: Lead) => {
    const next = (owners[lead.id] ?? "").trim();
    if (next === (lead.assignedTo ?? "")) return;
    void patch(lead.id, { assignedTo: next });
  };

  const saveNextTime = (lead: Lead) => {
    const next = (nextTimes[lead.id] ?? "").trim();
    if (next === toLocalInput(lead.nextFollowAt)) return;
    void patch(lead.id, { nextFollowAt: next || null });
  };

  const search = (e: React.FormEvent) => { e.preventDefault(); setPage(1); setQ(qInput.trim()); };
  const reset = () => { setIntent("all"); setStatus("all"); setQ(""); setQInput(""); setPage(1); };

  const openLogs = async (lead: Lead) => {
    setLogLead(lead);
    setLogs([]);
    setLogsLoading(true);
    try {
      const res = await fetch(`/api/leads/logs?recipientId=${encodeURIComponent(lead.id)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "加载历史失败");
      setLogs(data.logs ?? []);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "加载历史失败";
      setError(msg);
      Toast.error({ content: msg });
    } finally {
      setLogsLoading(false);
    }
  };

  /* 表头列筛选（服务端语义）：把 Semi 列筛选值同步回 URL 过滤参数 */
  const handleTableChange = (changeInfo: any) => {
    const changeType = changeInfo?.extra?.changeType;
    if (changeType && changeType !== "filter") return;
    const list: any[] = Array.isArray(changeInfo?.filters) ? changeInfo.filters : [];
    const pick = (dataIndex: string): string | null => {
      const hit = list.find((f) => f && f.dataIndex === dataIndex);
      if (!hit) return null;
      const vals = Array.isArray(hit.filteredValue) ? hit.filteredValue : [];
      return vals.length ? String(vals[0]) : "all";
    };
    const nextIntent = pick("intentTag");
    const nextStatus = pick("followStatus");
    if (nextIntent !== null && nextIntent !== intent) { setIntent(nextIntent); setPage(1); }
    if (nextStatus !== null && nextStatus !== status) { setStatus(nextStatus); setPage(1); }
  };

  const summary: { k: string; v: number; s: string; tone: Tone }[] = counts
    ? [
        { k: "全部线索", v: counts.total, s: "有上行意图", tone: "info" },
        { k: "待跟进", v: counts.byStatus.new, s: "销售优先处理", tone: "warn" },
        { k: "跟进中", v: counts.byStatus.following, s: "已有动作", tone: "info" },
        { k: "已成交", v: counts.byStatus.won, s: "转化结果", tone: "ok" },
        { k: "有意向", v: counts.byIntent.positive, s: "最高优先级", tone: "ok" },
      ]
    : [];

  const columns = [
    {
      title: "客户",
      dataIndex: "customerName",
      width: 120,
      render: (v: string | null) => <span className="font-medium">{v ?? "—"}</span>,
    },
    {
      title: "手机号",
      dataIndex: "mobile",
      width: 130,
      render: (v: string) => <span className="font-mono text-xs">{v}</span>,
    },
    {
      title: "来源活动",
      dataIndex: "campaignName",
      width: 160,
      ellipsis: true,
    },
    {
      title: "意图",
      dataIndex: "intentTag",
      width: 110,
      filters: [
        { text: "有意向", value: "positive" },
        { text: "无意向", value: "negative" },
        { text: "未表态", value: "default" },
      ],
      filteredValue: intent === "all" ? [] : [intent],
      render: (v: string) => <StatusTag status={v || "未表态"} />,
    },
    {
      title: "最新回复",
      dataIndex: "latestReply",
      width: 260,
      render: (_: unknown, row: Lead) => (
        <div className="min-w-0">
          <div className="truncate" title={row.latestReply?.content ?? ""}>{row.latestReply?.content ?? "—"}</div>
          {row.latestReply && (
            <div className="mt-0.5 text-[11px] text-muted-foreground">{fmt(row.latestReply.receivedAt)}</div>
          )}
        </div>
      ),
    },
    {
      title: "负责人",
      dataIndex: "assignedTo",
      width: 130,
      render: (_: unknown, row: Lead) => (
        <Input
          size="small"
          value={owners[row.id] ?? ""}
          placeholder="负责人"
          disabled={saving === row.id}
          onChange={(v) => setOwners((m) => ({ ...m, [row.id]: v }))}
          onBlur={() => saveOwner(row)}
          style={{ width: 96 }}
        />
      ),
    },
    {
      title: "下次跟进",
      dataIndex: "nextFollowAt",
      width: 190,
      render: (_: unknown, row: Lead) => (
        <Input
          size="small"
          type="datetime-local"
          value={nextTimes[row.id] ?? ""}
          disabled={saving === row.id}
          onChange={(v) => setNextTimes((m) => ({ ...m, [row.id]: v }))}
          onBlur={() => saveNextTime(row)}
          style={{ width: 170 }}
        />
      ),
    },
    {
      title: "跟进状态",
      dataIndex: "followStatus",
      width: 140,
      filters: [
        { text: "待跟进", value: "new" },
        { text: "跟进中", value: "following" },
        { text: "已成交", value: "won" },
        { text: "已流失", value: "lost" },
      ],
      filteredValue: status === "all" ? [] : [status],
      render: (_: unknown, row: Lead) => (
        <Select
          size="small"
          value={row.followStatus}
          disabled={saving === row.id}
          onChange={(v) => patch(row.id, { followStatus: String(v) })}
          style={{ width: 104 }}
          aria-label="跟进状态"
        >
          {(Object.keys(FOLLOW_LABELS) as FollowStatus[]).map((v) => (
            <Select.Option key={v} value={v}>{FOLLOW_LABELS[v]}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      title: "结果",
      dataIndex: "followResult",
      width: 120,
      render: (_: unknown, row: Lead) => (
        <Select
          size="small"
          value={row.followResult ?? NONE}
          disabled={saving === row.id}
          onChange={(v) => patch(row.id, { followResult: v === NONE ? null : String(v) })}
          style={{ width: 96 }}
          aria-label="跟进结果"
        >
          {RESULT_LABELS.map((v) => (
            <Select.Option key={v || NONE} value={v || NONE}>{v ? RESULT_TEXT[v] ?? v : "—"}</Select.Option>
          ))}
        </Select>
      ),
    },
    {
      title: "成交额(元)",
      dataIndex: "dealValue",
      width: 130,
      render: (_: unknown, row: Lead) => (
        <Input
          size="small"
          type="number"
          min="0"
          step="0.01"
          value={deals[row.id] ?? ""}
          placeholder="0.00"
          disabled={saving === row.id}
          onChange={(v) => setDeals((m) => ({ ...m, [row.id]: v }))}
          onBlur={() => saveDeal(row)}
          style={{ width: 110 }}
        />
      ),
    },
    {
      title: "跟进备注",
      dataIndex: "followNote",
      width: 210,
      render: (_: unknown, row: Lead) => (
        <Input
          size="small"
          value={notes[row.id] ?? ""}
          placeholder="跟进备注"
          disabled={saving === row.id}
          onChange={(v) => setNotes((m) => ({ ...m, [row.id]: v }))}
          onBlur={() => saveNote(row)}
          style={{ width: 180 }}
        />
      ),
    },
    {
      title: "跟进时间",
      dataIndex: "followedAt",
      width: 170,
      render: (v: string | null) => <span className="text-xs text-muted-foreground">{fmt(v)}</span>,
    },
    {
      title: "历史",
      width: 90,
      render: (_: unknown, row: Lead) => (
        <ButtonOutline size="small" icon={<IconHistory />} onClick={() => openLogs(row)}>
          历史
        </ButtonOutline>
      ),
    },
  ];

  return (
    <>
      <Topbar title="线索池" sub="互动收件箱 · 上行回复转化跟进">
        <ButtonOutline icon={<IconDownload />} onClick={() => { window.location.href = exportHref; }}>
          导出 CSV
        </ButtonOutline>
      </Topbar>

      <PageBody>
        <div className="space-y-5">
          {error && (
            <Notice
              type="danger"
              title="操作未完成"
              description={error}
              closable
              onClose={() => setError("")}
            />
          )}

          {/* ---------------- 统计卡组 ---------------- */}
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-5">
            {summary.map((c, i) => (
              <div
                key={c.k}
                className="reveal"
                style={{ "--d": `${i * 60}ms` } as React.CSSProperties}
              >
                <StatCard label={c.k} value={<CountUp to={c.v} />} hint={c.s} tone={c.tone} />
              </div>
            ))}
          </div>

          {/* ---------------- 筛选工具栏 ---------------- */}
          <Section
            title="筛选线索"
            description="意图 / 跟进状态 / 关键词均可用于定位线索，表头筛选与此处同步"
            extra={
              <Tag size="small" type="light" color="grey">
                {loading ? "加载中…" : `共 ${total} 条 · 第 ${page}/${totalPages} 页`}
              </Tag>
            }
          >
            <form onSubmit={search} className="flex flex-wrap items-center justify-center gap-3">
              <Select
                value={intent}
                onChange={(v) => { setIntent(String(v)); setPage(1); }}
                style={{ width: 140 }}
                aria-label="意图筛选"
              >
                {INTENT_OPTIONS.map((o) => (
                  <Select.Option key={o.value} value={o.value}>{o.label}</Select.Option>
                ))}
              </Select>
              <Select
                value={status}
                onChange={(v) => { setStatus(String(v)); setPage(1); }}
                style={{ width: 140 }}
                aria-label="状态筛选"
              >
                {STATUS_OPTIONS.map((o) => (
                  <Select.Option key={o.value} value={o.value}>{o.label}</Select.Option>
                ))}
              </Select>
              <Input
                value={qInput}
                onChange={setQInput}
                prefix={<IconSearch />}
                placeholder="搜客户 / 手机号 / 活动 / 回复 / 备注"
                style={{ width: 320 }}
                aria-label="关键词搜索"
              />
              <Button htmlType="submit" icon={<IconSearch />}>
                搜索
              </Button>
              <ButtonOutline icon={<IconRefresh />} onClick={reset}>
                重置
              </ButtonOutline>
            </form>
          </Section>

          {/* ---------------- 线索表格 ---------------- */}
          <Section
            title="线索列表"
            description="负责人 / 下次跟进 / 状态 / 结果 / 成交额 / 备注可直接在表格内编辑，失焦即保存"
            noBodyPadding
            extra={<Tag size="small" type="light" color="grey">{rows.length} 行</Tag>}
          >
            <DataTable
              columns={columns}
              dataSource={rows}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ x: 1720 }}
              onChange={handleTableChange}
              emptyText={loading ? "加载中…" : "暂无线索 — 客户上行回复命中意图后会出现在这里"}
            />
            <div className="flex items-center justify-end border-t border-border-soft px-4 py-3">
              <Pagination
                currentPage={page}
                pageSize={pageSize}
                total={total}
                onPageChange={(p) => setPage(p)}
                showTotal
                size="small"
              />
            </div>
          </Section>
        </div>
      </PageBody>

      {/* ---------------- 跟进历史弹窗 ---------------- */}
      <Modal
        title="跟进历史"
        visible={!!logLead}
        onCancel={() => setLogLead(null)}
        footer={
          <Button type="tertiary" theme="light" onClick={() => setLogLead(null)}>
            关闭
          </Button>
        }
        width={640}
      >
        <div className="space-y-3">
          <div className="text-xs text-muted-foreground">
            {logLead?.customerName ?? logLead?.mobile} · {logLead?.campaignName}
          </div>
          {logsLoading && <div className="py-6 text-center text-sm text-muted-foreground">加载中…</div>}
          {!logsLoading && logs.length === 0 && <Empty description="暂无跟进记录" />}
          {logs.map((log) => (
            <div key={log.id} className="border-b border-border-soft pb-3 last:border-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-medium">{logTitle(log)}</div>
                <div className="shrink-0 text-xs text-muted-foreground">{fmt(log.createdAt)}</div>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">操作人：{log.actor}</div>
              {log.note !== null && (
                <div className="mt-2 whitespace-pre-line rounded bg-secondary px-2 py-1.5 text-sm text-muted-foreground">
                  {log.note || "（清空）"}
                </div>
              )}
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
