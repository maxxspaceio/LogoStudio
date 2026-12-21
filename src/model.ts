/**
 * 图标编辑器核心模型：图层、工程、SVG 序列化、ICO 打包、设计系统 token。
 * 纯逻辑、无 DOM 依赖，可在 Node 里直接跑 sanity check（scripts/check.mjs）。
 */
import { glyphById } from './glyphs.ts';
import { renderElement } from './elements.ts';

export type LayerType =
  | 'rect' | 'circle' | 'blob' | 'spark' | 'ring' | 'pill' | 'triangle'
  | 'heart' | 'leaf' | 'wave' | 'glyph' | 'text' | 'mascot' | 'svg' | 'element' | 'path'
  | 'polygon' | 'star' | 'arc' | 'line' | 'image';

export interface GradientStop { offset: number; color: string }
export interface Swatch { id: string; name: string; color: string }

/** 钢笔锚点：0..100 归一化坐标（随图层盒缩放），手柄为相对锚点的偏移。 */
export interface PathAnchor {
  x: number; y: number;
  hIn?: [number, number] | null;
  hOut?: [number, number] | null;
}

export type FaceEyes = 'round' | 'happy' | 'wink' | 'sleepy' | 'star' | 'pill' | 'dot' | 'halflid' | 'brows';
export type FaceMouth = 'smile' | 'open' | 'cat' | 'flat' | 'o';
/** 文字路径：none/缺省=普通直排；arc-up 向上拱、arc-down 向下拱、circle 沿整圆排布。 */
export type TextPathKind = 'none' | 'arc-up' | 'arc-down' | 'circle';

export interface Layer {
  id: string;
  type: LayerType;
  name: string;
  x: number; y: number; w: number; h: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  flipX: boolean;
  flipY?: boolean;
  groupId?: string;
  /** 全局色板引用：编辑色板时传播到引用图层 c1 */
  swatchId?: string;
  gradientStops?: GradientStop[];
  gradientType?: 'linear' | 'radial';
  /** rect 四角半径 [左上,右上,右下,左下]，缺省用 radius */
  cornerRadii?: [number, number, number, number];
  sides?: number; // polygon/star 边数
  innerRatio?: number; // star 内半径比
  imageDataUrl?: string;
  /** 填充：solid 用 c1，gradient 用 c1→c2 + angle */
  fillType: 'solid' | 'gradient';
  c1: string; c2: string; angle: number;
  strokeColor: string; strokeWidth: number;
  /** 渐变描边：true 时描边用图层渐变（c1→c2 / gradientStops）而非 strokeColor */
  strokeGradient?: boolean;
  /** 圆角（rect）/ 环厚度（ring） */
  radius: number;
  shadowBlur: number; shadowY: number; shadowOpacity: number; shadowColor: string;
  /** 顶部高光强度 0–1 */
  gloss: number;
  /** 贴纸描边（die-cut sticker outline）宽度，0=关 */
  stickerWidth: number;
  stickerColor: string;
  // glyph / element
  glyphId?: string;
  elementId?: string;
  // text
  text?: string; fontSize?: number; fontWeight?: number; fontFamily?: string; letterSpacing?: number;
  lineHeight?: number; textAlign?: 'left' | 'center' | 'right';
  /** 文字沿路径排布（仅 text 图层）；缺省/'none'=直排 */
  textPath?: TextPathKind;
  /** 路径半径 = 图层宽度的百分比，缺省 50，合法范围 10–200 */
  textPathRadius?: number;
  // mascot face
  eyes?: FaceEyes; mouth?: FaceMouth; cheeks?: boolean;
  // raw svg (AI 载入)
  svgInner?: string;
  // path 图层（钢笔/布尔/偏移/描摹结果）
  pathAnchors?: PathAnchor[];
  pathClosed?: boolean;
  /** 多边形组（0..100 归一化，外环+洞，evenodd 渲染） */
  pathPolygons?: [number, number][][][];
  /** 描摹平滑：多边形转圆角贝塞尔渲染 */
  pathSmooth?: boolean;
  /** 无填充（开放路径） */
  fillNone?: boolean;
}

export interface Bg {
  /** 透明背景（Logo 模式导出 PNG/SVG 透明） */
  transparent?: boolean;
  fillType: 'solid' | 'gradient';
  c1: string; c2: string; angle: number;
  /** squircle 圆角，0–480 */
  radius: number;
}

/** 构造辅助层（构造图）：不进普通导出，随工程 JSON 保存。
 * circle: cx/cy/r；line: angle 方向角（度）+ offset（到原点的有符号法向距离）；
 * frame: x/y/w/h 矩形框。groupId 相同者为一组预设，可整组拖动。 */
export interface Guide {
  id: string;
  kind: 'circle' | 'line' | 'frame';
  name: string;
  visible: boolean;
  dashed: boolean;
  groupId?: string;
  groupName?: string;
  cx?: number; cy?: number; r?: number;
  angle?: number; offset?: number;
  x?: number; y?: number; w?: number; h?: number;
}

/** 构造辅助层显示控制（随工程保存；普通导出永不包含辅助层）。 */
export interface GuideDisplay {
  visible: boolean;
  opacity: number; // 0.1–1
  color: string; // #1A1A1A 黑 / #8A8A8A 灰 / #D92D20 绯红 / #0A84FF 蓝
  locked: boolean; // 锁定后画布上不可拖动
}
export const DEFAULT_GUIDE_DISPLAY: GuideDisplay = {
  visible: true, opacity: 0.9, color: '#1A1A1A', locked: false,
};

/** 构造图纸表头与说明（导出蓝图纸用）。 */
export interface ConstructionSheet {
  designer: string;
  brand: string;
  date: string;
  reference: string;
  /** 右下角成稿用单色黑（默认）或原色 */
  finalMono: boolean;
}

export type ArtboardMode = 'icon' | 'logo' | 'horizontal' | 'vertical';
export const ARTBOARDS: Record<ArtboardMode, { w: number; h: number; label: string }> = {
  icon: { w: 1024, h: 1024, label: 'App 图标' },
  logo: { w: 1024, h: 1024, label: 'Logo 标志' },
  horizontal: { w: 1600, h: 600, label: '横版组合' },
  vertical: { w: 1024, h: 1280, label: '竖版组合' },
};
export const artboardOf = (p: Project) => ARTBOARDS[p.mode ?? 'icon'];

export interface Project {
  version: 2;
  name: string;
  mode: ArtboardMode;
  /** 候选对比中选中的 option 编号，如 option-05 */
  selectedOption?: string;
  /** IP 吉祥物模式工程：验收走三色/大轮廓规则 */
  ipMode?: boolean;
  bg: Bg;
  layers: Layer[];
  /** 构造辅助层（构造图），普通导出不包含 */
  guides?: Guide[];
  guideDisplay?: GuideDisplay;
  swatches?: Swatch[];
  construction?: ConstructionSheet;
}

let seq = 0;
export const uid = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

export function makeLayer(type: LayerType, patch: Partial<Layer> = {}): Layer {
  const base: Layer = {
    id: uid(), type, name: type,
    x: 272, y: 272, w: 480, h: 480, rotation: 0, opacity: 1,
    visible: true, locked: false, flipX: false,
    fillType: 'gradient', c1: '#7DD3FC', c2: '#2563EB', angle: 135,
    strokeColor: '#12233A', strokeWidth: 0, radius: 96,
    shadowBlur: 0, shadowY: 0, shadowOpacity: 0.28, shadowColor: '#000000',
    gloss: 0, stickerWidth: 0, stickerColor: '#FFFFFF',
  };
  const l = { ...base, ...patch };
  if (type === 'glyph' && !l.glyphId) l.glyphId = 'sparkles';
  if (type === 'text') { l.text ??= 'Aa'; l.fontSize ??= 360; l.fontWeight ??= 800; l.fontFamily ??= 'rounded'; l.letterSpacing ??= 0; }
  if (type === 'mascot') { l.eyes ??= 'round'; l.mouth ??= 'smile'; l.cheeks ??= true; l.fillType = patch.fillType ?? 'solid'; l.c1 = patch.c1 ?? '#FF9EBB'; }
  if (type === 'ring') l.radius = patch.radius ?? 92;
  return l;
}

