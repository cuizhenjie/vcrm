"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IconArrowRight, IconDelete, IconDownload, IconPlay } from "@douyinfe/semi-icons";
import { Topbar } from "@/components/shell";
import {
  Button,
  ButtonOutline,
  Card,
  DataTable,
  Empty,
  Form,
  Input,
  Modal,
  Notice,
  PageBody,
  Section,
  Select,
  StatusTag,
  Tabs,
  Tag,
  TextArea,
  Toast,
  Toolbar,
} from "@/components/ui/semi";
import { LIBTV_SCENE_PROFILES, VIDEO_SCENES, type VideoScene } from "@/lib/video-scenes";

type Provider = "ark" | "happywan";
type MediaType = "first_frame" | "last_frame" | "reference_image" | "reference_video" | "reference_audio";

interface MediaItem {
  type: MediaType;
  url: string;
}

interface TaskRow {
  id: string;
  status: string;
  prompt: string;
  model: string;
  paramsJson?: string | null;
  error?: string | null;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  createdAt: string;
}

const RATIO_LABEL: Record<string, string> = {
  adaptive: "自适应",
  "21:9": "21:9 宽银幕",
  "16:9": "16:9 横屏",
  "4:3": "4:3",
  "1:1": "1:1 方屏",
  "3:4": "3:4 竖版",
  "9:16": "9:16 竖屏",
};

/** 场景模板 → 参数与提示词填充 */
function buildSceneParams(scene: VideoScene) {
  return {
    prompt: scene.promptTemplate,
    duration: scene.duration,
    ratio: scene.ratio,
    resolution: scene.resolution,
  };
}

