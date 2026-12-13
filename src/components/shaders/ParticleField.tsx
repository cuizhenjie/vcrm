"use client";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * 3D 粒子场 —— WebGL POINTS + 手写着色器，GSAP 编排动效。
 *
 * 视觉：青/靛/品红三色发光粒子组成的「波动流带 + 环境星尘」，透视衰减 +
 *       加色混合，与全站 shader 背景同色系（cyber 渐变品牌色）。
 * GSAP：
 * - 入场 timeline（u_progress 0→1）：粒子从散布球面汇聚成流带（power3.out）
 * - 指针视差：gsap.quickTo 阻尼跟随（触屏自动禁用）
 * - ScrollTrigger：hero 模式滚动离开时旋转+渐隐；section 模式滚入视野时汇聚
 * 性能：与 ShaderCanvas 同策略 —— 滚出视口/切后台暂停 rAF、reduced-motion
 *       只渲染静态一帧、DPR ≤1.75、移动端粒子数自动减半、上下文丢失静默降级。
 */

const VERT = `
precision mediump float;
attribute vec3 a_pos;   // 基础位置（世界系，z 为深度 -1..1）
attribute vec3 a_seed;  // 每粒子随机种子 0..1
uniform float u_time;
uniform float u_progress; // 入场：0 散布 → 1 成形
uniform float u_scroll;   // 滚动：0..1（旋转 + 渐隐）
uniform vec2  u_pointer;  // 指针 -0.5..0.5
uniform float u_dpr;
varying vec3  v_seed;
varying float v_alpha;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  v_seed = a_seed;
  float t = u_time;
  vec3 p = a_pos;

  // 流动：两层噪声 + 相位漂移，粒子沿流带缓慢游走
  float s1 = noise(a_pos.xy * 0.9 + t * 0.12 + a_seed.xy * 6.28);
  float s2 = noise(a_pos.yx * 1.6 - t * 0.08 + a_seed.yx * 4.19);
  p.x += sin(t * 0.32 + a_seed.x * 6.283 + s1 * 3.2) * 0.17;
  p.y += cos(t * 0.26 + a_seed.y * 6.283 + s2 * 2.8) * 0.15;
  p.z += sin(t * 0.21 + a_seed.z * 6.283) * 0.24;

  // 入场：从散布球面插值到成形位置
  vec3 scatter = (a_seed - 0.5) * 5.5;
  p = mix(scatter, p, u_progress);

  // 滚动：绕 X 轴旋转（滚出视角时粒子场倾转）
  float ang = u_scroll * 0.55;
  float c = cos(ang), s = sin(ang);
  p.yz = mat2(c, -s, s, c) * p.yz;

  // 指针视差（近处粒子位移更大 → 立体感）
  p.xy += u_pointer * (0.30 + p.z * 0.22);

  // 透视投影（简单针孔：z 越近越大越亮）；x 已按 clip 空间 ±1.05 生成，
  // 不做 aspect 缩放——超宽横幅（aspect>5）下缩放会把粒子推出屏幕
  float persp = 1.0 / (1.65 - p.z * 0.55);
  vec2 screen = p.xy * persp;
  gl_Position = vec4(screen, 0.0, 1.0);

  float size = (1.3 + a_seed.z * 2.4) * persp * u_dpr;
  gl_PointSize = clamp(size, 1.0, 13.0);

  // 亮度：深度衰减 × 入场 × 滚动渐隐 × 呼吸闪烁
  float tw = 0.62 + 0.38 * sin(t * (0.9 + a_seed.z * 1.8) + a_seed.x * 6.283);
  v_alpha = clamp(persp * 0.85, 0.0, 1.0) * u_progress * (1.0 - u_scroll * 0.72) * tw;
}
`;

