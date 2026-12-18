import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentSession } from "@/lib/session";
import { requireRole, requireActiveTenant } from "@/lib/rbac";
import { createVideoTask, listVideoTasks, isArkConfigured } from "@/lib/ark-video";
import { createHappyWanTask, queryHappyWanTask, isHappyWanConfigured, detectHappyWanChannel, happyWanChannelLabel } from "@/lib/happywan";
import { videoCostCredits, reserveVideoCredit, refundVideoCredit } from "@/lib/video-billing";
import { InsufficientCreditsError } from "@/lib/billing";
import { smsUnitCostFen } from "@/lib/billing";

export const dynamic = "force-dynamic";
/** 判断任务是否走 HappyWan 通道（paramsJson.provider === "happywan"）。 */
function isHappyWanTask(task: { paramsJson?: string | null }): boolean {
  if (!task.paramsJson) return false;
  try {
    return JSON.parse(task.paramsJson)?.provider === "happywan";
  } catch {
    return false;
  }
}


/** GET /api/video — 列出租户的视频生成任务
 *  ?sync=1 时额外拉取方舟远端列表，将本地非终态任务按方舟最新状态回补（旁路任务对账）。
 *  本地 DB 始终是权威源（保证租户隔离）；方舟仅用于补全进行中任务的最新状态。 */
