/**
 * LibTV 官方 CLI 封装
 * ------------------------------------------------------------------
 * 官方接入方式为命令行 `libtv`（skill: libtv-cli），核心链路：
 *   node create -t script --prompt ... --run   → 生成结构化分镜行
 *   script storyboard <脚本节点>              → 按行派生分镜图并逐张出图
 *
 * 本模块只做三件事：定位可执行文件、以参数数组方式安全调用（不经 shell）、
 * 把长耗时的「建脚本 → 生成分镜图」编排成一个可轮询的后台任务。
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface LibtvResult {
  ok: boolean;
  code: number | null;
  stdout: string;
  stderr: string;
  error?: string;
}

export interface LibtvStatus {
  installed: boolean;
  version: string | null;
  /** CLI 可用但未登录（或账号无项目） */
  loggedIn: boolean;
  projects: { uuid: string; name: string }[];
  models: { scriptText: string[]; scriptImage: string[] };
  reason?: string;
}

/** 官方一键安装默认目录 ~/.libtv/libtv */
function resolveBin(): string | null {
  const custom = process.env.LIBTV_CLI_BINARY;
  if (custom && existsSync(custom)) return custom;
  const home = join(homedir(), ".libtv", "libtv");
  if (existsSync(home)) return home;
  return null;
}

/**
 * 调用 libtv CLI。参数以数组传递，绝不拼接 shell 字符串，
 * 避免用户输入被解释成命令。
 */
export function runLibtv(
  args: string[],
  opts: { timeoutMs?: number; cwd?: string } = {}
): Promise<LibtvResult> {
  const bin = resolveBin();
  const cmd = bin ?? "libtv";
  const timeoutMs = opts.timeoutMs ?? 120000;
  const env = {
    ...process.env,
    PATH: `${join(homedir(), ".libtv")}:${process.env.PATH ?? ""}`,
  };

  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(cmd, args, { cwd: opts.cwd, env, shell: false });

    const timer = setTimeout(() => {
      if (settled) return;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 3000).unref?.();
    }, timeoutMs);

    const done = (r: LibtvResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(r);
    };

    child.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("error", (e: NodeJS.ErrnoException) => {
      done({
        ok: false,
        code: null,
        stdout,
        stderr,
        error:
          bin === null && e.code === "ENOENT"
            ? "未找到 libtv CLI，请先执行官方一键安装（skill: libtv-cli → scripts/install-libtv-cli.sh）"
            : e.message,
      });
    });
    child.on("close", (code) => {
      done({ ok: code === 0, code, stdout, stderr });
    });
  });
}

function parseJson<T>(text: string): T | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  // 优先整体解析：libtv 的 model search / project list 输出为 pretty-print 多行 JSON
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    /* 继续尝试 NDJSON */
  }
  // 回退：取最后一行完整 JSON（管道场景为单行 NDJSON）
  const line = trimmed
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .reverse()
    .find((l) => l.startsWith("{") || l.startsWith("["));
  if (!line) return null;
  try {
    return JSON.parse(line) as T;
  } catch {
    return null;
  }
}

/** 查询 CLI 安装 / 登录 / 项目 / 可用模型状态 */
export async function getLibtvStatus(): Promise<LibtvStatus> {
  const empty: LibtvStatus = {
    installed: false,
    version: null,
    loggedIn: false,
    projects: [],
    models: { scriptText: [], scriptImage: [] },
  };

  const ver = await runLibtv(["--version"], { timeoutMs: 15000 });
  if (ver.error || !ver.ok) {
    return { ...empty, reason: ver.error ?? ver.stderr?.trim() ?? "libtv CLI 不可用" };
  }
  const version = (ver.stdout || "").trim() || null;

  // 模型清单来自 supportModels 本地缓存，未登录也可读
  const models: LibtvStatus["models"] = { scriptText: [], scriptImage: [] };
  const m = await runLibtv(["model", "search", "--type", "script"], { timeoutMs: 30000 });
  if (m.ok) {
    const parsed = parseJson<{ matches?: { modelKey: string; supportModality?: string }[] }>(m.stdout);
    for (const hit of parsed?.matches ?? []) {
      if (hit.supportModality === "scriptText" && !models.scriptText.includes(hit.modelKey)) {
        models.scriptText.push(hit.modelKey);
      }
      if (hit.supportModality === "scriptImage" && !models.scriptImage.includes(hit.modelKey)) {
        models.scriptImage.push(hit.modelKey);
      }
    }
  }

  // 项目列表：未登录时返回空列表而非报错
  const projects: LibtvStatus["projects"] = [];
  const p = await runLibtv(["project", "list"], { timeoutMs: 30000 });
  if (p.ok) {
    const parsed = parseJson<{
      projectMetaList?: { projectUuid?: string; name?: string; title?: string }[] | null;
    }>(p.stdout);
    for (const item of parsed?.projectMetaList ?? []) {
      if (!item?.projectUuid) continue;
      projects.push({ uuid: item.projectUuid, name: item.name ?? item.title ?? item.projectUuid });
    }
  }

  const account = await runLibtv(["account", "info"], { timeoutMs: 20000 });
  const accountText = `${account.stdout}\n${account.stderr}`;
  const notLogged = /未登录|not logged|请先登录|401/i.test(accountText);
  const loggedIn = account.ok && !notLogged;

  return {
    installed: true,
    version,
    loggedIn,
    projects,
    models,
    reason: loggedIn
      ? undefined
      : "LibTV 未登录：请在终端执行 libtv login web（或 libtv login phone）后重试",
  };
}