export const cloneProject = (p: Project): Project => JSON.parse(JSON.stringify(p)) as Project;

export function emptyProject(name = '未命名图标'): Project {
  return {
    version: 2, name, mode: 'icon',
    bg: { fillType: 'gradient', c1: '#F6F1E7', c2: '#E8DFCE', angle: 135, radius: 228 },
    layers: [],
  };
}

const LAYER_TYPES = new Set<LayerType>(['rect','circle','blob','spark','ring','pill','triangle','heart','leaf','wave','glyph','text','mascot','svg','element','path','polygon','star','arc','line','image']);
const fin = (v: unknown, fallback: number, min = -1e6, max = 1e6): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
export function normalizeHex(v: unknown, fallback = '#000000'): string {
  if (typeof v !== 'string') return fallback;
  const m = /^#?([0-9a-fA-F]{3,8})$/.exec(v.trim());
  if (!m || ![3,4,6,8].includes(m[1].length)) return fallback;
  let h = m[1].toUpperCase();
  if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
  return `#${h.slice(0, 6)}`;
}
const safeId = (v: unknown, seen: Set<string>): string => {
  let id = typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : uid();
  while (seen.has(id)) id = uid();
  seen.add(id); return id;
};
export function sanitizeSvgInner(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<(script|foreignObject|iframe|object|embed|animate|animateTransform|animateMotion|set)\b[\s\S]*?(?:<\/\1\s*>|\/>)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*("javascript:[^"]*"|'javascript:[^']*'|javascript:[^\s>]+)/gi, '')
    .replace(/style\s*=\s*("[^"]*url\(\s*javascript:[^"]*"|'[^']*url\(\s*javascript:[^']*')/gi, '');
}
function sanitizeLayer(raw: unknown, seen: Set<string>): Layer | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Layer>;
  if (!r.type || !LAYER_TYPES.has(r.type)) return null;
  const base = makeLayer(r.type);
  const pair = (v: unknown): [number, number] | null =>
    Array.isArray(v) && v.length >= 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x))
      ? [fin(v[0], 0, -500, 500), fin(v[1], 0, -500, 500)] : null;
  const anchors = Array.isArray(r.pathAnchors) ? r.pathAnchors.flatMap((a) => {
    if (!a || typeof a !== 'object' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return [];
    return [{ x: fin(a.x, 0, -500, 500), y: fin(a.y, 0, -500, 500), hIn: pair(a.hIn), hOut: pair(a.hOut) }];
  }) : undefined;
  const polygons = Array.isArray(r.pathPolygons) ? r.pathPolygons.flatMap((poly) => {
    if (!Array.isArray(poly)) return [];
    const rings = poly.flatMap((ring) => {
      if (!Array.isArray(ring)) return [];
      const pts = ring.flatMap((pt) => { const q = pair(pt); return q ? [q] : []; });
      return pts.length >= 3 ? [pts] : [];
    });
    return rings.length ? [rings] : [];
  }) : undefined;
  const stops = Array.isArray(r.gradientStops) ? r.gradientStops.flatMap((st) =>
    st && typeof st === 'object' ? [{ offset: fin(st.offset, 0, 0, 1), color: normalizeHex(st.color, base.c1) }] : []) : undefined;
  const radii = Array.isArray(r.cornerRadii) && r.cornerRadii.length >= 4
    ? [0,1,2,3].map((i) => fin(r.cornerRadii![i], 0, 0, 2000)) as [number,number,number,number] : undefined;
  return {
    ...base,
    id: safeId(r.id, seen), type: r.type,
    name: typeof r.name === 'string' ? r.name.slice(0, 120) : base.name,
    x: fin(r.x, base.x, -10000, 10000), y: fin(r.y, base.y, -10000, 10000),
    w: fin(r.w, base.w, 1, 10000), h: fin(r.h, base.h, 1, 10000),
    rotation: fin(r.rotation, 0, -3600, 3600), opacity: fin(r.opacity, 1, 0, 1),
    visible: r.visible !== false, locked: r.locked === true, flipX: r.flipX === true, flipY: r.flipY === true,
    groupId: typeof r.groupId === 'string' ? r.groupId.slice(0, 64) : undefined,
    swatchId: typeof r.swatchId === 'string' ? r.swatchId.slice(0, 64) : undefined,
    gradientStops: stops?.length ? stops : undefined,
    gradientType: r.gradientType === 'radial' ? 'radial' : r.gradientType === 'linear' ? 'linear' : undefined,
    cornerRadii: radii,
    sides: r.sides === undefined ? base.sides : Math.round(fin(r.sides, 6, 3, 64)),
    innerRatio: r.innerRatio === undefined ? base.innerRatio : fin(r.innerRatio, 0.45, 0.05, 0.95),
    imageDataUrl: typeof r.imageDataUrl === 'string' && /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);/i.test(r.imageDataUrl) ? r.imageDataUrl : undefined,
    fillType: r.fillType === 'solid' ? 'solid' : 'gradient',
    c1: normalizeHex(r.c1, base.c1), c2: normalizeHex(r.c2, base.c2), angle: fin(r.angle, base.angle, -3600, 3600),
    strokeColor: normalizeHex(r.strokeColor, base.strokeColor), strokeWidth: fin(r.strokeWidth, 0, 0, 2000),
    strokeGradient: r.strokeGradient === true ? true : undefined,
    radius: fin(r.radius, base.radius, 0, 2000),
    shadowBlur: fin(r.shadowBlur, 0, 0, 2000), shadowY: fin(r.shadowY, 0, -2000, 2000),
    shadowOpacity: fin(r.shadowOpacity, base.shadowOpacity, 0, 1), shadowColor: normalizeHex(r.shadowColor, '#000000'),
    gloss: fin(r.gloss, 0, 0, 1), stickerWidth: fin(r.stickerWidth, 0, 0, 500),
    stickerColor: normalizeHex(r.stickerColor, '#FFFFFF'),
    glyphId: typeof r.glyphId === 'string' ? r.glyphId.slice(0, 64) : base.glyphId,
    elementId: typeof r.elementId === 'string' ? r.elementId.slice(0, 64) : base.elementId,
    text: typeof r.text === 'string' ? r.text.slice(0, 500) : base.text,
    fontSize: r.fontSize === undefined ? base.fontSize : fin(r.fontSize, 320, 1, 4000),
    fontWeight: r.fontWeight === undefined ? base.fontWeight : fin(r.fontWeight, 800, 100, 1000),
    fontFamily: typeof r.fontFamily === 'string' ? r.fontFamily.slice(0, 64) : base.fontFamily,
    letterSpacing: r.letterSpacing === undefined ? base.letterSpacing : fin(r.letterSpacing, 0, -500, 500),
    lineHeight: r.lineHeight === undefined ? base.lineHeight : fin(r.lineHeight, 1.15, 0.5, 4),
    textAlign: ['left','center','right'].includes(r.textAlign ?? '') ? r.textAlign : base.textAlign,
    textPath: (['none', 'arc-up', 'arc-down', 'circle'] as const).includes(r.textPath as TextPathKind)
      ? r.textPath : undefined,
    textPathRadius: r.textPathRadius === undefined ? undefined : fin(r.textPathRadius, 50, 10, 200),
    eyes: r.eyes, mouth: r.mouth, cheeks: r.cheeks === true,
    svgInner: r.type === 'svg' ? sanitizeSvgInner(r.svgInner) : undefined,
    pathAnchors: anchors?.length ? anchors : undefined,
    pathClosed: r.pathClosed === true, pathPolygons: polygons?.length ? polygons : undefined,
    pathSmooth: r.pathSmooth === true, fillNone: r.fillNone === true,
  };
}

