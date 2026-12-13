"use client";
import { useEffect, useState } from "react";
import { Topbar } from "@/components/shell";
import {
  Notice,
  PageBody,
  Section,
  StatCard,
  StatusTag,
} from "@/components/ui/semi";

/** 单项检查结果：语义色标签 + 文案（不再只是一行符号） */
function CheckRow({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border-soft px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 truncate text-foreground">{label}</span>
      <StatusTag status={ok ? "done" : "failed"} label={ok ? "正常" : "未完成"} />
    </div>
  );
}

export default function HealthPage() {
  const [app, setApp] = useState<any>(null);
  const [channel, setChannel] = useState<any>(null);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then(setApp);
    fetch("/api/health/channel").then((r) => r.json()).then(setChannel);
  }, []);

  const appOk = app?.status === "ok";
  const dbOk = app?.db === "connected";

  return (
    <>
      <Topbar title="系统健康" sub="服务状态 · 通道自检 · 联调清单" />
      <PageBody>
        <div className="space-y-5">
          {!app ? (
            <Notice type="info" title="正在检测服务状态…" description="应用健康与短信通道自检结果稍后展示" />
          ) : appOk ? (
            <Notice type="success" title="服务运行正常" description="健康检查通过，数据库连接与响应延迟均正常" />
          ) : (
            <Notice type="danger" title="服务状态异常" description="请检查下方应用状态与通道配置后重试" />
          )}

          <Section title="应用状态" description="服务存活 · 数据库连通性 · 运行时长 · 响应延迟">
            {!app ? (
              <div className="py-8 text-center text-sm text-muted-foreground">检测中…</div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                <StatCard
                  label="服务状态"
                  value={<StatusTag status={appOk ? "done" : "failed"} label={appOk ? "正常" : "异常"} />}
                  tone={appOk ? "ok" : "danger"}
                  hint="健康检查接口"
                />
                <StatCard
                  label="数据库"
                  value={<StatusTag status={dbOk ? "done" : "failed"} label={dbOk ? "已连接" : "断开"} />}
                  tone={dbOk ? "ok" : "danger"}
                  hint="主库连通性"
                />
                <StatCard
                  label="运行时长"
                  value={app.uptime ? `${Math.floor(app.uptime / 60)} 分钟` : "—"}
                  tone="neutral"
                  hint="进程启动至今"
                />
                <StatCard
                  label="响应延迟"
                  value={app.latencyMs != null ? `${app.latencyMs}ms` : "—"}
                  tone="info"
                  hint="健康接口耗时"
                />
              </div>
            )}
          </Section>

          <Section title="短信通道" description="通道就绪状态 · 回执闭环 · 联调清单">
            {!channel ? (
              <div className="py-8 text-center text-sm text-muted-foreground">检测中…</div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-foreground">通道：<b>{channel.provider}</b></span>
                  <StatusTag status={channel.ready ? "done" : "pending"} label={channel.ready ? "就绪" : "未配置"} />
                  {channel.balance && (
                    <span className="text-sm text-muted-foreground">
                      通道余额：<b>{channel.balance.balance ?? "—"}</b>
                    </span>
                  )}
                </div>

                {channel.missingEnv?.length > 0 && (
                  <Notice type="danger" title="缺失必要配置" description={`${channel.missingEnv.join(", ")}`} />
                )}

                {channel.closedLoop && (
                  <div>
                    <div className="mb-2 text-xs font-medium text-muted-foreground">回执闭环</div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <CheckRow label="流水号字段（messageId）" ok={!!channel.closedLoop.messageIdFieldConfigured} />
                      <CheckRow label="Webhook 签名密钥" ok={!!channel.closedLoop.webhookSecretConfigured} />
                    </div>
                  </div>
                )}

                {channel.checklist && (
                  <div>
                    <div className="mb-2 text-xs font-medium text-muted-foreground">联调清单</div>
                    <ul className="space-y-2">
                      {channel.checklist.map((item: string, i: number) => (
                        <li key={i}>
                          <CheckRow label={item.replace(/^[✓✗!]\s*/, "")} ok={item.startsWith("✓")} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {channel.globalDiag && (
                  <div className="border-t border-border pt-4">
                    <div className="mb-2 text-xs font-medium text-muted-foreground">全局配置诊断</div>
                    <ul className="space-y-2">
                      {channel.globalDiag.map((item: string, i: number) => {
                        const status = item.startsWith("✓") ? "done" : item.startsWith("✗") ? "failed" : "pending";
                        return (
                          <li key={i}>
                            <div className="flex items-center gap-2 rounded-lg border border-border-soft px-3 py-2 text-sm">
                              <span className="min-w-0 flex-1 truncate text-foreground">
                                {item.replace(/^[✓✗!]\s*/, "")}
                              </span>
                              <StatusTag
                                status={status}
                                label={status === "done" ? "正常" : status === "failed" ? "异常" : "待确认"}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Section>
        </div>
      </PageBody>
    </>
  );
}
