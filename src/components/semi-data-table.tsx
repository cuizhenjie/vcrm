"use client";

/**
 * 客户端表格壳
 * ---------------------------------------------------------------------------
 * 为什么需要它：Semi Table 的列 `render` 是函数，属于不可跨 Server→Client
 * 边界传递的引用。服务端组件（如触达任务列表）若直接把 columns 传给客户端
 * 组件，Next.js 会报 "Functions cannot be passed directly to Client Components"。
 *
 * 做法：服务端页面把数据与列定义放在本客户端组件内部渲染，
 * 服务端只负责取数并把纯数据传下来。
 */

import { DataTable } from "@/components/ui/semi";

export default function SemiDataTable(props: {
  dataSource: any[];
  columns: any[];
  rowKey?: string;
  loading?: boolean;
  pagination?: any;
  onChange?: any;
  scroll?: any;
  emptyText?: string;
  size?: "default" | "small" | "middle";
}) {
  return <DataTable {...props} />;
}
