"use client";
import dynamic from "next/dynamic";
import type ParticleFieldComponent from "./ParticleField";

/** 粒子场懒加载包装：应用内页用（水合后再拉 GSAP + 粒子 chunk，不阻塞工作台首屏）。
 *  营销落地页直接用 ParticleField（效果优先，允许同步加载）。 */
const ParticleField = dynamic(() => import("./ParticleField"), {
  ssr: false,
  loading: () => null,
});

type Props = React.ComponentProps<typeof ParticleFieldComponent>;

export default function LazyParticleField(props: Props) {
  return <ParticleField {...props} />;
}
