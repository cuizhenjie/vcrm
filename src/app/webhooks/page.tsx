"use client";
import { useEffect, useState } from "react";
import { IconTickCircle } from "@douyinfe/semi-icons";
import { Plus } from "lucide-react";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  DataTable,
  Form,
  Notice,
  PageBody,
  RowAction,
  Section,
  StatCard,
  StatusTag,
  Tag,
} from "@/components/ui/semi";

const EVENT_TYPES = [
  { key: "message.clicked", label: "短信点击" },
  { key: "message.delivery", label: "送达回执" },
  { key: "message.failed", label: "发送失败" },
  { key: "lead.updated", label: "线索更新" },
  { key: "lead.won", label: "线索成交" },
  { key: "customer.unsubscribed", label: "客户退订" },
];

export default function WebhooksPage() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const blank = { name: "", url: "", secret: "", eventTypes: ["lead.won", "customer.unsubscribed"] };
  const [form, setForm] = useState<any>(blank);

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/webhook-endpoints").then((r) => r.json());
    setList(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setForm(blank); setEditing(null); setShowForm(true); setErr(""); };
  const openEdit = (e: any) => {
    let types: string[] = [];
    try { types = JSON.parse(e.eventTypes); } catch { types = []; }
    setForm({ name: e.name, url: e.url, secret: "", eventTypes: types });
    setEditing(e);
    setShowForm(true);
    setErr("");
  };

  const toggleEvent = (key: string) => {
    const has = form.eventTypes.includes(key);
    setForm({ ...form, eventTypes: has ? form.eventTypes.filter((t: string) => t !== key) : [...form.eventTypes, key] });
  };

  const save = async () => {
    setBusy(true); setErr("");
    if (!form.name.trim() || !form.url.trim()) { setErr("名称和 URL 必填"); setBusy(false); return; }
    if (!/^https?:\/\//.test(form.url.trim())) { setErr("URL 需以 http:// 或 https:// 开头"); setBusy(false); return; }
    if (form.eventTypes.length === 0) { setErr("至少订阅一个事件"); setBusy(false); return; }
    const body: any = { name: form.name, url: form.url, eventTypes: form.eventTypes };
    if (form.secret) body.secret = form.secret;

    const url = editing ? `/api/webhook-endpoints/${editing.id}` : "/api/webhook-endpoints";
    const method = editing ? "PATCH" : "POST";
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "保存失败"); return; }
    setShowForm(false);
    load();
  };

  const toggleStatus = async (e: any) => {
    const r = await fetch(`/api/webhook-endpoints/${e.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: e.status === "active" ? "inactive" : "active" }),
    });
    if (!r.ok) { alert("操作失败，请重试"); return; }
    load();
  };

  const del = async (e: any) => {
    if (!confirm(`删除 webhook「${e.name}」？`)) return;
    const r = await fetch(`/api/webhook-endpoints/${e.id}`, { method: "DELETE" });
    if (!r.ok) { alert("删除失败，请重试"); return; }
    load();
  };

  const activeCount = list.filter((e) => e.status === "active").length;

  return (
    <>
      <Topbar title="Webhook 配置" sub="外部 CRM 集成 · 线索/成交/退订事件推送">
        <Button icon={<Plus className="h-4 w-4" />} onClick={openNew}>
          新建
        </Button>
      </Topbar>
      <PageBody>
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3.5">
            <StatCard label="Webhook 总数" value={list.length} hint="外部集成端点" tone="info" />
            <StatCard label="启用中" value={activeCount} hint="事件正常推送" tone="ok" />
            <StatCard label="已停用" value={list.length - activeCount} hint="暂停推送" tone="neutral" />
          </div>

          {showForm && (
            <Section
              title={editing ? "编辑 Webhook" : "新建 Webhook"}
              description="保存后立即生效；按订阅事件推送 JSON 负载"
              extra={<ButtonOutline size="small" onClick={() => setShowForm(false)}>收起</ButtonOutline>}
            >
              <Form key={editing?.id ?? "new"} initValues={form}>
                <div className="grid gap-3 md:grid-cols-2">
                  <Form.Input
                    field="name"
                    label="名称"
                    placeholder="如：CRM 线索同步"
                    onChange={(v) => setForm((f: any) => ({ ...f, name: String(v ?? "") }))}
                  />
                  <Form.Input
                    field="url"
                    label="回调 URL"
                    placeholder="https://your-crm.com/webhook"
                    onChange={(v) => setForm((f: any) => ({ ...f, url: String(v ?? "") }))}
                  />
                  <Form.Input
                    field="secret"
                    label={editing ? "签名密钥（留空则不修改）" : "签名密钥"}
                    type="password"
                    placeholder="用于校验 X-VCRM-Signature 头"
                    onChange={(v) => setForm((f: any) => ({ ...f, secret: String(v ?? "") }))}
                  />
                </div>
              </Form>

              <div className="mt-4">
                <div className="mb-2 text-xs font-medium text-muted-foreground">订阅事件（至少 1 个）</div>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                  {EVENT_TYPES.map((ev) => {
                    const checked = form.eventTypes.includes(ev.key);
                    return (
                      <button
                        key={ev.key}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleEvent(ev.key)}
                        className={[
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                          checked ? "border-primary bg-info-soft/40" : "border-border bg-card hover:border-primary/50",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                            checked ? "border-primary bg-primary text-primary-foreground" : "border-border",
                          ].join(" ")}
                        >
                          {checked && <IconTickCircle size="small" />}
                        </span>
                        <span className="min-w-0 truncate text-foreground">{ev.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {err && <Notice type="danger" title="保存失败" description={err} />}

              <div className="mt-4 flex gap-2">
                <Button onClick={save} loading={busy}>{busy ? "保存中…" : "保存"}</Button>
                <ButtonOutline onClick={() => setShowForm(false)}>取消</ButtonOutline>
              </div>
            </Section>
          )}

          <Section
            title="Webhook 列表"
            description="点击「编辑」可调整订阅事件与签名密钥"
            extra={<Tag size="small" type="light" color="grey">{list.length} 个</Tag>}
            noBodyPadding
          >
            <DataTable
              columns={[
                {
                  title: "名称",
                  dataIndex: "name",
                  render: (v: string) => <span className="font-medium text-foreground">{v}</span>,
                },
                {
                  title: "URL",
                  dataIndex: "url",
                  render: (v: string) => (
                    <div className="max-w-[260px] truncate text-muted-foreground" title={v}>{v}</div>
                  ),
                },
                {
                  title: "订阅事件",
                  dataIndex: "eventTypes",
                  render: (v: string) => {
                    let types: string[] = [];
                    try { types = JSON.parse(v); } catch { types = []; }
                    return (
                      <div className="flex flex-wrap gap-1">
                        {types.map((t) => (
                          <Tag key={t} size="small" type="light" color="blue">{t}</Tag>
                        ))}
                      </div>
                    );
                  },
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (v: string) => <StatusTag status={v} />,
                },
                {
                  title: "操作",
                  width: 180,
                  render: (_: unknown, row: any) => (
                    <div className="flex items-center gap-1">
                      <RowAction onClick={() => openEdit(row)}>编辑</RowAction>
                      <RowAction onClick={() => toggleStatus(row)}>
                        {row.status === "active" ? "停用" : "启用"}
                      </RowAction>
                      <RowAction danger onClick={() => del(row)}>删除</RowAction>
                    </div>
                  ),
                },
              ]}
              dataSource={list}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ y: 420 }}
              emptyText="暂无 Webhook 配置，点击右上角「新建」创建"
            />
          </Section>
        </div>
      </PageBody>
    </>
  );
}
