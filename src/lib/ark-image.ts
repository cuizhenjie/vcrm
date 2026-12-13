/**
 * 火山方舟（Volcengine Ark）图片生成 —— Seedream 系列模型适配。
 *
 * 文档：https://www.volcengine.com/docs/82379/1541523
 *
 * 调用模式（同步）：POST {base}/images/generations → { data: [{ url, size }], usage }
 *   - 走「Agent Plan 套餐」接口时 base 为 https://ark.cn-beijing.volces.com/api/plan/v3
 *     （套餐内调用不按 token 计费，与按量 /api/v3 同构）
 *   - body: { model, prompt, image?: string[], response_format: "url", size, watermark, stream:false, seed? }
 *   - 生成为同步阻塞调用（2K 约 5-20s，4K 可达 60s+），超时设 120s
 *
 * 鉴权：Bearer ARK_API_KEY（与视频共用一把 Key）。
 */

const ARK_IMAGE_BASE = () =>
  (process.env.ARK_IMAGE_BASE_URL || "https://ark.cn-beijing.volces.com/api/plan/v3").replace(/\/+$/, "");
const ARK_KEY = () => process.env.ARK_API_KEY?.trim();
const ARK_IMAGE_MODEL = () => process.env.ARK_IMAGE_MODEL || "doubao-seedream-5.0-lite";

/** 允许的尺寸档位（与方舟文档一致；adaptive 为按提示词自适应） */
export const IMAGE_SIZES = ["1K", "2K", "4K", "adaptive"] as const;
export type ImageSize = (typeof IMAGE_SIZES)[number];

/** 统一出站请求入口：先经 SSRF 防护校验目标为公网 http(s) 地址。 */
async function arkFetch(path: string, init: RequestInit): Promise<Response> {
  const url = `${ARK_IMAGE_BASE()}${path}`;
  const { validatePublicUrl } = await import("./ssrf-guard");
  const err = validatePublicUrl(url);
  if (err) throw new Error(`ARK 请求地址校验失败：${err}`);
  return fetch(url, init);
}

export interface ImageParams {
  size?: ImageSize;
  watermark?: boolean;
  seed?: number;
}

export interface GenerateImageInput {
  prompt: string;
  /** 参考图（图生图/垫图）：公网 URL，最多 10 张 */
  images?: string[];
  params?: ImageParams;
}

export interface ImageGenResult {
  ok: boolean;
  imageUrl?: string;
  /** base64 模式下返回（当前固定 url 模式，预留） */
  imageB64?: string;
  size?: string;
  error?: string;
  tokensUsed?: number;
  raw?: unknown;
}

export function isArkImageConfigured(): boolean {
  return !!ARK_KEY();
}

export function arkImageModel(): string {
  return ARK_IMAGE_MODEL();
}

/** 生成图片（同步调用，阻塞至方舟返回）。失败返回 error，不抛出。 */
export async function generateImage(input: GenerateImageInput): Promise<ImageGenResult> {
  if (!isArkImageConfigured()) return { ok: false, error: "ARK_API_KEY 未配置" };

  const images = (input.images ?? []).filter((u) => /^https?:\/\//.test(u)).slice(0, 10);
  const body: Record<string, unknown> = {
    model: ARK_IMAGE_MODEL(),
    prompt: input.prompt,
    response_format: "url",
    size: input.params?.size ?? "2K",
    watermark: input.params?.watermark ?? false,
    stream: false,
    ...(images.length ? { image: images } : {}),
    ...(input.params?.seed !== undefined ? { seed: input.params.seed } : {}),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    const res = await arkFetch("/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ARK_KEY()}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: raw.error?.message ?? `HTTP_${res.status}`, raw };
    }
    const first = Array.isArray(raw.data) ? raw.data[0] : undefined;
    if (!first || !(first.url || first.b64_json)) {
      return { ok: false, error: "方舟未返回图片数据", raw };
    }
    return {
      ok: true,
      imageUrl: first.url,
      imageB64: first.b64_json,
      size: first.size,
      tokensUsed: raw.usage?.total_tokens,
      raw,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg.includes("abort") ? "生成超时（120s），请降低尺寸后重试" : msg };
  }
}
