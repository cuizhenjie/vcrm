"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonDanger,
  ButtonOutline,
  DataTable,
  Form,
  Modal,
  Notice,
  PageBody,
  RowAction,
  Section,
  StatCard,
  StatusTag,
  Tag,
  Toast,
} from "@/components/ui/semi";

const SOURCE_LABEL: Record<string, string> = {
  company: "公司名", product: "产品名", website: "网站", app: "APP", wechat: "公众号",
};

type Sig = { id: string; signName: string; source: string; reportStatus: string; isDefault: boolean; rejectReason?: string | null };


export default function SignaturesPage() {
  const [list, setList] = useState<Sig[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"success" | "danger">("success");
  const [rejectTarget, setRejectTarget] = useState<{ id: string; signName: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; signName: string } | null>(null);
  const formApiRef = useRef<any>(null);

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/signatures").then((r) => r.json());
    setList(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const add = async (values: Record<string, any>) => {
    const signName = (values?.name ?? "").trim();
    const source = values?.source ?? "company";
    if (!signName) return;
    setBusy(true); setMsg(""); setMsgType("success");
    const r = await fetch("/api/signatures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signName, source }),
    });
    const j = await r.json();
    setBusy(false);
    if (r.ok) {
      setMsg("已添加，状态为待审核"); setMsgType("success");
      formApiRef.current?.setValue("name", "");
      load();
    } else {
      setMsg(j.error || "添加失败"); setMsgType("danger");
    }
  };

  const review = async (id: string, status: string, reason?: string) => {
    const body: { reportStatus: string; rejectReason?: string } = { reportStatus: status };
    if (reason !== undefined) body.rejectReason = reason;
    const r = await fetch("/api/signatures/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) { setMsg("操作失败"); setMsgType("danger"); return; }
    load();
  };

  const submitReject = async (reason: string) => {
    if (!rejectTarget) return;
    await review(rejectTarget.id, "rejected", reason);
    setRejectTarget(null);
  };

  const setDefault = async (id: string) => {
    const r = await fetch("/api/signatures/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (!r.ok) { setMsg("操作失败"); setMsgType("danger"); return; }
    load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const r = await fetch("/api/signatures/" + deleteTarget.id, { method: "DELETE" });
    setDeleteTarget(null);
    if (!r.ok) { setMsg("删除失败"); setMsgType("danger"); return; }
    Toast.success({ content: "签名已删除" });
    load();
  };

  const columns = useMemo(
    () => [
      { title: "签名", dataIndex: "signName", render: (v?: string) => <span className="font-medium">【{v ?? ""}】</span> },
      {
        title: "来源",
        dataIndex: "source",
        width: 110,
        render: (v?: string) => (
          <Tag color="grey" type="light" size="small">
            {SOURCE_LABEL[v ?? ""] ?? (v ?? "")}
          </Tag>
        ),
      },
      {
        title: "审核状态",
        dataIndex: "reportStatus",
        width: 110,
        render: (v?: string) => (
          <StatusTag status={v ?? "pending"} />
        ),
      },
      {
        title: "默认",
        dataIndex: "isDefault",
        width: 90,
        render: (v?: boolean) =>
          v ? (
            <Tag color="green" type="light" size="small">
              默认
            </Tag>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        title: "操作",
        width: 190,
        render: (_: unknown, row: Sig) => (
          <div className="flex items-center gap-1">
            {row.reportStatus === "pending" && (
              <>
                <Button
                  type="tertiary"
                  theme="light"
                  size="small"
                  style={{ color: "var(--od-success)" }}
                  onClick={() => review(row.id, "approved")}
                >
                  通过
                </Button>
                <RowAction danger onClick={() => setRejectTarget({ id: row.id, signName: row.signName })}>
                  驳回
                </RowAction>
              </>
            )}
            {row.reportStatus !== "pending" && (
              <RowAction onClick={() => review(row.id, "pending")}>重审</RowAction>
            )}
            {!row.isDefault && row.reportStatus === "approved" && (
              <RowAction onClick={() => setDefault(row.id)}>设默认</RowAction>
            )}
            <RowAction danger onClick={() => setDeleteTarget({ id: row.id, signName: row.signName })}>
              删除
            </RowAction>
          </div>
        ),
      },
    ],
    [],
  );

  const pendingCount = list.filter((s) => s.reportStatus === "pending").length;
  const approvedCount = list.filter((s) => s.reportStatus === "approved").length;
  const defaultCount = list.filter((s) => s.isDefault).length;
  const rejected = list.filter((s) => s.rejectReason);

  return (
    <>
      <Topbar title="短信签名管理" sub="通道报备签名 · 审核状态流转" />
      <PageBody>
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="签名总数" value={list.length} tone="info" hint="全部报备签名" />
          <StatCard label="待审核" value={pendingCount} tone="warn" hint="等待通道审核" />
          <StatCard label="已通过" value={approvedCount} tone="ok" hint="可用于发送" />
          <StatCard label="默认签名" value={defaultCount} tone="neutral" hint="全局默认使用" />
        </div>

        <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
          <Section title="新增签名" description="签名名称无需【】，报备来源需与资质一致">
            <Form
              initValues={{ name: "", source: "company" }}
              getFormApi={(api) => {
                formApiRef.current = api;
              }}
              onSubmit={(values) => {
                void add(values);
              }}
            >
              <Form.Input
                field="name"
                label="签名名称"
                placeholder="如 三酷科技"
                rules={[{ required: true, message: "请填写签名名称" }]}
                disabled={busy}
              />
              <Form.Select field="source" label="报备来源" disabled={busy}>
                {Object.entries(SOURCE_LABEL).map(([k, v]) => (
                  <Form.Select.Option key={k} value={k}>
                    {v}
                  </Form.Select.Option>
                ))}
              </Form.Select>
              <Button htmlType="submit" type="primary" block loading={busy}>
                {busy ? "添加中…" : "添加"}
              </Button>
            </Form>
            {msg && (
              <div className="mt-3">
                <Notice type={msgType} description={msg} closable onClose={() => setMsg("")} />
              </div>
            )}
          </Section>

          <Section
            title="签名列表"
            description="审核通过后方可用于短信发送"
            extra={
              <Tag size="small" type="light" color="grey">
                {list.length} 个
              </Tag>
            }
            noBodyPadding
          >
            <DataTable
              columns={columns}
              dataSource={list}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ x: 720, y: 420 }}
              emptyText="暂无签名，先在左侧新增报备签名"
            />
          </Section>
        </div>

        {rejected.length > 0 && (
          <div className="mt-3">
            <Notice
              type="warning"
              title="以下签名被驳回"
              description={rejected.map((s) => "【" + s.signName + "】" + s.rejectReason).join("；")}
            />
          </div>
        )}
      </PageBody>

      <Modal
        title="驳回签名"
        visible={!!rejectTarget}
        onCancel={() => setRejectTarget(null)}
        width={480}
        footer={
          <div className="flex justify-end gap-2">
            <ButtonOutline onClick={() => setRejectTarget(null)}>取消</ButtonOutline>
            <ButtonDanger htmlType="submit" form="signature-reject-form">
              确认驳回
            </ButtonDanger>
          </div>
        }
      >
        <Form
          id="signature-reject-form"
          initValues={{ reason: "" }}
          onSubmit={(values) => {
            void submitReject(values?.reason ?? "");
          }}
        >
          <Form.TextArea
            field="reason"
            label={"驳回原因（签名「" + (rejectTarget?.signName ?? "") + "」）"}
            placeholder="说明不通过的原因，便于运营修正后重新报备"
            autosize={{ minRows: 4, maxRows: 10 }}
            rules={[{ required: true, message: "请填写驳回原因" }]}
          />
        </Form>
      </Modal>

      <Modal
        title="删除签名"
        visible={!!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        width={420}
        footer={
          <div className="flex justify-end gap-2">
            <ButtonOutline onClick={() => setDeleteTarget(null)}>取消</ButtonOutline>
            <ButtonDanger onClick={() => void confirmDelete()}>删除</ButtonDanger>
          </div>
        }
      >
        <div className="text-sm leading-relaxed">
          确认删除签名「{deleteTarget?.signName ?? ""}」？删除后不可恢复。
        </div>
      </Modal>
    </>
  );
}
