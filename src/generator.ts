/**
 * 本地自动生成（无 API Key、离线可用）：品牌名 + 行业 + 风格 + 主色
 * → ≥12 个可编辑 Logo 候选。种子 RNG，换一批 = 新种子，同种子可复现。
 */
import {
  effectStyles, makeLayer, type ArtboardMode, type Bg, type Layer, type Project,
} from './model.ts';

export interface GenInput {
  name: string;
  industry: string;
  /** 核心概念：连接/流动/安全/速度/生长/极简/温暖/专业 */
  concepts?: string[];
  styles: string[];
  primary: string;
  mode: ArtboardMode;
  seed: number;
}

export interface Concept {
  id: string; // option-01 …
  label: string;
  /** 设计理念（模式名 + 为何契合概念/行业） */
  rationale: string;
  pattern: string;
  project: Project;
}

export const CORE_CONCEPTS = ['连接', '流动', '安全', '速度', '生长', '极简', '温暖', '专业'];
/** 核心概念 → 设计模式族（符号候选） */
export const CONCEPT_PATTERNS: Record<string, { pattern: string; symbols: string[]; why: string }> = {
  '连接': { pattern: '节点网络', symbols: ['e:nodes', 'e:interlock', 'e:orbit'], why: '节点与连线直接表达连接关系' },
  '流动': { pattern: '线条系统', symbols: ['e:wave-lines', 'e:ocean-wave', 'e:swirl'], why: '平行流动线传达持续与顺畅' },
  '安全': { pattern: '几何核心', symbols: ['e:shield', 'e:hexagon', 'g:shield'], why: '盾形/六边形是可信与防护的通用语言' },
  '速度': { pattern: '负空间', symbols: ['e:lightning', 'e:arrow-up-right', 'g:bolt'], why: '斜势与闪电制造前进张力' },
  '生长': { pattern: '有机团块', symbols: ['e:sprout', 'e:leaf', 'e:blob'], why: '新芽与有机轮廓表达生长' },
  '极简': { pattern: '负空间', symbols: ['e:neg-space', 'e:concentric', 'e:arc'], why: '只留一个几何关系，留白即信息' },
  '温暖': { pattern: '胶囊支架', symbols: ['e:heart', 'e:sun', 'e:flower'], why: '圆润胶囊与暖色降低距离感' },
  '专业': { pattern: '字母抽象', symbols: ['e:aperture', 'e:quartered', 'e:bars'], why: '精准比例与结构感建立专业信任' },
};

export const INDUSTRY_CHIPS = ['科技', '餐饮', '教育', '金融', '音乐', '旅行', '摄影', '电商', '健康', '游戏', '美妆', '自然'];
export const STYLE_CHIPS = ['吉祥物', '极简', '几何', '渐变', '拟物', '玻璃', '徽章', '字标', '字母'];

/** 行业关键词 → 符号（glyph/element）映射，中英文。 */
const KEYWORD_SYMBOLS: [string[], string[]][] = [
  [['科技', 'ai', '智能', '软件', 'tech', 'code', '代码', '数据'], ['g:sparkles', 'e:orbit', 'g:code', 'e:nodes', 'e:aperture']],
  [['餐饮', '美食', '咖啡', '茶', 'food', 'coffee', '餐厅', '面', '烘焙'], ['g:coffee', 'e:flame', 'g:heart', 'e:flower']],
  [['教育', '学习', '学校', 'education', 'book', '阅读', '语言', '词'], ['g:book', 'g:translate', 'g:bulb', 'e:sprout']],
  [['金融', '记账', '理财', '银行', 'finance', 'money', '支付', '钱包'], ['g:wallet', 'g:chart', 'e:bars', 'g:shield']],
  [['音乐', 'music', '音频', '歌曲', '播客', 'podcast'], ['g:music', 'g:headphones', 'g:mic', 'e:wave-lines']],
  [['旅行', '旅游', 'travel', '出行', '地图', '酒店'], ['g:plane', 'g:pin', 'g:compass', 'e:mountain']],
  [['摄影', '相机', 'photo', 'camera', '图片', '视频', '影视'], ['g:camera', 'e:aperture', 'g:film', 'g:image']],
  [['电商', '购物', 'shop', '商城', '零售', 'store'], ['g:cart', 'g:tag', 'g:gift', 'g:bag' as string]],
  [['健康', '医疗', '运动', '健身', 'health', 'sport'], ['g:heart', 'e:flame', 'g:bolt', 'e:leaf']],
  [['游戏', 'game', '电竞', 'play'], ['g:gamepad', 'e:lightning', 'g:play', 'e:star5']],
  [['美妆', '美容', 'beauty', '护肤', '香水'], ['e:flower', 'e:drop', 'g:sparkles', 'e:leaf']],
  [['自然', '环保', 'nature', '植物', '农业', '宠物'], ['e:leaf', 'e:sprout', 'g:paw', 'e:sun']],
  [['聊天', '社交', '通讯', 'chat', 'message'], ['g:chat', 'g:phone', 'e:heart']],
  [['宝宝', '亲子', '儿童', 'baby', 'kid'], ['g:baby', 'e:moon-stars', 'e:flower']],
];
const FALLBACK_SYMBOLS = ['e:spark', 'e:orbit', 'e:blob', 'g:sparkles', 'e:concentric', 'e:neg-space', 'e:interlock'];

