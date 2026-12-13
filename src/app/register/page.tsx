"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, Notice } from "@/components/ui/semi";

export default function Register() {
  const router = useRouter();
  const [form, setForm] = useState({ slug: "", tenantName: "", email: "", userName: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  const submit = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setBusy(false);
    if (r.ok) router.push("/");
    else {
      const j = await r.json().catch(() => ({}));
      setErr(j.error || "注册失败");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Link href="/landing" className="reveal-scale absolute top-5 left-5 z-10 text-xs text-white/60 transition-colors hover:text-white">
        ← 返回官网
      </Link>
      <div className="reveal-scale w-[min(400px,calc(100vw-2rem))] rounded-xl border border-white/50 bg-white/95 p-8 shadow-[0_24px_70px_-20px_rgba(10,14,40,0.55)] backdrop-blur-xl">
        <div className="mb-1 text-2xl font-bold tracking-wide">
          <span className="text-primary">V</span>CRM
        </div>
        <div className="mb-6 text-sm text-muted-foreground">开通新租户</div>
        <Input className="mb-3" placeholder="租户标识（小写字母数字，3-32位）" value={form.slug} onChange={set("slug")} autoFocus />
        <Input className="mb-3" placeholder="公司/团队名称" value={form.tenantName} onChange={set("tenantName")} />
        <Input className="mb-3" placeholder="你的姓名" value={form.userName} onChange={set("userName")} />
        <Input className="mb-3" type="email" placeholder="邮箱" value={form.email} onChange={set("email")} />
        <Input
          className="mb-3"
          type="password"
          placeholder="密码（至少 8 位）"
          value={form.password}
          onChange={set("password")}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        {err && (
          <div className="mb-3">
            <Notice type="danger" description={err} />
          </div>
        )}
        <Button style={{ width: "100%" }} onClick={submit} loading={busy}>
          {busy ? "注册中…" : "注册并开始"}
        </Button>
        <div className="mt-4 text-center text-xs text-muted-foreground">
          已有账号？<Link href="/login" className="text-primary underline">去登录</Link>
        </div>
      </div>
    </div>
  );
}
