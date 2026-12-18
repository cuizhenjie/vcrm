"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, X, XCircle } from "lucide-react";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  Card,
  Notice,
  PageBody,
  Section,
  Select,
  StatusTag,
  TextArea,
  Toolbar,
} from "@/components/ui/semi";

/** AI 图片生成 —— 火山方舟 Seedream（Agent Plan 套餐接口，同步生成约 5-60s） */
export default function ImagePage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState("2K");
  const [watermark, setWatermark] = useState(false);
  const [images, setImages] = useState("");
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async () => {
    const r = await fetch("/api/image").then((r) => r.json());
    setTasks(Array.isArray(r) ? r : []);
  };
  useEffect(() => {
    load();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  // 生成中显示已耗时（同步接口最长可到 2 分钟）
  useEffect(() => {
    if (busy && !timerRef.current) {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } else if (!busy && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [busy]);

  const generate = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true); setErr("");
    const refs = images.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    const r = await fetch("/api/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, images: refs, params: { size, watermark } }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error || "生成失败"); return; }
    setPrompt("");
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("确认删除该图片记录？")) return;
    const r = await fetch(`/api/image/${id}`, { method: "DELETE" });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setErr(j.error || "删除失败");
      return;
    }
    load();
  };

  const SIZE_LABEL: Record<string, string> = {
    "1K": "1K（快）",
    "2K": "2K（推荐）",
    "4K": "4K（精细）",
    adaptive: "自适应",
  };

  return (
    <>
      <Topbar title="AI 图片生成" sub="营销素材创作 · 火山方舟 Seedream" />
      <PageBody>
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          {/* 左：创作面板 */}
          <Section title="创作图片" description="文生图 / 图生图，参考图每行一个 URL">
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">画面描述</div>
                <TextArea
                  value={prompt}
                  onChange={setPrompt}
                  autosize={{ minRows: 5, maxRows: 12 }}
                  placeholder="描述你想生成的营销画面，如：金色咖啡豆特写，暖色打光，高级质感，电商海报风格，留白构图"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1.5 text-xs font-medium text-muted-foreground">尺寸</div>
                  <Select value={size} onChange={(v) => setSize(String(v))} style={{ width: "100%" }} aria-label="尺寸">
                    <Select.Option value="1K">1K（快）</Select.Option>
                    <Select.Option value="2K">2K（推荐）</Select.Option>
                    <Select.Option value="4K">4K（精细）</Select.Option>
                    <Select.Option value="adaptive">自适应</Select.Option>
                  </Select>
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 text-xs text-foreground">
                    <input type="checkbox" checked={watermark} onChange={(e) => setWatermark(e.target.checked)} />
                    添加水印
                  </label>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">参考图 URL（可选，最多 10 张）</div>
                <TextArea
                  value={images}
                  onChange={setImages}
                  autosize={{ minRows: 3, maxRows: 6 }}
                  placeholder="https://example.com/ref1.png"
                />
              </div>

              {err && <Notice type="danger" description={err} />}

              <Button loading={busy} disabled={busy || !prompt.trim()} style={{ width: "100%" }}>
                {busy ? `生成中… ${elapsed}s` : "生成图片"}
              </Button>
              <div className="text-xs leading-relaxed text-muted-foreground">
                同步生成约 5-60 秒（4K 更久）。图片链接有时效，请及时下载；生成失败自动退还额度。
              </div>
            </div>
          </Section>

          {/* 右：结果网格 */}
          <div>
            <Toolbar
              title="生成结果"
              description="点击图片可在新标签页查看原图"
              extra={<span className="text-xs text-muted-foreground">{tasks.length} 张</span>}
            />
            {tasks.length === 0 ? (
              <Card>
                <div className="px-6 py-14 text-center text-sm text-muted-foreground">
                  还没有图片，在左侧输入描述开始创作
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {tasks.map((t, i) => (
                  <Card key={t.id} className="overflow-hidden" style={{ "--d": `${i * 50}ms` } as React.CSSProperties}>
                    <div className="group relative flex aspect-[4/3] items-center justify-center bg-muted">
                      {t.status === "succeeded" && t.imageUrl ? (
                        <a href={t.imageUrl} target="_blank" rel="noopener noreferrer" className="block h-full w-full">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={t.imageUrl} alt={t.prompt} className="h-full w-full object-cover" loading="lazy" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">
                          {t.status === "failed" ? (
                            <XCircle className="h-8 w-8 text-danger" />
                          ) : (
                            <Loader2 className="h-8 w-8 animate-spin" />
                          )}
                        </span>
                      )}
                      <button
                        onClick={() => remove(t.id)}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/45 text-white opacity-0 transition-opacity hover:bg-black/60 group-hover:opacity-100"
                        title="删除记录"
                        aria-label="删除记录"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="px-3 py-2.5">
                      <div className="mb-1 flex items-center gap-2">
                        <StatusTag status={t.status} />
                        <span className="text-xs text-muted-foreground/70">
                          {new Date(t.createdAt).toLocaleString("zh-CN")}
                        </span>
                      </div>
                      <div className="line-clamp-2 text-xs text-muted-foreground">{t.prompt}</div>
                      {t.error && t.status === "failed" && (
                        <div className="mt-1 text-xs text-danger">错误：{t.error}</div>
                      )}
                      <div className="mt-1 text-[11px] text-muted-foreground/70">
                        {t.model?.replace("doubao-", "")}
                        {(() => {
                          try {
                            const p = JSON.parse(t.paramsJson || "{}");
                            return p.size ? ` · ${SIZE_LABEL[p.size] ?? p.size}` : "";
                          } catch {
                            return "";
                          }
                        })()}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </PageBody>
    </>
  );
}