export function symbolsForIndustry(industry: string): string[] {
  const t = industry.toLowerCase();
  for (const [words, syms] of KEYWORD_SYMBOLS) {
    if (words.some((w) => t.includes(w))) return syms.filter((s) => s !== 'g:bag');
  }
  return FALLBACK_SYMBOLS;
}

/* 种子 RNG */
export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 颜色和谐：主色 → 深/浅/互补/类比 */
function hexToHsl(hex: string): [number, number, number] {
  let digits = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3,4}$/.test(digits)) digits = digits.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6,8}$/.test(digits)) return [210, 70, 50];
  const v = parseInt(digits.slice(0, 6), 16);
  const r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s * 100, l * 100];
}
function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}
export interface Harmony { primary: string; deep: string; light: string; soft: string; accent: string; ink: string }
export function harmonize(primary: string, hueShift = 0): Harmony {
  const [h, s, l] = hexToHsl(primary);
  const sat = s < 8 ? s : Math.max(38, Math.min(88, s)); // 灰色保持灰，不强行上色
  return {
    primary: hslToHex(h + hueShift, sat, Math.max(38, Math.min(60, l))),
    deep: hslToHex(h + hueShift, sat, 24),
    light: hslToHex(h + hueShift, sat, 72),
    soft: hslToHex(h + hueShift, Math.min(sat, 55), 92),
    accent: hslToHex(h + hueShift + 150, Math.max(55, sat), 55),
    ink: hslToHex(h + hueShift, Math.min(sat, 30), 13),
  };
}

export function initialOf(name: string): string {
  const t = name.trim();
  if (!t) return 'A';
  const latin = t.match(/[A-Za-z]/);
  if (latin && t.charCodeAt(0) < 128) return latin[0].toUpperCase();
  return [...t][0] ?? 'A';
}

const L = (type: Layer['type'], name: string, x: number, y: number, w: number, h: number, patch: Partial<Layer> = {}) =>
  makeLayer(type, { name, x, y, w, h, ...patch });

interface LayoutCtx {
  name: string; initial: string; symbol: string; pal: Harmony;
  font: string; effect: string; mode: ArtboardMode;
}

function symbolLayer(sym: string, x: number, y: number, size: number, color: string, color2: string, strokeWidth = 40): Layer {
  const [kind, id] = sym.split(':');
  if (kind === 'g') {
    return L('glyph', '符号', x, y, size, size, { glyphId: id, fillType: 'solid', c1: color, c2: color2, strokeWidth });
  }
  return L('element', '标记', x, y, size, size, { elementId: id, fillType: 'solid', c1: color, c2: color2, strokeColor: color });
}