export async function GET(req: NextRequest) {
  const session = getCurrentSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const list = await db.videoTask.findMany({
    where: { tenantId: session.tenantId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  // 可选：与远端对账（仅当显式请求 + 对应 provider 已配置 + 存在非终态任务时）
  const wantSync = req.nextUrl.searchParams.get("sync") === "1";
  const hasPending = list.some((t) => t.status === "queued" || t.status === "running");
  const wantSyncArk = wantSync && isArkConfigured() && hasPending;
  const wantSyncHappyWan = wantSync && isHappyWanConfigured() && hasPending;
  if (wantSyncArk || wantSyncHappyWan) {
    try {
      // 用本地进行中任务的 providerTaskId 精确过滤，避免拉全量
      const pending = list.filter(
        (t) => t.providerTaskId && (t.status === "queued" || t.status === "running"),
      );
      const arkIds = pending
        .filter((t) => !isHappyWanTask(t))
        .map((t) => t.providerTaskId!)
        .slice(0, 50);
      const arkRemote = arkIds.length ? await listVideoTasks({ taskIds: arkIds, pageSize: 50 }) : { ok: true, tasks: [] as any[] };
      // HappyWan 逐个轮询（官方仅提供单任务查询接口）
      const happyWanRemote: any[] = [];
      for (const t of pending.filter(isHappyWanTask).slice(0, 20)) {
        const r = await queryHappyWanTask(t.providerTaskId!);
        if (r.ok) {
          happyWanRemote.push({
            providerTaskId: t.providerTaskId,
            status: r.status,
            videoUrl: r.videoUrl,
            thumbnailUrl: r.thumbnailUrl,
          });
        }
      }
      const remote = { ok: true, tasks: [...(arkRemote.ok && arkRemote.tasks ? arkRemote.tasks : []), ...happyWanRemote] };
      if (remote.ok && remote.tasks) {
        // 回写远端最新状态到本地（仅非终态 → 终态的推进，不回退）
          for (const rt of remote.tasks) {
          if (!rt.providerTaskId || !rt.status) continue;
          if (rt.status === "queued" || rt.status === "running") continue; // 仍进行中，不回写
          const local = list.find((t) => t.providerTaskId === rt.providerTaskId);
          if (!local) continue;
          const data: Record<string, unknown> = { status: rt.status };
          if (rt.videoUrl) data.videoUrl = rt.videoUrl;
          if (rt.thumbnailUrl) data.thumbnailUrl = rt.thumbnailUrl;
          if (rt.tokensUsed) data.tokensUsed = rt.tokensUsed;
          await db.videoTask.update({ where: { id: local.id }, data });
          // 失败/取消退还（幂等）
          if (rt.status === "failed" || rt.status === "cancelled") {
            const params = local.paramsJson ? JSON.parse(local.paramsJson) : undefined;
            await refundVideoCredit(session.tenantId, local.id, videoCostCredits(params));
          }
        }
        // 重新查询返回最新状态
        const refreshed = await db.videoTask.findMany({
          where: { tenantId: session.tenantId },
          orderBy: { createdAt: "desc" },
          take: 50,
        });
        return NextResponse.json(refreshed);
      }
    } catch {
      // 同步失败不影响本地列表返回（降级为纯本地）
    }
  }

  return NextResponse.json(list);
}

/** POST /api/video — 创建视频生成任务 { prompt, references?, params? }
 *  计费：创建前预扣额度，方舟调用失败全额退还。 */
export async function POST(req: NextRequest) {
  const __guard = requireRole("sales");
  if (__guard) return __guard;
  const __tenantGuard = await requireActiveTenant();
  if (__tenantGuard) return __tenantGuard;
  const session = getCurrentSession()!;
  const body = await req.json().catch(() => ({}));
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "prompt 必填" }, { status: 400 });
  if (prompt.length > 5000) return NextResponse.json({ error: "prompt 过长（上限 5000 字符）" }, { status: 400 });

  // provider：ark（火山方舟 Seedance，默认）/ happywan（阿里 HappyWan 45s 直出）
  const provider = body.provider === "happywan" ? "happywan" : "ark";

  // references：方舟沿用 image_url/video_url；HappyWan 用 first_frame/last_frame/reference_*
  const references = Array.isArray(body.references)
    ? body.references
        .filter((r: any) => r && typeof r.url === "string" && /^https?:\/\//.test(r.url))
        .filter((r: any) =>
          provider === "happywan"
            ? ["first_frame", "last_frame", "reference_image", "reference_video", "reference_audio"].includes(r.type)
            : r.type === "image_url" || r.type === "video_url",
        )
        .slice(0, 70)
    : [];

  const params = { ...(body.params ?? {}), provider };
  // 计算成本（条等价额度）+ 折算分（用于 costFen 记录）
  const credits = videoCostCredits(params);
  const costFen = credits * smsUnitCostFen();

  // 先入库（状态 queued），拿到 taskId 再预扣
  const task = await db.videoTask.create({
    data: {
      tenantId: session.tenantId,
      userId: session.userId,
      prompt,
      referencesJson: references.length ? JSON.stringify(references) : null,
      paramsJson: JSON.stringify(params),
      status: "queued",
      costFen,
    },
  });

  // 预扣额度（不足则任务直接 failed，不入方舟）
  try {
    await reserveVideoCredit(session.tenantId, task.id, credits);
  } catch (e) {
    if (e instanceof InsufficientCreditsError) {
      await db.videoTask.update({
        where: { id: task.id },
        data: { status: "failed", error: e.message },
      });
      return NextResponse.json({ error: e.message, taskId: task.id }, { status: 402 });
    }
    throw e;
  }

  // 调对应 provider 创建任务
  const result =
    provider === "happywan"
      ? await createHappyWanTask({
          prompt,
          media: references.map((r: any) => ({ type: r.type, url: r.url })),
          params: body.params,
        })
      : await createVideoTask({ prompt, references, params: body.params });
  if (!result.ok) {
    // provider 调用失败：全额退还 + 标记 failed
    await refundVideoCredit(session.tenantId, task.id, credits);
    await db.videoTask.update({
      where: { id: task.id },
      data: { status: "failed", error: result.error ?? "create_failed" },
    });
    return NextResponse.json({ error: result.error ?? "创建任务失败", taskId: task.id }, { status: 502 });
  }

  await db.videoTask.update({
    where: { id: task.id },
    data: { providerTaskId: result.providerTaskId, status: "queued" },
  });
  return NextResponse.json({ ok: true, taskId: task.id, providerTaskId: result.providerTaskId, chargedCredits: credits });
}