export function validateProject(v: unknown): Project | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Project;
  if (!p.bg || !Array.isArray(p.layers)) return null;
  const seen = new Set<string>();
  const layers = p.layers.flatMap((l) => { const clean = sanitizeLayer(l, seen); return clean ? [clean] : []; });
  return {
    version: 2,
    mode: (['icon', 'logo', 'horizontal', 'vertical'] as const).includes(p.mode) ? p.mode : 'icon',
    name: typeof p.name === 'string' ? p.name : '未命名图标',
    ipMode: p.ipMode === true,
    selectedOption: typeof p.selectedOption === 'string' ? p.selectedOption : undefined,
    bg: {
      transparent: p.bg.transparent === true,
      fillType: p.bg.fillType === 'solid' ? 'solid' : 'gradient',
      c1: normalizeHex(p.bg.c1, '#FFFFFF'), c2: normalizeHex(p.bg.c2, '#E5E7EB'),
      angle: fin(p.bg.angle, 135, -3600, 3600), radius: fin(p.bg.radius, 228, 0, 2000),
    },
    layers,
    guides: Array.isArray(p.guides)
      ? p.guides.filter((g) => g && ['circle', 'line', 'frame'].includes(g.kind)).map((g) => ({
        id: safeId(g.id, seen), kind: g.kind,
        name: typeof g.name === 'string' ? g.name.slice(0, 120) : '构造线',
        visible: g.visible !== false, dashed: g.dashed === true,
        groupId: typeof g.groupId === 'string' ? g.groupId.slice(0, 64) : undefined,
        groupName: typeof g.groupName === 'string' ? g.groupName.slice(0, 120) : undefined,
        cx: g.cx === undefined ? undefined : fin(g.cx, 0, -10000, 10000),
        cy: g.cy === undefined ? undefined : fin(g.cy, 0, -10000, 10000),
        r: g.r === undefined ? undefined : fin(g.r, 0, 0, 10000),
        angle: g.angle === undefined ? undefined : fin(g.angle, 0, -3600, 3600),
        offset: g.offset === undefined ? undefined : fin(g.offset, 0, -10000, 10000),
        x: g.x === undefined ? undefined : fin(g.x, 0, -10000, 10000),
        y: g.y === undefined ? undefined : fin(g.y, 0, -10000, 10000),
        w: g.w === undefined ? undefined : fin(g.w, 0, 0, 10000),
        h: g.h === undefined ? undefined : fin(g.h, 0, 0, 10000),
      }))
      : undefined,
    guideDisplay: p.guideDisplay && typeof p.guideDisplay === 'object' ? {
      visible: p.guideDisplay.visible !== false,
      opacity: Math.min(1, Math.max(0.1, Number(p.guideDisplay.opacity) || DEFAULT_GUIDE_DISPLAY.opacity)),
      color: normalizeHex(p.guideDisplay.color, DEFAULT_GUIDE_DISPLAY.color),
      locked: p.guideDisplay.locked === true,
    } : undefined,
    swatches: Array.isArray(p.swatches)
      ? p.swatches.filter((x) => x && typeof x.color === 'string')
        .map((x) => ({ id: safeId(x.id, seen), name: String(x.name ?? '色板').slice(0, 120), color: normalizeHex(x.color) }))
      : undefined,
    construction: p.construction && typeof p.construction === 'object' ? {
      designer: String(p.construction.designer ?? 'LogoStudio'),
      brand: String(p.construction.brand ?? ''),
      date: String(p.construction.date ?? ''),
      reference: String(p.construction.reference ?? ''),
      finalMono: p.construction.finalMono !== false,
    } : undefined,
  };
}

/* ---------------- 设计系统 token ---------------- */

export interface Palette { name: string; c1: string; c2: string; ink: string; soft: string }
export const palettes: Palette[] = [
  { name: '暖纸墨', c1: '#F6F1E7', c2: '#E3D8C3', ink: '#23201B', soft: '#C9B99B' },
  { name: '天空蓝', c1: '#7DD3FC', c2: '#2563EB', ink: '#FFFFFF', soft: '#DBEAFE' },
  { name: '翡翠绿', c1: '#6EE7B7', c2: '#059669', ink: '#FFFFFF', soft: '#D1FAE5' },
  { name: '珊瑚橙', c1: '#FDBA74', c2: '#EA580C', ink: '#FFFFFF', soft: '#FFEDD5' },
  { name: '葡萄紫', c1: '#C4B5FD', c2: '#7C3AED', ink: '#FFFFFF', soft: '#EDE9FE' },
  { name: '玫瑰粉', c1: '#FDA4AF', c2: '#E11D48', ink: '#FFFFFF', soft: '#FFE4E6' },
  { name: '深海夜', c1: '#1E4A6B', c2: '#0B2239', ink: '#7DD3FC', soft: '#164E63' },
  { name: '墨黑金', c1: '#3A3F4A', c2: '#14161C', ink: '#F5B544', soft: '#2A2E38' },
  { name: '薄荷奶', c1: '#CCFBF1', c2: '#5EEAD4', ink: '#0F766E', soft: '#F0FDFA' },
  { name: '柠檬黄', c1: '#FDE68A', c2: '#F59E0B', ink: '#713F12', soft: '#FEF3C7' },
  { name: '樱桃红', c1: '#FCA5A5', c2: '#DC2626', ink: '#FFFFFF', soft: '#FEE2E2' },
  { name: '雾灰蓝', c1: '#E2E8F0', c2: '#94A3B8', ink: '#1E293B', soft: '#F1F5F9' },
  { name: '粉彩薄荷', c1: '#DFF5E9', c2: '#B9E8CF', ink: '#0B7A55', soft: '#EFFAF3' },
  { name: '粉彩奶黄', c1: '#FFF3D6', c2: '#FFE3A3', ink: '#B45309', soft: '#FFFBEB' },
  { name: '粉彩雾蓝', c1: '#E3ECFD', c2: '#C3D6FA', ink: '#1E3A8A', soft: '#EFF6FF' },
  { name: '粉彩樱粉', c1: '#FDE7F1', c2: '#FBCFE3', ink: '#9D174D', soft: '#FFF1F7' },
];

export const gradientPresets: { name: string; c1: string; c2: string; angle: number }[] = [
  { name: '虹彩玻璃', c1: '#A5F3FC', c2: '#C4B5FD', angle: 135 },
  { name: '落日', c1: '#FDBA74', c2: '#F43F5E', angle: 120 },
  { name: '深海', c1: '#38BDF8', c2: '#1E3A8A', angle: 160 },
  { name: '抹茶', c1: '#BEF264', c2: '#16A34A', angle: 135 },
  { name: '葡萄汽水', c1: '#E879F9', c2: '#6D28D9', angle: 140 },
  { name: '奶油', c1: '#FFF7E6', c2: '#F5D9A8', angle: 135 },
  { name: '石墨', c1: '#4B5563', c2: '#111827', angle: 150 },
  { name: '蜜桃', c1: '#FECDD3', c2: '#FB923C', angle: 125 },
];