/** 按画板模式给出标记盒与字标盒（保证对齐与安全留白）。 */
function boxes(mode: ArtboardMode) {
  switch (mode) {
    case 'horizontal':
      return { mark: { x: 90, y: 90, s: 420 }, text: { x: 580, y: 180, w: 900, size: 200, align: 'left' as const }, sub: { x: 590, y: 420, w: 800, size: 60 } };
    case 'vertical':
      return { mark: { x: 292, y: 150, s: 440 }, text: { x: 112, y: 660, w: 800, size: 170, align: 'center' as const }, sub: { x: 212, y: 880, w: 600, size: 58 } };
    case 'logo':
      return { mark: { x: 282, y: 150, s: 460 }, text: { x: 112, y: 680, w: 800, size: 150, align: 'center' as const }, sub: { x: 212, y: 860, w: 600, size: 54 } };
    default: // icon
      return { mark: { x: 232, y: 190, s: 560 }, text: { x: 162, y: 790, w: 700, size: 110, align: 'center' as const }, sub: { x: 262, y: 910, w: 500, size: 44 } };
  }
}

function wordmark(ctx: LayoutCtx, color: string, sizeScale = 1, spacing = 0): Layer {
  const b = boxes(ctx.mode);
  const size = Math.round(b.text.size * sizeScale);
  // 横版左对齐：文字图层本身居中渲染，用盒宽贴合估算左对齐位置
  const estW = Math.min(b.text.w, Math.max(size * 1.2, ctx.name.length * size * 0.72));
  const x = b.text.align === 'left' ? b.text.x - (b.text.w - estW) / 2 + (estW - b.text.w) / 2 + (b.text.w - estW) / 2 : b.text.x;
  return L('text', '品牌名', ctx.mode === 'horizontal' ? b.text.x - (b.text.w - estW) / 2 : x, b.text.y, b.text.w, size * 1.5, {
    text: ctx.name, fontSize: size, fillType: 'solid', c1: color, fontFamily: ctx.font, letterSpacing: spacing,
  });
}

type LayoutFn = (ctx: LayoutCtx) => { bg: Bg; layers: Layer[] };
const transparentBg: Bg = { transparent: true, fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 135, radius: 0 };
const iconBg = (c1: string, c2: string): Bg => ({ fillType: 'gradient', c1, c2, angle: 135, radius: 228 });

