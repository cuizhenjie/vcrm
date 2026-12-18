import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentSession } from "@/lib/session";
import { requireRole } from "@/lib/rbac";
import { refundImageCredit, imageCostCredits } from "@/lib/image-billing";

export const dynamic = "force-dynamic";

/** DELETE /api/image/[id] — 删除图片任务记录。
 *  同步生成无「进行中」远端任务：queued（罕见残留）退还预扣额度；succeeded/failed 不退（成败在创建时已结清）。 */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = requireRole("sales");
  if (guard) return guard;
  const session = getCurrentSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const task = await db.imageTask.findFirst({
    where: { id: params.id, tenantId: session.tenantId },
  });
  if (!task) return NextResponse.json({ error: "任务不存在" }, { status: 404 });

  if (task.status === "queued") {
    const taskParams = task.paramsJson ? JSON.parse(task.paramsJson) : undefined;
    await refundImageCredit(session.tenantId, task.id, imageCostCredits(taskParams));
  }
  await db.imageTask.delete({ where: { id: task.id } });
  return NextResponse.json({ ok: true, id: task.id });
}
