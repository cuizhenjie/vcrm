"use client";
import { useEffect, useState } from "react";
import { IconSearch } from "@douyinfe/semi-icons";
import { Topbar } from "@/components/shell";
import {
  Button,
  DataTable,
  Input,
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

const CATEGORIES = ["general", "fraud", "finance", "gambling", "medical", "commerce"];
const CATEGORY_LABEL: Record<string, string> = {
  general: "通用", fraud: "欺诈", finance: "金融", gambling: "赌博", medical: "医疗", commerce: "电商",
};

type Word = { id: string; word: string; category: string; status: string };

export default function SensitiveWordsPage() {
  const [list, setList] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [category, setCategory] = useState("general");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState<"info" | "danger">("info");

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/sensitive-words").then((r) => r.json());
    setList(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    const words = input.split(/[\n,，]/).map((w) => w.trim()).filter(Boolean);
    if (words.length === 0) return;
    setBusy(true); setMsg("");
    const r = await fetch("/api/sensitive-words", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ words: words.map((w) => ({ word: w, category })) }),
    });
    const j = await r.json();
    setBusy(false);
    if (r.ok) {
      setMsgKind("info");
      setMsg(`新增 ${j.added} 个，跳过已存在 ${j.skipped} 个`);
      setInput("");
      load();
    } else {
      setMsgKind("danger");
      setMsg(j.error || "添加失败");
    }
  };

  const toggle = async (id: string, cur: string) => {
    const status = cur === "active" ? "inactive" : "active";
    const r = await fetch(`/api/sensitive-words/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!r.ok) { setMsgKind("danger"); setMsg("操作失败，请重试"); return; }
    load();
  };

  const del = async (id: string) => {
    if (!confirm("删除该敏感词？")) return;
    const r = await fetch(`/api/sensitive-words/${id}`, { method: "DELETE" });
    if (!r.ok) { setMsgKind("danger"); setMsg("删除失败，请重试"); return; }
    load();
  };

  const shown = list.filter((w) => !filter || w.word.includes(filter) || w.category === filter);
  const activeCount = list.filter((w) => w.status === "active").length;

  return (
    <>
      <Topbar title="敏感词管理" sub="内容审核词库 · 命中即拦截发送" />
      <PageBody>
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3.5">
            <StatCard label="词库总量" value={list.length} hint="含已停用" tone="info" />
            <StatCard label="启用中" value={activeCount} hint="命中即拦截" tone="ok" />
            <StatCard label="已停用" value={list.length - activeCount} hint="不参与拦截" tone="neutral" />
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <Toolbar
              title="批量添加"
              description="每行一个词，或用逗号分隔；新增后立即参与拦截"
              extra={<Tag size="small" type="light" color="grey">按分类入库</Tag>}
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
                  value={category}
                  onChange={(v) => setCategory(String(v))}
                  style={{ width: "100%" }}
                  aria-label="词分类"
                >
                  {CATEGORIES.map((c) => (
                    <Select.Option key={c} value={c}>{CATEGORY_LABEL[c]}</Select.Option>
                  ))}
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
            description="停用后不再参与拦截；可按词内容或分类检索"
            extra={
              <Input
                prefix={<IconSearch />}
                showClear
                value={filter}
                onChange={setFilter}
                placeholder="搜索词 / 分类"
                style={{ width: 200 }}
              />
            }
            noBodyPadding
          >
            <DataTable
              columns={[
                {
                  title: "敏感词",
                  dataIndex: "word",
                  render: (v: string) => <span className="font-medium text-foreground">{v}</span>,
                },
                {
                  title: "分类",
                  dataIndex: "category",
                  render: (v: string) => (
                    <Tag size="small" type="light" color="grey">{CATEGORY_LABEL[v] ?? v}</Tag>
                  ),
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (v: string) => <StatusTag status={v} />,
                },
                {
                  title: "操作",
                  width: 140,
                  render: (_: unknown, row: Word) => (
                    <div className="flex items-center gap-1">
                      <RowAction onClick={() => toggle(row.id, row.status)}>
                        {row.status === "active" ? "停用" : "启用"}
                      </RowAction>
                      <RowAction danger onClick={() => del(row.id)}>删除</RowAction>
                    </div>
                  ),
                },
              ]}
              dataSource={shown}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ y: 420 }}
              emptyText="暂无敏感词，可在上方批量添加"
            />
          </Section>
        </div>
      </PageBody>
    </>
  );
}
