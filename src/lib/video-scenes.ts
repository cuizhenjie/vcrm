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
