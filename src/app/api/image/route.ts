import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentSession } from "@/lib/session";
import { requireRole, requireActiveTenant } from "@/lib/rbac";
import { generateImage, isArkImageConfigured, arkImageModel, IMAGE_SIZES } from "@/lib/ark-image";
import { imageCostCredits, reserveImageCredit, refundImageCredit } from "@/lib/image-billing";
import { InsufficientCreditsError, smsUnitCostFen } from "@/lib/billing";

export const dynamic = "force-dynamic";

/** GET /api/image — 列出租户的图片生成任务（最新 60 条） */
export async function GET() {
  const session = getCurrentSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const list = await db.imageTask.findMany({
    where: { tenantId: session.tenantId },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  return NextResponse.json(list);
}

/** POST /api/image — 生成图片（同步调用方舟，阻塞至返回；2K 约 5-20s）。
 *  计费：调用前预扣额度，生成失败全额退还。 */
export async function POST(req: NextRequest) {
  const __guard = requireRole("sales");
  if (__guard) return __guard;
  const __tenantGuard = await requireActiveTenant();
  if (__tenantGuard) return __tenantGuard;
  const session = getCurrentSession()!;

  if (!isArkImageConfigured()) {
    return NextResponse.json({ error: "ARK_API_KEY 未配置，无法生成图片" }, { status: 503 });
  }

  const body = await req.json().catch(() => ({}));
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "prompt 必填" }, { status: 400 });
  if (prompt.length > 2000) return NextResponse.json({ error: "prompt 过长（上限 2000 字符）" }, { status: 400 });

  const params = body.params ?? {};
  const size = IMAGE_SIZES.includes(params.size) ? params.size : "2K";
  const watermark = params.watermark === true;

  const images = Array.isArray(body.images)
    ? body.images.filter((u: unknown) => typeof u === "string" && /^https?:\/\//.test(u)).slice(0, 10)
    : [];

  const credits = imageCostCredits({ size });
  const costFen = credits * smsUnitCostFen();

  // 先入库（状态 queued），再预扣额度，最后同步调方舟
  const task = await db.imageTask.create({
    data: {
      tenantId: session.tenantId,
      userId: session.userId,
      model: arkImageModel(),
      prompt,
      imagesJson: images.length ? JSON.stringify(images) : null,
      paramsJson: JSON.stringify({ size, watermark, ...(params.seed !== undefined ? { seed: params.seed } : {}) }),
      status: "queued",
      costFen,
    },
  });

  try {
    await reserveImageCredit(session.tenantId, task.id, credits);
  } catch (e) {
    if (e instanceof InsufficientCreditsError) {
      await db.imageTask.update({ where: { id: task.id }, data: { status: "failed", error: e.message } });
      return NextResponse.json({ error: e.message, taskId: task.id }, { status: 402 });
    }
    throw e;
  }

  const result = await generateImage({ prompt, images, params: { size, watermark, seed: params.seed } });
  if (!result.ok) {
    await refundImageCredit(session.tenantId, task.id, credits);
    await db.imageTask.update({
      where: { id: task.id },
      data: { status: "failed", error: result.error ?? "generate_failed" },
    });
    return NextResponse.json({ error: result.error ?? "生成失败", taskId: task.id }, { status: 502 });
  }

  const updated = await db.imageTask.update({
    where: { id: task.id },
    data: {
      status: "succeeded",
      imageUrl: result.imageUrl,
      tokensUsed: result.tokensUsed,
    },
  });
  return NextResponse.json({ ok: true, task: updated, chargedCredits: credits });
}
