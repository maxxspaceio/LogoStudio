/**
 * IP 吉祥物模式（本地规则生成，离线可用）：
 * 极简可爱 IP——单一大轮廓（4–7 个大形状）、恰好三色语义色
 * （主体基色 + 次色 + 纯色命名背景，背景饱和度压低）、
 * 从左下角探入占画布 85–95%、粗圆无脆弱细节。
 * 流程：3 个方向 → 用户勾选 → 每方向 2 个候选（A1/A2/B1/B2/C1/C2）。
 * 方法借鉴公开的 IP 吉祥物工作流，轮廓与文案均为本项目原创实现。
 */
import { makeLayer, type FaceEyes, type FaceMouth, type Layer, type Project } from './model.ts';
import type { Concept } from './generator.ts';

export interface IpSpecies {
  id: string;
  zh: string;
  en: string;
  /** 主体基色 / 次色（脸部墨色与斑块） */
  base: string;
  secondary: string;
  ear: 'triangle' | 'round' | 'long' | 'floppy' | 'tuft' | 'bumps' | 'none';
  head: 'circle' | 'blob' | 'rect';
  /** 次色斑块位置 */
  patch: 'muzzle' | 'belly' | 'eyepatch' | 'facedisc' | 'none';
  mouth: FaceMouth;
}

export const IP_SPECIES: IpSpecies[] = [
  { id: 'cat', zh: '猫', en: 'cat', base: '#F2A65A', secondary: '#33313B', ear: 'triangle', head: 'circle', patch: 'muzzle', mouth: 'cat' },
  { id: 'dog', zh: '狗', en: 'dog', base: '#E3AC72', secondary: '#4A3428', ear: 'floppy', head: 'blob', patch: 'muzzle', mouth: 'smile' },
  { id: 'rabbit', zh: '兔', en: 'rabbit', base: '#D8CFE4', secondary: '#3B3648', ear: 'long', head: 'circle', patch: 'muzzle', mouth: 'cat' },
  { id: 'bear', zh: '熊', en: 'bear', base: '#B07D4F', secondary: '#3A2A1E', ear: 'round', head: 'circle', patch: 'muzzle', mouth: 'smile' },
  { id: 'panda', zh: '熊猫', en: 'panda', base: '#FAF7F0', secondary: '#2B2B33', ear: 'round', head: 'circle', patch: 'eyepatch', mouth: 'cat' },
  { id: 'fox', zh: '狐狸', en: 'fox', base: '#EE8434', secondary: '#3B2A20', ear: 'triangle', head: 'blob', patch: 'muzzle', mouth: 'cat' },
  { id: 'owl', zh: '猫头鹰', en: 'owl', base: '#A97C50', secondary: '#F3E7D3', ear: 'tuft', head: 'blob', patch: 'facedisc', mouth: 'o' },
  { id: 'penguin', zh: '企鹅', en: 'penguin', base: '#2E3440', secondary: '#F6EFE3', ear: 'none', head: 'blob', patch: 'facedisc', mouth: 'o' },
  { id: 'frog', zh: '青蛙', en: 'frog', base: '#7FB069', secondary: '#2E4030', ear: 'bumps', head: 'blob', patch: 'belly', mouth: 'smile' },
  { id: 'chick', zh: '小鸡', en: 'chick', base: '#F6C453', secondary: '#4A3A14', ear: 'tuft', head: 'circle', patch: 'belly', mouth: 'o' },
  { id: 'ghost', zh: '幽灵', en: 'ghost', base: '#FAF7F0', secondary: '#33313B', ear: 'none', head: 'blob', patch: 'none', mouth: 'o' },
  { id: 'custom', zh: '自定义物件', en: 'object character', base: '#D92D20', secondary: '#2B2B33', ear: 'none', head: 'rect', patch: 'belly', mouth: 'smile' },
];

/** 命名纯色背景（饱和度压低，不抢主体） */
export const IP_BACKGROUNDS: { name: string; en: string; hex: string }[] = [
  { name: '雾蓝', en: 'muted sky blue', hex: '#A8C8DC' },
  { name: '鼠尾草绿', en: 'muted sage green', hex: '#B5C9A8' },
  { name: '奶油黄', en: 'muted butter yellow', hex: '#EBD9A0' },
  { name: '灰玫瑰', en: 'dusty rose', hex: '#E3B7B2' },
  { name: '薰衣草灰', en: 'muted lavender grey', hex: '#C3BDD6' },
  { name: '暖沙', en: 'warm sand', hex: '#E0CDB2' },
  { name: '薄荷灰', en: 'muted mint', hex: '#AFD8C8' },
  { name: '蜜桃灰', en: 'muted peach', hex: '#EFC3A6' },
];