export interface EffectStyle {
  id: string; name: string; hint: string;
  apply: (l: Layer) => Partial<Layer>;
}
export const effectStyles: EffectStyle[] = [
  {
    id: 'flat', name: '扁平', hint: '无影无光',
    apply: () => ({ shadowBlur: 0, shadowY: 0, gloss: 0, strokeWidth: 0 }),
  },
  {
    id: 'soft3d', name: '软 3D', hint: '柔影+顶部高光',
    apply: () => ({ fillType: 'gradient', shadowBlur: 36, shadowY: 20, shadowOpacity: 0.28, shadowColor: '#000000', gloss: 0.38 }),
  },
  {
    id: 'glass', name: '液态玻璃', hint: ' rim light+透亮',
    apply: () => ({ shadowBlur: 28, shadowY: 14, shadowOpacity: 0.18, gloss: 0.62, strokeColor: '#FFFFFF', strokeWidth: 5, opacity: 0.94 }),
  },
  {
    id: 'skeuo', name: '拟物', hint: '硬边+深影+强高光',
    apply: () => ({ fillType: 'gradient', shadowBlur: 22, shadowY: 16, shadowOpacity: 0.42, gloss: 0.55, strokeColor: '#00000055', strokeWidth: 4 }),
  },
  {
    id: 'neon', name: '霓虹', hint: '彩色辉光',
    apply: (l) => ({ shadowBlur: 52, shadowY: 0, shadowOpacity: 0.85, shadowColor: l.c2, gloss: 0.18, strokeColor: '#FFFFFF', strokeWidth: 3 }),
  },
  {
    id: 'soft-neumorphic', name: '轻拟物', hint: '克制材质感·像精致小物件',
    apply: () => ({ fillType: 'gradient', shadowBlur: 30, shadowY: 16, shadowOpacity: 0.2, gloss: 0.34, strokeColor: '#FFFFFF', strokeWidth: 3 }),
  },
  {
    id: 'cute3d', name: 'Cute 3D', hint: '明亮圆润·柔和光影',
    apply: (l) => ({ fillType: 'gradient', shadowBlur: 34, shadowY: 20, shadowOpacity: 0.24, gloss: 0.48, radius: Math.max(l.radius, Math.min(l.w, l.h) * 0.32) }),
  },
  {
    id: 'ceramic', name: 'Worry Stone 陶瓷', hint: '手捏釉面·圆润胖乎',
    apply: () => ({ fillType: 'gradient', shadowBlur: 26, shadowY: 14, shadowOpacity: 0.18, gloss: 0.58, strokeColor: '#FFFFFF', strokeWidth: 4 }),
  },
  {
    id: 'clay', name: '黏土 Clay', hint: '大圆角+哑光柔影',
    apply: (l) => ({ shadowBlur: 26, shadowY: 12, shadowOpacity: 0.22, gloss: 0.24, radius: Math.max(l.radius, Math.min(l.w, l.h) * 0.36) }),
  },
];

export const radiusTokens = [0, 24, 48, 96, 160, 228, 320, 480];

export const typePresets: { id: string; name: string; family: string; weight: number; spacing: number }[] = [
  { id: 'inter', name: 'Inter 现代', family: "'Inter',system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif", weight: 700, spacing: -2 },
  { id: 'helvetica', name: 'Helvetica 经典', family: "'Helvetica Neue',Helvetica,Arial,'PingFang SC',sans-serif", weight: 700, spacing: -1 },
  { id: 'futura', name: '几何无衬线', family: "Futura,'Century Gothic','PingFang SC',sans-serif", weight: 600, spacing: 4 },
  { id: 'pingfang', name: '苹方/雅黑', family: "'PingFang SC','Microsoft YaHei',system-ui,sans-serif", weight: 600, spacing: 0 },
  { id: 'songti', name: '宋体', family: "'Songti SC','SimSun',Georgia,serif", weight: 700, spacing: 2 },
  { id: 'kaiti', name: '楷体', family: "'Kaiti SC','KaiTi',serif", weight: 600, spacing: 2 },
  { id: 'rounded', name: '圆润粗体', family: "'SF Pro Rounded',system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif", weight: 800, spacing: -2 },
  { id: 'grotesk', name: '现代无衬线', family: "system-ui,-apple-system,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif", weight: 700, spacing: -4 },
  { id: 'serif', name: '衬线编辑', family: "Georgia,'Songti SC','SimSun',serif", weight: 700, spacing: 0 },
  { id: 'mono', name: '等宽代码', family: "'SF Mono',ui-monospace,Consolas,monospace", weight: 700, spacing: 2 },
  { id: 'hand', name: '手写感', family: "'Segoe Print','Bradley Hand','KaiTi',cursive", weight: 700, spacing: 0 },
];
export const fontFamilyOf = (id?: string) => typePresets.find((t) => t.id === id)?.family ?? typePresets[1].family;

/* ---------------- SVG 序列化 ---------------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => Number.isFinite(v) ? Math.round(v * 10) / 10 : 0;
const safeColor = (v: string) => normalizeHex(v);

function gradientDef(id: string, c1: string, c2: string, angle: number): string {
  const rad = ((angle - 90) * Math.PI) / 180;
  const x1 = 0.5 - Math.cos(rad) / 2, y1 = 0.5 - Math.sin(rad) / 2;
  const x2 = 0.5 + Math.cos(rad) / 2, y2 = 0.5 + Math.sin(rad) / 2;
  return `<linearGradient id="${id}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"><stop offset="0" stop-color="${safeColor(c1)}"/><stop offset="1" stop-color="${safeColor(c2)}"/></linearGradient>`;
}

/** 图层自身渐变（c1→c2 / gradientStops，含径向）的 def，填充与渐变描边共用。 */
function layerGradientDef(id: string, l: Layer): string {
  const stops = l.gradientStops?.length
    ? [...l.gradientStops].sort((a, b) => a.offset - b.offset)
    : [{ offset: 0, color: l.c1 }, { offset: 1, color: l.c2 }];
  const stopSvg = stops.map((st) =>
    `<stop offset="${n(Math.min(1, Math.max(0, st.offset)))}" stop-color="${safeColor(st.color)}"/>`).join('');
  if (l.gradientType === 'radial') return `<radialGradient id="${id}">${stopSvg}</radialGradient>`;
  if (!l.gradientStops?.length) return gradientDef(id, l.c1, l.c2, l.angle);
  const rad = ((l.angle - 90) * Math.PI) / 180;
  const x1 = 0.5 - Math.cos(rad) / 2, y1 = 0.5 - Math.sin(rad) / 2;
  const x2 = 0.5 + Math.cos(rad) / 2, y2 = 0.5 + Math.sin(rad) / 2;
  return `<linearGradient id="${id}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}">${stopSvg}</linearGradient>`;
}

/**
 * 文字路径的 path d（图层局部坐标 0..w / 0..h），供序列化与 UI 预览共用。
 * radiusPercent = 半径占图层宽度的百分比（缺省 50，钳制 10–200）：
 * arc-up/arc-down 以图层宽为弦（半径小于半宽时弦同步收窄为直径），
 * 默认半径=半宽即半圆；半径越大弧越平。弧在盒内垂直居中。
 * circle 为整圆（两段弧），从底部起笔顺时针，使 textPath 的
 * startOffset=50% 恰落在顶部居中（徽章式环绕文字）。
 */
export function textPathD(w: number, h: number, kind: Exclude<TextPathKind, 'none'>, radiusPercent = 50): string {
  const pct = Number.isFinite(radiusPercent) ? Math.min(200, Math.max(10, radiusPercent)) : 50;
  const r = Math.max(1, (w * pct) / 100);
  const cx = w / 2, cy = h / 2;
  if (kind === 'circle') {
    return `M${n(cx)} ${n(cy + r)} A${n(r)} ${n(r)} 0 1 1 ${n(cx)} ${n(cy - r)} A${n(r)} ${n(r)} 0 1 1 ${n(cx)} ${n(cy + r)}`;
  }
  const halfChord = Math.min(w / 2, r);
  const sagitta = r - Math.sqrt(Math.max(0, r * r - halfChord * halfChord));
  const up = kind === 'arc-up';
  const chordY = up ? cy + sagitta / 2 : cy - sagitta / 2;
  // 左→右：sweep=1 向上拱（arc-up），sweep=0 向下拱（arc-down，字顶朝圆心）
  return `M${n(cx - halfChord)} ${n(chordY)} A${n(r)} ${n(r)} 0 0 ${up ? 1 : 0} ${n(cx + halfChord)} ${n(chordY)}`;
}

