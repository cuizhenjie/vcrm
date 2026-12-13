import { db } from "@/lib/db";
import { Topbar } from "@/components/shell";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button, PageBody, Section, Tag } from "@/components/ui/semi";
import CampaignsTable from "@/components/campaigns-table";
import { currentTenantId } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  text_sms: "文本短信",
  video_sms: "视频短信",
  flash: "闪信",
  text: "文本",
  mms: "彩信",
};

export default async function Campaigns() {
  const tenantId = currentTenantId();
  const list = await db.campaign.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    include: { template: true },
  });

  /**
   * Semi Table 的 render 回调是函数，无法从 Server Component 传给 Client Component
   * （RSC 序列化会直接报错）。列定义与渲染整体放在客户端侧（components/campaigns-table.tsx），
   * 服务端只传纯数据行——数据获取仍走服务端 Prisma。
   */
  return (
    <>
      <Topbar title="触达任务" sub="营销触达">
        <Link href="/campaigns/new">
          <Button size="small" icon={<Plus className="h-4 w-4" />}>
            新建任务
          </Button>
        </Link>
      </Topbar>
      <PageBody>
        <Section
          title="任务列表"
          description="点击任务名称查看发送详情与转化数据"
          extra={<Tag size="small" type="light" color="grey">{list.length} 个任务</Tag>}
          noBodyPadding
        >
          <CampaignsTable rows={list} />
        </Section>
      </PageBody>
    </>
  );
}
