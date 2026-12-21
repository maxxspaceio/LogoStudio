/** AI 生成配方/技能预设：Maxx 提供的参考技能整理为可执行配方卡。
 * 每张卡诚实标注：本地可执行部分 vs 需外部图像模型 / 自备 Key 的部分。
 * 提示词模板为原创整理（占位符 {品牌} {功能} {主色} {主体}），不复制他人技能原文。 */
export interface Recipe {
  id: string;
  name: string;
  source: string;
  scene: string;
  steps: string[];
  prompt: string;
  local: string;
  external: string;
}

export const RECIPES: Recipe[] = [
  {
    id: 'light-skeuo', name: '轻拟物图标', source: 'YouMind 轻拟物技能（参考）',
    scene: '工具类 App 图标：柔和高光、轻投影、真实材质感但不油腻。',
    steps: ['定主体物件与主色', '本地自动生成选「轻拟物」效果出候选', '载入手工设计微调高光/阴影/圆角', '或复制提示词去外部图像模型出图后描摹/对照重绘'],
    prompt: 'A single {主体} app icon, light skeuomorphism, soft top highlight, subtle inner shadow, matte {主色} material, centered on a rounded-square {主色} background, clean studio lighting, no text, premium iOS icon style, 1024x1024',
    local: '本地可执行：自动生成的轻拟物效果预设、渐变/高光/阴影 token、载入后手工精修。',
    external: '需外部模型：照片级材质渲染；复制提示词到图像模型，或 BYOK AI（未实测）。',
  },
  {
    id: 'cute-3d', name: 'Cute 3D 软萌图标', source: 'Cute 3D 风格（参考）',
    scene: '消费/社交/儿童向产品：圆润 3D 造型、粉彩配色、大眼睛表情。',
    steps: ['选主体与表情部件', '自动生成选 Cute 3D / 粉彩配色', '组件库加表情部件（眼/腮红/嘴）', '手工调整占比与出血裁切'],
    prompt: 'Cute 3D render of a chubby {主体} character icon, glossy soft plastic, pastel {主色} palette, big sparkling eyes, tiny blush, centered, plain pastel background, no text, app icon composition, 1024x1024',
    local: '本地可执行：Cute 3D 效果预设、粉彩 token、表情部件组件、吉祥物脸图层。',
    external: '需外部模型：真 3D 渲染质感；提示词可复制到图像模型。',
  },
  {
    id: 'worry-stone', name: 'Worry Stone 陶瓷', source: 'Worry Stone 陶瓷风格（参考）',
    scene: '冥想/健康/生活方式品牌：哑光陶瓷、鹅卵石曲线、克制配色。',
    steps: ['用 blob 有机团块定大轮廓', '陶瓷效果预设 + 低饱和配色', '钢笔修轮廓、布尔挖负形', '展示模块看多背景效果'],
    prompt: 'Matte ceramic worry-stone shaped {主体} logo mark, smooth pebble curves, soft {主色} glaze, gentle shadow, minimal, centered on warm off-white background, no text, 1024x1024',
    local: '本地可执行：陶瓷效果预设、blob 形状、钢笔/布尔手工塑形、展示背景。',
    external: '需外部模型：釉面质感渲染；本地为矢量近似。',
  },
  {
    id: 'animal-ip-3d', name: '3D 动物 IP', source: '3D 动物 IP（参考）',
    scene: '品牌吉祥物：单一动物角色、强记忆点、可延展表情包。',
    steps: ['IP 模式选物种与品牌承诺', '3 方向各出 2 候选（本地矢量）', '载入手工换表情/配色', '或提示词去外部模型出 3D 版再对照'],
    prompt: '3D render of a {主体} mascot head, single bold silhouette, exactly three colors with {主色} dominant, emerging from lower-left corner filling 90% of a square frame, flat {主色} background, no text, app icon, 1024x1024',
    local: '本地可执行：IP 吉祥物模式（12 物种、三色规则、左下探入）、表情部件。',
    external: '需外部模型：3D 毛发/材质渲染。',
  },
  {
    id: 'ip-as-logo', name: 'IP as Logo（3 方向 → 6 候选）', source: 's1dashu/ip-as-logo-skill 方法（MIT，参考）',
    scene: '把 IP 角色直接做成 Logo：先定方向再扩候选，避免一上来抽卡。',
    steps: ['填主体 + 品牌承诺 + 命名纯色背景', '生成 3 个方向并勾选', '每方向 2 个候选共 6 个（A1…C2）', '恰好三色或双色负空间，验收检查把关', '载入手工设计二次编辑'],
    prompt: 'Square character portrait of {主体}, one large silhouette made of 4-7 big shapes, exactly three flat colors, face formed by negative space, character enters from lower-left filling at least 85% of frame, solid {主色} background, no text, no border',
    local: '本地可执行：完整流程已内置（自动生成 → IP 吉祥物模式），含三色/大轮廓验收。',
    external: '需外部模型：更高完成度角色图；IP 提示词生成器可复制（不含标志类词汇）。',
  },
  {
    id: 'qiaomu', name: '候选对比 → 真实资产', source: 'joeseesun/qiaomu-icon-generator（MIT，参考）',
    scene: '批量候选里选优并直接交付多平台资产，而不是只看一张图。',
    steps: ['本地生成 12 候选', '候选对比墙 + 64/32 可读性表筛选', '收藏钉住、并排对比、组合配色', '选中载入手工精修', '导出平台资产包（Web/iOS/Android/macOS/Tauri）'],
    prompt: 'Minimal {主体} app icon for {品牌} ({功能}), bold geometric mark, {主色} on clean background, readable at 32px, no text, flat vector style, 1024x1024',
    local: '本地可执行：全流程内置（12 候选、对比墙、可读性、资产包导出）。',
    external: '无需外部模型；想要照片/3D 候选时再用提示词或 BYOK。',
  },
  {
    id: 'guizang', name: '模式库 + 展示背景', source: 'op7418/logo-generator-skill / 歸藏（参考）',
    scene: '先选核心概念模式（字母标/负空间/徽章…），再用专业展示背景验效果。',
    steps: ['自动生成选核心概念与行业', '12 候选带设计理念', '展示模块 12 背景 + 动态背景验图', '验收检查（安全区/对比度/小尺寸）', '导出展示 HTML 给客户看'],
    prompt: 'Logo mark for {品牌} ({功能}) based on a single core concept, {主体} motif, {主色} primary color, strong silhouette, works in monochrome, flat vector, no text, 1024x1024',
    local: '本地可执行：核心概念模式库、12 展示背景、动态背景、验收、展示 HTML 导出。',
    external: '无需外部模型；概念发散可辅以提示词去外部模型。',
  },
  {
    id: 'kubai', name: '角色图标（物件角色化）', source: 'Kubai 角色图标帖（参考）',
    scene: '把功能物件拟人化：出血裁切、白贴纸描边、粉彩底，亲和力强。',
    steps: ['选功能物件主体', '组件库加表情部件角色化', '贴纸描边 + 粉彩背景', '放大出血裁切、手工修边', '多模型分环节：构图本地、质感外部（可选）'],
    prompt: 'A {主体} object turned into a cute character icon, white sticker outline, pastel {主色} background, cropped bleeding off the edge, simple happy face, flat colors with soft shading, no text, 1024x1024',
    local: '本地可执行：表情部件、贴纸描边、粉彩 token、出血裁切（缩放/移位）。',
    external: '需外部模型：复杂物件的拟人化造型；可分环节用不同模型出图后本地描摹。',
  },
];

/** 灵感案例 -> 预选生成配方。 */
export function recipeForSeed(effectId?: string, title = '', tags: string[] = []): string {
  const hay = `${effectId ?? ''} ${title} ${tags.join(' ')}`.toLowerCase();
  if (/neumorphic|轻拟物|拟物/.test(hay)) return 'light-skeuo';
  if (/cute|吉祥物|mascot/.test(hay)) return 'cute-3d';
  if (/ceramic|陶瓷|worry/.test(hay)) return 'worry-stone';
  if (/animal|动物|ip/.test(hay)) return 'animal-ip-3d';
  if (/kubai|角色/.test(hay)) return 'kubai';
  if (/归藏|歸藏|guizang|模式/.test(hay)) return 'guizang';
  if (/qiaomu/.test(hay)) return 'qiaomu';
  return 'guizang';
}

