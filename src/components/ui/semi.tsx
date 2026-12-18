"use client";

/**
 * Semi Design 共享封装层
 * ---------------------------------------------------------------------------
 * 目标：让后台数据页用 Semi 的企业级组件（Table 筛选排序 / Form 校验 /
 * Modal / Empty / Banner），同时保持项目既有的 Primer 色板与排版语言。
 *
 * 约定：
 * 1. 业务页面一律从这里取封装，不直接散落 Semi 原始组件，便于统一改版。
 * 2. 状态语义色沿用 shell.tsx 的 tone 映射（ok/warn/danger/info/neutral）。
 * 3. 所有封装都透传 Semi 原生 props，不裁剪能力。
 */

import * as React from "react";
import {
  Banner,
  Button as SemiButton,
  Card as SemiCard,
  Descriptions,
  Empty,
  Form as SemiForm,
  Input,
  InputNumber,
  Modal as SemiModal,
  Pagination,
  Progress,
  Select,
  SideSheet as SemiSideSheet,
  Slider,
  Switch,
  Table,
  Tabs,
  Tag,
  TextArea,
  Toast,
  Typography,
} from "@douyinfe/semi-ui";
import { IconAlertTriangle, IconClose, IconInfoCircle, IconSearch, IconTickCircle } from "@douyinfe/semi-icons";
import type { ButtonProps } from "@douyinfe/semi-ui/lib/es/button/Button";
import type { BaseFormProps } from "@douyinfe/semi-ui/lib/es/form/interface";
import type { ModalReactProps } from "@douyinfe/semi-ui/lib/es/modal/Modal";
import type { SideSheetReactProps } from "@douyinfe/semi-ui/lib/es/sideSheet/index";
import type { TagProps } from "@douyinfe/semi-ui/lib/es/tag/interface";

export {
  Banner,
  Descriptions,
  Empty,
  Input,
  InputNumber,
  Pagination,
  Progress,
  Select,
  Slider,
  Switch,
  Tabs,
  Tag,
  TextArea,
  Toast,
  Typography,
};

/* ------------------------------------------------------------------ *
 * 状态 → 语义色（与 components/shell.tsx 的 toneMap 同源）
 * ------------------------------------------------------------------ */

export type Tone = "ok" | "warn" | "danger" | "info" | "neutral";

const TONE_MAP: Record<string, Tone> = {
  approved: "ok", done: "ok", sent: "ok", delivered: "ok", won: "ok", passed: "ok",
  pending: "warn", new: "warn", reserved: "warn", queued: "warn",
  scheduled: "info", rejected: "danger", failed: "danger", stopped: "danger", blocked: "danger",
  past_due: "danger", lost: "neutral", sending: "info", checking: "info", following: "info",
  billable: "info", trialing: "info", running: "info", deferred: "info", draft: "neutral",
  filtered: "neutral", inactive: "neutral", canceled: "neutral", refunded: "neutral",
  cancelled: "neutral", active: "ok", succeeded: "ok",
  有意向: "ok", 无意向: "danger", 未表态: "neutral", 退订: "warn",
};

/** 业务状态 → Semi Tag 的语义色 */
export function toneOf(status: string): Tone {
  return TONE_MAP[status] ?? "neutral";
}

/**
 * 业务状态 → 中文文案。
 * 全站唯一真源：StatusTag 与 shell.tsx 的 Tag 都从这里取，
 * 避免同一个状态在不同页面出现「done」与「已完成」两种写法。
 */