export interface IpInput {
  speciesId: string;
  /** 自定义物件/主体补充描述 */
  customLabel?: string;
  /** 产品属性 / 品牌承诺（可选，影响方向文案与提示词） */
  promise?: string;
  bgHex: string;
  /** 双色模式：只用基色 + 背景，脸部用背景色负空间 */
  twoColor?: boolean;
  seed: number;
}

export interface IpDirection {
  id: 'A' | 'B' | 'C';
  title: string;
  rationale: string;
  earScale: number;
  patchScale: number;
  /** 次色组织：ears 耳/斑块次色 · patch 大面积次色块 · minimal 次色只做脸 */
  secondaryMode: 'ears' | 'patch' | 'minimal';
  eyes: [FaceEyes, FaceEyes];
  mouth: FaceMouth;
  crop: number;
  tilt: number;
}

export function ipDirections(input: IpInput): IpDirection[] {
  const sp = speciesOf(input);
  const promise = input.promise?.trim();
  const tail = promise ? `，呼应「${promise}」` : '';
  return [
    {
      id: 'A', title: `A · 大头圆${sp.zh}`,
      rationale: `耳部放大、口鼻区收小，次色落在脸部与斑块；笑眼 + ${mouthZh(sp.mouth)}，婴儿感最强${tail}。`,
      earScale: 1.18, patchScale: 0.85, secondaryMode: 'ears',
      eyes: ['happy', 'round'], mouth: sp.mouth, crop: 0, tilt: -3,
    },
    {
      id: 'B', title: `B · 贴脸探头${sp.zh}`,
      rationale: `裁切更近、次色块放大成肚皮/口鼻大面，轮廓更整；圆眼直视镜头，识别度优先${tail}。`,
      earScale: 0.92, patchScale: 1.25, secondaryMode: 'patch',
      eyes: ['round', 'wink'], mouth: sp.mouth === 'cat' ? 'smile' : sp.mouth, crop: 46, tilt: 2,
    },
    {
      id: 'C', title: `C · 极简困困${sp.zh}`,
      rationale: `次色只做脸部线条，耳与主体同色，形状数最少；困眼 + 平嘴，安静克制${tail}。`,
      earScale: 1.0, patchScale: 0.7, secondaryMode: 'minimal',
      eyes: ['sleepy', 'dot'], mouth: 'flat', crop: -22, tilt: -6,
    },
  ];
}

const mouthZh = (m: FaceMouth) => ({ smile: '微笑', open: '张嘴笑', cat: '猫嘴', flat: '平嘴', o: 'O 嘴' }[m]);

export function speciesOf(input: IpInput): IpSpecies {
  return IP_SPECIES.find((s) => s.id === input.speciesId) ?? IP_SPECIES[0];
}

const L = (type: Layer['type'], name: string, x: number, y: number, w: number, h: number, patch: Partial<Layer> = {}): Layer =>
  makeLayer(type, {
    name, x, y, w, h,
    fillType: 'solid', shadowBlur: 0, shadowY: 0, gloss: 0, stickerWidth: 0, strokeWidth: 0,
    ...patch,
  });

