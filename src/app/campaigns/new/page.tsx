"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  Card,
  Form,
  Input,
  InputNumber,
  Notice,
  PageBody,
  Section,
  Select,
  Slider,
  Switch,
  Tag,
  Toast,
} from "@/components/ui/semi";
import { Save, X } from "lucide-react";

type Variant = { templateId: string; weight: number };
type Tpl = { id: string; name: string; reportStatus: string };

const TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "text_sms", label: "文本短信" },
  { value: "video_sms", label: "视频短信" },
  { value: "flash", label: "闪信" },
];

export default function NewCampaign() {
  const router = useRouter();
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [facets, setFacets] = useState<{ provinces: string[]; carriers: string[]; total: number }>({
    provinces: [],
    carriers: [],
    total: 0,
  });
  const [form, setForm] = useState({ name: "", type: "text_sms", templateId: "" });
  const [abMode, setAbMode] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([
    { templateId: "", weight: 1 },
    { templateId: "", weight: 1 },
  ]);
  const [autoRollout, setAutoRollout] = useState(true);
  const [testRatio, setTestRatio] = useState(20);
  // 分群
  const [provinces, setProvinces] = useState<string[]>([]);
  const [carriers, setCarriers] = useState<string[]>([]);
  const [onlyIntent, setOnlyIntent] = useState(false);
  const [matched, setMatched] = useState<number | null>(null);
  // 定时
  const [scheduledAt, setScheduledAt] = useState("");
  const [quietHours, setQuietHours] = useState(true);
  const [quietLabel, setQuietLabel] = useState("22:00–08:00");
  const [busy, setBusy] = useState(false);
  // P2-9: 分群预设
  const [presets, setPresets] = useState<any[]>([]);
  const [presetName, setPresetName] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => r.json())
      .then((d) => setTpls((d as Tpl[]).filter((t) => t.reportStatus === "approved")));
    fetch("/api/customers/facets")
      .then((r) => r.json())
      .then(setFacets);
    fetch("/api/segment-presets")
      .then((r) => r.json())
      .then(setPresets)
      .catch(() => setPresets([]));
    // 读取服务端真实避扰时段（客户端读不到 env，避免展示硬编码默认值）
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => {
        if (d?.quietHours?.label) setQuietLabel(d.quietHours.label);
      })
      .catch(() => {});
  }, []);

  const savePreset = async () => {
    if (!presetName.trim()) return;
    setSavingPreset(true);
    const r = await fetch("/api/segment-presets", {
      method: "POST",
      body: JSON.stringify({ name: presetName.trim(), provinces, carriers, onlyIntent }),
    }).then((r) => r.json());
    setSavingPreset(false);
    if (r.error) return alert(r.error);
    setPresets([{ ...r, matchCount: matched ?? 0 }, ...presets]);
    setPresetName("");
  };

  const loadPreset = (p: any) => {
    setProvinces(p.provinces || []);
    setCarriers(p.carriers || []);
    setOnlyIntent(!!p.onlyIntent);
  };

  const deletePreset = async (id: string) => {
    if (!confirm("删除该分群预设？")) return;
    await fetch(`/api/segment-presets/${id}`, { method: "DELETE" });
    setPresets(presets.filter((p) => p.id !== id));
  };

  const segment = { provinces, carriers, onlyIntent };
  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/customers/segment", { method: "POST", body: JSON.stringify({ provinces, carriers, onlyIntent }) })
        .then((r) => r.json())
        .then((d) => setMatched(d.count));
    }, 250);
    return () => clearTimeout(t);
  }, [provinces, carriers, onlyIntent]);

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const setV = (i: number, patch: Partial<Variant>) =>
    setVariants((vs) => vs.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));

  const submit = async () => {
    if (!form.name) return alert("请填写任务名称");
    const payload: any = {
      name: form.name,
      type: form.type,
      segment,
      scheduledAt: scheduledAt || null,
      quietHours,
    };
    if (abMode) {
      const vs = variants.filter((v) => v.templateId);
      if (vs.length < 2) return alert("A/B 测试至少需要 2 个有效变体");
      payload.variants = vs.map((v, i) => ({ ...v, label: String.fromCharCode(65 + i) }));
      payload.autoRollout = autoRollout;
      payload.testRatio = testRatio;
    } else payload.templateId = form.templateId;
    setBusy(true);
    const c = await fetch("/api/campaigns", { method: "POST", body: JSON.stringify(payload) }).then((r) => r.json());
    setBusy(false);
    if (c.error) return alert(c.error);
    router.push(`/campaigns/${c.id}`);
  };

  const tplOptions = tpls.map((t) => (
    <Select.Option key={t.id} value={t.id}>
      {t.name}
    </Select.Option>
  ));

  return (
    <>
      <Topbar title="新建触达任务" sub="营销触达" />
      <PageBody>
        <div className="max-w-3xl space-y-5">
          {/* 基础信息 */}
          <Section title="基础信息" description="给任务起个能一眼认出的名字">
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">
                  <span className="text-danger">*</span> 任务名称
                </div>
                <Input
                  value={form.name}
                  onChange={(v) => setForm({ ...form, name: String(v) })}
                  placeholder="命名任务方便区分"
                  aria-label="任务名称"
                />
              </div>
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">触达类型</div>
                <div className="flex flex-wrap gap-2">
                  {TYPE_OPTIONS.map((o) => (
                    <Button
                      key={o.value}
                      type="tertiary"
                      theme={form.type === o.value ? "solid" : "light"}
                      onClick={() => setForm({ ...form, type: o.value })}
                    >
                      {o.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* 客户分群 */}
          <Section title="客户分群" description="不选则默认全部非黑名单客户">
            <div className="space-y-4">
              {facets.provinces.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-muted-foreground">归属地</div>
                  <div className="flex flex-wrap gap-2">
                    {facets.provinces.map((p) => (
                      <Button
                        key={p}
                        type="tertiary"
                        theme={provinces.includes(p) ? "solid" : "light"}
                        onClick={() => toggle(provinces, setProvinces, p)}
                      >
                        {p}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {facets.carriers.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-muted-foreground">运营商</div>
                  <div className="flex flex-wrap gap-2">
                    {facets.carriers.map((c) => (
                      <Button
                        key={c}
                        type="tertiary"
                        theme={carriers.includes(c) ? "solid" : "light"}
                        onClick={() => toggle(carriers, setCarriers, c)}
                      >
                        {c}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={onlyIntent} onChange={(e) => setOnlyIntent(e.target.checked)} />
                只发历史「有意向」客户（高价值复投）
              </label>

              <Notice
                type="info"
                description={
                  <span>
                    匹配客户：<b className="font-semibold">{matched ?? "…"}</b> 人 / 全部 {facets.total} 人
                  </span>
                }
              />

              {/* 分群预设保存/加载 */}
              <div className="space-y-2 border-t border-border-soft pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    style={{ width: "auto", flex: 1, minWidth: 180 }}
                    placeholder="命名当前分群（如：高价值江浙沪）"
                    value={presetName}
                    onChange={setPresetName}
                    aria-label="预设名称"
                  />
                  <ButtonOutline onClick={savePreset} disabled={!presetName.trim() || savingPreset} icon={<Save className="h-4 w-4" />}>
                    {savingPreset ? "保存中…" : "保存当前分群"}
                  </ButtonOutline>
                </div>
                {presets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">已保存预设：</span>
                    {presets.map((p) => (
                      <Tag key={p.id} size="small" type="light" color="blue">
                        <button onClick={() => loadPreset(p)} title={`匹配 ${p.matchCount} 人`}>
                          {p.name} ({p.matchCount})
                        </button>
                        <button
                          onClick={() => deletePreset(p.id)}
                          className="ml-1 opacity-60 transition-opacity hover:opacity-100"
                          title="删除"
                          aria-label="删除预设"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Tag>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Section>

          {/* 文案 / A-B */}
          <Section
            title="文案与 A/B 测试"
            description="多文案按权重分流，按点击率选赢家"
            extra={
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input type="checkbox" checked={abMode} onChange={(e) => setAbMode(e.target.checked)} />
                开启 A/B
              </label>
            }
          >
            {!abMode ? (
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">短信模板</div>
                <Select
                  value={form.templateId}
                  onChange={(v) => setForm({ ...form, templateId: String(v) })}
                  style={{ width: "100%" }}
                  placeholder="选择短信模板（已报备通过）"
                  aria-label="选择短信模板"
                  showClear
                >
                  {tplOptions}
                </Select>
                {tpls.length === 0 && (
                  <div className="mt-2 text-xs text-warn">
                    暂无已报备通过的模板，请先到「短信模板」完成报备。
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {variants.map((v, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-info-soft text-sm font-bold text-primary">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <Select
                      value={v.templateId}
                      onChange={(val) => setV(i, { templateId: String(val) })}
                      style={{ flex: 1 }}
                      placeholder="选择文案变体"
                      aria-label={`变体 ${String.fromCharCode(65 + i)}`}
                      showClear
                    >
                      {tplOptions}
                    </Select>
                    <span className="text-xs text-muted-foreground">权重</span>
                    <InputNumber
                      value={v.weight}
                      onChange={(val) => setV(i, { weight: Number(val) || 1 })}
                      min={1}
                      style={{ width: 72 }}
                      aria-label={`变体 ${String.fromCharCode(65 + i)} 权重`}
                    />
                  </div>
                ))}

                <div className="space-y-3 border-t border-border-soft pt-3">
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" checked={autoRollout} onChange={(e) => setAutoRollout(e.target.checked)} className="mt-0.5" />
                    <span>
                      <span className="font-medium">自动放量</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        小流量测出赢家后，剩余名单自动全投赢家
                      </span>
                    </span>
                  </label>
                  {autoRollout && (
                    <div className="flex items-center gap-3">
                      <span className="whitespace-nowrap text-xs text-muted-foreground">测试流量占比</span>
                      <Slider
                        value={testRatio}
                        onChange={(val: any) => setTestRatio(Array.isArray(val) ? val[0] : Number(val))}
                        min={10}
                        max={50}
                        step={5}
                        style={{ flex: 1, maxWidth: 240 }}
                        aria-label="测试流量占比"
                      />
                      <span className="w-10 font-medium tabular-nums text-primary">{testRatio}%</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Section>

          {/* 定时 + 避扰 */}
          <Section title="发送时间" description="留空＝创建后手动发送；填未来时间＝到点自动发送">
            <div className="space-y-3">
              <Input
                type="datetime-local"
                style={{ width: "auto" }}
                value={scheduledAt}
                onChange={setScheduledAt}
                aria-label="定时发送时间"
              />
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={quietHours} onChange={(e) => setQuietHours(e.target.checked)} />
                避扰时段（{quietLabel} 不发送，顺延次日，防投诉封号）
              </label>
            </div>
          </Section>

          <div className="flex items-center gap-3">
            <Button loading={busy} onClick={submit}>
              {busy ? "创建中…" : "创建任务"}
            </Button>
            <span className="text-xs text-muted-foreground">创建后可到任务详情页启动发送</span>
          </div>
        </div>
      </PageBody>
    </>
  );
}
