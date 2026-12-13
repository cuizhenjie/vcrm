/**
 * AI 视频场景模板
 * ---------------------------------------------------------------------------
 * 对齐 LibTV Skill Hub 的高频创作方法（爆款拉片复刻 / 广告片 / 短漫剧 / MV 等），
 * 每个场景给出：默认时长、画幅、参考素材要求与提示词骨架。
 *
 * 作用：把「我要做条爆款复刻」这种模糊需求，收敛成一次可执行的参数组合，
 * 用户点一下就能拿到可直接提交给 HappyWan 的提示词与参数。
 */

export interface VideoScene {
  key: string;
  name: string;
  /** 一句话说明这个场景解决什么问题 */
  summary: string;
  /** 建议时长（秒）；HappyWan 支持最长 45s 直出 */
  duration: number;
  ratio: string;
  resolution: "480P" | "720P" | "1080P";
  /** 是否需要参考视频 */
  needRefVideo: boolean;
  /** 是否需要参考图（角色/产品/场景） */
  needRefImage: boolean;
  /** 提示词骨架，{product} 等占位符由用户补全 */
  promptTemplate: string;
  /** 标签，用于场景宫格分组 */
  category: "复刻" | "广告" | "剧情" | "音乐" | "图文";
}

export const VIDEO_SCENES: VideoScene[] = [
  {
    key: "viral-remake",
    name: "爆款拉片复刻",
    summary: "给一条参考视频，保留节奏与表达方式，换人物/场景/商品做商业化复刻",
    duration: 18,
    ratio: "9:16",
    resolution: "720P",
    needRefVideo: true,
    needRefImage: false,
    category: "复刻",
    promptTemplate: "严格复刻参考视频的镜头节奏、运镜方式、景别切换与情绪曲线，把主体替换为【{subject}】，背景替换为【{scene}】，保持原片的时长节奏与节奏点位置不变。画面中不要出现字幕与水印，保留原片的环境音与音乐氛围，改为适配新主体的配音与音效。"
  },
  {
    key: "tvc-ad",
    name: "TVC 商业广告片",
    summary: "15-45 秒完整产品叙事，包装/主形象/口播在多镜头间保持一致",
    duration: 30,
    ratio: "16:9",
    resolution: "1080P",
    needRefVideo: false,
    needRefImage: true,
    category: "广告",
    promptTemplate: "为【{product}】制作一支 {duration} 秒的横版电视广告片（TVC）。开篇 3 秒用产品特写抓住注意力，中段展示核心卖点与使用场景，结尾给出品牌落板与购买引导。全片主形象、包装与配色保持一致，摄影机运动流畅，光线为高级商业质感，配备旁白与背景音乐。片尾不要出现字幕与水印。"
  },
  {
    key: "pixar-ad",
    name: "皮克斯动画广告",
    summary: "把硬邦邦的服务/产品转成亲和的动画角色，适合门店与本地服务",
    duration: 30,
    ratio: "16:9",
    resolution: "720P",
    needRefVideo: false,
    needRefImage: true,
    category: "广告",
    promptTemplate: "用皮克斯风格的 3D 动画制作一条 {duration} 秒宣传片：为【{product}】设计一个亲和可爱的卡通角色形象，穿工作装在明快的场景中展示服务过程与优点，镜头语言轻松、有节奏感，色彩明亮饱和，结尾出现门店信息。不出现真人镜头，不加字幕与水印。"
  },
  {
    key: "short-drama",
    name: "短漫剧 / 短剧",
    summary: "一句话故事推进，多角色多场景，角色身份与服装跨镜头稳定",
    duration: 45,
    ratio: "9:16",
    resolution: "720P",
    needRefVideo: false,
    needRefImage: true,
    category: "剧情",
    promptTemplate: "根据以下故事生成一支 {duration} 秒竖屏短漫剧：【{story}】。按剧情节奏自动安排 6-10 个镜头，角色外貌、服装与性格在所有镜头中保持一致，情绪起伏清晰，结尾留一个悬念或反转。配合中文配音与情绪化配乐。不加字幕与水印。"
  },
  {
    key: "mv",
    name: "音乐 MV 导演",
    summary: "上传音频与歌词，按意境拆解成镜头，节拍对齐时间线",
    duration: 30,
    ratio: "16:9",
    resolution: "1080P",
    needRefVideo: false,
    needRefImage: true,
    category: "音乐",
    promptTemplate: "为这首歌创作一支 {duration} 秒 MV，围绕【{mood}】的意境展开。镜头语言与音乐情绪起伏同步：副歌部分情绪推高、间奏留白；色彩与光线有统一风格，主体形象跨镜头稳定。不出现歌词字幕与水印。"
  },
  {
    key: "product-showcase",
    name: "产品展示片",
    summary: "产品质感片，突出材质与细节，镜头语言舒缓高级",
    duration: 20,
    ratio: "16:9",
    resolution: "1080P",
    needRefVideo: false,
    needRefImage: true,
    category: "广告",
    promptTemplate: "为【{product}】制作一支 {duration} 秒高端产品展示片。使用精确布光突出材质细节（金属反光、织物纹理、玻璃通透），采用缓慢的环绕与推轨运镜，背景干净有质感，节奏舒缓高级。不加字幕与水印。"
  },
  {
    key: "knowledge-clip",
    name: "知识科普短片",
    summary: "从都市日常切入，转场到原理演示，结构清晰适合科普账号",
    duration: 45,
    ratio: "9:16",
    resolution: "720P",
    needRefVideo: false,
    needRefImage: false,
    category: "图文",
    promptTemplate: "制作一支 {duration} 秒的科普短视频，主题是【{topic}】。开头用生活化的日常场景切入建立共鸣，随后自然转场到原理演示与关键结论，节奏由慢到快，视觉上区分现象与原理两个段落。配音清晰，无字幕与水印。"
  },
  {
    key: "image-video",
    name: "15 秒图文短视频",
    summary: "参考图居中展示，上下标题说明区，轻动效 + BGM，批量生产友好",
    duration: 15,
    ratio: "9:16",
    resolution: "720P",
    needRefVideo: false,
    needRefImage: true,
    category: "图文",
    promptTemplate: "用提供的参考图制作一支 {duration} 秒竖屏短视频：图片居中展示，画面上下留出标题与说明文字区域，叠加轻微的缩放与位移动效，整体节奏轻快，配合背景音乐。不要在画面上生成文字字幕，文字区留空。"
  }
];

