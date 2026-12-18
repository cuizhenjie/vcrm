"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Palette, Plus } from "lucide-react";
import { Topbar } from "@/components/shell";
import { Button, ButtonOutline, Card, Empty, PageBody, Toolbar } from "@/components/ui/semi";

export default function CanvasListPage() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/canvas").then((r) => r.json());
    setList(Array.isArray(r) ? r : []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    const r = await fetch("/api/canvas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "新画布" }),
    });
    const j = await r.json();
    if (r.ok) window.location.href = `/canvas/${j.id}`;
  };

  const del = async (id: string) => {
    if (!confirm("删除该画布？")) return;
    await fetch(`/api/canvas/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <>
      <Topbar title="创意画布" sub="无限画布 · 营销内容编排工作区">
        <Button onClick={create} icon={<Plus className="h-4 w-4" />}>
          新建画布
        </Button>
      </Topbar>
      <PageBody>
        <Toolbar
          title="我的画布"
          description="在无限画布上编排文案、图片、视频，一键触发 AI 视频生成"
          extra={<span className="text-xs text-muted-foreground">{list.length} 个画布</span>}
        />
        {loading ? (
          <Card>
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">加载中…</div>
          </Card>
        ) : list.length === 0 ? (
          <Card>
            <div className="px-6 py-16 text-center">
              <Palette className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <div className="text-sm text-muted-foreground">还没有画布，点击右上角创建</div>
              <div className="mt-2 text-xs text-muted-foreground/70">
                在无限画布上编排文案、图片、视频，触发 AI 视频生成
              </div>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {list.map((c) => (
              <Card key={c.id} className="group">
                <Link href={`/canvas/${c.id}`} className="block">
                  <Palette className="mb-2 h-8 w-8 text-muted-foreground transition-colors group-hover:text-primary" />
                  <div className="mb-1 font-medium text-foreground transition-colors group-hover:text-primary">{c.name}</div>
                  <div className="text-xs text-muted-foreground/70">
                    {new Date(c.updatedAt).toLocaleString("zh-CN")}
                  </div>
                </Link>
                <ButtonOutline size="small" onClick={() => del(c.id)} style={{ marginTop: 8 }}>
                  删除
                </ButtonOutline>
              </Card>
            ))}
          </div>
        )}
      </PageBody>
    </>
  );
}