/** 构建一个 IP 候选工程：左下探入、恰好三色（双色模式两色）、4–7 个大形状。 */
export function buildIpProject(input: IpInput, dir: IpDirection, variant: 1 | 2): Project {
  const sp = speciesOf(input);
  const bg = input.bgHex.toUpperCase();
  const base = sp.base;
  const secondary = input.twoColor ? bg : sp.secondary;
  const faceInk = input.twoColor ? bg : sp.secondary;
  // 脸部墨色需与主体/斑块拉开：浅色主体用次色，深色主体且有浅斑块时用次色画在斑块外亦可
  const zoom = variant === 2 ? 1.07 : 1;
  const dx = dir.crop + (variant === 2 ? 26 : 0);
  const dy = variant === 2 ? 30 : 0;
  const headW = 930 * zoom, headH = 880 * zoom;
  const headX = -175 + dx, headY = 215 + dy;
  const layers: Layer[] = [];
  const earColor = sp.ear === 'round' || sp.ear === 'floppy' ? secondary : base;
  const es = dir.earScale;

  // 耳（大形状，粗圆）
  if (sp.ear === 'triangle') {
    layers.push(L('triangle', '左耳', headX + 150, headY - 135 * es, 265 * es, 300 * es, { c1: earColor, strokeColor: earColor, strokeWidth: 64, rotation: -14 + dir.tilt }));
    layers.push(L('triangle', '右耳', headX + headW - 420 * es, headY - 150 * es, 265 * es, 300 * es, { c1: earColor, strokeColor: earColor, strokeWidth: 64, rotation: 12 + dir.tilt }));
    if (dir.secondaryMode === 'ears' && !input.twoColor) {
      layers.push(L('triangle', '左内耳', headX + 205, headY - 55 * es, 130 * es, 160 * es, { c1: bg, strokeColor: bg, strokeWidth: 40, rotation: -14 + dir.tilt }));
    }
  } else if (sp.ear === 'round') {
    layers.push(L('circle', '左耳', headX + 70, headY - 105 * es, 270 * es, 270 * es, { c1: earColor }));
    layers.push(L('circle', '右耳', headX + headW - 350 * es, headY - 115 * es, 270 * es, 270 * es, { c1: earColor }));
  } else if (sp.ear === 'long') {
    layers.push(L('pill', '左耳', headX + 190, headY - 430 * es, 175 * es, 560 * es, { c1: base, rotation: -9 + dir.tilt }));
    layers.push(L('pill', '右耳', headX + headW - 400 * es, headY - 445 * es, 175 * es, 560 * es, { c1: base, rotation: 8 + dir.tilt }));
    if (dir.secondaryMode !== 'minimal') {
      layers.push(L('pill', '内耳', headX + 232, headY - 360 * es, 92 * es, 400 * es, { c1: bg, rotation: -9 + dir.tilt }));
    }
  } else if (sp.ear === 'floppy') {
    layers.push(L('pill', '左垂耳', headX - 30, headY + 90, 230 * es, 520 * es, { c1: earColor, rotation: 14 }));
    layers.push(L('pill', '右垂耳', headX + headW - 215 * es, headY + 70, 230 * es, 520 * es, { c1: earColor, rotation: -12 }));
  } else if (sp.ear === 'tuft') {
    layers.push(L('pill', '头顶羽', headX + headW * 0.42, headY - 150 * es, 110 * es, 240 * es, { c1: earColor, rotation: -16 + dir.tilt }));
    layers.push(L('pill', '头顶羽二', headX + headW * 0.55, headY - 165 * es, 110 * es, 250 * es, { c1: earColor, rotation: 14 + dir.tilt }));
  } else if (sp.ear === 'bumps') {
    layers.push(L('circle', '左眼丘', headX + 180, headY - 95 * es, 240 * es, 240 * es, { c1: base }));
    layers.push(L('circle', '右眼丘', headX + headW - 430 * es, headY - 105 * es, 240 * es, 240 * es, { c1: base }));
  }

  // 主体大轮廓
  const headType = sp.head === 'rect' ? 'rect' : sp.head;
  layers.push(L(headType, `${sp.zh}主体`, headX, headY, headW, headH, {
    c1: base, rotation: dir.tilt, radius: 300,
  }));

  // 次色斑块（口鼻/肚皮/眼斑/面盘）；双色模式用背景色负空间
  const patchColor = input.twoColor ? bg : (sp.patch === 'muzzle' || sp.patch === 'belly' ? bg : secondary);
  const ps = dir.patchScale;
  if (sp.patch === 'muzzle' && dir.secondaryMode !== 'minimal') {
    layers.push(L('circle', '口鼻区', headX + headW * 0.32, headY + headH * 0.58, 360 * ps, 260 * ps, { c1: patchColor, rotation: dir.tilt }));
  } else if (sp.patch === 'belly') {
    layers.push(L('circle', '肚皮', headX + headW * 0.36, headY + headH * 0.56, 420 * ps, 440 * ps, { c1: sp.id === 'penguin' && !input.twoColor ? secondary : bg, rotation: dir.tilt }));
  } else if (sp.patch === 'eyepatch') {
    layers.push(L('circle', '左眼斑', headX + headW * 0.27, headY + headH * 0.3, 175 * ps, 225 * ps, { c1: secondary, rotation: -18 }));
    layers.push(L('circle', '右眼斑', headX + headW * 0.58, headY + headH * 0.28, 175 * ps, 225 * ps, { c1: secondary, rotation: 18 }));
  } else if (sp.patch === 'facedisc') {
    layers.push(L('circle', '面盘', headX + headW * 0.22, headY + headH * 0.24, 560 * ps, 500 * ps, { c1: input.twoColor ? bg : secondary, rotation: dir.tilt }));
  }

  // 小爪（探入感，仍是大形状）
  if (variant === 1 && sp.id !== 'ghost') {
    layers.push(L('pill', '小爪', headX + headW * 0.72, headY + headH * 0.78, 300, 175, { c1: base, rotation: -20 }));
  }

  // 脸（极简；腮红用次色，不引入第四色；双色模式关腮红）
  const faceX = headX + headW * (sp.ear === 'none' ? 0.33 : 0.27), faceY = headY + headH * 0.28;
  layers.push(L('mascot', '脸', faceX, faceY, 500, 410, {
    strokeColor: !input.twoColor && sp.patch === 'facedisc' ? base : faceInk,
    c1: secondary,
    eyes: dir.eyes[variant - 1],
    mouth: variant === 2 && dir.id === 'A' ? 'smile' : dir.mouth,
    cheeks: !input.twoColor && dir.secondaryMode !== 'minimal' && sp.id !== 'panda',
    rotation: dir.tilt,
  }));

  layers.forEach((l, j) => { l.id = `ip-${input.seed}-${dir.id}${variant}-${j}`; });
  const label = input.speciesId === 'custom' && input.customLabel?.trim()
    ? input.customLabel.trim() : sp.zh;
  return {
    version: 2,
    name: `${label} IP ${dir.id}${variant}`,
    mode: 'icon',
    ipMode: true,
    bg: { fillType: 'solid', c1: bg, c2: bg, angle: 135, radius: 228 },
    layers,
  };
}