/** 按 key 取场景模板 */
export function getScene(key: string): VideoScene | undefined {
  return VIDEO_SCENES.find((s) => s.key === key);
}

/**
 * LibTV 画布工作流配置
 * ------------------------------------------------------------------
 * 官方 CLI（skill: libtv-cli）的能力链：
 *   script 节点（scriptText 模型）→ 结构化分镜行
 *   script storyboard（scriptImage 模型）→ 按行派生图片并逐张出图
 *
 * 这里把每个场景映射到「脚本模型 + 分镜图模型 + 张数 + 比例」，
 * 模型取自 libtv model search --type script 的实际 supportModels：
 *   scriptText  : aurora-3-prime（GVLM 3.1 Pro，多模态文本）
 *   scriptImage : nebula-ultra（一致性最好）、seedream-4（中文文字/海报）、
 *                 nebula-2-flash（快）、z-image（真实感）
 */
export interface LibtvSceneProfile {
  /** 脚本模型（scriptText 维度） */
  scriptModel: string;
  /** 分镜图模型（scriptImage 维度） */
  imageModel: string;
  /** 分镜张数 */
  shotCount: number;
  /** 分镜图比例 */
  ratio: string;
  /** 给脚本模型的指令（结构化分镜行） */
  scriptPrompt: string;
}

const SCRIPT_MODEL = "aurora-3-prime";

