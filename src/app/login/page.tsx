"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, Notice } from "@/components/ui/semi";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: pwd }),
    });
    setBusy(false);
    if (r.ok) router.push("/");
    else {
      const j = await r.json().catch(() => ({}));
      setErr(j.error || "登录失败");
    }
  };
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Link href="/landing" className="reveal-scale absolute top-5 left-5 z-10 text-xs text-white/60 transition-colors hover:text-white">
        ← 返回官网
      </Link>
      <div className="reveal-scale relative w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-white/50 bg-white/95 p-8 shadow-[0_24px_70px_-20px_rgba(10,14,40,0.55)] backdrop-blur-xl">
        <div className="mb-1 text-2xl font-bold tracking-wide">
          <span className="text-primary">V</span>CRM
        </div>
        <div className="mb-6 text-sm text-muted-foreground">5G 互动营销触达平台</div>
        <Input
          className="mb-3"
          type="email"
          placeholder="邮箱"
          value={email}
          onChange={setEmail}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          autoFocus
        />
        <Input
          className="mb-3"
          type="password"
          placeholder="密码"
          value={pwd}
          onChange={setPwd}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        {err && (
          <div className="mb-3">
            <Notice type="danger" description={err} />
          </div>
        )}
        <Button style={{ width: "100%" }} onClick={submit} loading={busy}>
          {busy ? "登录中…" : "登录"}
        </Button>
        <div className="mt-4 text-center text-xs text-muted-foreground">
          还没有账号？<Link href="/register" className="text-primary underline">立即注册</Link>
        </div>
      </div>
    </div>
  );
}
