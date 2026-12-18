"use client";
import { useEffect, useState } from "react";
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
  Select,
  StatCard,
  StatusTag,
  Tag,
} from "@/components/ui/semi";

const ROLE_LABEL: Record<string, string> = { owner: "所有者", admin: "管理员", sales: "运营", viewer: "只读" };

export default function MembersPage() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", role: "sales", password: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/members").then((r) => r.json());
    setList(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const invite = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "邀请失败"); return; }
    setShowForm(false);
    setForm({ email: "", name: "", role: "sales", password: "" });
    load();
  };

  const changeRole = async (id: string, role: string) => {
    const r = await fetch(`/api/members/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!r.ok) { const j = await r.json(); alert(j.error || "操作失败"); return; }
    load();
  };

  const toggleStatus = async (id: string, cur: string) => {
    const r = await fetch(`/api/members/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: cur === "active" ? "inactive" : "active" }),
    });
    if (!r.ok) { const j = await r.json(); alert(j.error || "操作失败"); return; }
    load();
  };

  const resetPwd = async (id: string) => {
    const pwd = prompt("输入新密码（至少 8 位）：");
    if (!pwd || pwd.length < 8) { if (pwd !== null) alert("密码至少 8 位"); return; }
    const r = await fetch(`/api/members/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pwd }),
    });
    if (r.ok) alert("密码已重置"); else alert("重置失败");
  };

  const del = async (id: string, name: string) => {
    if (!confirm(`删除成员「${name}」？`)) return;
    const r = await fetch(`/api/members/${id}`, { method: "DELETE" });
    if (!r.ok) { const j = await r.json(); alert(j.error || "删除失败"); return; }
    load();
  };

  const activeCount = list.filter((m) => m.status === "active").length;

  return (
    <>
      <Topbar title="成员管理" sub="团队协作 · 角色 · 成员席位">
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => setShowForm(!showForm)}>
          邀请成员
        </Button>
      </Topbar>
      <PageBody>
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3.5">
            <StatCard label="成员总数" value={list.length} hint="含所有角色" tone="info" />
            <StatCard label="启用中" value={activeCount} hint="可登录后台" tone="ok" />
            <StatCard label="已停用" value={list.length - activeCount} hint="保留席位" tone="neutral" />
          </div>

          {showForm && (
            <Section
              title="邀请新成员"
              description="角色决定可操作范围；所有者不可被修改或删除"
              extra={<ButtonOutline size="small" onClick={() => setShowForm(false)}>收起</ButtonOutline>}
            >
              <Form initValues={form}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Form.Input
                    field="email"
                    label="邮箱"
                    placeholder="name@company.com"
                    onChange={(v) => setForm((f) => ({ ...f, email: String(v ?? "") }))}
                  />
                  <Form.Input
                    field="name"
                    label="姓名（可选）"
                    placeholder="张三"
                    onChange={(v) => setForm((f) => ({ ...f, name: String(v ?? "") }))}
                  />
                  <Form.Select
                    field="role"
                    label="角色"
                    style={{ width: "100%" }}
                    onChange={(v) => setForm((f) => ({ ...f, role: String(v) }))}
                  >
                    <Select.Option value="admin">管理员</Select.Option>
                    <Select.Option value="sales">运营</Select.Option>
                    <Select.Option value="viewer">只读</Select.Option>
                  </Form.Select>
                  <Form.Input
                    field="password"
                    label="初始密码（至少 8 位）"
                    type="password"
                    placeholder="至少 8 位"
                    onChange={(v) => setForm((f) => ({ ...f, password: String(v ?? "") }))}
                  />
                </div>
              </Form>

              {err && <Notice type="danger" title="邀请失败" description={err} />}

              <div className="mt-4 flex gap-2">
                <Button loading={busy} onClick={invite}>
                  {busy ? "邀请中…" : "邀请"}
                </Button>
                <ButtonOutline onClick={() => setShowForm(false)}>取消</ButtonOutline>
              </div>
            </Section>
          )}

          <Section
            title="成员列表"
            description="点击角色下拉即可调整成员权限"
            extra={<Tag size="small" type="light" color="grey">{list.length} 人</Tag>}
            noBodyPadding
          >
            <DataTable
              columns={[
                {
                  title: "姓名",
                  dataIndex: "name",
                  render: (v: string) => <span className="font-medium text-foreground">{v || "—"}</span>,
                },
                {
                  title: "邮箱",
                  dataIndex: "email",
                  render: (v: string) => <span className="text-muted-foreground">{v}</span>,
                },
                {
                  title: "角色",
                  dataIndex: "role",
                  render: (v: string, row: any) =>
                    v === "owner" ? (
                      <Tag size="small" type="light" color="blue">{ROLE_LABEL[v]}</Tag>
                    ) : (
                      <Select
                        size="small"
                        value={v}
                        onChange={(nv) => changeRole(row.id, String(nv))}
                        style={{ width: 88 }}
                        aria-label="成员角色"
                      >
                        <Select.Option value="admin">管理员</Select.Option>
                        <Select.Option value="sales">运营</Select.Option>
                        <Select.Option value="viewer">只读</Select.Option>
                      </Select>
                    ),
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (v: string) => <StatusTag status={v} />,
                },
                {
                  title: "操作",
                  width: 210,
                  render: (_: unknown, row: any) =>
                    row.role === "owner" ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <RowAction onClick={() => toggleStatus(row.id, row.status)}>
                          {row.status === "active" ? "禁用" : "启用"}
                        </RowAction>
                        <RowAction onClick={() => resetPwd(row.id)}>重置密码</RowAction>
                        <RowAction danger onClick={() => del(row.id, row.name || row.email)}>删除</RowAction>
                      </div>
                    ),
                },
              ]}
              dataSource={list}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ y: 420 }}
              emptyText="暂无成员，点击右上角「邀请成员」添加"
            />
          </Section>
        </div>
      </PageBody>
    </>
  );
}