/** 单位路径（100×100），渲染时缩放至图层盒。 */
export const UNIT_PATHS: Partial<Record<LayerType, string>> = {
  blob: 'M50 3 C74 1 95 20 97 45 C99 71 84 95 58 98 C33 101 7 88 3.5 62 C0 37 15 9 38 4.5 C42 3.7 46 3.1 50 3 Z',
  spark: 'M50 0 C56 32 68 44 100 50 C68 56 56 68 50 100 C44 68 32 56 0 50 C32 44 44 32 50 0 Z',
  heart: 'M50 90 C24 68 7 51 7 32 C7 17 18 7 31 7 C40 7 47 12 50 19 C53 12 60 7 69 7 C82 7 93 17 93 32 C93 51 76 68 50 90 Z',
  leaf: 'M14 86 C12 44 38 14 88 10 C90 58 64 88 22 88 C19 88 16 87 14 86 Z',
  wave: 'M0 62 C16 38 34 38 50 58 C66 78 84 78 100 54 L100 100 L0 100 Z',
  triangle: 'M50 6 L94 88 Q96 94 89 94 L11 94 Q4 94 6 88 Z',
};

function mascotSvg(l: Layer): string {
  const ink = safeColor(l.strokeColor);
  const cheek = safeColor(l.c1);
  const eyeY = 42, lx = 34, rx = 66;
  let eyes = '';
  if (l.eyes === 'happy') {
    eyes = `<path d="M${lx - 9} ${eyeY + 2} Q${lx} ${eyeY - 10} ${lx + 9} ${eyeY + 2}" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/><path d="M${rx - 9} ${eyeY + 2} Q${rx} ${eyeY - 10} ${rx + 9} ${eyeY + 2}" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/>`;
  } else if (l.eyes === 'wink') {
    eyes = `<ellipse cx="${lx}" cy="${eyeY}" rx="6" ry="9" fill="${ink}"/><circle cx="${lx + 2}" cy="${eyeY - 3}" r="2.2" fill="#FFFFFF"/><path d="M${rx - 9} ${eyeY} Q${rx} ${eyeY + 6} ${rx + 9} ${eyeY}" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/>`;
  } else if (l.eyes === 'sleepy') {
    eyes = `<path d="M${lx - 9} ${eyeY - 2} Q${lx} ${eyeY + 7} ${lx + 9} ${eyeY - 2}" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/><path d="M${rx - 9} ${eyeY - 2} Q${rx} ${eyeY + 7} ${rx + 9} ${eyeY - 2}" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/>`;
  } else if (l.eyes === 'star') {
    const star = (cx: number) => `<path d="M${cx} ${eyeY - 11} L${cx + 3} ${eyeY - 3} L${cx + 11} ${eyeY - 3} L${cx + 4.5} ${eyeY + 2.5} L${cx + 7} ${eyeY + 10} L${cx} ${eyeY + 5.5} L${cx - 7} ${eyeY + 10} L${cx - 4.5} ${eyeY + 2.5} L${cx - 11} ${eyeY - 3} L${cx - 3} ${eyeY - 3} Z" fill="${ink}"/>`;
    eyes = star(lx) + star(rx);
  } else if (l.eyes === 'pill') {
    eyes = `<rect x="${lx - 4.5}" y="${eyeY - 11}" width="9" height="22" rx="4.5" fill="${ink}"/><rect x="${rx - 4.5}" y="${eyeY - 11}" width="9" height="22" rx="4.5" fill="${ink}"/>`;
  } else if (l.eyes === 'dot') {
    eyes = `<circle cx="${lx}" cy="${eyeY}" r="5" fill="${ink}"/><circle cx="${rx}" cy="${eyeY}" r="5" fill="${ink}"/>`;
  } else if (l.eyes === 'halflid') {
    eyes = `<ellipse cx="${lx}" cy="${eyeY + 2}" rx="9" ry="10" fill="#FFFFFF"/><ellipse cx="${rx}" cy="${eyeY + 2}" rx="9" ry="10" fill="#FFFFFF"/><path d="M${lx - 9} ${eyeY + 2} A9 10 0 0 0 ${lx + 9} ${eyeY + 2} Z" fill="${ink}"/><path d="M${rx - 9} ${eyeY + 2} A9 10 0 0 0 ${rx + 9} ${eyeY + 2} Z" fill="${ink}"/><path d="M${lx - 11} ${eyeY - 4} L${lx + 11} ${eyeY - 7}" stroke="${ink}" stroke-width="4" stroke-linecap="round"/><path d="M${rx - 11} ${eyeY - 7} L${rx + 11} ${eyeY - 4}" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`;
  } else if (l.eyes === 'brows') {
    eyes = `<ellipse cx="${lx}" cy="${eyeY + 3}" rx="6" ry="8" fill="${ink}"/><ellipse cx="${rx}" cy="${eyeY + 3}" rx="6" ry="8" fill="${ink}"/><path d="M${lx - 10} ${eyeY - 10} L${lx + 9} ${eyeY - 4}" stroke="${ink}" stroke-width="5" stroke-linecap="round"/><path d="M${rx + 10} ${eyeY - 10} L${rx - 9} ${eyeY - 4}" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`;
  } else {
    eyes = `<ellipse cx="${lx}" cy="${eyeY}" rx="6.5" ry="10" fill="${ink}"/><ellipse cx="${rx}" cy="${eyeY}" rx="6.5" ry="10" fill="${ink}"/><circle cx="${lx + 2.2}" cy="${eyeY - 3.5}" r="2.4" fill="#FFFFFF"/><circle cx="${rx + 2.2}" cy="${eyeY - 3.5}" r="2.4" fill="#FFFFFF"/>`;
  }
  let mouth = '';
  if (l.mouth === 'open') {
    mouth = `<path d="M40 60 Q50 78 60 60 Q50 66 40 60 Z" fill="${ink}"/><ellipse cx="50" cy="67" rx="5" ry="3" fill="#FF8FA3"/>`;
  } else if (l.mouth === 'cat') {
    mouth = `<path d="M50 60 Q44 68 37 62 M50 60 Q56 68 63 62" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>`;
  } else if (l.mouth === 'o') {
    mouth = `<ellipse cx="50" cy="63" rx="6" ry="8" fill="${ink}"/>`;
  } else if (l.mouth === 'flat') {
    mouth = `<path d="M42 64 H58" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`;
  } else {
    mouth = `<path d="M39 59 Q50 72 61 59" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/>`;
  }
  const cheeks = l.cheeks
    ? `<ellipse cx="20" cy="58" rx="9" ry="5.5" fill="${cheek}" opacity="0.75"/><ellipse cx="80" cy="58" rx="9" ry="5.5" fill="${cheek}" opacity="0.75"/>` : '';
  return `<g transform="scale(${n(l.w / 100)} ${n(l.h / 100)})">${cheeks}${eyes}${mouth}</g>`;
}

/** 锚点 -> path d（0..100 坐标系）。 */
export function anchorsToD(anchors: PathAnchor[], closed: boolean): string {
  if (!anchors.length) return '';
  const f = (v: number) => Math.round(v * 100) / 100;
  let d = `M${f(anchors[0].x)} ${f(anchors[0].y)}`;
  const count = closed ? anchors.length : anchors.length - 1;
  for (let i = 0; i < count; i++) {
    const a = anchors[i], b = anchors[(i + 1) % anchors.length];
    if (a.hOut || b.hIn) {
      const c1 = a.hOut ? [a.x + a.hOut[0], a.y + a.hOut[1]] : [a.x, a.y];
      const c2 = b.hIn ? [b.x + b.hIn[0], b.y + b.hIn[1]] : [b.x, b.y];
      d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(b.x)} ${f(b.y)}`;
    } else d += ` L${f(b.x)} ${f(b.y)}`;
  }
  return closed ? `${d} Z` : d;
}

/** 多边形组 -> path d；smooth 时用中点二次贝塞尔圆角化。 */
export function polygonsToD(polys: [number, number][][][], smooth = false): string {
  const f = (v: number) => Math.round(v * 100) / 100;
  let d = '';
  for (const poly of polys) for (const ring of poly) {
    if (ring.length < 3) continue;
    if (!smooth) {
      d += `M${ring.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} Z `;
    } else {
      const mid = (a: [number, number], b: [number, number]): [number, number] =>
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const m0 = mid(ring[ring.length - 1], ring[0]);
      d += `M${f(m0[0])} ${f(m0[1])}`;
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], m = mid(p, ring[(i + 1) % ring.length]);
        d += ` Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
      }
      d += ' Z ';
    }
  }
  return d.trim();
}

