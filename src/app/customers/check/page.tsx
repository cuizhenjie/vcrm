"use client";

import { useEffect, useMemo, useState } from "react";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  DataTable,
  Notice,
  PageBody,
  Section,
  StatCard,
  StatusTag,
  Tag,
  Toolbar,
} from "@/components/ui/semi";

type Batch = { id: string; name: string; total: number; valid: number; emptyCount: number; checkStatus: string };

const CHECK_LABEL: Record<string, string> = { done: "已完成", pending: "待审核", checking: "检测中" };

export default function CheckPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/customer-batches").then((r) => r.json());
    setBatches(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => {
    load();
    // 有 checking 中的批次时轮询
    const t = setInterval(() => {
      if (batches.some((b) => b.checkStatus === "checking")) load();
    }, 3000);
    return () => clearInterval(t);
  }, [batches.some((b) => b.checkStatus === "checking")]);

  const checkBatch = async (batchId: string) => {
    setBusyId(batchId);
    await fetch("/api/customers/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId }),
    });
    setBusyId(null);
    load();
  };

  const checkAll = async () => {
    setBusyId("all");
    await fetch("/api/customers/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setBusyId(null);
    load();
  };

  const emptyRate = (b: Batch) => (b.total > 0 ? ((b.emptyCount / b.total) * 100).toFixed(1) : "0");

  const columns = useMemo(
    () => [
      { title: "批次名称", dataIndex: "name", render: (v?: string) => <span className="font-medium">{v}</span> },
      { title: "总数", dataIndex: "total", width: 90 },
      { title: "有效", dataIndex: "valid", width: 90, render: (v?: number) => <span className="text-success">{v}</span> },
      { title: "空号/黑名单", dataIndex: "emptyCount", width: 130, render: (v?: number) => <span className="text-danger">{v}</span> },
      { title: "空号率", dataIndex: "emptyCount", width: 100, render: (_: unknown, row: Batch) => `${emptyRate(row)}%` },
      {
        title: "检测状态",
        dataIndex: "checkStatus",
        width: 110,
        render: (v?: string) => (
          <StatusTag status={v ?? "pending"} label={CHECK_LABEL[v ?? ""] ?? (v ?? "待审核")} />
        ),
      },
      {
        title: "操作",
        width: 120,
        render: (_: unknown, row: Batch) => (
          <ButtonOutline
            size="small"
            disabled={busyId === row.id || row.checkStatus === "checking"}
            onClick={() => checkBatch(row.id)}
          >
            {row.checkStatus === "checking" ? "检测中…" : row.checkStatus === "done" ? "重新检测" : "检测"}
          </ButtonOutline>
        ),
      },
    ],
    [busyId],
  );

  const totalNumbers = batches.reduce((sum, b) => sum + (b.total ?? 0), 0);
  const validNumbers = batches.reduce((sum, b) => sum + (b.valid ?? 0), 0);
  const emptyNumbers = batches.reduce((sum, b) => sum + (b.emptyCount ?? 0), 0);

  return (
    <>
      <Topbar title="手机号检测" sub="空号/停机号识别 · 命中自动拉黑">
        <Button onClick={checkAll} disabled={busyId === "all"} loading={busyId === "all"}>
          {busyId === "all" ? "检测中…" : "检测全部待检"}
        </Button>
      </Topbar>
      <PageBody>
        <Toolbar
          title="批次检测"
          description="存在检测中的批次时，列表每 3 秒自动刷新"
          extra={
            <Tag size="small" type="light" color="grey">
              {batches.length} 个批次
            </Tag>
          }
        />

        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="批次" value={batches.length} tone="info" hint="全部导入批次" />
          <StatCard label="号码总数" value={totalNumbers} tone="neutral" hint="累计导入号码" />
          <StatCard label="有效号码" value={validNumbers} tone="ok" hint="可用于发送" />
          <StatCard label="空号/黑名单" value={emptyNumbers} tone="danger" hint="命中后自动拉黑" />
        </div>

        <Section title="批次明细" description="逐批检测号码有效性" noBodyPadding>
          <DataTable
            columns={columns}
            dataSource={batches}
            rowKey="id"
            loading={loading}
            pagination={false}
            scroll={{ x: 900, y: 420 }}
            emptyText="暂无批次，请先导入客户名单"
          />
        </Section>

        <div className="mt-3">
          <Notice
            type="info"
            description="注：空号/停机号会自动标记为黑名单，发送时跳过。检测能力依赖通道：mock 按随机率模拟，联麓需配置 LIANLU_CHECK_PATH，火山引擎短信暂不提供空号检测（号码保持待检测）。"
          />
        </div>
      </PageBody>
    </>
  );
}
