/**
 * HappyWan 视频生成 —— 阿里 ATH 多模态生成实验室模型（2026-12-08 发布）。
 *
 * 核心能力（与官方 Model Studio 文档一致）：
 *   - 单次直出 45 秒（业界最长单段），支持 duration=-1 由模型自选时长
 *   - 最多 70 个全模态参考：50 图 / 10 视频 / 10 音频
 *   - 首尾帧锚定（first_frame / last_frame），与参考素材互斥
 *   - reference_task_type：auto / reference / edit / extend（编辑与续写）
 *   - 原生多语言音频（对白/音效/配乐同帧生成）
 *   - prompt_extend 提示词扩写，seed 可复现
 *
 * 双通道接入（按 env 自动选择，优先百炼直连）：
 *   A. 阿里云百炼 Model Studio（DASHSCOPE_API_KEY + workspace 专属域名）
 *      POST https://{WorkspaceId}.{region}.maas.aliyuncs.com
 *           /api/v1/services/aigc/video-generation/video-synthesis
 *      GET  .../api/v1/tasks/{task_id}
 *   B. Wan API 网关（WAN_API_KEY）
 *      POST {base}/happywan/v1/videos/generations
 *      GET  {base}/happywan/v1/tasks/{id}
 *
 * 两种通道都必须使用「异步创建 + 轮询」模式；HTTP 只支持异步调用，
 * 缺少 X-DashScope-Async 头会直接报错。
 */

import { validatePublicUrl } from "./ssrf-guard";

export type VideoChannel = "dashscope" | "wanapi";

export interface HappyWanParams {
  resolution?: "480P" | "720P" | "1080P";
  /** 2-45 秒；-1 = smart（模型自选，上限预留 45s） */
  duration?: number;
  ratio?: "adaptive" | "21:9" | "16:9" | "4:3" | "1:1" | "3:4" | "9:16";
  referenceTaskType?: "auto" | "reference" | "edit" | "extend";
  promptExtend?: boolean;
  audio?: boolean;
  seed?: number;
  returnLastFrame?: boolean;
}

export interface HappyWanMedia {
  type: "first_frame" | "last_frame" | "reference_image" | "reference_video" | "reference_audio";
  url: string;
}

export interface HappyWanInput {
  prompt: string;
  media?: HappyWanMedia[];
  params?: HappyWanParams;
}

export interface HappyWanResult {
  ok: boolean;
  providerTaskId?: string;
  status?: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  videoUrl?: string;
  thumbnailUrl?: string;
  lastFrameUrl?: string;
  error?: string;
  /** 输出视频秒数（用于按实际时长结算） */
  outputDuration?: number;
  inputVideoDuration?: number;
  raw?: unknown;
}

/* ------------------------------------------------------------------ *
 * 通道选择
 * ------------------------------------------------------------------ */

const DASHSCOPE_KEY = () => process.env.DASHSCOPE_API_KEY?.trim();
const WAN_KEY = () => process.env.WAN_API_KEY?.trim();
const WAN_BASE = () => (process.env.WAN_API_BASE || "https://wanapi.app").replace(/\/+$/, "");

/**
 * 百炼 workspace 专属域名：
 *   {WorkspaceId}.{region}.maas.aliyuncs.com
 * region 取值：cn-beijing / ap-southeast-1 / us-east-1 / ap-northeast-1 /
 *              eu-central-1 / cn-hongkong
 */
const DASHSCOPE_WORKSPACE = () => process.env.DASHSCOPE_WORKSPACE_ID?.trim();
const DASHSCOPE_REGION = () => process.env.DASHSCOPE_REGION?.trim() || "cn-beijing";
const DASHSCOPE_BASE = () => {
  const ws = DASHSCOPE_WORKSPACE();
  if (!ws) return "";
  return `https://${ws}.${DASHSCOPE_REGION()}.maas.aliyuncs.com`;
};

/** 当前可用的通道；优先百炼直连，其次 Wan API 网关。 */
export function detectHappyWanChannel(): VideoChannel | null {
  if (DASHSCOPE_KEY() && DASHSCOPE_BASE()) return "dashscope";
  if (WAN_KEY()) return "wanapi";
  return null;
}

export function isHappyWanConfigured(): boolean {
  return detectHappyWanChannel() !== null;
}

/** 可选的模型档位：standard 与 prime（prime 更快、输出更贵） */
export type HappyWanModel = "happywan" | "happywan-prime";
const MODEL = () => (process.env.HAPPYWAN_MODEL === "happywan-prime" ? "happywan-prime" : "happywan");