export const STATUS_LABEL: Record<string, string> = {
  approved: "已通过", pending: "待审核", draft: "草稿", rejected: "已驳回", done: "已完成", sending: "发送中",
  sent: "已发送", failed: "失败", filtered: "已过滤", stopped: "已停止", checking: "检测中", scheduled: "定时待发",
  text_sms: "文本短信", video_sms: "视频短信", flash: "闪信", text: "文本", mms: "彩信",
  new: "待跟进", following: "跟进中", won: "已成交", lost: "已流失",
  active: "启用", inactive: "停用", delivered: "已送达", refunded: "已退款",
  billable: "已计费", reserved: "已预扣", blocked: "已阻断", deferred: "已顺延", passed: "已通过",
  trialing: "试用中", past_due: "逾期", canceled: "已取消", cancelled: "已取消",
  queued: "排队中", running: "生成中", succeeded: "已生成",
  有意向: "有意向", 无意向: "无意向", 未表态: "未表态", 退订: "退订",

  /* 额度账本变动原因 */
  image_reserve: "图片预扣", image_refund: "图片退款",
  video_reserve: "视频预扣", video_refund: "视频退款",
  subscription_purchase: "套餐购买", recharge: "额度充值",

  /* 短信通道 */
  volcengine: "火山引擎", lianlu: "联麓", mock: "模拟通道",

  /* 事件来源 / 退订原因 */
  mo_webhook: "上行回执", webhook: "回调通知", api: "接口调用",
  manual: "人工操作", system: "系统任务", unsubscribe: "用户退订",

  /* Webhook 事件类型（与 webhooks 页 EVENT_TYPES 同源） */
  "message.clicked": "短信点击",
  "message.delivery": "送达回执",
  "message.failed": "发送失败",
  "lead.updated": "线索更新",
  "lead.won": "线索成交",
  "customer.unsubscribed": "客户退订",

  /* 触达阶段 */
  all: "全部人群",
};

/** 状态标签：统一文案 + 统一色彩 */
export function StatusTag({ status, label, size = "small" }: { status: string; label?: string; size?: TagProps["size"] }) {
  const tone = toneOf(status);
  const color: Record<Tone, "green" | "amber" | "red" | "blue" | "grey"> = {
    ok: "green", warn: "amber", danger: "red", info: "blue", neutral: "grey",
  };
  return (
    <Tag color={color[tone]} size={size} type="light" style={{ whiteSpace: "nowrap" }}>
      {label ?? STATUS_LABEL[status] ?? status}
    </Tag>
  );
}

/* ------------------------------------------------------------------ *
 * 页面骨架
 * ------------------------------------------------------------------ */

/** 页面容器：统一内边距与纵向节奏 */
export function PageBody({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={["p-4 md:p-6", className].filter(Boolean).join(" ")} style={style}>
      {children}
    </div>
  );
}

/** 区块卡片：标题 + 描述 + 右侧操作 */
export function Section({
  title,
  description,
  extra,
  children,
  className,
  bodyStyle,
  noBodyPadding,
  style,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  extra?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyStyle?: React.CSSProperties;
  noBodyPadding?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <Card className={className} bodyStyle={noBodyPadding ? { padding: 0 } : bodyStyle} bordered style={style}>
      {(title || extra) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-soft px-5 py-3.5">
          <div className="min-w-0">
            {title && <div className="truncate text-sm font-semibold text-foreground">{title}</div>}
            {description && <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</div>}
          </div>
          {extra && <div className="flex shrink-0 items-center gap-2">{extra}</div>}
        </div>
      )}
      {children}
    </Card>
  );
}

/** 卡片（薄封装，默认带边框） */
export function Card({ children, className, bodyStyle, bordered = true, style }: { children: React.ReactNode; className?: string; bodyStyle?: React.CSSProperties; bordered?: boolean; style?: React.CSSProperties }) {
  return (
    <SemiCard className={className} bodyStyle={bodyStyle} bordered={bordered} style={{ borderRadius: 12, ...(style ?? {}) }}>
      {children}
    </SemiCard>
  );
}