const FRAG = `
precision mediump float;
varying vec3  v_seed;
varying float v_alpha;

void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  float a = smoothstep(0.5, 0.04, d);
  a *= a; // 软边光斑

  // 品牌三色：蓝 → 青 → 绿（Primer 色板延伸，与 aurora/nebula shader 同系）
  vec3 azure   = vec3(0.250, 0.600, 1.000);
  vec3 teal    = vec3(0.180, 0.780, 0.860);
  vec3 jade    = vec3(0.350, 0.760, 0.470);
  vec3 col = mix(azure, teal, v_seed.x);
  col = mix(col, jade, v_seed.y * 0.5);

  // 加色混合输出（预乘 alpha：ONE, ONE）
  gl_FragColor = vec4(col * a * v_alpha, a * v_alpha);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn("[particles] compile:", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export default function ParticleField({
  className = "",
  density = 1,               // 粒子数倍率（0.5 = 一半）
  speed = 1,                 // 流速倍率
  scrollMode = "none",       // hero：滚出旋转渐隐 | section：滚入汇聚 | none：仅入场
  interactive = true,        // 指针视差
}: {
  className?: string;
  density?: number;
  speed?: number;
  scrollMode?: "hero" | "section" | "none";
  interactive?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl) return; // 静默降级：调用方的 CSS 背景兜底

    const vert = compile(gl, gl.VERTEX_SHADER, VERT);
    const frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vert || !frag) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    // ---- 粒子几何：70% 波动流带 + 30% 环境星尘 ----
    const mobile = window.matchMedia("(max-width: 768px)").matches;
    const COUNT = Math.round((mobile ? 2200 : 5000) * Math.min(Math.max(density, 0.1), 1.5));
    const pos = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      // 视觉粒子种子（非加密用途，与 ShaderCanvas 的随机相位同理）
      seed[i3] = Math.random();
      seed[i3 + 1] = Math.random();
      seed[i3 + 2] = Math.random();
      if (i < COUNT * 0.7) {
        // 流带：x 横贯，y 沿双正弦波面 + 抖动，z 深度分层
        const x = (Math.random() * 2 - 1) * 1.05;
        const wave = Math.sin(x * 2.4 + seed[i3] * 0.9) * 0.22 + Math.cos(x * 1.1 - seed[i3 + 1] * 0.7) * 0.12;
        pos[i3] = x;
        pos[i3 + 1] = wave * 0.85 + (seed[i3 + 1] - 0.5) * 0.34;
        pos[i3 + 2] = (seed[i3 + 2] - 0.5) * 1.7;
      } else {
        // 星尘：大范围浅散布（远景）
        pos[i3] = (Math.random() * 2 - 1) * 1.15;
        pos[i3 + 1] = (Math.random() * 2 - 1) * 0.75;
        pos[i3 + 2] = (Math.random() - 0.65) * 1.4; // 偏远
      }
    }
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    const seedBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
    gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "a_pos");
    const aSeed = gl.getAttribLocation(prog, "a_seed");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uProgress = gl.getUniformLocation(prog, "u_progress");
    const uScroll = gl.getUniformLocation(prog, "u_scroll");
    const uPointer = gl.getUniformLocation(prog, "u_pointer");
    const uDpr = gl.getUniformLocation(prog, "u_dpr");

    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aSeed);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE); // 加色混合（预乘输出）
    gl.clearColor(0, 0, 0, 0);

    // ---- GSAP 编排：uniform 目标对象 ----
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const uni = { progress: scrollMode === "section" ? 0 : 1, scroll: 0, px: 0, py: 0 };
    const ctx = gsap.context(() => {
      if (reduced) { uni.progress = 1; return; }
      // 入场：散布 → 汇聚成流带
      if (scrollMode !== "section") {
        gsap.fromTo(uni, { progress: 0 }, { progress: 1, duration: 2.2, ease: "power3.out", delay: 0.15 });
      }
      // 滚动编排
      if (scrollMode === "hero") {
        gsap.to(uni, {
          scroll: 1, ease: "none",
          scrollTrigger: { trigger: canvas, start: "top top", end: "bottom top", scrub: 0.6 },
        });
      } else if (scrollMode === "section") {
        gsap.timeline({
          scrollTrigger: { trigger: canvas, start: "top 92%", toggleActions: "play none none reverse" },
        }).to(uni, { progress: 1, duration: 1.9, ease: "power3.out" }, 0);
      }
    });

    // 指针视差：quickTo 阻尼（触屏禁用）
    let setPX: ((v: number) => void) | null = null;
    let setPY: ((v: number) => void) | null = null;
    const fine = interactive && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (fine && !reduced) {
      setPX = gsap.quickTo(uni, "px", { duration: 0.8, ease: "power3" });
      setPY = gsap.quickTo(uni, "py", { duration: 0.8, ease: "power3" });
    }
    const onMove = (e: PointerEvent) => {
      if (!setPX || !setPY) return;
      setPX(e.clientX / window.innerWidth - 0.5);
      setPY(0.5 - e.clientY / window.innerHeight);
    };

    // ---- 尺寸 / 渲染循环（与 ShaderCanvas 同款生命周期策略） ----
    let raf = 0;
    let running = false;
    let visible = true;
    let inDoc = !document.hidden;
    let t = (Date.now() / 1000) % 71; // 相位偏移，多实例画面不同步
    let last = performance.now();

    const sizeCanvas = () => {
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      const scale = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uProgress, uni.progress);
      gl.uniform1f(uScroll, uni.scroll);
      gl.uniform2f(uPointer, uni.px, uni.py);
      gl.uniform1f(uDpr, Math.min(window.devicePixelRatio || 1, 1.75));
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
      gl.vertexAttribPointer(aSeed, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, COUNT);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt * speed;
      draw();
      if (running) raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running || reduced || !visible || !inDoc) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    sizeCanvas();
    draw(); // 首帧（reduced-motion 保留静态一帧）

    const io = new IntersectionObserver(([e]) => {
      visible = !!e.isIntersecting;
      visible ? start() : stop();
    });
    io.observe(canvas);
    const onVis = () => { inDoc = !document.hidden; inDoc ? start() : stop(); };
    const onResize = () => { sizeCanvas(); if (!running) draw(); };
    const onLost = (e: Event) => { e.preventDefault(); stop(); };
    const onRestored = () => { sizeCanvas(); start(); };

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    start();

    return () => {
      stop();
      ctx.revert(); // 回收 GSAP tween/ScrollTrigger/quickTo
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      gl.deleteProgram(prog);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(seedBuf);
    };
  }, [density, speed, scrollMode, interactive]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
