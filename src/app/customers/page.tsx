"use client";

import { useEffect, useRef, useState } from "react";
import { IconUpload } from "@douyinfe/semi-icons";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  DataTable,
  Form,
  Notice,
  PageBody,
  Section,
  StatCard,
  StatusTag,
  Tag,
} from "@/components/ui/semi";

type C = {
  id: string;
  name?: string;
  mobile: string;
  province?: string;
  carrier?: string;
  isBlacklist: boolean;
  videoCapable?: string;
  checkStatus: string;
};

const CHECK_LABEL: Record<string, string> = { done: "已完成", pending: "待审核", checking: "检测中" };

const COLUMNS = [
  { title: "客户", dataIndex: "name", render: (v?: string) => v ?? "—" },
  { title: "手机号", dataIndex: "mobile", render: (v?: string) => <span className="font-mono">{v}</span> },
  { title: "归属地", dataIndex: "province", render: (v?: string) => v ?? "—" },
  { title: "运营商", dataIndex: "carrier", render: (v?: string) => v ?? "—" },
  {
    title: "黑名单",
    dataIndex: "isBlacklist",
    render: (v?: boolean) =>
      v ? (
        <Tag color="red" type="light" size="small">
          是
        </Tag>
      ) : (
        <Tag color="green" type="light" size="small">
          否
        </Tag>
      ),
  },
  {
    title: "视频通话",
    dataIndex: "videoCapable",
    render: (v?: string) => (v === "yes" ? "支持" : v === "no" ? "不支持" : "待检测"),
  },
  {
    title: "检测",
    dataIndex: "checkStatus",
    render: (v?: string) => (
      <StatusTag status={v ?? "pending"} label={CHECK_LABEL[v ?? ""] ?? (v ?? "待审核")} />
    ),
  },
];

export default function Customers() {
  const [list, setList] = useState<C[]>([]);
  const [raw, setRaw] = useState("");
  const [batchName, setBatchName] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"success" | "info" | "danger">("success");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => fetch("/api/customers").then((r) => r.json()).then(setList);
  useEffect(() => {
    load();
  }, []);

  const importNames = async () => {
    const rows = raw.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const [a, b] = l.split(/[,，\t]/); return b ? { name: a, mobile: b.trim() } : { mobile: a };
    });
    setLoading(true);
    const r = await fetch("/api/customers", { method: "POST", body: JSON.stringify({ batchName: batchName || "手动导入", rows }) }).then((r) => r.json());
    setMsg(`导入完成：有效 ${r.valid}/${r.total}`); setMsgType("success"); setLoading(false); load();
  };
  const check = async () => {
    setLoading(true); setMsg("号码检测中…"); setMsgType("info");
    const r = await fetch("/api/customers/check", { method: "POST", body: JSON.stringify({}) }).then((r) => r.json());
    setMsg(`检测完成：有效 ${r.valid}/${r.checked}`); setMsgType("success"); setLoading(false); load();
  };
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const fd = new FormData(); fd.append("file", file); fd.append("batchName", batchName || file.name);
    setLoading(true); setMsg("解析上传中…"); setMsgType("info");
    const r = await fetch("/api/customers/upload", { method: "POST", body: fd }).then((r) => r.json());
    setMsg(r.error ? r.error : `上传完成：有效 ${r.valid}/${r.total}，识别列：${(r.columns||[]).join("、")}`);
    setMsgType(r.error ? "danger" : "success");
    setLoading(false); e.target.value = ""; load();
  };

  const blackCount = list.filter((c) => c.isBlacklist).length;
  const pendingCount = list.filter((c) => c.checkStatus !== "done").length;

  return (
    <>
      <Topbar title="客户导入" sub="客户管理">
        <ButtonOutline onClick={check} disabled={loading}>
          号码检测
        </ButtonOutline>
      </Topbar>
      <PageBody>
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <StatCard label="客户总数" value={list.length} tone="info" hint="全部导入记录" />
          <StatCard label="黑名单" value={blackCount} tone="danger" hint="发送时自动跳过" />
          <StatCard label="待检测" value={pendingCount} tone="warn" hint="需跑一次号码检测" />
        </div>

        <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
          <Section title="导入名单" description="每行一条：姓名,手机号（姓名可省略）">
            <Form
              initValues={{ batchName: "", raw: "" }}
              onValueChange={(values) => {
                setBatchName(values?.batchName ?? "");
                setRaw(values?.raw ?? "");
              }}
              onSubmit={() => {
                void importNames();
              }}
            >
              <Form.Input
                field="batchName"
                label="批次名称"
                placeholder="留空则记为「手动导入」"
                disabled={loading}
              />
              <Form.TextArea
                field="raw"
                label="客户名单"
                placeholder={"张三,13800138000\n李四,13800138001"}
                autosize={{ minRows: 6, maxRows: 14 }}
                rules={[{ required: true, message: "请粘贴至少一条客户名单" }]}
                disabled={loading}
              />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button htmlType="submit" type="primary" loading={loading}>
                  粘贴导入
                </Button>
                <ButtonOutline icon={<IconUpload />} onClick={() => fileRef.current?.click()} disabled={loading}>
                  上传 Excel/CSV
                </ButtonOutline>
              </div>
            </Form>
            <input
              ref={fileRef}
              type="file"
              accept=".xls,.xlsx,.csv"
              className="hidden"
              onChange={upload}
            />
            {msg && (
              <div className="mt-3">
                <Notice type={msgType} description={msg} closable onClose={() => setMsg("")} />
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Excel 自动识别「手机号/姓名」列，其余列存为千人千面变量（如 product、date），可在短信模板里用 {"{product}"} 引用。
            </p>
          </Section>

          <Section
            title="客户名单"
            description="导入后的号码、归属地与检测状态"
            extra={
              <Tag size="small" type="light" color="grey">
                {list.length} 位
              </Tag>
            }
            noBodyPadding
          >
            <DataTable
              columns={COLUMNS}
              dataSource={list}
              rowKey="id"
              loading={loading}
              pagination={false}
              scroll={{ x: 880, y: 460 }}
              emptyText="暂无客户，先在左侧导入名单"
            />
          </Section>
        </div>
      </PageBody>
    </>
  );
}