const LAYOUTS: { id: string; label: string; styleTag: string; fn: LayoutFn }[] = [
  {
    id: 'plate-symbol', label: '底板 + 符号', styleTag: '几何',
    fn: (c) => {
      const b = boxes(c.mode);
      const plate = L('rect', '底板', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        c1: c.pal.light, c2: c.pal.primary, radius: b.mark.s * 0.27,
        shadowBlur: 36, shadowY: 20, shadowOpacity: 0.26, gloss: 0.4,
      });
      const s = b.mark.s * 0.58;
      return {
        bg: c.mode === 'icon' ? iconBg('#FBF8F1', c.pal.soft) : transparentBg,
        layers: [plate, symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + (b.mark.s - s) / 2, s, '#FFFFFF', c.pal.soft), wordmark(c, c.pal.ink)],
      };
    },
  },
  {
    id: 'bare-symbol', label: '裸符号 + 字标', styleTag: '极简',
    fn: (c) => {
      const b = boxes(c.mode);
      return {
        bg: c.mode === 'icon' ? iconBg('#FFFFFF', c.pal.soft) : transparentBg,
        layers: [symbolLayer(c.symbol, b.mark.x, b.mark.y, b.mark.s, c.pal.primary, c.pal.accent, 34), wordmark(c, c.pal.ink, 0.95, 2)],
      };
    },
  },
  {
    id: 'lettermark', label: '字母标', styleTag: '字母',
    fn: (c) => {
      const b = boxes(c.mode);
      const plate = L('rect', '字母底板', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        c1: c.pal.deep, c2: c.pal.ink, radius: b.mark.s * 0.27, shadowBlur: 34, shadowY: 18, shadowOpacity: 0.3, gloss: 0.3,
      });
      const letter = L('text', '首字母', b.mark.x, b.mark.y + b.mark.s * 0.1, b.mark.s, b.mark.s * 0.8, {
        text: c.initial, fontSize: b.mark.s * 0.62, fillType: 'solid', c1: '#FFFFFF', fontFamily: c.font,
      });
      const badge = symbolLayer(c.symbol, b.mark.x + b.mark.s * 0.68, b.mark.y + b.mark.s * 0.68, b.mark.s * 0.3, c.pal.accent, c.pal.light, 44);
      return { bg: c.mode === 'icon' ? iconBg('#FBF8F1', c.pal.soft) : transparentBg, layers: [plate, letter, badge, wordmark(c, c.pal.ink)] };
    },
  },
  {
    id: 'mascot-blob', label: '吉祥物团块', styleTag: '吉祥物',
    fn: (c) => {
      const b = boxes(c.mode);
      const blob = L('blob', '吉祥物身', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        c1: c.pal.light, c2: c.pal.primary, angle: 120, shadowBlur: 36, shadowY: 20, shadowOpacity: 0.26, gloss: 0.45,
      });
      const face = L('mascot', '吉祥物脸', b.mark.x + b.mark.s * 0.2, b.mark.y + b.mark.s * 0.3, b.mark.s * 0.6, b.mark.s * 0.5, {
        strokeColor: '#FFFFFF', c1: c.pal.accent, eyes: 'happy', mouth: 'open',
      });
      return { bg: c.mode === 'icon' ? iconBg('#FFF9F0', c.pal.soft) : transparentBg, layers: [blob, face, wordmark(c, c.pal.ink, 1, 0)] };
    },
  },
  {
    id: 'badge', label: '徽章环', styleTag: '徽章',
    fn: (c) => {
      const b = boxes(c.mode);
      const ring = L('element', '徽章环', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        elementId: 'double-ring', fillType: 'solid', c1: c.pal.deep, c2: c.pal.primary, strokeColor: c.pal.deep,
      });
      const s = b.mark.s * 0.52;
      return {
        bg: c.mode === 'icon' ? iconBg('#FBF8F1', '#F1E9D8') : transparentBg,
        layers: [ring, symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + (b.mark.s - s) / 2, s, c.pal.primary, c.pal.accent), wordmark(c, c.pal.deep, 0.9, 6)],
      };
    },
  },
  {
    id: 'gradient-orb', label: '渐变玻璃球', styleTag: '玻璃',
    fn: (c) => {
      const b = boxes(c.mode);
      const orb = L('circle', '玻璃球', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        c1: c.pal.light, c2: c.pal.accent, angle: 130, gloss: 0.72,
        shadowBlur: 42, shadowY: 24, shadowOpacity: 0.22, strokeColor: '#FFFFFF', strokeWidth: 5,
      });
      const s = b.mark.s * 0.5;
      return {
        bg: c.mode === 'icon' ? iconBg('#F7F5F0', c.pal.soft) : transparentBg,
        layers: [orb, symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + (b.mark.s - s) / 2, s, '#FFFFFF', c.pal.soft), wordmark(c, c.pal.ink)],
      };
    },
  },
  {
    id: 'wordmark-only', label: '纯字标', styleTag: '字标',
    fn: (c) => {
      const b = boxes(c.mode);
      const wm = wordmark(c, c.pal.ink, c.mode === 'icon' ? 1.5 : 1.35, -2);
      if (c.mode !== 'horizontal') { wm.y = 400; }
      const dot = L('circle', '强调点', b.text.x + b.text.w * 0.78, (c.mode === 'horizontal' ? b.text.y + 150 : 560), 64, 64, {
        c1: c.pal.primary, c2: c.pal.accent, gloss: 0.4,
      });
      const sym = symbolLayer(c.symbol, b.mark.x + b.mark.s * 0.32, c.mode === 'horizontal' ? b.mark.y : 170, b.mark.s * 0.36, c.pal.primary, c.pal.accent);
      return { bg: c.mode === 'icon' ? iconBg('#FFFFFF', c.pal.soft) : transparentBg, layers: [sym, wm, dot] };
    },
  },
  {
    id: 'hex-shield', label: '六边盾形', styleTag: '几何',
    fn: (c) => {
      const b = boxes(c.mode);
      const hex = L('element', '六边形', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        elementId: 'hexagon', c1: c.pal.primary, c2: c.pal.deep, strokeColor: c.pal.deep,
        shadowBlur: 34, shadowY: 18, shadowOpacity: 0.28, gloss: 0.35,
      });
      const s = b.mark.s * 0.5;
      return {
        bg: c.mode === 'icon' ? iconBg('#F8FAFC', c.pal.soft) : transparentBg,
        layers: [hex, symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + (b.mark.s - s) / 2, s, '#FFFFFF', c.pal.soft), wordmark(c, c.pal.ink)],
      };
    },
  },
  {
    id: 'dark-neon', label: '深底辉光', styleTag: '渐变',
    fn: (c) => {
      const b = boxes(c.mode);
      const s = b.mark.s * 0.78;
      const sym = symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + (b.mark.s - s) / 2, s, c.pal.light, c.pal.accent, 36);
      sym.shadowBlur = 52; sym.shadowY = 0; sym.shadowOpacity = 0.8; sym.shadowColor = c.pal.primary;
      return {
        bg: iconBg(c.pal.ink, '#0C0D12'),
        layers: [sym, wordmark(c, '#FFFFFF')],
      };
    },
  },
  {
    id: 'split-circle', label: '对半圆几何', styleTag: '几何',
    fn: (c) => {
      const b = boxes(c.mode);
      const split = L('element', '对半圆', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        elementId: 'split-circle', fillType: 'solid', c1: c.pal.primary, c2: c.pal.accent, strokeColor: c.pal.ink,
        shadowBlur: 32, shadowY: 18, shadowOpacity: 0.24, gloss: 0.3,
      });
      const letter = L('text', '首字母', b.mark.x, b.mark.y + b.mark.s * 0.18, b.mark.s, b.mark.s * 0.64, {
        text: c.initial, fontSize: b.mark.s * 0.5, fillType: 'solid', c1: '#FFFFFF', fontFamily: c.font,
      });
      return { bg: c.mode === 'icon' ? iconBg('#FFFFFF', c.pal.soft) : transparentBg, layers: [split, letter, wordmark(c, c.pal.ink)] };
    },
  },
  {
    id: 'skeuo-plate', label: '拟物底板', styleTag: '拟物',
    fn: (c) => {
      const b = boxes(c.mode);
      const plate = L('rect', '拟物板', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        c1: '#F4F1EA', c2: '#D8D2C4', radius: b.mark.s * 0.24, gloss: 0.55,
        shadowBlur: 30, shadowY: 20, shadowOpacity: 0.35, strokeColor: '#00000033', strokeWidth: 4,
      });
      const s = b.mark.s * 0.6;
      return {
        bg: c.mode === 'icon' ? iconBg('#EDEAE3', '#DCD6C8') : transparentBg,
        layers: [plate, symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + (b.mark.s - s) / 2, s, c.pal.deep, c.pal.primary), wordmark(c, c.pal.ink)],
      };
    },
  },
  {
    id: 'arc-mark', label: '弧线标记', styleTag: '极简',
    fn: (c) => {
      const b = boxes(c.mode);
      const arc = L('element', '弧线', b.mark.x, b.mark.y + b.mark.s * 0.08, b.mark.s, b.mark.s * 0.8, {
        elementId: 'arc', fillType: 'solid', c1: c.pal.primary, c2: c.pal.accent, strokeColor: c.pal.primary,
      });
      const s = b.mark.s * 0.44;
      return {
        bg: c.mode === 'icon' ? iconBg('#FFFFFF', c.pal.soft) : transparentBg,
        layers: [arc, symbolLayer(c.symbol, b.mark.x + (b.mark.s - s) / 2, b.mark.y + b.mark.s * 0.3, s, c.pal.deep, c.pal.accent), wordmark(c, c.pal.ink, 0.95, 8)],
      };
    },
  },
  {
    id: 'spark-ai', label: '星芒标记', styleTag: '渐变',
    fn: (c) => {
      const b = boxes(c.mode);
      const spark = L('spark', '星芒', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        c1: c.pal.light, c2: c.pal.accent, angle: 120, gloss: 0.5,
        shadowBlur: 44, shadowY: 16, shadowOpacity: 0.35, shadowColor: c.pal.primary,
      });
      const face = L('mascot', '星芒脸', b.mark.x + b.mark.s * 0.3, b.mark.y + b.mark.s * 0.36, b.mark.s * 0.4, b.mark.s * 0.34, {
        strokeColor: '#FFFFFF', c1: c.pal.soft, eyes: 'star', mouth: 'smile', cheeks: false,
      });
      return { bg: c.mode === 'icon' ? iconBg(c.pal.ink, '#101116') : transparentBg, layers: [spark, face, wordmark(c, c.mode === 'icon' ? '#FFFFFF' : c.pal.ink)] };
    },
  },
  {
    id: 'pattern-badge', label: '图案徽章', styleTag: '徽章',
    fn: (c) => {
      const b = boxes(c.mode);
      const badge = L('element', '齿边徽章', b.mark.x, b.mark.y, b.mark.s, b.mark.s, {
        elementId: 'scallop-badge', c1: c.pal.primary, c2: c.pal.deep, strokeColor: c.pal.deep,
        shadowBlur: 32, shadowY: 18, shadowOpacity: 0.26, gloss: 0.35,
      });
      const letter = L('text', '首字母', b.mark.x, b.mark.y + b.mark.s * 0.2, b.mark.s, b.mark.s * 0.6, {
        text: c.initial, fontSize: b.mark.s * 0.46, fillType: 'solid', c1: '#FFFFFF', fontFamily: 'serif',
      });
      return { bg: c.mode === 'icon' ? iconBg('#FBF8F1', c.pal.soft) : transparentBg, layers: [badge, letter, wordmark(c, c.pal.deep, 0.92, 4)] };
    },
  },
];

