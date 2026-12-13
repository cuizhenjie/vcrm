import { db } from "./db";
import { InsufficientCreditsError } from "./billing";

/**
 * 图片生成计费：复用租户短信额度账本（CreditLedger），按图片成本扣减。
 *
 * 定价（条等价额度）：
 *   1K=2条 / 2K=4条 / 4K=8条 / adaptive=4条（走套餐 Agent Plan 接口时按次计费，
 *   额度仅为平台内部配额控制，可经 env IMAGE_CREDIT_1K/2K/4K/ADAPTIVE 覆盖）。
 *
 * 调用时机：POST /api/image 调方舟前预扣；生成失败全额退还（幂等）。
 */

function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

/** 根据参数计算图片消耗的额度（条）。 */
export function imageCostCredits(params?: { size?: string }): number {
  const size = params?.size ?? "2K";
  if (size === "1K") return envInt("IMAGE_CREDIT_1K", 2);
  if (size === "4K") return envInt("IMAGE_CREDIT_4K", 8);
  if (size === "adaptive") return envInt("IMAGE_CREDIT_ADAPTIVE", 4);
  return envInt("IMAGE_CREDIT_2K", 4);
}

/** 图片预扣额度（事务内查余额+扣减，防并发透支）。不足抛 InsufficientCreditsError。 */
export async function reserveImageCredit(
  tenantId: string,
  taskId: string,
  credits: number,
): Promise<number> {
  if (credits <= 0) return 0;
  return db.$transaction(async (tx) => {
    const agg = await tx.creditLedger.aggregate({ where: { tenantId }, _sum: { delta: true } });
    const balance = agg._sum.delta ?? 0;
    if (balance < credits) throw new InsufficientCreditsError(balance, credits);
    await tx.creditLedger.create({
      data: {
        tenantId,
        delta: -credits,
        balanceAfter: balance - credits,
        reason: "image_reserve",
        refType: "image_task",
        refId: taskId,
      },
    });
    return credits;
  });
}

/** 图片失败全额退还。幂等：存在 image_reserve 且不存在 image_refund 时才退。 */
export async function refundImageCredit(tenantId: string, taskId: string, credits: number): Promise<boolean> {
  if (credits <= 0) return false;
  try {
    return await db.$transaction(async (tx) => {
      const reserved = await tx.creditLedger.findFirst({
        where: { tenantId, refType: "image_task", refId: taskId, reason: "image_reserve" },
        select: { id: true },
      });
      if (!reserved) return false;
      const alreadyRefunded = await tx.creditLedger.findFirst({
        where: { tenantId, refType: "image_task", refId: taskId, reason: "image_refund" },
        select: { id: true },
      });
      if (alreadyRefunded) return false;
      const agg = await tx.creditLedger.aggregate({ where: { tenantId }, _sum: { delta: true } });
      const balance = agg._sum.delta ?? 0;
      await tx.creditLedger.create({
        data: {
          tenantId,
          delta: credits,
          balanceAfter: balance + credits,
          reason: "image_refund",
          refType: "image_task",
          refId: taskId,
        },
      });
      return true;
    });
  } catch {
    return false;
  }
}