export function pathLayerD(l: Layer): string {
  if (l.pathPolygons?.length) return polygonsToD(l.pathPolygons, l.pathSmooth);
  if (l.pathAnchors?.length) return anchorsToD(l.pathAnchors, !!l.pathClosed);
  return '';
}

export function polygonPath(w: number, h: number, sides: number): string {
  sides = Math.round(Math.min(64, Math.max(3, Number.isFinite(sides) ? sides : 6)));
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    pts.push(`${i === 0 ? 'M' : 'L'}${n(w / 2 + Math.cos(a) * w / 2)} ${n(h / 2 + Math.sin(a) * h / 2)}`);
  }
  return `${pts.join(' ')} Z`;
}
export function starPath(w: number, h: number, points: number, innerRatio: number): string {
  points = Math.round(Math.min(64, Math.max(3, Number.isFinite(points) ? points : 5)));
  innerRatio = Math.min(0.95, Math.max(0.05, Number.isFinite(innerRatio) ? innerRatio : 0.45));
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.5 : 0.5 * innerRatio;
    pts.push(`${i === 0 ? 'M' : 'L'}${n(w / 2 + Math.cos(a) * w * r * 2 / 2)} ${n(h / 2 + Math.sin(a) * h * r * 2 / 2)}`);
  }
  return `${pts.join(' ')} Z`;
}
export function arcPath(w: number, h: number, sw: number): string {
  const r = Math.max(8, Math.min(w, h) / 2 - sw / 2);
  const cx = w / 2, cy = h / 2;
  return `M${n(cx - r)} ${n(cy)} A${n(r)} ${n(r)} 0 1 1 ${n(cx + r)} ${n(cy)}`;
}
export function roundedRectPath(w: number, h: number, radii: [number, number, number, number]): string {
  const [tl, tr, br, bl] = radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)));
  return `M${n(tl)} 0 H${n(w - tr)} A${n(tr)} ${n(tr)} 0 0 1 ${n(w)} ${n(tr)} V${n(h - br)} `
    + `A${n(br)} ${n(br)} 0 0 1 ${n(w - br)} ${n(h)} H${n(bl)} A${n(bl)} ${n(bl)} 0 0 1 0 ${n(h - bl)} `
    + `V${n(tl)} A${n(tl)} ${n(tl)} 0 0 1 ${n(tl)} 0 Z`;
}

