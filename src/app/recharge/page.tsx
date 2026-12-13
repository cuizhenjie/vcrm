"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Topbar } from "@/components/shell";
import {
  Button,
  Empty,
  InputNumber,
  Notice,
  PageBody,
  Section,
  StatCard,
  Tag,
} from "@/components/ui/semi";

const PROVIDER_LABEL: Record<string, string> = { mock: "模拟支付（测试）", wechat: "微信支付", alipay: "支付宝" };

export default function RechargePage() {
  const router = useRouter();
  const [providers, setProviders] = useState<any[]>([]);
  const [unitCostFen, setUnitCostFen] = useState(0);
  const [quantity, setQuantity] = useState(1000);
  const [provider, setProvider] = useState("mock");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/recharge").then((r) => r.json()).then((d) => {
      setProviders(d.providers ?? []);
      setUnitCostFen(d.unitCostFen ?? 0);
      // 默认选中第一个已配置的渠道（跳过未配置的 wechat/alipay）
      const ready = (d.providers ?? []).find((p: any) => p.configured);
      if (ready) setProvider(ready.name);
    });
  }, []);

  const presets = [500, 1000, 5000, 10000, 50000];
  const amountFen = quantity * unitCostFen;
  const yuan = (amountFen / 100).toFixed(2);

  const submit = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/recharge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity, provider }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "下单失败"); return; }
    // mock 跳转收银台，真实渠道跳支付链接
    if (j.payUrl) {
      window.location.href = j.payUrl;
    } else {
      router.push("/settings");
    }
  };

  const currentProvider = providers.find((p) => p.name === provider);

  return (
    <>
      <Topbar title="短信额度充值" sub="按量计费 · 充值即用" />
      <PageBody>
        <div className="mx-auto max-w-2xl space-y-5">
          {/* 订单概览 */}
          <div className="grid grid-cols-3 gap-3.5">
            <StatCard label="充值数量" value={quantity.toLocaleString()} hint="条" tone="info" />
            <StatCard label="单价" value={`¥${(unitCostFen / 100).toFixed(4)}`} hint="每条" tone="neutral" />
            <StatCard
              label="支付渠道"
              value={currentProvider ? PROVIDER_LABEL[currentProvider.name] ?? currentProvider.name : "—"}
              hint="本次充值使用"
              tone="neutral"
            />
          </div>

          {/* 充值档位 */}
          <Section title="选择充值数量" description="点击档位快速选择，也可自定义条数">
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {presets.map((n) => {
                const active = quantity === n;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuantity(n)}
                    className={[
                      "flex flex-col items-start rounded-xl border px-3 py-3 text-left transition-colors",
                      active
                        ? "border-primary bg-info-soft/40"
                        : "border-border bg-card hover:border-primary/50",
                    ].join(" ")}
                  >
                    <span
                      className={
                        active
                          ? "text-lg font-bold tabular-nums text-primary"
                          : "text-lg font-bold tabular-nums text-foreground"
                      }
                    >
                      {n.toLocaleString()}
                    </span>
                    <span className="mt-0.5 text-[11px] text-muted-foreground">
                      条 · ¥{((n * unitCostFen) / 100).toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <span className="text-sm text-muted-foreground">自定义数量</span>
              <InputNumber
                value={quantity}
                min={1}
                max={1000000}
                onChange={(v) => setQuantity(Math.max(1, Math.floor(Number(Array.isArray(v) ? v[0] : v) || 0)))}
                style={{ width: 160 }}
              />
              <span className="text-sm text-muted-foreground">条</span>
            </div>
          </Section>

          {/* 支付方式 */}
          <Section title="支付方式" description="选择可用的支付渠道">
            {providers.length === 0 ? (
              <Empty description="暂无可用支付渠道（联系管理员开通）" />
            ) : (
              <div className="space-y-2">
                {providers.map((p) => {
                  const disabled = !p.configured;
                  const active = provider === p.name;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => setProvider(p.name)}
                      className={[
                        "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                        disabled
                          ? "cursor-not-allowed border-border opacity-50"
                          : active
                            ? "border-primary bg-info-soft/40"
                            : "border-border bg-card hover:border-primary/50",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                          active ? "border-primary" : "border-border",
                        ].join(" ")}
                      >
                        {active && <span className="h-2 w-2 rounded-full bg-primary" />}
                      </span>
                      <span className="flex-1 font-medium text-foreground">
                        {PROVIDER_LABEL[p.name] ?? p.name}
                      </span>
                      {disabled ? (
                        <Tag size="small" type="light" color="amber">未配置</Tag>
                      ) : active ? (
                        <Tag size="small" type="light" color="green">已选择</Tag>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </Section>

          {err && <Notice type="danger" title="下单失败" description={err} />}

          {/* 结算 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4">
            <div className="text-sm text-muted-foreground">
              合计 <span className="font-semibold text-foreground">{quantity.toLocaleString()}</span> 条 ·
              单价 ¥{(unitCostFen / 100).toFixed(4)}/条
            </div>
            <div className="text-2xl font-bold tabular-nums text-danger">¥{yuan}</div>
          </div>

          <Button
            block
            loading={busy}
            disabled={busy || providers.length === 0}
            onClick={submit}
            style={{ width: "100%" }}
          >
            {busy ? "下单中…" : "立即充值"}
          </Button>
        </div>
      </PageBody>
    </>
  );
}