export const LIBTV_SCENE_PROFILES: Record<string, LibtvSceneProfile> = {
  "viral-remake": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "nebula-ultra",
    shotCount: 8,
    ratio: "9:16",
    scriptPrompt:
      "拆解这条参考视频的镜头节奏：逐镜给出景别、机位角度、运镜方式、时长与情绪转折，保留原片的节奏点位置。画面描述里只保留节奏与镜头语言，把主体替换为新主体。只输出分镜行，不要解释。"
  },
  "tvc-ad": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "seedream-4",
    shotCount: 8,
    ratio: "16:9",
    scriptPrompt:
      "为这支电视广告片写分镜：开篇 3 秒产品特写抓注意力，中段依次展示核心卖点与使用场景，结尾品牌落板与购买引导。逐镜给出景别、运镜、光线氛围与画面描述，主形象与包装描述在全片保持一致。只输出分镜行。"
  },
  "pixar-ad": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "nebula-ultra",
    shotCount: 6,
    ratio: "16:9",
    scriptPrompt:
      "为皮克斯风格动画宣传片写分镜：先设计一个亲和的卡通角色形象（外貌、服装、配色），再安排它在工作场景中展示服务过程的 6 个镜头。角色描述在全片逐字复用，保证跨镜头一致。只输出分镜行。"
  },
  "short-drama": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "nebula-ultra",
    shotCount: 10,
    ratio: "9:16",
    scriptPrompt:
      "按剧情节奏写分镜：开场建立冲突，中段推进并留一次情绪转折，结尾留悬念。逐镜给出景别、角色表情与动作、环境与光影。角色外貌与服装描述在全片逐字复用。只输出分镜行。"
  },
  mv: {
    scriptModel: SCRIPT_MODEL,
    imageModel: "nebula-2-flash",
    shotCount: 8,
    ratio: "16:9",
    scriptPrompt:
      "按音乐结构写 MV 分镜：主歌铺陈意象，副歌情绪推高、镜头运动加强，间奏留白用空镜或特写。逐镜给出景别、运镜与光影色彩，与音乐情绪起伏对齐。只输出分镜行。"
  },
  "product-showcase": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "seedream-4",
    shotCount: 6,
    ratio: "16:9",
    scriptPrompt:
      "为高端产品展示片写分镜：6 个镜头全部围绕材质细节展开（金属反光、织物纹理、玻璃通透），每镜标注景别与光线方案（主光/轮廓光/反射光）。节奏舒缓。只输出分镜行。"
  },
  "knowledge-clip": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "seedream-4",
    shotCount: 8,
    ratio: "9:16",
    scriptPrompt:
      "为科普短视频写分镜：先用 2 镜日常场景建立共鸣，再自然转场到原理演示，最后 1-2 镜给出关键结论。画面上预留字幕安全区，节奏由慢到快。只输出分镜行。"
  },
  "image-video": {
    scriptModel: SCRIPT_MODEL,
    imageModel: "seedream-4",
    shotCount: 5,
    ratio: "9:16",
    scriptPrompt:
      "为图文短视频写分镜：以参考图为中心构图，逐镜给出轻微缩放与位移方式，并在画面上下各预留标题区与说明区（不含任何文字）。只输出分镜行。"
  }
};

/** 取场景的 LibTV 配置 */
export function getLibtvProfile(key: string): LibtvSceneProfile | undefined {
  return LIBTV_SCENE_PROFILES[key];
}

/**
 * 填充提示词占位符。
 * 未提供主体时用场景默认表述，避免把 {product} 原样发给模型。
 */
export function fillSceneTemplate(template: string, subject?: string): string {
  const fallback = "目标主体";
  const s = (subject ?? "").trim() || fallback;
  return template
    .replace(/\{product\}/g, s)
    .replace(/\{subject\}/g, s)
    .replace(/\{scene\}/g, `${s} 所在的真实使用场景`)
    .replace(/\{story\}/g, `${s} 的一段小故事`)
    .replace(/\{mood\}/g, `${s} 的情绪氛围`)
    .replace(/\{topic\}/g, s)
    .replace(/\{duration\}/g, "30");
}
