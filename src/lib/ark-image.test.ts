import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { generateImage, isArkImageConfigured, arkImageModel, IMAGE_SIZES } from "./ark-image";

/**
 * 火山方舟图片生成（Seedream / Agent Plan 套餐接口）适配层测试。
 * 覆盖：配置守卫、请求体组装（plan 前缀/Bearer/模型/参数）、响应解析、错误透传。
 * 全程 mock fetch，不发真实网络请求。
 */

const ORIG_ENV = { ...process.env };

function mockResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const ok = init.ok ?? true;
  const status = init.status ?? (ok ? 200 : 400);
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

beforeEach(() => {
  process.env = { ...ORIG_ENV };
  process.env.ARK_API_KEY = "ark-test-key-xxxx";
  delete process.env.ARK_IMAGE_BASE_URL;
  delete process.env.ARK_IMAGE_MODEL;
});

afterEach(() => {
  process.env = ORIG_ENV;
  vi.restoreAllMocks();
});

describe("isArkImageConfigured", () => {
  it("配置了 ARK_API_KEY 时返回 true", () => {
    expect(isArkImageConfigured()).toBe(true);
  });
  it("未配置/空白 key 时返回 false", () => {
    delete process.env.ARK_API_KEY;
    expect(isArkImageConfigured()).toBe(false);
    process.env.ARK_API_KEY = "  ";
    expect(isArkImageConfigured()).toBe(false);
  });
});

describe("generateImage", () => {
  it("未配置 key 时不发请求", async () => {
    delete process.env.ARK_API_KEY;
    const spy = vi.spyOn(global, "fetch");
    const r = await generateImage({ prompt: "测试" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/未配置/);
    expect(spy).not.toHaveBeenCalled();
  });

  it("默认走 Agent Plan 套餐接口（/api/plan/v3）并携带 Bearer + 默认模型", async () => {
    const spy = vi.spyOn(global, "fetch").mockResolvedValue(
      mockResponse({ data: [{ url: "https://ark/img.png", size: "2K" }], usage: { total_tokens: 800 } }),
    );
    const r = await generateImage({ prompt: "金色咖啡豆特写" });
    expect(r.ok).toBe(true);
    expect(r.imageUrl).toBe("https://ark/img.png");
    expect(r.tokensUsed).toBe(800);
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe("https://ark.cn-beijing.volces.com/api/plan/v3/images/generations");
    expect(init?.method).toBe("POST");
    expect((init?.headers as any).Authorization).toBe("Bearer ark-test-key-xxxx");
    const body = JSON.parse(init?.body as string);
    expect(body.model).toBe("doubao-seedream-5.0-lite");
    expect(body.prompt).toBe("金色咖啡豆特写");
    expect(body.response_format).toBe("url");
    expect(body.watermark).toBe(false);
    expect(body.stream).toBe(false);
  });

  it("ARK_IMAGE_BASE_URL / ARK_IMAGE_MODEL 可覆盖端点与模型", async () => {
    process.env.ARK_IMAGE_BASE_URL = "https://ark.example.com/api/v3/";
    process.env.ARK_IMAGE_MODEL = "doubao-seedream-4-0-250828";
    const spy = vi.spyOn(global, "fetch").mockResolvedValue(
      mockResponse({ data: [{ url: "https://x/1.png" }] }),
    );
    await generateImage({ prompt: "x", params: { size: "4K", seed: 42 } });
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe("https://ark.example.com/api/v3/images/generations");
    const body = JSON.parse(init?.body as string);
    expect(body.model).toBe("doubao-seedream-4-0-250828");
    expect(body.size).toBe("4K");
    expect(body.seed).toBe(42);
  });

  it("参考图过滤非 http(s) 并最多 10 张，合法时以 image 数组透传", async () => {
    const spy = vi.spyOn(global, "fetch").mockResolvedValue(
      mockResponse({ data: [{ url: "https://x/2.png" }] }),
    );
    const images = ["https://a/1.jpg", "javascript:alert(1)", ...Array.from({ length: 12 }, (_, i) => `https://a/${i}.jpg`)];
    await generateImage({ prompt: "垫图", images });
    const body = JSON.parse(spy.mock.calls[0][1]?.body as string);
    expect((body.image as string[]).length).toBe(10);
    expect(body.image[0]).toBe("https://a/1.jpg");
  });

  it("方舟返回错误时透传 error 消息", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(
      mockResponse({ error: { code: "SensitiveContentDetected", message: "prompt 涉敏感内容" } }, { ok: false, status: 400 }),
    );
    const r = await generateImage({ prompt: "x" });
    expect(r.ok).toBe(false);
    expect(r.error).toBe("prompt 涉敏感内容");
  });

  it("data 为空数组时返回「未返回图片数据」", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(mockResponse({ data: [] }));
    const r = await generateImage({ prompt: "x" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/未返回图片/);
  });

  it("网络异常/超时不抛出，返回失败", async () => {
    vi.spyOn(global, "fetch").mockRejectedValue(new Error("network down"));
    const r = await generateImage({ prompt: "x" });
    expect(r.ok).toBe(false);
    expect(r.error).toBe("network down");
  });
});

describe("常量导出", () => {
  it("arkImageModel 返回默认模型；IMAGE_SIZES 含四档", () => {
    expect(arkImageModel()).toBe("doubao-seedream-5.0-lite");
    expect(IMAGE_SIZES).toContain("2K");
    expect(IMAGE_SIZES).toContain("adaptive");
  });
});
