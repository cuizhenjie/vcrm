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
  PageBody,
  RowAction,
  Section,
  Select,
  StatCard,
  StatusTag,
  Tag,
  Toast,
} from "@/components/ui/semi";

type T = {
  id: string;
  name: string;
  type: string;
  content: string;
  landingUrl?: string | null;
  reportStatus: string;
  rejectReason?: string | null;
  signatureId?: string | null;
};
type Sig = { id: string; signName: string; reportStatus: string };

const TYPE_LABEL: Record<string, string> = { text: "文本", mms: "彩信", flash: "闪信" };
const FILTER_LABEL: Record<string, string> = { all: "全部", draft: "草稿", pending: "待审核", approved: "已通过", rejected: "已驳回" };

export default function Templates() {
  const [list, setList] = useState<T[]>([]);
  const [sigs, setSigs] = useState<Sig[]>([]);
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const formApiRef = useRef<any>(null);

  const load = () => {
    fetch("/api/templates").then((r) => r.json()).then(setList);
    fetch("/api/signatures").then((r) => r.json()).then((d) => setSigs(Array.isArray(d) ? d : []));
  };
  useEffect(() => {
    load();
  }, []);

  const create = async (values: Record<string, any>) => {
    const payload = {
      name: values?.name ?? "",
      type: values?.type ?? "text",
      content: values?.content ?? "",
      landingUrl: values?.landingUrl ?? "",
      signatureId: values?.signatureId && values.signatureId !== "none" ? values.signatureId : "",
    };
    if (!payload.name || !payload.content) return;
    setBusy(true);
    await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    formApiRef.current?.reset();
    Toast.success({ content: "模板已提交审核" });
    load();
  };

  const act = async (id: string, action: string, extra?: { reason?: string }) => {
    const r = await fetch("/api/templates/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      Toast.error({ content: j.error || "操作失败" });
      return;
    }
    load();
  };

  const submitReject = async (reason: string) => {
    if (!rejectTarget) return;
    await act(rejectTarget.id, "reject", { reason });
    setRejectTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const r = await fetch("/api/templates/" + deleteTarget.id, { method: "DELETE" });
    setDeleteTarget(null);
    if (r.ok) {
      Toast.success({ content: "模板已删除" });
      load();
    } else {
      Toast.error({ content: "删除失败" });
    }
  };

  const filtered = list.filter((t) => filter === "all" || t.reportStatus === filter);

  const columns = useMemo(
    () => [
      { title: "名称", dataIndex: "name", render: (v?: string) => <span className="font-medium">{v}</span> },
      {
        title: "类型",
        dataIndex: "type",
        width: 90,
        render: (v?: string) => <StatusTag status={v ?? "text"} label={TYPE_LABEL[v ?? ""] ?? (v ?? "文本")} />,
      },
      {
        title: "内容",
        dataIndex: "content",
        render: (v: string | undefined, row: T) => (
          <div className="max-w-xs">
            <div className="truncate text-muted-foreground" title={v}>
              {v}
            </div>
            {row.rejectReason && <div className="mt-0.5 text-xs text-danger">驳回：{row.rejectReason}</div>}
          </div>
        ),
      },
      {
        title: "状态",
        dataIndex: "reportStatus",
        width: 100,
        render: (v?: string) => (
          <StatusTag status={v ?? "draft"} />
        ),
      },
      {
        title: "操作",
        width: 200,
        render: (_: unknown, row: T) => (
          <div className="flex items-center gap-1">
            {row.reportStatus === "pending" && (
              <>
                <Button
                  type="tertiary"
                  theme="light"
                  size="small"
                  style={{ color: "var(--od-success)" }}
                  onClick={() => act(row.id, "approve")}
                >
                  通过
                </Button>
                <RowAction danger onClick={() => setRejectTarget({ id: row.id, name: row.name })}>
                  驳回
                </RowAction>
              </>
            )}
            {(row.reportStatus === "rejected" || row.reportStatus === "approved") && (
              <RowAction onClick={() => act(row.id, "resubmit")}>重新提交</RowAction>
            )}
            {row.reportStatus === "draft" && (
              <RowAction onClick={() => act(row.id, "resubmit")}>提交审核</RowAction>
            )}
            <RowAction danger onClick={() => setDeleteTarget({ id: row.id, name: row.name })}>
              删除
            </RowAction>
          </div>
        ),
      },
    ],
    [],
  );

  const pendingCount = list.filter((t) => t.reportStatus === "pending").length;
  const approvedCount = list.filter((t) => t.reportStatus === "approved").length;
  const rejectedCount = list.filter((t) => t.reportStatus === "rejected").length;

  return (
    <>
      <Topbar title="短信模板" sub="内容与话术 · 审核通过方可发送">
        <Select
          value={filter}
          onChange={(v) => setFilter(String(v))}
          style={{ width: 120 }}
          aria-label="按状态筛选"
        >
          <Select.Option value="all">{FILTER_LABEL.all}</Select.Option>
          <Select.Option value="draft">{FILTER_LABEL.draft}</Select.Option>
          <Select.Option value="pending">{FILTER_LABEL.pending}</Select.Option>
          <Select.Option value="approved">{FILTER_LABEL.approved}</Select.Option>
          <Select.Option value="rejected">{FILTER_LABEL.rejected}</Select.Option>
        </Select>
      </Topbar>
      <PageBody>
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="模板总数" value={list.length} tone="info" hint="全部模板" />
          <StatCard label="待审核" value={pendingCount} tone="warn" hint="等待通道审核" />
          <StatCard label="已通过" value={approvedCount} tone="ok" hint="可用于发送" />
          <StatCard label="已驳回" value={rejectedCount} tone="danger" hint="需修改后重提" />
        </div>

        <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
          <Section title="新建模板" description="提交后进入通道审核流程">
            <Form
              initValues={{ name: "", type: "text", content: "", landingUrl: "", signatureId: "none" }}
              getFormApi={(api) => {
                formApiRef.current = api;
              }}
              onSubmit={(values) => {
                void create(values);
              }}
            >
              <Form.Input
                field="name"
                label="模板名称"
                placeholder="如：双十一活动提醒"
                rules={[{ required: true, message: "请填写模板名称" }]}
                disabled={busy}
              />
              <Form.Select field="type" label="短信类型" disabled={busy}>
                <Form.Select.Option value="text">文本短信</Form.Select.Option>
                <Form.Select.Option value="mms">视频彩信</Form.Select.Option>
                <Form.Select.Option value="flash">闪信</Form.Select.Option>
              </Form.Select>
              <Form.TextArea
                field="content"
                label="正文内容"
                placeholder="支持变量：{name} {link} {自定义列}"
                autosize={{ minRows: 6, maxRows: 14 }}
                rules={[{ required: true, message: "请填写短信正文" }]}
                disabled={busy}
              />
              <Form.Input
                field="landingUrl"
                label="落地页 URL"
                placeholder="{link} 短链指向的地址"
                disabled={busy}
              />
              <Form.Select field="signatureId" label="签名" disabled={busy}>
                <Form.Select.Option value="none">默认签名</Form.Select.Option>
                {sigs
                  .filter((s) => s.reportStatus === "approved")
                  .map((s) => (
                    <Form.Select.Option key={s.id} value={s.id}>
                      【{s.signName}】
                    </Form.Select.Option>
                  ))}
              </Form.Select>
              <div className="text-xs leading-relaxed text-muted-foreground">
                变量：<code>{"{name}"}</code>、<code>{"{link}"}</code>、<code>{"{列名}"}</code>
              </div>
              <Button htmlType="submit" type="primary" block loading={busy}>
                提交审核
              </Button>
            </Form>
          </Section>

          <Section
            title="模板列表"
            description="按审核状态流转，可重新提交或删除"
            extra={
              <Tag size="small" type="light" color="grey">
                {filtered.length} 个
              </Tag>
            }
            noBodyPadding
          >
            <DataTable
              columns={columns}
              dataSource={filtered}
              rowKey="id"
              pagination={false}
              scroll={{ x: 780, y: 420 }}
              emptyText="暂无模板，先在左侧新建并提交审核"
            />
          </Section>
        </div>
      </PageBody>

      <Modal
        title="驳回模板"
        visible={!!rejectTarget}
        onCancel={() => setRejectTarget(null)}
        width={480}
        footer={
          <div className="flex justify-end gap-2">
            <ButtonOutline onClick={() => setRejectTarget(null)}>取消</ButtonOutline>
            <ButtonDanger htmlType="submit" form="template-reject-form">
              确认驳回
            </ButtonDanger>
          </div>
        }
      >
        <Form
          id="template-reject-form"
          initValues={{ reason: "" }}
          onSubmit={(values) => {
            void submitReject(values?.reason ?? "");
          }}
        >
          <Form.TextArea
            field="reason"
            label={"驳回原因（模板「" + (rejectTarget?.name ?? "") + "」）"}
            placeholder="说明不通过的原因，便于运营修改后重新提交"
            autosize={{ minRows: 4, maxRows: 10 }}
            rules={[{ required: true, message: "请填写驳回原因" }]}
          />
        </Form>
      </Modal>

      <Modal
        title="删除模板"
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
          确认删除模板「{deleteTarget?.name ?? ""}」？删除后不可恢复。
        </div>
      </Modal>
    </>
  );
}
