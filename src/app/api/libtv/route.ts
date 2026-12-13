import { NextRequest, NextResponse } from "next/server";
import { getLibtvStatus, getLibtvTask, startStoryboardJob } from "@/lib/libtv-cli";
import { fillSceneTemplate, getLibtvProfile, getScene } from "@/lib/video-scenes";

export const dynamic = "force-dynamic";

/**
 * GET /api/libtv — LibTV CLI 状态（安装 / 登录 / 项目 / 可用模型）
 * GET /api/libtv?taskId=xxx — 查询后台「写剧本 → 生成分镜图」任务进度
 */
export async function GET(req: NextRequest) {
  const taskId = req.nextUrl.searchParams.get("taskId");
  if (taskId) {
    const task = getLibtvTask(taskId);
    if (!task) return NextResponse.json({ error: "任务不存在或已过期" }, { status: 404 });
    return NextResponse.json(task);
  }
  return NextResponse.json(await getLibtvStatus());
}

/**
 * POST /api/libtv — 在 LibTV 画布上执行场景工作流
 * body: { sceneKey, project, subject?, nodeName? }
 *
 * 链路：libtv node create -t script --run  →  libtv script storyboard
 * 两条命令耗时较长，放后台跑，前端按 taskId 轮询。
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const sceneKey = String(body.sceneKey ?? "");
  const project = String(body.project ?? "");
  const subject = typeof body.subject === "string" ? body.subject : "";
  const nodeName = String(body.nodeName ?? "").trim() || `VCRM-${sceneKey || "scene"}-${Date.now().toString(36).slice(-4)}`;

  if (!sceneKey) return NextResponse.json({ error: "缺少 sceneKey" }, { status: 400 });
  if (!project) return NextResponse.json({ error: "缺少画布项目 UUID" }, { status: 400 });

  const scene = getScene(sceneKey);
  const profile = getLibtvProfile(sceneKey);
  if (!scene || !profile) {
    return NextResponse.json({ error: `未知场景：${sceneKey}` }, { status: 400 });
  }

  const status = await getLibtvStatus();
  if (!status.installed) {
    return NextResponse.json({ error: status.reason ?? "libtv CLI 未安装" }, { status: 503 });
  }
  if (!status.loggedIn) {
    return NextResponse.json(
      { error: "LibTV 未登录，请先在终端执行 libtv login web（skill: libtv-cli）" },
      { status: 503 }
    );
  }

  const subjectText = fillSceneTemplate(scene.promptTemplate, subject);
  const scriptPrompt = `${profile.scriptPrompt}\n\n本次主体：${subjectText}`;

  const task = startStoryboardJob({
    project,
    nodeName,
    prompt: scriptPrompt,
    scriptModel: profile.scriptModel,
    imageModel: profile.imageModel,
    shotCount: profile.shotCount,
    ratio: profile.ratio,
  });

  return NextResponse.json({ ok: true, taskId: task.id, nodeName, profile }, { status: 202 });
}