/** 3 方向 × 2 = 6 候选（可只选部分方向）；同 seed 可复现。 */
export function generateIpConcepts(input: IpInput, selected: ('A' | 'B' | 'C')[] = ['A', 'B', 'C']): Concept[] {
  const dirs = ipDirections(input).filter((d) => selected.includes(d.id));
  const out: Concept[] = [];
  for (const dir of dirs) {
    for (const variant of [1, 2] as const) {
      out.push({
        id: `${dir.id}${variant}`,
        label: `${dir.title} · ${variant === 1 ? '标准裁切' : '近裁切换表情'}`,
        pattern: 'IP 吉祥物',
        rationale: dir.rationale,
        project: buildIpProject(input, dir, variant),
      });
    }
  }
  return out;
}

/**
 * IP 提示词（给外部图像模型）：只描述方形角色图片本身。
 * 刻意不出现 logo / brand / app icon 等词，避免模型往标志排版跑。
 */
export function buildIpPrompt(input: IpInput, dir?: IpDirection): string {
  const sp = speciesOf(input);
  const subject = input.speciesId === 'custom' && input.customLabel?.trim()
    ? sanitizeSubject(input.customLabel) : `baby ${sp.en}`;
  const bgDef = IP_BACKGROUNDS.find((b) => b.hex === input.bgHex.toUpperCase());
  const bgName = bgDef ? `${bgDef.en} (${bgDef.hex})` : input.bgHex.toUpperCase();
  const colors = input.twoColor
    ? `exactly two colors in the whole picture: the character in ${sp.base} and the solid ${bgName} background; the face is drawn with the background color as negative space`
    : `exactly three colors in the whole picture: character base ${sp.base}, one secondary color ${sp.secondary} for ears/patches/face, and the solid ${bgName} background`;
  return [
    `A square picture of an extremely simple, cute ${subject} character peeking in dominantly from the lower-left corner, filling about 85-95% of the square, cropped by the left and bottom edges.`,
    `One dominant silhouette built from only 4-7 large basic shapes, thick rounded forms, no sharp or fragile details, baby-like proportions, minimal face with simple eyes and a tiny mouth${dir ? `, ${dir.id === 'C' ? 'sleepy half-closed eyes' : dir.id === 'B' ? 'round eyes looking at the viewer' : 'happy curved eyes'}` : ''}.`,
    `Flat solid colors only: ${colors}. Background saturation gently muted so the character pops. No gradients, no outlines, no extra props, no scenery.`,
    input.promise?.trim() ? `The character should feel like: ${sanitizeSubject(input.promise)}.` : '',
    'No text, no letters, no numbers, no watermark, no border, no frame.',
  ].filter(Boolean).join('\n');
}

function sanitizeSubject(s: string): string {
  return s.replace(/\b(logo|brand|icon|app)\b/gi, '').replace(/\s+/g, ' ').trim() || 'object character';
}