/* ------------------------------------------------------------------ *
 * 后台任务：建脚本节点 → 生成分镜图组
 * ------------------------------------------------------------------ */

export type LibtvTaskStatus = "running" | "succeeded" | "failed";

export interface LibtvTask {
  id: string;
  status: LibtvTaskStatus;
  /** 当前阶段描述 */
  stage: string;
  /** 阶段日志 */
  log: string[];
  result?: Record<string, unknown>;
  error?: string;
  startedAt: number;
  finishedAt?: number;
}

const tasks = new Map<string, LibtvTask>();

export function getLibtvTask(id: string): LibtvTask | undefined {
  return tasks.get(id);
}

export interface StoryboardJob {
  /** 画布项目 UUID */
  project: string;
  /** 脚本节点显示名 */
  nodeName: string;
  /** 脚本生成提示词 */
  prompt: string;
  /** 脚本模型（scriptText 维度） */
  scriptModel: string;
  /** 分镜图模型（scriptImage 维度） */
  imageModel: string;
  /** 分镜张数 */
  shotCount: number;
  /** 分镜图比例 */
  ratio: string;
}

function push(task: LibtvTask, stage: string) {
  task.stage = stage;
  task.log.push(`[${new Date().toISOString().slice(11, 19)}] ${stage}`);
}

/**
 * 执行「写剧本 → 生成分镜图组」链路。
 * 两步都可能耗时较久（脚本 ~30s，分镜逐张出图可达数分钟），故放到后台跑，调用方轮询。
 */
export function startStoryboardJob(job: StoryboardJob): LibtvTask {
  const id = `lt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const task: LibtvTask = { id, status: "running", stage: "排队中", log: [], startedAt: Date.now() };
  tasks.set(id, task);

  void (async () => {
    try {
      push(task, "创建脚本节点并生成结构化分镜…");
      const create = await runLibtv(
        [
          "node", "create",
          "-t", "script",
          "--name", job.nodeName,
          "--prompt", job.prompt,
          "--set", `model=${job.scriptModel}`,
          "--set", `count=${job.shotCount}`,
          "-p", job.project,
          "--run",
        ],
        { timeoutMs: 300000 }
      );
      if (!create.ok) {
        throw new Error(create.stderr?.trim() || create.stdout?.trim() || "脚本节点创建失败");
      }
      task.log.push(...(create.stdout || "").trim().split("\n").slice(-3));

      push(task, "按分镜行生成图片组…");
      const board = await runLibtv(
        [
          "script", "storyboard", job.nodeName,
          "-p", job.project,
          "-s", `model=${job.imageModel}`,
          "-s", `aspectRatio=${job.ratio}`,
        ],
        { timeoutMs: 900000 }
      );
      if (!board.ok) {
        throw new Error(board.stderr?.trim() || board.stdout?.trim() || "分镜图生成失败");
      }

      const parsed = parseJson<Record<string, unknown>>(board.stdout);
      task.result = parsed ?? { raw: (board.stdout || "").trim().slice(-2000) };
      task.status = "succeeded";
      task.finishedAt = Date.now();
      push(task, "分镜图组已生成");
    } catch (e) {
      task.status = "failed";
      task.finishedAt = Date.now();
      task.error = e instanceof Error ? e.message : String(e);
      push(task, `失败：${task.error}`);
    }
  })();

  return task;
}
