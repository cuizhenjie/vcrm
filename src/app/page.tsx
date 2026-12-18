import { db } from "@/lib/db";
import { leadCounts } from "@/lib/leads";
import { Topbar } from "@/components/shell";
import { Button, Card, PageBody, Section, StatCard } from "@/components/ui/semi";
import CountUp from "@/components/motion/CountUp";
import LazyParticleField from "@/components/shaders/LazyParticleField";
import Link from "next/link";
import { currentTenantId } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function Home() {
  const tenantId = currentTenantId();
  const [customers, valid, campaigns, sent, visited, templates, leads] = await Promise.all([
    db.customer.count({ where: { tenantId } }),
    db.customer.count({ where: { tenantId, isBlacklist: false } }),
    db.campaign.count({ where: { tenantId } }),
    db.recipient.count({ where: { tenantId, sendStatus: "sent" } }),
    db.recipient.count({ where: { tenantId, visited: true } }),
    db.smsTemplate.count({ where: { tenantId, reportStatus: "approved" } }),
    leadCounts(),
  ]);

  const cards = [
    { k: "客户总数", v: customers, s: `有效 ${valid}`, href: "/customers" },
    { k: "触达任务", v: campaigns, s: "全部任务", href: "/campaigns" },
    { k: "累计发送", v: sent, s: "成功条数", href: "/campaigns" },
    { k: "短链点击", v: visited, s: "已访问客户", href: "/campaigns" },
    { k: "待跟进线索", v: leads.byStatus.new, s: `全部 ${leads.total}`, href: "/leads" },
    { k: "可用模板", v: templates, s: "已报备通过", href: "/templates" },
  ];

  const steps = [
    { title: "导入客户名单", desc: "一键号码检测，剔除空号与黑名单", href: "/customers" },
    { title: "维护短信模板", desc: "发送前需完成通道报备签名与模板审核", href: "/templates" },
    { title: "新建触达任务", desc: "选模板与名单，限速发送", href: "/campaigns/new" },
    { title: "查看任务详情", desc: "发送成功率 / 送达 / 短链点击 / 意图标签", href: "/campaigns" },
  ];

  return (
    <>
      <Topbar title="工作台" sub="短信触达概览" />
      <PageBody>
        {/* Hero 横幅：WebGL 粒子场（Primer 蓝 / 青 / 绿品牌三色） */}
        <div className="reveal-scale relative mb-5 h-40 overflow-hidden rounded-xl border md:h-48">
          <div className="absolute inset-0 bg-[radial-gradient(120%_140%_at_20%_0%,#0f1b2e_0%,#0a1220_55%,#060a12_100%)]" />
          <LazyParticleField density={0.8} speed={0.8} className="absolute inset-0 h-full w-full" />
          <div className="relative z-10 flex h-full flex-col justify-center px-6 md:px-9">
            <div className="mb-1.5 text-[11px] tracking-[0.2em] text-white/55">VCRM · 5G 互动营销</div>
            <div className="text-xl font-bold text-white md:text-2xl">让每一次触达，都指向转化</div>
            <div className="mt-2 text-xs text-white/55">AI 图片/视频创作 · A/B 智能放量 · 全链路转化归因</div>
            <Link href="/campaigns/new" className="mt-4 w-fit">
              <Button size="small">发起一次触达 →</Button>
            </Link>
          </div>
        </div>

        {/* 关键指标 */}
        <div className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
          {cards.map((c) => (
            <Link href={c.href} key={c.k} className="block">
              <StatCard
                label={c.k}
                value={
                  <span className="stat-num">
                    <CountUp to={c.v} />
                  </span>
                }
                hint={c.s}
                tone="info"
              />
            </Link>
          ))}
        </div>

        {/* 快速开始 */}
        <Section title="快速开始" description="四步跑通一次完整的短信触达闭环">
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title}>
                <Link
                  href={s.href}
                  className="flex h-full flex-col rounded-xl border border-border-soft p-4 transition-colors hover:border-primary/40 hover:bg-secondary/50"
                >
                  <div className="mb-1 flex size-6 items-center justify-center rounded-full bg-info-soft text-[11px] font-semibold text-primary">
                    {i + 1}
                  </div>
                  <div className="text-sm font-medium text-foreground">{s.title}</div>
                  <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.desc}</div>
                </Link>
              </li>
            ))}
          </ol>

          <div className="mt-4 rounded-lg bg-secondary/60 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            当前通道为 <b className="text-foreground">{process.env.SMS_PROVIDER ?? "mock"}</b>。配置{" "}
            <code className="rounded bg-background px-1 py-0.5 font-mono text-[11px]">SMS_PROVIDER=volcengine</code>（火山引擎）或{" "}
            <code className="rounded bg-background px-1 py-0.5 font-mono text-[11px]">lianlu</code>（联麓）并填入凭证即可走真实短信通道。
          </div>
        </Section>
      </PageBody>
    </>
  );
}
