import { NextResponse } from "next/server";
import { detectHappyWanChannel, happyWanChannelLabel, HAPPYWAN_CAPABILITIES } from "@/lib/happywan";
import { isArkConfigured } from "@/lib/ark-video";

export const dynamic = "force-dynamic";

/** GET /api/video/capabilities — 各视频引擎的可用状态与参数上限（前端据此提示与禁用） */
export async function GET() {
  const happyWanChannel = detectHappyWanChannel();
  return NextResponse.json({
    ark: { configured: isArkConfigured(), label: "火山方舟 Seedance" },
    happywan: {
      configured: !!happyWanChannel,
      channel: happyWanChannel,
      label: happyWanChannelLabel(),
      capabilities: HAPPYWAN_CAPABILITIES,
    },
  });
}