const FONTS = ['rounded', 'grotesk', 'serif', 'mono'];

/** 生成 ≥12 个候选；同 seed+输入可复现（图层 id 也确定性）。 */
export function generateConcepts(input: GenInput, count = 12): Concept[] {
  const name = input.name.trim() || 'Brand';
  const seedBase = hashSeed(`${name}|${input.industry}|${input.primary}|${input.mode}|${input.seed}`);
  const rng = mulberry32(seedBase);
  const conceptSyms = (input.concepts ?? []).flatMap((c) => CONCEPT_PATTERNS[c]?.symbols ?? []);
  const symbols = [...conceptSyms, ...symbolsForIndustry(`${input.industry} ${name}`)];
  // 风格偏好优先排序布局，其余补齐
  const preferred = LAYOUTS.filter((l) => input.styles.includes(l.styleTag));
  const rest = LAYOUTS.filter((l) => !input.styles.includes(l.styleTag));
  const shuffled = [...preferred, ...rest]
    .map((l) => ({ l, k: rng() + (input.styles.includes(l.styleTag) ? -0.6 : 0) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.l);
  const hueShifts = [0, 24, -24, 150, 40, -40, 180, 12, -12, 90, -90, 60, -60, 200];
  const out: Concept[] = [];
  for (let i = 0; i < count; i++) {
    const layout = shuffled[i % shuffled.length];
    const symbol = symbols[Math.floor(rng() * symbols.length)];
    const pal = harmonize(input.primary, hueShifts[i % hueShifts.length] + Math.floor(rng() * 10 - 5));
    const font = FONTS[Math.floor(rng() * FONTS.length)];
    const ctx: LayoutCtx = { name, initial: initialOf(name), symbol, pal, font, effect: '', mode: input.mode };
    const { bg, layers } = layout.fn(ctx);
    // 风格偏好微调效果
    if (input.styles.includes('玻璃')) layers.forEach((l) => { if (l.type !== 'text' && l.type !== 'mascot') l.gloss = Math.max(l.gloss, 0.55); });
    if (input.styles.includes('极简')) layers.forEach((l) => { l.shadowBlur = 0; l.gloss = Math.min(l.gloss, 0.12); });
    layers.forEach((l, j) => { l.id = `c${input.seed}-${i}-${j}`; });
    const conceptName = (input.concepts ?? [])[i % Math.max(1, (input.concepts ?? []).length)];
    const patternInfo = conceptName ? CONCEPT_PATTERNS[conceptName] : undefined;
    out.push({
      id: `option-${String(i + 1).padStart(2, '0')}`,
      label: `${layout.label} · ${symbol.split(':')[1]}`,
      pattern: patternInfo?.pattern ?? layout.label,
      rationale: patternInfo
        ? `${patternInfo.pattern}：${patternInfo.why}，与「${conceptName}」概念及${input.industry || '品牌'}定位呼应；1–2 个核心元素，留白充足。`
        : `${layout.label}：单一焦点符号 + 字标，克制配色，小尺寸可读。`,
      project: { version: 2, name, mode: input.mode, bg, layers },
    });
  }
  return out;
}

export const effectIds = effectStyles.map((e) => e.id);

/** AI 提示词生成（离线）：给外部图像模型的结构化英文提示词，分阶段流水线。 */
export function buildImagePrompt(input: {
  brand: string; func: string; style: string; platform: 'ios' | 'macos' | 'android' | 'web';
  primary?: string;
}): string {
  const platformSpec = {
    ios: 'iOS app icon master: 1024x1024, full-bleed square, opaque background, do NOT bake rounded corners (the system applies the squircle mask)',
    macos: 'macOS app icon: complete squircle inset with transparent margin around it, subtle drop shadow',
    android: 'Android adaptive icon: foreground subject inside the 66dp safe zone of a 108dp canvas, separate flat background layer, no baked mask shape',
    web: 'web favicon / PWA icon: square, opaque, must stay legible at 32px and 16px',
  }[input.platform];
  return [
    `Design ONE app icon for "${input.brand}" — ${input.func}.`,
    '',
    '[Stage 1 · Subject understanding]',
    `Single strong metaphor only: turn the core function object into the character/subject itself (object-as-character if style allows). Understand the object's real structure first; no random props stuck on.`,
    '',
    '[Stage 2 · Composition]',
    'One centered subject occupying 60-80% of the canvas, generous padding, strong silhouette, readable at 32px. Optional bleed-crop: oversized subject cropped by the bottom/right edge, slight tilt, white die-cut sticker outline around the silhouette.',
    '',
    '[Stage 3 · Material & light]',
    `Style: ${input.style}. Soft clay / soft-neumorphic material, real non-metal surfaces, gentle top-left rim light, soft shadow, restrained palette${input.primary ? ` built around ${input.primary}` : ''} with a pastel tint background and one saturated character color. Minimal face if character: pill/dot eyes + tiny mouth.`,
    '',
    '[Stage 4 · Platform spec]',
    platformSpec + '.',
    '',
    '[Negative constraints]',
    'No text, no letters, no numbers, no watermark, no trademark, no copied brand icon or composition, no photo, no busy background, no broken edges, no wrongly-applied rounded shell.',
  ].join('\n');
}

/** 换一个：只重生成某个候选槽位（新种子偏移，模式不同）。 */
export function replaceConcept(input: GenInput, index: number, salt: number): Concept {
  const slot = ((Math.round(index) % 12) + 12) % 12;
  const batch = generateConcepts({ ...input, seed: input.seed + salt * 7919 }, 12);
  const picked = batch[slot % batch.length];
  return { ...picked, id: `option-${String(slot + 1).padStart(2, '0')}` };
}

/** 组合：把 B 的配色应用到 A（保留 A 的符号与布局）。 */
export function combineConcepts(a: Concept, b: Concept): Concept {
  const project = JSON.parse(JSON.stringify(a.project)) as Project;
  const bColors = b.project.layers.filter((l) => l.type !== 'text').map((l) => [l.c1, l.c2] as const);
  project.bg = { ...b.project.bg };
  let k = 0;
  project.layers = project.layers.map((l) => {
    if (l.type === 'text' || l.type === 'mascot') return l;
    const [c1, c2] = bColors[k++ % Math.max(1, bColors.length)] ?? [l.c1, l.c2];
    return { ...l, c1, c2 };
  });
  return { ...a, label: `${a.label} × ${b.id} 配色`, rationale: `${a.rationale}（已组合 ${b.id} 的配色）`, project };
}
