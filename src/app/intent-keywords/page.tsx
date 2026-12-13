"use client";
import { useEffect, useState } from "react";
import { Topbar } from "@/components/shell";
import {
  Button,
  DataTable,
  Notice,
  PageBody,
  RowAction,
  Section,
  Select,
  StatCard,
  StatusTag,
  Tag,
  TextArea,
  Toolbar,
} from "@/components/ui/semi";

const INTENT_LABEL: Record<string, string> = { positive: "有意向", negative: "无意向", unsubscribe: "退订" };

type Keyword = { id: string; word: string; intent: string; status: string };

export default function IntentKeywordsPage() {
  const [list, setList] = useState<Keyword[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [intent, setIntent] = useState("positive");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState<"info" | "danger">("info");

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/intent-keywords").then((r) => r.json());
    setList(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    const words = input.split(/[\n,，]/).map((w) => w.trim()).filter(Boolean);
    if (words.length === 0) return;
    setBusy(true); setMsg("");
    const r = await fetch("/api/intent-keywords", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ words: words.map((w) => ({ word: w, intent })) }),
    });
    const j = await r.json();
    setBusy(false);
    if (r.ok) {
      setMsgKind("info");
      setMsg(`新增 ${j.added} 个`);
      setInput("");
      load();
    } else {
      setMsgKind("danger");
      setMsg(j.error || "添加失败");
    }
  };

  const toggle = async (id: string, cur: string) => {
    const status = cur === "active" ? "inactive" : "active";
    const r = await fetch(`/api/intent-keywords/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
    });
    if (!r.ok) { setMsgKind("danger"); setMsg("操作失败"); return; }
    load();
  };

  const del = async (id: string) => {
    if (!confirm("删除该词？")) return;
    const r = await fetch(`/api/intent-keywords/${id}`, { method: "DELETE" });
    if (!r.ok) { setMsgKind("danger"); setMsg("删除失败"); return; }
    load();
  };

  const positiveCount = list.filter((w) => w.intent === "positive").length;
  const negativeCount = list.filter((w) => w.intent === "negative").length;

  return (
    <>
      <Topbar title="意图词库" sub="上行回复意图匹配 · 数据驱动（替代硬编码）" />
      <PageBody>
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3.5">
            <StatCard label="词库总量" value={list.length} hint="自定义意图词" tone="info" />
            <StatCard label="有意向" value={positiveCount} hint="触发跟进话术" tone="ok" />
            <StatCard label="无意向" value={negativeCount} hint="触发停止跟进" tone="danger" />
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <Toolbar
              title="批量添加"
              description="每行一个词，或用逗号分隔；DB 词优先于内置兜底词"
              extra={<Tag size="small" type="light" color="grey">匹配优先级：退订 → 无意向 → 有意向</Tag>}
            />
            <div className="grid gap-3 md:grid-cols-[1fr_180px]">
              <TextArea
                value={input}
                onChange={setInput}
                autosize={{ minRows: 4, maxRows: 10 }}
                placeholder="每行一个词，或用逗号分隔"
              />
              <div className="flex flex-col gap-2">
                <Select
                  value={intent}
                  onChange={(v) => setIntent(String(v))}
                  style={{ width: "100%" }}
                  aria-label="意图类型"
                >
                  <Select.Option value="positive">有意向</Select.Option>
                  <Select.Option value="negative">无意向</Select.Option>
                  <Select.Option value="unsubscribe">退订</Select.Option>
                </Select>
                <Button onClick={add} loading={busy}>{busy ? "添加中…" : "添加"}</Button>
              </div>
            </div>
            {msg && (
              <div className="mt-3">
                <Notice type={msgKind} description={msg} closable onClose={() => setMsg("")} />
              </div>
            )}
          </div>

          <Section
            title="词库列表"
            description="未命中任何词时标记为「未表态」"
            extra={<Tag size="small" type="light" color="grey">{list.length} 词</Tag>}
            noBodyPadding
          >
            <DataTable
              columns={[
                {
                  title: "关键词",
                  dataIndex: "word",
                  render: (v: string) => <span className="font-medium text-foreground">{v}</span>,
                },
                {
                  title: "意图",
                  dataIndex: "intent",
                  render: (v: string) => {
                    const label = INTENT_LABEL[v] ?? v;
                    return <StatusTag status={label} label={label} />;
                  },
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (v: string) => <StatusTag status={v} />,
                },
                {
                  title: "操作",
                  width: 140,
                  render: (_: unknown, row: Keyword) => (
                    <div className="flex items-center gap-1">
                      <RowAction onClick={() => toggle(row.id, row.status)}>
                        {row.status === "active" ? "停用" : "启用"}
                      </RowAction>
                      <RowAction danger onClick={() => del(row.id)}>删除</RowAction>
                    </div>
                  ),
                },
              ]}
              dataSource={list}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ y: 420 }}
              emptyText="暂无自定义意图词（使用内置兜底词）"
            />
          </Section>
        </div>
      </PageBody>
    </>
  );
}