export default function VideoPage() {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [provider, setProvider] = useState<Provider>("happywan");
  const [prompt, setPrompt] = useState("");
  const [resolution, setResolution] = useState("720P");
  const [duration, setDuration] = useState(45);
  const [ratio, setRatio] = useState("adaptive");
  const [audio, setAudio] = useState(true);
  const [promptExtend, setPromptExtend] = useState(true);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [caps, setCaps] = useState<{ ark: { configured: boolean; label: string }; happywan: { configured: boolean; label: string } } | null>(null);
  const [sceneModal, setSceneModal] = useState(false);
  /** LibTV 画布工作流状态 */
  const [libtv, setLibtv] = useState<{
    installed: boolean;
    version: string | null;
    loggedIn: boolean;
    projects: { uuid: string; name: string }[];
    reason?: string;
  } | null>(null);
  const [libtvProject, setLibtvProject] = useState("");
  const [libtvSubject, setLibtvSubject] = useState("");
  const [libtvBusy, setLibtvBusy] = useState(false);
  const [libtvTask, setLibtvTask] = useState<{
    id: string;
    status: string;
    stage: string;
    log: string[];
    error?: string;
  } | null>(null);
  const [mediaModal, setMediaModal] = useState(false);
  const [mediaType, setMediaType] = useState<MediaType>("reference_image");
  const [mediaUrl, setMediaUrl] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async () => {
    const r = await fetch("/api/video").then((r) => r.json());
    setTasks(Array.isArray(r) ? r : []);
  };

  useEffect(() => {
    load();
    fetch("/api/video/capabilities")
      .then((r) => r.json())
      .then(setCaps)
      .catch(() => {});
    // LibTV CLI 状态（安装 / 登录 / 画布项目）
    fetch("/api/libtv")
      .then((r) => r.json())
      .then((d) => {
        setLibtv(d);
        if (Array.isArray(d?.projects) && d.projects.length) {
          setLibtvProject((prev) => prev || d.projects[0].uuid);
        }
      })
      .catch(() => {});
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // 有进行中任务时轮询（cancelled/succeeded/failed 均为终态）
  useEffect(() => {
    const hasPending = tasks.some((t) => t.status === "queued" || t.status === "running");
    if (hasPending && !pollRef.current) {
      pollRef.current = setInterval(load, 5000);
    } else if (!hasPending && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [tasks]);

  const generate = async () => {
    if (!prompt.trim()) {
      setErr("请填写提示词");
      return;
    }
    setBusy(true);
    setErr("");
    const params: Record<string, unknown> = {
      resolution,
      duration,
      ratio,
      audio,
      prompt_extend: promptExtend,
    };
    if (provider === "happywan") {
      params.reference_task_type = media.some((m) => m.type === "reference_video")
        ? "reference"
        : "auto";
    }
    const r = await fetch("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        prompt,
        references: provider === "happywan" ? media : media.map((m) => ({ type: "reference_image", url: m.url })),
        params,
      }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) {
      setErr(j.error || "生成失败");
      return;
    }
    Toast.success({ content: `已提交（消耗 ${j.chargedCredits ?? "-"} 额度）` });
    setPrompt("");
    load();
  };

  const cancelTask = async (id: string) => {
    const r = await fetch(`/api/video/${id}`, { method: "DELETE" });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setErr(j.error || "操作失败");
      return;
    }
    load();
  };

  /** 把场景派发到 LibTV 画布：官方 CLI 写剧本 → 生成分镜图组 */
  const runLibtvScene = async (scene: VideoScene) => {
    if (!libtvProject) {
      setErr("请先在上方选择 LibTV 画布项目");
      return;
    }
    setLibtvBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/libtv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sceneKey: scene.key, project: libtvProject, subject: libtvSubject }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error || "LibTV 任务创建失败");
        return;
      }
      setLibtvTask({ id: d.taskId, status: "running", stage: "已提交", log: [] });
      setNotice(`已在 LibTV 画布派发「${scene.name}」：写剧本 → 生成分镜图`);
    } catch {
      setErr("LibTV 请求失败");
    } finally {
      setLibtvBusy(false);
    }
  };

  // LibTV 任务轮询（终态停止）
  useEffect(() => {
    if (!libtvTask || libtvTask.status === "succeeded" || libtvTask.status === "failed") return;
    const t = setInterval(async () => {
      try {
        const d = await fetch(`/api/libtv?taskId=${libtvTask.id}`).then((r) => r.json());
        if (d?.id) setLibtvTask(d);
      } catch {
        /* 忽略单次轮询失败 */
      }
    }, 3000);
    return () => clearInterval(t);
  }, [libtvTask?.id, libtvTask?.status]);

  const applySceneTemplate = (scene: VideoScene) => {
    const p = buildSceneParams(scene);
    setPrompt(p.prompt);
    setDuration(p.duration);
    setRatio(p.ratio);
    setResolution(p.resolution);
    setProvider("happywan");
    setSceneModal(false);
    setNotice(`已套用场景「${scene.name}」：${scene.summary}`);
  };

  const addMedia = () => {
    if (!/^https?:\/\//.test(mediaUrl)) {
      setErr("素材地址必须是公网 http(s) 链接");
      return;
    }
    setMedia((m) => [...m, { type: mediaType, url: mediaUrl }]);
    setMediaUrl("");
    setMediaModal(false);
    setErr("");
  };

  const columns = useMemo(
    () => [
      {
        title: "状态",
        dataIndex: "status",
        width: 100,
        render: (s: string) => <StatusTag status={s} />,
      },
      {
        title: "提示词",
        dataIndex: "prompt",
        render: (p: string) => (
          <div className="max-w-[380px] truncate" title={p}>
            {p}
          </div>
        ),
      },
      {
        title: "模型 / 参数",
        dataIndex: "model",
        width: 220,
        render: (_: unknown, row: TaskRow) => {
          let params: any = {};
          try {
            params = row.paramsJson ? JSON.parse(row.paramsJson) : {};
          } catch {
            params = {};
          }
          const isHappyWan = params.provider === "happywan";
          return (
            <div className="text-xs leading-relaxed text-muted-foreground">
              <div>{isHappyWan ? "HappyWan" : row.model}</div>
              <div>
                {params.resolution ?? "-"} · {params.duration ?? "-"}s · {params.ratio ?? "-"}
              </div>
            </div>
          );
        },
      },
      {
        title: "创建时间",
        dataIndex: "createdAt",
        width: 170,
        render: (v: string) => <span className="text-xs text-muted-foreground">{new Date(v).toLocaleString("zh-CN")}</span>,
      },
      {
        title: "操作",
        width: 130,
        render: (_: unknown, row: TaskRow) => (
          <div className="flex items-center gap-1">
            {row.status === "succeeded" && row.videoUrl && (
              <a
                href={row.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <IconDownload size="small" />
                下载
              </a>
            )}
            {(row.status === "queued" || row.status === "running" || row.status === "failed" || row.status === "succeeded") && (
              <ButtonOutline size="small" onClick={() => cancelTask(row.id)}>
                {row.status === "queued" || row.status === "running" ? "取消" : "删除"}
              </ButtonOutline>
            )}
          </div>
        ),
      },
    ],
    [],
  );

  const sceneGroups = useMemo(() => {
    const map = new Map<string, VideoScene[]>();
    for (const s of VIDEO_SCENES) {
      const arr = map.get(s.category) ?? [];
      arr.push(s);
      map.set(s.category, arr);
    }
    return Array.from(map.entries());
  }, []);

  const referenceCount = media.length;

  return (
    <>
      <Topbar title="营销视频生成" sub="AI 视频创作 · 火山方舟 Seedance / 阿里 HappyWan">
        <ButtonOutline onClick={() => setSceneModal(true)}>场景模板</ButtonOutline>
      </Topbar>

      <PageBody>
        <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
          {/* ---------------- 左：创作面板 ---------------- */}
          <div className="space-y-4">
            <Section title="创作参数" description="HappyWan 支持单次直出 45 秒">
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-xs font-medium text-muted-foreground">生成引擎</div>
                  <Select
                    value={provider}
                    onChange={(v) => setProvider(String(v) as Provider)}
                    style={{ width: "100%" }}
                    aria-label="生成引擎"
                  >
                    <Select.Option value="happywan" disabled={caps ? !caps.happywan.configured : false}>
                      HappyWan · 阿里 45s 直出
                    </Select.Option>
                    <Select.Option value="ark" disabled={caps ? !caps.ark.configured : false}>
                      Seedance · 火山方舟
                    </Select.Option>
                  </Select>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-muted-foreground">提示词</div>
                  <TextArea
                    value={prompt}
                    onChange={setPrompt}
                    autosize={{ minRows: 7, maxRows: 14 }}
                    placeholder="描述你想生成的营销视频画面，如：金色咖啡豆特写，慢动作倒入热牛奶，logo 淡入，电影级质感"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <div className="mb-1.5 text-xs font-medium text-muted-foreground">分辨率</div>
                    <Select value={resolution} onChange={(v) => setResolution(String(v))} style={{ width: "100%" }} aria-label="分辨率">
                      <Select.Option value="480P">480P</Select.Option>
                      <Select.Option value="720P">720P</Select.Option>
                      <Select.Option value="1080P">1080P</Select.Option>
                    </Select>
                  </div>
                  <div>
                    <div className="mb-1.5 text-xs font-medium text-muted-foreground">时长</div>
                    <Select value={String(duration)} onChange={(v) => setDuration(Number(v))} style={{ width: "100%" }} aria-label="时长">
                      <Select.Option value="5">5s</Select.Option>
                      <Select.Option value="10">10s</Select.Option>
                      <Select.Option value="15">15s</Select.Option>
                      <Select.Option value="30">30s</Select.Option>
                      <Select.Option value="45">45s</Select.Option>
                    </Select>
                  </div>
                  <div>
                    <div className="mb-1.5 text-xs font-medium text-muted-foreground">画幅</div>
                    <Select value={ratio} onChange={(v) => setRatio(String(v))} style={{ width: "100%" }} aria-label="画幅">
                      <Select.Option value="adaptive">自适应</Select.Option>
                      <Select.Option value="9:16">9:16 竖屏</Select.Option>
                      <Select.Option value="16:9">16:9 横屏</Select.Option>
                      <Select.Option value="21:9">21:9 宽银幕</Select.Option>
                      <Select.Option value="1:1">1:1 方屏</Select.Option>
                    </Select>
                  </div>
                </div>

                {provider === "happywan" && (
                  <div className="flex flex-wrap gap-4 rounded-lg bg-secondary/60 px-3 py-2.5">
                    <label className="flex items-center gap-1.5 text-xs text-foreground">
                      <input type="checkbox" checked={audio} onChange={(e) => setAudio(e.target.checked)} />
                      原生音频
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-foreground">
                      <input type="checkbox" checked={promptExtend} onChange={(e) => setPromptExtend(e.target.checked)} />
                      提示词扩写
                    </label>
                  </div>
                )}

                {/* 参考素材 */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      参考素材 {referenceCount > 0 && `(${referenceCount}/70)`}
                    </span>
                    <ButtonOutline size="small" onClick={() => setMediaModal(true)}>
                      添加素材
                    </ButtonOutline>
                  </div>
                  {media.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">
                      可添加参考图 / 参考视频 / 首尾帧，辅助角色与产品一致性
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {media.map((m, i) => (
                        <div key={`${m.url}-${i}`} className="flex items-center gap-2 rounded-lg border border-border-soft px-2.5 py-1.5">
                          <Tag size="small" type="light" color="blue">
                            {m.type === "first_frame"
                              ? "首帧"
                              : m.type === "last_frame"
                                ? "尾帧"
                                : m.type === "reference_image"
                                  ? "参考图"
                                  : m.type === "reference_video"
                                    ? "参考视频"
                                    : "参考音频"}
                          </Tag>
                          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={m.url}>
                            {m.url}
                          </span>
                          <button
                            onClick={() => setMedia((arr) => arr.filter((_, idx) => idx !== i))}
                            className="text-muted-foreground transition-colors hover:text-danger"
                            aria-label="移除素材"
                          >
                            <IconDelete size="small" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {caps && !caps.happywan.configured && provider === "happywan" && (
                  <Notice
                    type="warning"
                    description="HappyWan 尚未配置：请在 .env 填入 DASHSCOPE_API_KEY + DASHSCOPE_WORKSPACE_ID，或 WAN_API_KEY。当前提交会失败。"
                  />
                )}
                {caps && !caps.ark.configured && provider === "ark" && (
                  <Notice type="warning" description="火山方舟 ARK_API_KEY 未配置，当前提交会失败。" />
                )}
                {err && <Notice type="danger" description={err} />}
                {notice && <Notice type="info" description={notice} closable onClose={() => setNotice("")} />}

                <Button block loading={busy} onClick={generate} style={{ width: "100%" }}>
                  {busy ? "提交中…" : provider === "happywan" ? `一键直出 ${duration}s` : "生成视频"}
                </Button>
                <div className="text-xs leading-relaxed text-muted-foreground">
                  生成约需 1-5 分钟。视频链接有效期 24 小时，请及时下载保存；配置 VIDEO_S3_* 可自动永久转存。
                </div>
              </div>
            </Section>
          </div>

          {/* ---------------- 右：任务列表 ---------------- */}
          <Section
            title="生成记录"
            description="进行中的任务每 5 秒自动刷新"
            extra={<Tag size="small" type="light" color="grey">{tasks.length} 条</Tag>}
            noBodyPadding
          >
            <DataTable
              columns={columns}
              dataSource={tasks}
              rowKey="id"
              loading={false}
              pagination={false}
              scroll={{ y: 560 }}
              emptyText="还没有视频任务，在左侧输入描述开始创作"
            />
          </Section>
        </div>
      </PageBody>

      {/* ---------------- 场景模板弹窗 ---------------- */}
      <Modal
        title="场景模板"
        visible={sceneModal}
        onCancel={() => setSceneModal(false)}
        footer={
          <Button type="tertiary" theme="light" onClick={() => setSceneModal(false)}>
            关闭
          </Button>
        }
        width={880}
      >
        <div className="space-y-5">
          <Notice
            type="info"
            description="场景来自 LibTV 的高频创作方法（爆款拉片复刻 / 广告片 / 短漫剧 / MV 等）。点卡片即自动填好提示词与参数；也可以用「生成分镜」直接派发到 LibTV 画布，由官方 CLI 写剧本并逐张出图。"
          />
          {/* ---------------- LibTV 画布工作流 ---------------- */}
          <div className="rounded-xl border border-border p-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              LibTV 画布工作流
            </div>
            {!libtv ? (
              <div className="text-xs text-muted-foreground">正在检测 libtv CLI…</div>
            ) : !libtv.installed ? (
              <Notice type="warning" description={libtv.reason || "libtv CLI 未安装"} />
            ) : !libtv.loggedIn ? (
              <Notice
                type="warning"
                description={libtv.reason || "LibTV 未登录，请先在终端执行 libtv login web"}
              />
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">画布项目</span>
                  <Select
                    value={libtvProject}
                    onChange={(v) => setLibtvProject(String(v))}
                    style={{ width: 240 }}
                    placeholder="选择画布项目"
                  >
                    {libtv.projects.map((pr) => (
                      <Select.Option key={pr.uuid} value={pr.uuid}>
                        {pr.name}
                      </Select.Option>
                    ))}
                  </Select>
                  <Tag size="small" type="light" color="grey">
                    CLI v{libtv.version}
                  </Tag>
                </div>
                <Input
                  value={libtvSubject}
                  onChange={(v) => setLibtvSubject(String(v ?? ""))}
                  placeholder="主体 / 产品（可选，用于填充提示词，如：冷萃咖啡液）"
                />
              </div>
            )}
          </div>
          {sceneGroups.map(([cat, list]) => (
            <div key={cat}>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{cat}</div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((s) => (
                  <div
                    key={s.key}
                    className="flex cursor-pointer flex-col justify-between rounded-xl border border-border p-3 transition-colors hover:border-primary/50 hover:bg-info-soft/40"
                    onClick={() => applySceneTemplate(s)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && applySceneTemplate(s)}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                        {s.name}
                        <IconArrowRight size="small" />
                      </div>
                      <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.summary}</div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <Tag size="small" type="light" color="blue">{s.duration}s</Tag>
                      <Tag size="small" type="light" color="grey">{RATIO_LABEL[s.ratio] ?? s.ratio}</Tag>
                      {s.needRefVideo && <Tag size="small" type="light" color="orange">需参考视频</Tag>}
                      {s.needRefImage && <Tag size="small" type="light" color="green">需参考图</Tag>}
                      {LIBTV_SCENE_PROFILES[s.key] && (
                        <Button
                          size="small"
                          theme="light"
                          type="tertiary"
                          loading={libtvBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            runLibtvScene(s);
                          }}
                        >
                          生成分镜 {LIBTV_SCENE_PROFILES[s.key].shotCount} 张
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* ---------------- LibTV 任务进度 ---------------- */}
      <Modal
        title="LibTV 分镜任务"
        visible={!!libtvTask}
        onCancel={() => setLibtvTask(null)}
        footer={
          <Button type="tertiary" theme="light" onClick={() => setLibtvTask(null)}>
            关闭
          </Button>
        }
        width={640}
      >
        {libtvTask && (
          <div className="space-y-3">
            <Notice
              type={
                libtvTask.status === "failed"
                  ? "danger"
                  : libtvTask.status === "succeeded"
                    ? "success"
                    : "info"
              }
              description={libtvTask.error || libtvTask.stage}
            />
            <pre className="max-h-60 overflow-auto rounded-lg bg-secondary p-3 text-xs leading-relaxed text-muted-foreground">
              {libtvTask.log?.length ? libtvTask.log.join("\n") : "等待 CLI 输出…"}
            </pre>
          </div>
        )}
      </Modal>

      {/* ---------------- 添加素材弹窗 ---------------- */}
      <Modal
        title="添加参考素材"
        visible={mediaModal}
        onCancel={() => setMediaModal(false)}
        okText="添加"
        cancelText="取消"
        onOk={addMedia}
      >
        <Form labelPosition="top">
          <Form.Select
            field="type"
            label="素材类型"
            initValue={mediaType}
            onChange={(v) => setMediaType(String(v) as MediaType)}
            style={{ width: "100%" }}
          >
            <Select.Option value="reference_image">参考图（最多 50 张）</Select.Option>
            <Select.Option value="reference_video">参考视频（最多 10 段）</Select.Option>
            <Select.Option value="reference_audio">参考音频（最多 10 段）</Select.Option>
            <Select.Option value="first_frame">首帧锚定</Select.Option>
            <Select.Option value="last_frame">尾帧锚定</Select.Option>
          </Form.Select>
          <Form.Input
            field="url"
            label="素材地址（公网 http/https）"
            initValue={mediaUrl}
            onChange={(v) => setMediaUrl(String(v))}
            placeholder="https://example.com/ref.png"
          />
          <Notice
            type="warning"
            description="首尾帧与参考素材不可同时使用；参考视频的时长同样按秒计费。"
          />
        </Form>
      </Modal>
    </>
  );
}