/* ------------------------------------------------------------------ *
 * 请求工具
 * ------------------------------------------------------------------ */

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  const err = validatePublicUrl(url);
  if (err) throw new Error(`HappyWan 请求地址校验失败：${err}`);
  return fetch(url, init);
}

function mapStatus(s: string): HappyWanResult["status"] {
  const v = String(s ?? "").toUpperCase();
  if (v === "SUCCEEDED" || v === "SUCCESS") return "succeeded";
  if (v === "FAILED" || v === "ERROR") return "failed";
  if (v === "CANCELED" || v === "CANCELLED") return "cancelled";
  if (v === "RUNNING" || v === "PROCESSING") return "running";
  return "queued";
}

/** 把内部媒体结构规整成官方 media 数组（保持顺序，引用按序号编号） */
function buildMedia(media?: HappyWanMedia[]): Array<{ type: string; url: string }> | undefined {
  if (!media?.length) return undefined;
  const out = media
    .filter((m) => m && typeof m.url === "string" && /^https?:\/\//.test(m.url))
    .map((m) => ({ type: m.type, url: m.url }));
  return out.length ? out : undefined;
}

/** 参数校验：45s 上限、编辑/续写的组合约束 */
export function validateHappyWanInput(input: HappyWanInput): string | null {
  const prompt = input.prompt?.trim() ?? "";
  if (!prompt) return "提示词必填";
  if (prompt.length > 25000) return "提示词过长（上限 25000 字符）";

  const d = input.params?.duration ?? 45;
  if (d !== -1 && (d < 2 || d > 45)) return "时长须在 2-45 秒之间（或 -1 由模型自选）";

  const media = input.media ?? [];
  const hasFrame = media.some((m) => m.type === "first_frame" || m.type === "last_frame");
  const hasRef = media.some((m) => m.type !== "first_frame" && m.type !== "last_frame");
  if (hasFrame && hasRef) return "首尾帧与参考素材不可同时使用";

  const imgs = media.filter((m) => m.type === "reference_image").length;
  const vids = media.filter((m) => m.type === "reference_video").length;
  const auds = media.filter((m) => m.type === "reference_audio").length;
  if (imgs > 50) return "参考图最多 50 张";
  if (vids > 10) return "参考视频最多 10 段";
  if (auds > 10) return "参考音频最多 10 段";
  if (imgs + vids + auds > 70) return "全模态参考总数最多 70 个";

  const taskType = input.params?.referenceTaskType ?? "auto";
  if ((taskType === "edit" || taskType === "extend") && vids < 1) {
    return taskType === "edit" ? "视频编辑必须提供至少 1 段参考视频" : "视频续写必须提供至少 1 段参考视频";
  }
  if (taskType === "edit" || taskType === "extend") {
    if (input.params?.ratio && input.params.ratio !== "adaptive") {
      return "视频编辑/续写仅支持 adaptive 画幅";
    }
    if (taskType === "edit" && d !== -1) {
      return "视频编辑需使用 duration=-1（与源片时长对齐）";
    }
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * 创建任务
 * ------------------------------------------------------------------ */

export async function createHappyWanTask(input: HappyWanInput): Promise<HappyWanResult> {
  const invalid = validateHappyWanInput(input);
  if (invalid) return { ok: false, error: invalid };

  const channel = detectHappyWanChannel();
  if (!channel) return { ok: false, error: "HappyWan 未配置：请设置 DASHSCOPE_API_KEY + DASHSCOPE_WORKSPACE_ID，或 WAN_API_KEY" };

  const params = input.params ?? {};
  const resolution = params.resolution ?? "720P";
  const duration = params.duration ?? 45;
  const ratio = params.ratio ?? "adaptive";
  const taskType = params.referenceTaskType ?? "auto";
  const media = buildMedia(input.media);

  try {
    if (channel === "dashscope") {
      const base = DASHSCOPE_BASE();
      const url = `${base}/api/v1/services/aigc/video-generation/video-synthesis`;
      const body: Record<string, unknown> = {
        model: MODEL(),
        input: {
          prompt: input.prompt.trim(),
          ...(media ? { media } : {}),
        },
        parameters: {
          resolution,
          ratio,
          duration,
          reference_task_type: taskType,
          prompt_extend: params.promptExtend ?? true,
          audio: params.audio ?? true,
          return_last_frame: params.returnLastFrame ?? false,
          ...(params.seed !== undefined ? { seed: params.seed } : {}),
        },
      };
      const res = await safeFetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DASHSCOPE_KEY()}`,
          "X-DashScope-Async": "enable",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
      const raw: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: raw.message ?? raw.code ?? `HTTP_${res.status}`, raw };
      }
      const taskId = raw.output?.task_id ?? raw.task_id;
      if (!taskId) return { ok: false, error: "创建任务未返回 task_id", raw };
      return { ok: true, providerTaskId: taskId, status: "queued", raw };
    }

    // Wan API 网关
    const url = `${WAN_BASE()}/happywan/v1/videos/generations`;
    const body: Record<string, unknown> = {
      model: MODEL(),
      prompt: input.prompt.trim(),
      resolution: resolution.toLowerCase(),
      duration,
      ratio,
      reference_task_type: taskType,
      prompt_extend: params.promptExtend ?? true,
      audio: params.audio ?? true,
      ...(params.seed !== undefined ? { seed: params.seed } : {}),
      ...(params.returnLastFrame ? { return_last_frame: true } : {}),
    };
    // 网关用扁平字段表达媒体：first_frame / last_frame / reference_images ...
    const frames = media?.filter((m) => m.type === "first_frame" || m.type === "last_frame") ?? [];
    const refs = media?.filter((m) => m.type.startsWith("reference_")) ?? [];
    for (const f of frames) body[f.type] = f.url;
    if (refs.some((r) => r.type === "reference_image")) {
      body.reference_images = refs.filter((r) => r.type === "reference_image").map((r) => r.url);
    }
    if (refs.some((r) => r.type === "reference_video")) {
      body.reference_videos = refs.filter((r) => r.type === "reference_video").map((r) => r.url);
    }
    if (refs.some((r) => r.type === "reference_audio")) {
      body.reference_audios = refs.filter((r) => r.type === "reference_audio").map((r) => r.url);
    }

    const res = await safeFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${WAN_KEY()}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const raw: any = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: raw.message ?? raw.error ?? `HTTP_${res.status}`, raw };
    const taskId = raw.task_id ?? raw.id ?? raw.data?.task_id;
    if (!taskId) return { ok: false, error: "创建任务未返回 task_id", raw };
    return { ok: true, providerTaskId: taskId, status: "queued", raw };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/* ------------------------------------------------------------------ *
 * 查询任务
 * ------------------------------------------------------------------ */

export async function queryHappyWanTask(providerTaskId: string): Promise<HappyWanResult> {
  const channel = detectHappyWanChannel();
  if (!channel) return { ok: false, error: "HappyWan 未配置" };

  try {
    const url =
      channel === "dashscope"
        ? `${DASHSCOPE_BASE()}/api/v1/tasks/${encodeURIComponent(providerTaskId)}`
        : `${WAN_BASE()}/happywan/v1/tasks/${encodeURIComponent(providerTaskId)}`;
    const res = await safeFetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${channel === "dashscope" ? DASHSCOPE_KEY() : WAN_KEY()}` },
      signal: AbortSignal.timeout(15000),
    });
    const raw: any = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: raw.message ?? raw.code ?? `HTTP_${res.status}`, raw };

    // 百炼：{ output: { task_status, video_url, last_frame_url }, usage: {...} }
    // 网关：{ status, output: { video_url }, usage: {...} }
    const out = raw.output ?? {};
    const status = mapStatus(out.task_status ?? raw.status ?? raw.task_status);
    const videoUrl = out.video_url ?? raw.video_url ?? raw.data?.video_url;
    const lastFrameUrl = out.last_frame_url ?? raw.last_frame_url;
    const usage = raw.usage ?? {};
    return {
      ok: true,
      providerTaskId,
      status,
      videoUrl,
      thumbnailUrl: lastFrameUrl,
      lastFrameUrl,
      outputDuration: typeof usage.output_video_duration === "number" ? usage.output_video_duration : undefined,
      inputVideoDuration: typeof usage.input_video_duration === "number" ? usage.input_video_duration : undefined,
      raw,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/* ------------------------------------------------------------------ *
 * 能力清单（供前端渲染选项，避免把常量散落在页面里）
 * ------------------------------------------------------------------ */

export const HAPPYWAN_CAPABILITIES = {
  maxDuration: 45,
  minDuration: 2,
  smartDuration: -1,
  resolutions: ["480P", "720P", "1080P"] as const,
  ratios: ["adaptive", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"] as const,
  maxReferenceImages: 50,
  maxReferenceVideos: 10,
  maxReferenceAudios: 10,
  maxTotalReferences: 70,
  taskTypes: ["auto", "reference", "edit", "extend"] as const,
} as const;

/** 通道中文名，用于前端提示 */
export function happyWanChannelLabel(): string {
  const c = detectHappyWanChannel();
  if (c === "dashscope") return "阿里云百炼 Model Studio";
  if (c === "wanapi") return "Wan API 网关";
  return "未配置";
}