/** 统计卡：标题 + 数值 + 辅助说明 */
export function StatCard({ label, value, hint, tone = "info", onClick }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: Tone; onClick?: () => void }) {
  const accent: Record<Tone, string> = {
    ok: "text-success", warn: "text-warn", danger: "text-danger", info: "text-primary", neutral: "text-foreground",
  };
  return (
    <div
      onClick={onClick}
      className={["rounded-xl border border-border bg-card px-4 py-3.5 transition-colors", onClick ? "cursor-pointer hover:border-primary/40" : ""].join(" ")}
    >
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={["mt-1.5 text-2xl font-bold leading-none tabular-nums", accent[tone]].join(" ")}>{value}</div>
      {hint && <div className="mt-1.5 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * 数据表格
 * ------------------------------------------------------------------ */

/**
 * 数据表格：统一表头样式、空态文案与分页行为。
 * Semi Table 原生支持列筛选（filters/onFilter）与排序（sorter）。
 */
export function DataTable(props: {
  dataSource: any[];
  columns: any[];
  rowKey?: string;
  loading?: boolean;
  pagination?: any;
  onChange?: any;
  scroll?: any;
  emptyText?: string;
  className?: string;
  size?: "default" | "small" | "middle";
}) {
  const { emptyText = "暂无数据", className, size = "middle", ...rest } = props;
  return (
    <div className={className}>
      <Table
        {...rest}
        size={size}
        empty={<Empty description={emptyText} image={<IconSearch size="large" style={{ color: "var(--od-meta)" }} />} />}
        style={{ borderRadius: 12 }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * 反馈
 * ------------------------------------------------------------------ */

/** 页面级提示条：info / success / warning / danger */
export function Notice({
  type = "info",
  title,
  description,
  closable,
  onClose,
  className,
}: {
  type?: "info" | "success" | "warning" | "danger";
  title?: React.ReactNode;
  description?: React.ReactNode;
  closable?: boolean;
  onClose?: () => void;
  className?: string;
}) {
  const icon =
    type === "success" ? <IconTickCircle /> : type === "warning" || type === "danger" ? <IconAlertTriangle /> : <IconInfoCircle />;
  return (
    <Banner
      className={className}
      type={type}
      icon={icon}
      closeIcon={closable ? <IconClose /> : undefined}
      onClose={onClose}
      title={title}
      description={description}
      style={{ borderRadius: 10 }}
    />
  );
}

/** 行内操作按钮：轻量 */
export function RowAction({ children, onClick, danger }: { children: React.ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <Button
      type={danger ? "danger" : "tertiary"}
      theme="light"
      size="small"
      onClick={onClick}
      style={{ padding: "0 4px", color: danger ? "var(--od-danger)" : undefined }}
    >
      {children}
    </Button>
  );
}

/** 工具栏：标题 + 说明 + 右侧操作 */
export function Toolbar({ title, description, extra }: { title?: React.ReactNode; description?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {title && <div className="text-sm font-semibold text-foreground">{title}</div>}
        {description && <div className="mt-0.5 text-xs text-muted-foreground">{description}</div>}
      </div>
      {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * 按钮
 * ------------------------------------------------------------------ */

/** 主按钮 */
export function Button({ children, ...props }: ButtonProps) {
  return (
    <SemiButton {...props} style={{ borderRadius: 8, ...(props.style ?? {}) }}>
      {children}
    </SemiButton>
  );
}

/** 次要（描边）按钮 */
export function ButtonOutline({ children, ...props }: ButtonProps) {
  return (
    <SemiButton type="tertiary" theme="light" {...props} style={{ borderRadius: 8, ...(props.style ?? {}) }}>
      {children}
    </SemiButton>
  );
}

/** 危险按钮 */
export function ButtonDanger({ children, ...props }: ButtonProps) {
  return (
    <SemiButton type="danger" theme="solid" {...props} style={{ borderRadius: 8, ...(props.style ?? {}) }}>
      {children}
    </SemiButton>
  );
}

/** 关闭图标按钮 */
export function CloseButton({ onClick, title = "关闭" }: { onClick?: () => void; title?: string }) {
  return (
    <SemiButton type="tertiary" theme="borderless" icon={<IconClose />} onClick={onClick} aria-label={title} />
  );
}

/* ------------------------------------------------------------------ *
 * 表单 / 弹层
 * ------------------------------------------------------------------ */

/**
 * 垂直表单：统一 label 位置。
 * Semi Form 推荐垂直布局，这里强制 labelPosition=top，
 * 让长表单在窄屏下不挤压输入区。
 */
export const Form = Object.assign(
  function Form({ children, ...props }: BaseFormProps) {
    return (
      <SemiForm labelPosition="top" {...props}>
        {children}
      </SemiForm>
    );
  },
  {
    Input: SemiForm.Input,
    Select: SemiForm.Select,
    TextArea: SemiForm.TextArea,
    Switch: SemiForm.Switch,
    Checkbox: SemiForm.Checkbox,
    RadioGroup: SemiForm.RadioGroup,
    Slider: SemiForm.Slider,
    DatePicker: SemiForm.DatePicker,
    NumberInput: SemiForm.InputNumber,
  },
);

/** 居中弹窗：统一宽度节奏 */
export function Modal({ children, ...props }: ModalReactProps) {
  return (
    <SemiModal {...props} style={{ borderRadius: 12, ...(props.style ?? {}) }}>
      {children}
    </SemiModal>
  );
}

/** 右侧抽屉：用于详情 / 长表单 */
export function Drawer({ children, ...props }: SideSheetReactProps) {
  return (
    <SemiSideSheet {...props} style={{ borderRadius: 0, ...(props.style ?? {}) }}>
      {children}
    </SemiSideSheet>
  );
}