let textPathSeq = 0;
export function serializeLayer(l: Layer, defs: string[], prefix = ''): string {
  if (!l.visible) return '';
  const gid = `${prefix}g-${l.id}`;
  const paint = l.fillNone ? 'none' : l.fillType === 'gradient' ? `url(#${gid})` : safeColor(l.c1);
  const hasFillGradient = !l.fillNone && l.fillType === 'gradient';
  if (hasFillGradient) defs.push(layerGradientDef(gid, l));
  // 渐变描边：填充已是渐变则复用同一 def；否则（纯色/无填充）另建 sg- 渐变 def。
  // arc/line/ring 与描边型 glyph 的主体本身就是 stroke，即使 strokeWidth=0 也要上渐变。
  const strokeIsBody = l.type === 'arc' || l.type === 'line' || l.type === 'ring'
    || (l.type === 'glyph' && !glyphById(l.glyphId ?? 'sparkles').fill);
  let strokePaint = safeColor(l.strokeColor);
  if (l.strokeGradient && (l.strokeWidth > 0 || strokeIsBody)) {
    if (hasFillGradient) strokePaint = `url(#${gid})`;
    else {
      const sgid = `${prefix}sg-${l.id}`;
      defs.push(layerGradientDef(sgid, l));
      strokePaint = `url(#${sgid})`;
    }
  }
  const stroke = l.strokeWidth > 0 ? ` stroke="${strokePaint}" stroke-width="${n(l.strokeWidth)}" stroke-linejoin="round"` : '';
  // 主体即描边的图层（arc/line/ring/描边 glyph）：渐变描边开启时主体走渐变，否则维持填充色
  const bodyStrokePaint = l.strokeGradient ? strokePaint : paint;
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  const transform = `translate(${n(cx)} ${n(cy)}) rotate(${n(l.rotation)}) scale(${l.flipX ? -1 : 1} ${l.flipY ? -1 : 1}) translate(${n(-l.w / 2)} ${n(-l.h / 2)})`;
  let filter = '';
  if (l.shadowBlur > 0 || l.shadowY !== 0) {
    const fid = `${prefix}s-${l.id}`;
    defs.push(`<filter id="${fid}" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="${n(l.shadowY)}" stdDeviation="${n(l.shadowBlur / 2)}" flood-color="${safeColor(l.shadowColor)}" flood-opacity="${n(l.shadowOpacity)}"/></filter>`);
    filter = ` filter="url(#${fid})"`;
  }
  let body = '';
  let clipShape = '';
  switch (l.type) {
    case 'rect': {
      if (l.cornerRadii) {
        const d = roundedRectPath(l.w, l.h, l.cornerRadii);
        body = `<path d="${d}" fill="${paint}"${stroke}/>`;
      } else {
        body = `<rect x="0" y="0" width="${n(l.w)}" height="${n(l.h)}" rx="${n(Math.min(l.radius, l.w / 2, l.h / 2))}" fill="${paint}"${stroke}/>`;
      }
      clipShape = body; break;
    }
    case 'polygon':
      body = `<path d="${polygonPath(l.w, l.h, l.sides ?? 6)}" fill="${paint}"${stroke} stroke-linejoin="round"/>`;
      clipShape = body; break;
    case 'star':
      body = `<path d="${starPath(l.w, l.h, l.sides ?? 5, l.innerRatio ?? 0.45)}" fill="${paint}"${stroke} stroke-linejoin="round"/>`;
      clipShape = body; break;
    case 'arc': {
      const sw = Math.max(6, l.strokeWidth || 36);
      body = `<path d="${arcPath(l.w, l.h, sw)}" fill="none" stroke="${bodyStrokePaint}" stroke-width="${n(sw)}" stroke-linecap="round"/>`;
      break;
    }
    case 'line': {
      const sw = Math.max(4, l.strokeWidth || 24);
      body = `<line x1="0" y1="${n(l.h / 2)}" x2="${n(l.w)}" y2="${n(l.h / 2)}" stroke="${bodyStrokePaint}" stroke-width="${n(sw)}" stroke-linecap="round"/>`;
      break;
    }
    case 'image':
      body = l.imageDataUrl
        ? `<image href="${esc(l.imageDataUrl)}" x="0" y="0" width="${n(l.w)}" height="${n(l.h)}" preserveAspectRatio="xMidYMid slice"/>`
        : `<rect x="0" y="0" width="${n(l.w)}" height="${n(l.h)}" fill="#D4D4D8"/>`;
      clipShape = `<rect x="0" y="0" width="${n(l.w)}" height="${n(l.h)}"/>`;
      break;
    case 'pill':
      body = `<rect x="0" y="0" width="${n(l.w)}" height="${n(l.h)}" rx="${n(l.h / 2)}" fill="${paint}"${stroke}/>`;
      clipShape = body; break;
    case 'circle':
      body = `<ellipse cx="${n(l.w / 2)}" cy="${n(l.h / 2)}" rx="${n(l.w / 2)}" ry="${n(l.h / 2)}" fill="${paint}"${stroke}/>`;
      clipShape = body; break;
    case 'ring': {
      const t = Math.max(1, Math.min(Math.max(1, l.radius), Math.max(1, Math.min(l.w, l.h) - 2)));
      body = `<ellipse cx="${n(l.w / 2)}" cy="${n(l.h / 2)}" rx="${n(l.w / 2 - t / 2)}" ry="${n(l.h / 2 - t / 2)}" fill="none" stroke="${bodyStrokePaint}" stroke-width="${n(t)}"/>`;
      break;
    }
    case 'glyph': {
      const g = glyphById(l.glyphId ?? 'sparkles');
      const sw = Math.max(0.8, Math.min(4.5, (l.strokeWidth || 46) * 24 / Math.max(l.w, 1)));
      const attrs = g.fill
        ? `fill="${paint}"`
        : `fill="none" stroke="${bodyStrokePaint}" stroke-width="${n(sw)}" stroke-linecap="round" stroke-linejoin="round"`;
      body = `<g transform="scale(${n(l.w / 24)} ${n(l.h / 24)})"><path d="${g.d}" ${attrs}/></g>`;
      break;
    }
    case 'text': {
      const fontAttrs = `font-family="${esc(fontFamilyOf(l.fontFamily))}" font-size="${n(l.fontSize ?? 320)}" font-weight="${l.fontWeight ?? 800}" letter-spacing="${n(l.letterSpacing ?? 0)}" fill="${paint}"${stroke}`;
      if (l.textPath && l.textPath !== 'none') {
        // 沿路径排布：多行合并为单行（空格连接），startOffset 50% + middle 居中于弧顶/圆顶
        const tpId = `${prefix}tp-${textPathSeq++}-${l.id}`.replace(/[^A-Za-z0-9_-]/g, '-');
        const d = textPathD(l.w, l.h, l.textPath, l.textPathRadius ?? 50);
        const content = esc((l.text ?? '').replace(/\s*\n\s*/g, ' '));
        body = `<defs><path id="${tpId}" d="${d}"/></defs>`
          + `<text dominant-baseline="central" ${fontAttrs}>`
          + `<textPath href="#${tpId}" startOffset="50%" text-anchor="middle">${content}</textPath></text>`;
        break;
      }
      const align = l.textAlign ?? 'center';
      const tx = align === 'left' ? 0 : align === 'right' ? l.w : l.w / 2;
      const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
      const lines = (l.text ?? '').split('\n');
      const lh = (l.fontSize ?? 320) * (l.lineHeight ?? 1.15);
      const startY = l.h / 2 - ((lines.length - 1) * lh) / 2;
      const tspans = lines.map((line, i) =>
        `<tspan x="${n(tx)}" y="${n(startY + i * lh)}">${esc(line)}</tspan>`).join('');
      body = `<text text-anchor="${anchor}" dominant-baseline="central" ${fontAttrs}>${tspans}</text>`;
      break;
    }
    case 'mascot':
      body = mascotSvg(l); break;
    case 'element': {
      const inner = renderElement(l.elementId ?? 'spark', paint, safeColor(l.strokeColor), safeColor(l.c2));
      const sw = l.strokeWidth > 0 ? ` stroke="${strokePaint}" stroke-width="${n(l.strokeWidth * 100 / Math.max(l.w, 1))}"` : '';
      body = `<g transform="scale(${n(l.w / 100)} ${n(l.h / 100)})"${sw}>${inner}</g>`;
      break;
    }
    case 'path': {
      const d = pathLayerD(l);
      const strokeAttrs = l.strokeWidth > 0
        ? ` stroke="${strokePaint}" stroke-width="${n(l.strokeWidth)}" stroke-linejoin="round" stroke-linecap="round"` : '';
      body = `<path d="${d}" transform="scale(${n(l.w / 100)} ${n(l.h / 100)})" fill="${paint}" fill-rule="evenodd"${strokeAttrs} vector-effect="non-scaling-stroke"/>`;
      clipShape = `<path d="${d}" transform="scale(${n(l.w / 100)} ${n(l.h / 100)})"/>`;
      break;
    }
    case 'svg':
      body = `<g transform="scale(${n(l.w / 1024)} ${n(l.h / 1024)})">${sanitizeSvgInner(l.svgInner)}</g>`; break;
    default: {
      const d = UNIT_PATHS[l.type] ?? UNIT_PATHS.blob!;
      body = `<path d="${d}" transform="scale(${n(l.w / 100)} ${n(l.h / 100)})" fill="${paint}"${stroke} vector-effect="non-scaling-stroke"/>`;
      clipShape = `<path d="${d}" transform="scale(${n(l.w / 100)} ${n(l.h / 100)})"/>`;
    }
  }
  let gloss = '';
  if (l.gloss > 0 && l.type !== 'mascot' && l.type !== 'svg') {
    const cid = `${prefix}c-${l.id}`;
    const clip = clipShape || `<rect x="0" y="0" width="${n(l.w)}" height="${n(l.h)}" rx="${n(Math.min(l.w, l.h) * 0.24)}"/>`;
    defs.push(`<clipPath id="${cid}">${clip}</clipPath>`);
    gloss = `<g clip-path="url(#${cid})"><ellipse cx="${n(l.w * 0.36)}" cy="${n(l.h * 0.1)}" rx="${n(l.w * 0.55)}" ry="${n(l.h * 0.3)}" fill="#FFFFFF" opacity="${n(l.gloss * 0.5)}" transform="rotate(-16 ${n(l.w * 0.36)} ${n(l.h * 0.1)})"/><rect x="0" y="0" width="${n(l.w)}" height="${n(l.h * 0.5)}" fill="#FFFFFF" opacity="${n(l.gloss * 0.14)}"/></g>`;
  }
  let inner = `${body}${gloss}`;
  if (l.stickerWidth > 0) {
    const fid = `${prefix}st-${l.id}`;
    defs.push(`<filter id="${fid}" x="-30%" y="-30%" width="160%" height="160%"><feMorphology in="SourceAlpha" operator="dilate" radius="${n(l.stickerWidth)}" result="dilated"/><feFlood flood-color="${safeColor(l.stickerColor)}" result="flood"/><feComposite in="flood" in2="dilated" operator="in" result="outline"/><feMerge><feMergeNode in="outline"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    inner = `<g filter="url(#${fid})">${inner}</g>`;
  }
  return `<g transform="${transform}" opacity="${n(l.opacity)}"${filter}>${inner}</g>`;
}

let serializeSeq = 0;
export function serializeProject(p: Project, size = 1024): string {
  size = Math.round(Math.min(8192, Math.max(1, Number.isFinite(size) ? size : 1024)));
  const prefix = `u${serializeSeq++}-`;
  const { w, h } = artboardOf(p);
  const defs: string[] = [];
  const bgPaint = p.bg.fillType === 'gradient' ? `url(#${prefix}bg-grad)` : safeColor(p.bg.c1);
  if (!p.bg.transparent && p.bg.fillType === 'gradient') defs.push(gradientDef(`${prefix}bg-grad`, p.bg.c1, p.bg.c2, p.bg.angle));
  const layerDefs: string[] = [];
  const body = p.layers.map((l) => serializeLayer(l, layerDefs, prefix)).join('');
  const r = p.mode === 'icon' ? Math.min(p.bg.radius, 512) : Math.min(p.bg.radius, Math.min(w, h) / 2);
  const bgRect = p.bg.transparent ? '' : `<rect x="0" y="0" width="${w}" height="${h}" fill="${bgPaint}"/>`;
  const outH = Math.round(size * h / w);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${outH}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}${layerDefs.join('')}<clipPath id="${prefix}artboard-clip"><rect x="0" y="0" width="${w}" height="${h}" rx="${n(r)}"/></clipPath></defs><g clip-path="url(#${prefix}artboard-clip)">${bgRect}${body}</g></svg>`;
}

/* ---------------- 概念变体 ---------------- */

export interface Variant { id: string; label: string; project: Project }

/** 从当前图标生成 6 个概念变体：轮换配色 + 效果风格 + 背景（呼应 Concept App Icons 套装）。 */
export function generateVariants(base: Project): Variant[] {
  const combos: { label: string; palette: number; effect: string; bgMode: 'palette' | 'dark' | 'soft' }[] = [
    { label: '原色 · 软 3D', palette: -1, effect: 'soft3d', bgMode: 'soft' },
    { label: '天空蓝 · 玻璃', palette: 1, effect: 'glass', bgMode: 'palette' },
    { label: '深海夜 · 霓虹', palette: 6, effect: 'neon', bgMode: 'dark' },
    { label: '珊瑚橙 · 黏土', palette: 3, effect: 'clay', bgMode: 'soft' },
    { label: '墨黑金 · 拟物', palette: 7, effect: 'skeuo', bgMode: 'dark' },
    { label: '葡萄紫 · 扁平', palette: 4, effect: 'flat', bgMode: 'palette' },
  ];
  return combos.map((c, i) => {
    const p = cloneProject(base);
    const pal = c.palette >= 0 ? palettes[c.palette] : null;
    const eff = effectStyles.find((e) => e.id === c.effect)!;
    if (pal) {
      if (c.bgMode === 'palette') p.bg = { ...p.bg, fillType: 'gradient', c1: pal.c1, c2: pal.c2 };
      else if (c.bgMode === 'dark') p.bg = { ...p.bg, fillType: 'gradient', c1: pal.c2, c2: '#0E0F13' };
      else p.bg = { ...p.bg, fillType: 'gradient', c1: pal.soft, c2: pal.c1 };
    }
    // 主体层 = 面积最大的可见非文字层，换主色；其余层套效果
    const main = [...p.layers].filter((l) => l.visible && l.type !== 'text' && l.type !== 'mascot')
      .sort((a, b) => b.w * b.h - a.w * a.h)[0];
    p.layers = p.layers.map((l) => {
      let next = { ...l, ...eff.apply(l) };
      if (pal && main && l.id === main.id) next = { ...next, fillType: 'gradient', c1: pal.c1, c2: pal.c2 };
      if (pal && l.type === 'text') next = { ...next, fillType: 'solid', c1: c.bgMode === 'palette' ? pal.ink : pal.c2 };
      return next;
    });
    return { id: `v${i}`, label: c.label, project: p };
  });
}

/* ---------------- ICO 打包（多尺寸 PNG 内嵌） ---------------- */

export function buildIco(images: { size: number; png: Uint8Array }[]): Uint8Array {
  images = [...new Map(images.filter((i) => Number.isInteger(i.size) && i.size >= 1 && i.size <= 256 && i.png.length)
    .map((i) => [i.size, i])).values()];
  if (!images.length) throw new Error('ICO 至少需要一张 1–256px PNG');
  const count = images.length;
  const headerSize = 6 + count * 16;
  const total = headerSize + images.reduce((s, i) => s + i.png.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true); // type: icon
  dv.setUint16(4, count, true);
  let offset = headerSize;
  images.forEach((img, i) => {
    const e = 6 + i * 16;
    out[e] = img.size >= 256 ? 0 : img.size;
    out[e + 1] = img.size >= 256 ? 0 : img.size;
    out[e + 2] = 0; out[e + 3] = 0;
    dv.setUint16(e + 4, 1, true); // planes
    dv.setUint16(e + 6, 32, true); // bpp
    dv.setUint32(e + 8, img.png.length, true);
    dv.setUint32(e + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

/** 简单 stored（无压缩）ZIP 写入器，用于 Tauri 图标集导出。 */
export function buildZip(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();
  const crc32 = (data: Uint8Array) => {
    let c = 0xffffffff;
    for (const b of data) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x800, true); // UTF-8 filename flag
    local.setUint16(8, 0, true); // stored
    const now = new Date();
    local.setUint16(10, (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2), true);
    local.setUint16(12, ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), true);
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true);
    local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, f.data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x800, true);
    cen.setUint16(12, local.getUint16(10, true), true);
    cen.setUint16(14, local.getUint16(12, true), true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, f.data.length, true);
    cen.setUint32(24, f.data.length, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const centralSize = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, c) => s + c.length, 0));
  let pos = 0;
  for (const c of all) { out.set(c, pos); pos += c.length; }
  return out;
}

/* ---------------- 外观变体 Default/Dark/Clear/Tinted ---------------- */
export type Appearance = 'default' | 'dark' | 'clear' | 'tinted';

export function hexLuminance(hex: string): number {
  const normalized = normalizeHex(hex, '');
  if (!normalized) return 0.5;
  const v = parseInt(normalized.slice(1), 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [hexLuminance(a), hexLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** 核心形状不变，只变换外观（呼应 iOS Default/Dark/Clear/Tinted）。 */
export function transformAppearance(base: Project, mode: Appearance, tint = '#3B82F6'): Project {
  const p = cloneProject(base);
  if (mode === 'default') return p;
  if (mode === 'dark') {
    p.bg = { ...p.bg, transparent: false, fillType: 'gradient', c1: '#23242C', c2: '#101116' };
    p.layers = p.layers.map((l) => {
      const next = { ...l };
      if (hexLuminance(l.c1) < 0.06 && l.type !== 'mascot') next.c1 = '#F4F4F5';
      if (hexLuminance(l.c2) < 0.06 && l.fillType === 'gradient') next.c2 = '#D4D4D8';
      if (hexLuminance(l.strokeColor) < 0.06 && l.type === 'mascot') next.strokeColor = '#F4F4F5';
      return next;
    });
  } else if (mode === 'clear') {
    // Clear 为系统级玻璃外观：底板透明、前景半透+rim light；Default 底不能是半透玻璃
    p.bg = { ...p.bg, transparent: true };
    p.layers = p.layers.map((l) => ({
      ...l, opacity: Math.min(l.opacity, 0.82), gloss: Math.max(l.gloss, 0.55),
      strokeColor: '#FFFFFF', strokeWidth: Math.max(l.strokeWidth, 4),
    }));
  } else if (mode === 'tinted') {
    p.bg = { ...p.bg, transparent: false, fillType: 'solid', c1: '#101116', c2: '#101116' };
    p.layers = p.layers.map((l) => ({ ...l, fillType: 'solid' as const, c1: tint, c2: tint, strokeColor: tint }));
  }
  return p;
}

/* ---------------- 平台导出预设 ---------------- */
/** iOS 满幅母版：1024 方形不透明、不烘焙圆角。 */
export function iosFullBleed(base: Project): Project {
  const p = cloneProject(base);
  p.mode = 'icon';
  p.bg = { ...p.bg, transparent: false, radius: 0 };
  return p;
}

/** macOS 内收 Squircle：透明底 + 内收圆角板 + 轻影，内容等比内缩。 */
export function macosInset(base: Project): Project {
  const p = cloneProject(base);
  const inset = 100, scale = (1024 - inset * 2) / 1024;
  const plate = makeLayer('rect', {
    name: 'macOS Squircle 板', x: inset, y: inset, w: 1024 - inset * 2, h: 1024 - inset * 2,
    radius: 185, fillType: p.bg.fillType, c1: p.bg.c1, c2: p.bg.c2, angle: p.bg.angle,
    shadowBlur: 36, shadowY: 18, shadowOpacity: 0.28, gloss: 0.22,
  });
  p.mode = 'icon';
  p.bg = { ...p.bg, transparent: true, radius: 0 };
  p.layers = [plate, ...p.layers.map((l) => ({
    ...l, x: inset + l.x * scale, y: inset + l.y * scale, w: l.w * scale, h: l.h * scale,
    fontSize: l.fontSize ? l.fontSize * scale : l.fontSize,
  }))];
  return p;
}

/** Android Adaptive 前景：透明底，内容缩进 66dp 安全区（108 画布）。 */
export function androidForeground(base: Project): Project {
  const p = cloneProject(base);
  const scale = 66 / 108, off = (1024 - 1024 * scale) / 2;
  p.mode = 'icon';
  p.bg = { ...p.bg, transparent: true, radius: 0 };
  p.layers = p.layers.map((l) => ({
    ...l, x: off + l.x * scale, y: off + l.y * scale, w: l.w * scale, h: l.h * scale,
    fontSize: l.fontSize ? l.fontSize * scale : l.fontSize,
  }));
  return p;
}

export function androidBackground(base: Project): Project {
  const p = cloneProject(base);
  p.mode = 'icon';
  p.bg = { ...p.bg, transparent: false, radius: 0 };
  p.layers = [];
  return p;
}
