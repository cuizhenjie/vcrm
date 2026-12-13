"use client";
import { Suspense } from "react";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Mock 支付完成页：模拟用户扫码后的「确认支付」。
 * 点确认后调 /api/payment/callback/mock 触发入账，成功后跳首页。
 * 仅用于本地联调，真实渠道由微信/支付宝自有的收银台完成。
 *
 * 注意：useSearchParams 必须包在 Suspense 边界内，否则 Next.js 14 静态预渲染失败。
 */
function MockPayInner() {
  const params = useSearchParams();
  const router = useRouter();
  const out = params.get("out");
  const amount = params.get("amount");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pay = async () => {
    setBusy(true);
    // 回传金额（amountFen）供服务端校验，保证 mock 闭环与真实渠道同样走金额防篡改
    const r = await fetch("/api/payment/callback/mock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outTradeNo: out, amountFen: Number(amount) || undefined }),
    });
    setBusy(false);
    if (r.ok) {
      setMsg("支付成功，正在跳转…");
      setTimeout(() => router.push("/"), 1000);
    } else {
      setMsg("支付失败");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="reveal-scale w-[min(380px,calc(100vw-2rem))] border-white/50 bg-white/95 p-8 text-center shadow-[0_24px_70px_-20px_rgba(10,14,40,0.55)] backdrop-blur-xl">
        <CardContent className="px-0">
          <div className="mb-2 text-xl font-bold">Mock 收银台</div>
          <div className="mb-6 text-sm text-muted-foreground">订单号：{out}</div>
          <div className="mb-6 text-sm text-muted-foreground">应付：¥{amount ? (Number(amount) / 100).toFixed(2) : "—"}</div>
          <Button className="w-full" onClick={pay} disabled={busy}>
            {busy ? "处理中…" : "确认支付（模拟）"}
          </Button>
          {msg && <div className="mt-4 text-sm text-muted-foreground">{msg}</div>}
        </CardContent>
      </Card>
    </div>
  );
}

export default function MockPay() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-muted-foreground">加载中…</div>}>
      <MockPayInner />
    </Suspense>
  );
}
