"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Topbar } from "@/components/shell";
import { Button, ButtonOutline, Card, Notice, PageBody, Tag } from "@/components/ui/semi";

export default function PricingPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<any[]>([]);
  const [currentPlan, setCurrentPlan] = useState<string>("");
  const [providers, setProviders] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/plans").then((r) => r.json()).then(setPlans);
    fetch("/api/tenant/overview").then((r) => r.json()).then((d) => {
      setCurrentPlan(d.subscription?.plan?.code ?? "");
    });
    // 读取可用支付渠道，下单时优先走已配置的真实渠道（mock 仅 dev 兜底）
    fetch("/api/recharge").then((r) => r.json()).then((d) => setProviders(d.providers ?? []));
  }, []);

  const buy = async (planCode: string) => {
    setBusy(true); setErr("");
    // 优先已配置的真实渠道（wechat/alipay），无则回落 mock（生产已由后端拦截 mock）
    const ready = providers.find((p) => p.configured && p.name !== "mock");
    const provider = ready?.name ?? (providers.some((p) => p.name === "mock") ? "mock" : undefined);
    const r = await fetch("/api/subscriptions/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planCode, provider }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "下单失败"); return; }
    if (j.payUrl) window.location.href = j.payUrl;
    else router.push("/settings");
  };

  return (
    <>
      <Topbar title="套餐定价" sub="月付套餐 · 包含额度 + 成员席位" />
      <PageBody>
        {err && (
          <div className="mb-4 max-w-4xl">
            <Notice type="danger" description={err} />
          </div>
        )}
        <div className="grid max-w-4xl gap-5 md:grid-cols-3 [&>*]:min-w-0">
          {plans.map((p) => {
            const isCurrent = p.code === currentPlan;
            const isFree = p.monthlyFeeFen === 0;
            return (
              <Card
                key={p.code}
                className="flex h-full flex-col"
                style={isCurrent ? { boxShadow: "0 0 0 2px var(--od-accent)" } : undefined}
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-lg font-bold text-foreground">{p.name}</span>
                  {isCurrent && <Tag size="small" type="light" color="blue">当前套餐</Tag>}
                </div>
                <div className="mb-4">
                  <span className="text-3xl font-bold text-primary">¥{p.monthlyFeeYuan}</span>
                  <span className="text-sm text-muted-foreground/70">/月</span>
                </div>
                <ul className="mb-6 flex-1 space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>含 {p.smsIncluded.toLocaleString()} 条短信</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>最多 {p.maxUsers} 个成员</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>单价 ¥{(p.unitPriceFen / 100).toFixed(3)}/条</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>全部功能（触达/视频/画布）</span>
                  </li>
                </ul>
                {isCurrent ? (
                  <ButtonOutline style={{ width: "100%" }} disabled>
                    当前套餐
                  </ButtonOutline>
                ) : isFree ? (
                  <ButtonOutline style={{ width: "100%" }} disabled>
                    注册默认
                  </ButtonOutline>
                ) : (
                  <Button style={{ width: "100%" }} onClick={() => buy(p.code)} loading={busy}>
                    购买 / 升级
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
        <div className="mt-6 max-w-4xl text-xs leading-relaxed text-muted-foreground/70">
          套餐购买后立即生效，有效期 30 天。到期自动续费（可在设置中关闭）。
          如需按量充值，请前往「额度充值」页面。
        </div>
      </PageBody>
    </>
  );
}
