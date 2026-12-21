/**
 * Logo 设计必备功能纯逻辑（v0.3.2）：颜色换算/色板导出/取色提取、
 * SVG 导入解析、变体生成、矢量 PDF、品牌规范 HTML、线框视图。
 * 诚实边界：CMYK 为屏幕近似换算（非 ICC 色彩管理）；Pantone 为专有数据，
 * 本应用不提供近似色号冒充；EPS 不导出（用 SVG/PDF 代替）。
 */
import {
  artboardOf, cloneProject, makeLayer, normalizeHex, serializeProject, uid,
  type Layer, type Project, type Swatch,
} from './model.ts';
import { layerOutline, OutlineError } from './geometry.ts';
import { constructionViewSvg, defaultSheet, guidesSvg, monoProject, PAPER } from './construction.ts';

/* ---------------- 颜色换算 ---------------- */
export interface Rgb { r: number; g: number; b: number }
export const hexToRgb = (hex: string): Rgb => {
  const v = parseInt(normalizeHex(hex).slice(1), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
};
export const rgbToHex = ({ r, g, b }: Rgb): string =>
  `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, Number.isFinite(c) ? c : 0))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
/** CMYK 近似换算（无 ICC profile，印刷前需打样校色）。 */
export function rgbToCmyk({ r, g, b }: Rgb): { c: number; m: number; y: number; k: number } {
  const clamp255 = (v: number) => Math.min(255, Math.max(0, Number.isFinite(v) ? v : 0));
  const [rr, gg, bb] = [clamp255(r) / 255, clamp255(g) / 255, clamp255(b) / 255];
  const k = 1 - Math.max(rr, gg, bb);
  if (k >= 0.999) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: Math.round(((1 - rr - k) / (1 - k)) * 100),
    m: Math.round(((1 - gg - k) / (1 - k)) * 100),
    y: Math.round(((1 - bb - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  };
}
export const colorReadout = (hex: string): string => {
  const rgb = hexToRgb(hex);
  const cmyk = rgbToCmyk(rgb);
  return `${normalizeHex(hex)} · RGB ${rgb.r} ${rgb.g} ${rgb.b} · CMYK ${cmyk.c} ${cmyk.m} ${cmyk.y} ${cmyk.k}（近似）`;
};

/** 从 RGBA 像素提取主色（量化分桶，跳过透明与近白近黑背景可选）。 */
export function extractPalette(data: Uint8ClampedArray, count = 6): string[] {
  const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
  const step = Math.max(1, Math.floor(data.length / 4 / 20000)) * 4;
  for (let i = 0; i < data.length; i += step) {
    if (data[i + 3] < 200) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = `${r >> 4},${g >> 4},${b >> 4}`;
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n++; bucket.r += r; bucket.g += g; bucket.b += b;
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, count)
    .map((bk) => rgbToHex({ r: bk.r / bk.n, g: bk.g / bk.n, b: bk.b / bk.n }));
}

/* ---------------- 色板导出 GPL / JSON / ASE ---------------- */
export const swatchesToGpl = (swatches: Swatch[], name = 'LogoStudio'): string =>
  `GIMP Palette\nName: ${name}\nColumns: 4\n#\n` + swatches.map((s) => {
    const { r, g, b } = hexToRgb(s.color);
    return `${r} ${g} ${b}\t${s.name.replace(/[\r\n\t]+/g, ' ')} ${normalizeHex(s.color)}`;
  }).join('\n') + '\n';
export const swatchesToJson = (swatches: Swatch[]): string => JSON.stringify(
  swatches.map((s) => ({ name: s.name, hex: s.color, rgb: hexToRgb(s.color), cmyk: rgbToCmyk(hexToRgb(s.color)) })),
  null, 2,
);
/** Adobe ASE 二进制色板（RGB 浮点块）。 */
export function swatchesToAse(swatches: Swatch[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const push = (bytes: number[]) => chunks.push(new Uint8Array(bytes));
  const u16 = (v: number) => push([(v >> 8) & 255, v & 255]);
  const u32 = (v: number) => push([(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
  const f32 = (v: number) => {
    const buf = new DataView(new ArrayBuffer(4));
    buf.setFloat32(0, v);
    chunks.push(new Uint8Array(buf.buffer));
  };
  chunks.push(enc.encode('ASEF'));
  u16(1); u16(0); // version
  u32(swatches.length);
  for (const s of swatches) {
    u16(0x0001); // color block
    const name = `${s.name.replace(/[\r\n]+/g, ' ')} ${normalizeHex(s.color)}`;
    const blockLen = 2 + (name.length + 1) * 2 + 4 + 12 + 2;
    u32(blockLen);
    u16(name.length + 1);
    for (let i = 0; i < name.length; i++) u16(name.charCodeAt(i)); // UTF-16 code units incl. surrogate pairs
    u16(0);
    chunks.push(enc.encode('RGB '));
    const { r, g, b } = hexToRgb(s.color);
    f32(r / 255); f32(g / 255); f32(b / 255);
    u16(2); // normal color type
  }
  const out = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0));
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

/* ---------------- SVG 导入为可编辑图层 ---------------- */
const num = (v: string | undefined, fallback = 0): number => {
  const parsed = parseFloat(v ?? '');
  return Number.isFinite(parsed) ? parsed : fallback;
};
function attrsOf(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]] = m[2];
  const style = attrs.style ?? '';
  for (const part of style.split(';')) {
    const [k, v] = part.split(':').map((x) => x?.trim());
    if (k && v && !(k in attrs)) attrs[k] = v;
  }
  return attrs;
}
function parseTransform(t: string | undefined): { tx: number; ty: number; sx: number; sy: number; rot: number } {
  let tx = 0, ty = 0, sx = 1, sy = 1, rot = 0;
  if (!t) return { tx, ty, sx, sy, rot };
  for (const m of t.matchAll(/(translate|scale|rotate)\(([^)]*)\)/g)) {
    const vals = m[2].split(/[\s,]+/).filter(Boolean).map(Number);
    if (m[1] === 'translate') { tx += vals[0] ?? 0; ty += vals[1] ?? 0; }
    if (m[1] === 'scale') { sx *= vals[0] ?? 1; sy *= vals[1] ?? vals[0] ?? 1; }
    if (m[1] === 'rotate') rot += vals[0] ?? 0;
  }
  return { tx, ty, sx, sy, rot };
}
const NAMED_COLORS: Record<string, string> = {
  black: '#000000', white: '#FFFFFF', red: '#FF0000', green: '#008000', blue: '#0000FF',
  yellow: '#FFFF00', orange: '#FFA500', purple: '#800080', pink: '#FFC0CB', gray: '#808080', grey: '#808080',
};
const colorOf = (v: string | undefined, fallback: string): string => {
  if (!v) return fallback;
  const t = v.trim().toLowerCase();
  if (NAMED_COLORS[t]) return NAMED_COLORS[t];
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(t);
  if (rgb) return rgbToHex({ r: +rgb[1], g: +rgb[2], b: +rgb[3] });
  return /^#[0-9a-f]{3,8}$/.test(t) ? normalizeHex(t, fallback) : fallback;
};
const decodeEntities = (t: string): string => t
  .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** 解析 SVG 的 path/rect/circle/ellipse/line/polygon/polyline/text 为图层。
 * 坐标按 viewBox 缩放到 1024 画板；复杂嵌套/滤镜/渐变引用降级为纯色并在名称标注。 */
export function parseSvgToLayers(svgText: string): Layer[] {
  const vb = /viewBox\s*=\s*"([\d.\s,-]+)"/.exec(svgText)?.[1].split(/[\s,]+/).filter(Boolean).map(Number);
  const vbW = vb?.[2] && vb[2] > 0 ? vb[2] : undefined;
  const vbH = vb?.[3] && vb[3] > 0 ? vb[3] : undefined;
  const srcW = vbW ?? (num(/<svg[^>]*\swidth="([\d.]+)"/.exec(svgText)?.[1], 1024) || 1024);
  const srcH = vbH ?? (num(/<svg[^>]*\sheight="([\d.]+)"/.exec(svgText)?.[1], 1024) || 1024);
  const scale = 1024 / Math.max(srcW, srcH, 1);
  const offX = (1024 - srcW * scale) / 2 - (vb?.[0] ?? 0) * scale;
  const offY = (1024 - srcH * scale) / 2 - (vb?.[1] ?? 0) * scale;
  const layers: Layer[] = [];
  type T = ReturnType<typeof parseTransform>;
  const compose = (outer: T, innerT: T): T => ({
    tx: outer.tx + innerT.tx * outer.sx, ty: outer.ty + innerT.ty * outer.sy,
    sx: outer.sx * innerT.sx, sy: outer.sy * innerT.sy, rot: outer.rot + innerT.rot,
  });
  const gStack: T[] = [{ tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 }];
  const tagRe = /<(\/?)(g|path|rect|circle|ellipse|line|polygon|polyline|text|image|use)\b([^>]*?)(\/>|>)/g;
  for (const m of svgText.matchAll(tagRe)) {
    const [, closing, kind, attrText, closePart] = m;
    const inner = kind === 'text' && closePart === '>'
      ? svgText.slice(m.index + m[0].length, svgText.indexOf('</text>', m.index + m[0].length))
      : '';
    if (kind === 'g') {
      if (closing) { if (gStack.length > 1) gStack.pop(); }
      else {
        gStack.push(compose(gStack[gStack.length - 1], parseTransform(attrsOf(attrText).transform)));
        if (closePart === '/>') gStack.pop();
      }
      continue;
    }
    if (closing) continue;
    const a = attrsOf(attrText);
    const t = compose(gStack[gStack.length - 1], parseTransform(a.transform));
    if (kind === 'image' || kind === 'use') {
      layers.push(makeLayer('rect', {
        name: kind === 'image' ? '导入图片（未嵌入，占位）' : '导入引用（use，未展开，占位）',
        fillType: 'solid', c1: '#D4D4D8', c2: '#D4D4D8',
        x: Math.round(offX + t.tx * scale), y: Math.round(offY + t.ty * scale),
        w: Math.max(24, Math.round(num(a.width, 100) * Math.abs(t.sx) * scale)),
        h: Math.max(24, Math.round(num(a.height, 100) * Math.abs(t.sy) * scale)),
      }));
      continue;
    }
    const fill = colorOf(a.fill, '#23201B');
    const stroke = colorOf(a.stroke, '#23201B');
    const base = {
      fillType: 'solid' as const, c1: fill, c2: fill,
      strokeColor: stroke, strokeWidth: a.stroke && a.stroke !== 'none' ? num(a['stroke-width'], 2) * scale : 0,
      rotation: t.rot, opacity: num(a.opacity, 1),
      fillNone: a.fill === 'none',
    };
    const X = (v: number) => Math.round(offX + (v * t.sx + t.tx) * scale);
    const Y = (v: number) => Math.round(offY + (v * t.sy + t.ty) * scale);
    const W = (v: number) => Math.max(4, Math.round(v * Math.abs(t.sx) * scale));
    const H = (v: number) => Math.max(4, Math.round(v * Math.abs(t.sy) * scale));
    if (kind === 'rect') {
      layers.push(makeLayer('rect', {
        ...base, name: '导入矩形',
        x: X(num(a.x)), y: Y(num(a.y)), w: W(num(a.width)), h: H(num(a.height)),
        radius: num(a.rx) * scale,
      }));
    } else if (kind === 'circle' || kind === 'ellipse') {
      const rx = kind === 'circle' ? num(a.r) : num(a.rx);
      const ry = kind === 'circle' ? num(a.r) : num(a.ry);
      layers.push(makeLayer('circle', {
        ...base, name: '导入圆形',
        x: X(num(a.cx) - rx), y: Y(num(a.cy) - ry), w: W(rx * 2), h: H(ry * 2),
      }));
    } else if (kind === 'line') {
      const x1 = num(a.x1), y1 = num(a.y1), x2 = num(a.x2), y2 = num(a.y2);
      layers.push(makeLayer('line', {
        ...base, name: '导入直线', c1: stroke,
        x: X(Math.min(x1, x2)), y: Y((y1 + y2) / 2 - 12),
        w: W(Math.hypot(x2 - x1, y2 - y1)), h: 24,
        rotation: t.rot + Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI,
        strokeWidth: Math.max(4, num(a['stroke-width'], 4) * scale),
      }));
    } else if (kind === 'polygon' || kind === 'polyline' || kind === 'path') {
      const d = kind === 'path'
        ? (a.d ?? '')
        : `${kind === 'polygon' ? 'M' : 'M'}${(a.points ?? '').trim().replace(/[\s,]+/g, ' ')}${kind === 'polygon' ? ' Z' : ''}`;
      if (!d.trim()) continue;
      // 用 svg 图层承载原始 path（缩放至画板），保留可编辑变换与填充
      const innerSvg = `<path d="${d}" fill="${a.fill === 'none' ? 'none' : fill}"`
        + (a.stroke && a.stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${num(a['stroke-width'], 2)}"` : '')
        + ' fill-rule="evenodd"/>';
      layers.push(makeLayer('svg', {
        ...base, name: `${kind === 'path' ? '导入路径' : '导入多边形'}${a.fill?.startsWith('url(') ? '（渐变降级纯色）' : ''}`,
        x: Math.round(offX + t.tx * scale), y: Math.round(offY + t.ty * scale),
        w: Math.round(srcW * scale * Math.abs(t.sx)), h: Math.round(srcH * scale * Math.abs(t.sy)),
        svgInner: `<g transform="scale(${1024 / srcW} ${1024 / srcH})">${innerSvg}</g>`,
      }));
    } else if (kind === 'text') {
      const text = decodeEntities((inner ?? '').replace(/<[^>]+>/g, '')).trim();
      if (!text) continue;
      const fs = num(a['font-size'], 48) * scale;
      layers.push(makeLayer('text', {
        ...base, name: `导入文字 ${text.slice(0, 8)}`, text,
        x: X(num(a.x)) - text.length * fs * 0.31, y: Y(num(a.y)) - fs * 0.6,
        w: Math.max(80, text.length * fs * 0.62), h: fs * 1.2,
        fontSize: Math.round(fs), fontWeight: num(a['font-weight'], 700),
      }));
    }
  }
  return layers;
}

/* ---------------- 变体（主标志/横版/竖版/图标/单色/反白） ---------------- */
export interface LogoVariant { id: string; label: string; project: Project }
function refitProject(p: Project): Project {
  const { w, h } = artboardOf(p);
  const visible = p.layers.filter((l) => l.visible);
  if (!visible.length) return p;
  const minX = Math.min(...visible.map((l) => l.x)), maxX = Math.max(...visible.map((l) => l.x + l.w));
  const minY = Math.min(...visible.map((l) => l.y)), maxY = Math.max(...visible.map((l) => l.y + l.h));
  const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
  const scale = Math.min((w * 0.84) / bw, (h * 0.84) / bh);
  const ox = (w - bw * scale) / 2, oy = (h - bh * scale) / 2;
  p.layers = p.layers.map((l) => ({
    ...l,
    x: ox + (l.x - minX) * scale, y: oy + (l.y - minY) * scale,
    w: l.w * scale, h: l.h * scale,
    fontSize: l.fontSize ? l.fontSize * scale : l.fontSize,
    strokeWidth: l.strokeWidth * scale,
  }));
  return p;
}
export function generateLogoVariants(base: Project): LogoVariant[] {
  const primary = cloneProject(base);
  const horizontal = cloneProject(base);
  horizontal.mode = 'horizontal';
  horizontal.bg = { ...horizontal.bg, transparent: true };
  refitProject(horizontal);
  const vertical = cloneProject(base);
  vertical.mode = 'vertical';
  vertical.bg = { ...vertical.bg, transparent: true };
  refitProject(vertical);
  const icon = cloneProject(base);
  icon.mode = 'icon';
  icon.bg = { ...icon.bg, transparent: false, radius: 228 };
  const mono = monoProject(base, '#141414');
  mono.mode = 'logo';
  const reversed = monoProject(base, '#FFFFFF');
  reversed.mode = 'logo';
  reversed.bg = { transparent: false, fillType: 'solid', c1: '#141414', c2: '#141414', angle: 0, radius: 0 };
  return [
    { id: 'primary', label: '主标志', project: primary },
    { id: 'horizontal', label: '横版组合', project: horizontal },
    { id: 'vertical', label: '竖版组合', project: vertical },
    { id: 'icon', label: 'App 图标', project: icon },
    { id: 'mono', label: '单色黑', project: mono },
    { id: 'reversed', label: '反白', project: reversed },
  ];
}

/** 字标组合预设：图形 + 文字 横/竖/纯字标/纯图形。 */
export function wordmarkLockup(base: Project, kind: 'horizontal' | 'vertical' | 'wordmark' | 'mark'): Project {
  const p = cloneProject(base);
  const textLayers = p.layers.filter((l) => l.type === 'text');
  const markLayers = p.layers.filter((l) => l.type !== 'text');
  const brand = textLayers[0]?.text || p.name || '品牌名';
  const ensureText = (): Layer => textLayers[0] ?? makeLayer('text', {
    name: '字标', text: brand, fillType: 'solid', c1: '#23201B', fontWeight: 800,
  });
  if (kind === 'mark') {
    p.mode = 'logo'; p.bg.transparent = true; p.layers = markLayers;
  } else if (kind === 'wordmark') {
    p.mode = 'horizontal'; p.bg.transparent = true;
    const t = ensureText();
    Object.assign(t, { x: 200, y: 150, w: 1200, h: 300, fontSize: 260 });
    p.layers = [t];
  } else if (kind === 'horizontal') {
    p.mode = 'horizontal'; p.bg.transparent = true;
    const scaleMark = 440 / 1024;
    const marks = markLayers.map((l) => ({
      ...l, x: 80 + l.x * scaleMark, y: 80 + l.y * scaleMark, w: l.w * scaleMark, h: l.h * scaleMark,
    }));
    const t = ensureText();
    Object.assign(t, { x: 580, y: 180, w: 940, h: 240, fontSize: 210, textAlign: 'left' as const });
    p.layers = [...marks, t];
  } else {
    p.mode = 'vertical'; p.bg.transparent = true;
    const scaleMark = 640 / 1024;
    const marks = markLayers.map((l) => ({
      ...l, x: 192 + l.x * scaleMark, y: 90 + l.y * scaleMark, w: l.w * scaleMark, h: l.h * scaleMark,
    }));
    const t = ensureText();
    Object.assign(t, { x: 112, y: 800, w: 800, h: 220, fontSize: 200, textAlign: 'center' as const });
    p.layers = [...marks, t];
  }
  return p;
}

/* ---------------- 线框视图 ---------------- */
export function wireframeProject(base: Project): Project {
  const p = cloneProject(base);
  p.bg = { transparent: false, fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 0, radius: 0 };
  p.layers = p.layers.map((l) => ({
    ...l, fillNone: true, fillType: 'solid' as const, c1: 'none', c2: 'none',
    strokeColor: '#1A1A1A', strokeWidth: Math.max(3, l.strokeWidth),
    gloss: 0, shadowBlur: 0, shadowY: 0, stickerWidth: 0, opacity: 1,
  }));
  return p;
}

/* ---------------- 矢量 PDF（形状轮廓 + 拉丁文字） ---------------- */
const pdfEsc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
/** 生成单页矢量 PDF：图层轮廓转 PDF 路径填充；文字用 Helvetica（拉丁），
 * 中文文字请先转轮廓或用 SVG 导出。渐变降级为起始色并在页面标注。 */
export function buildVectorPdf(project: Project): Uint8Array {
  const { w, h } = artboardOf(project);
  const pageW = 595, pageH = Math.round(595 * h / w);
  const scale = pageW / w;
  const ops: string[] = [];
  const colorOp = (hex: string, stroke = false) => {
    const { r, g, b } = hexToRgb(hex);
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} ${stroke ? 'RG' : 'rg'}`;
  };
  if (!project.bg.transparent) {
    ops.push(colorOp(project.bg.c1), `0 0 ${pageW} ${pageH} re f`);
  }
  let skipped = 0;
  for (const layer of project.layers) {
    if (!layer.visible) continue;
    if (layer.type === 'text') {
      const text = (layer.text ?? '').split('\n')[0];
      if (/^[\x20-\x7e]*$/.test(text) && text) {
        const fs = (layer.fontSize ?? 320) * scale;
        ops.push(colorOp(layer.c1), 'BT', `/F1 ${fs.toFixed(1)} Tf`,
          `${((layer.x + layer.w / 2) * scale).toFixed(1)} ${(pageH - (layer.y + layer.h / 2) * scale - fs * 0.35).toFixed(1)} Td`,
          `(${pdfEsc(text)}) Tj`, 'ET');
      } else skipped++;
      continue;
    }
    try {
      const mp = layerOutline(layer);
      ops.push(colorOp(layer.fillNone ? layer.strokeColor : layer.c1));
      for (const poly of mp) for (const ring of poly) {
        if (ring.length < 3) continue;
        ring.forEach(([x, y], i) => {
          ops.push(`${(x * scale).toFixed(1)} ${(pageH - y * scale).toFixed(1)} ${i === 0 ? 'm' : 'l'}`);
        });
        ops.push('h');
      }
      ops.push('f*');
    } catch (err) {
      if (err instanceof OutlineError) skipped++;
      else throw err;
    }
  }
  if (skipped) {
    ops.push('0.4 0.4 0.4 rg', 'BT', '/F1 9 Tf', `24 24 Td`,
      `(Note: ${skipped} layer(s) skipped - convert text to outline or export SVG) Tj`, 'ET');
  }
  const stream = ops.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

/* ---------------- 品牌规范（可打印 HTML） ---------------- */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function buildBrandGuidelinesHtml(project: Project): string {
  const sheet = project.construction ?? defaultSheet(project);
  const variants = generateLogoVariants(project);
  const colors = [...new Set([
    ...(project.swatches?.map((s) => s.color) ?? []),
    ...project.layers.filter((l) => l.visible).flatMap((l) => [l.c1, l.c2]),
  ])].filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 8);
  const textLayer = project.layers.find((l) => l.type === 'text');
  const primarySvg = serializeProject(project, 640);
  const variantCards = variants.map((v) =>
    `<figure><div class="box${v.id === 'reversed' ? ' dark' : ''}">${serializeProject(v.project, 320)}</div><figcaption>${v.label}</figcaption></figure>`).join('');
  const colorRows = colors.map((c) => {
    const rgb = hexToRgb(c); const cmyk = rgbToCmyk(rgb);
    return `<tr><td><span class="sw" style="background:${c}"></span></td><td>${c.toUpperCase()}</td>`
      + `<td>RGB ${rgb.r} ${rgb.g} ${rgb.b}</td><td>CMYK ${cmyk.c} ${cmyk.m} ${cmyk.y} ${cmyk.k}（近似，印刷打样校色）</td></tr>`;
  }).join('');
  const misuse = (label: string, style: string, bg = '#FFFFFF') =>
    `<figure><div class="box" style="background:${bg}"><div style="${style}">${serializeProject(project, 280)}</div></div><figcaption>✕ ${label}</figcaption></figure>`;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>${esc(sheet.brand)} 品牌规范</title>
<style>body{font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;color:#1A1A1A;background:${PAPER};margin:0;padding:48px}
h1{font-size:34px}h2{margin-top:44px;border-bottom:2px solid #1A1A1A;padding-bottom:8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px}
.box{background:#fff;border:1px solid #ccc;padding:18px;display:flex;align-items:center;justify-content:center;min-height:180px}
.box.dark{background:#141414}.box svg{max-width:100%;height:auto}
figure{margin:0}figcaption{margin-top:8px;color:#555}
table{border-collapse:collapse;background:#fff}td{border:1px solid #ccc;padding:10px 14px}
.sw{display:inline-block;width:36px;height:36px;border:1px solid #bbb;vertical-align:middle}
.clearspace{position:relative;background:#fff;border:1px dashed #999;padding:64px;display:inline-block}
.clearspace .x{position:absolute;color:#D92D20;font-weight:700}
@media print{body{padding:24px}}</style></head><body>
<h1>${esc(sheet.brand)} 品牌规范</h1>
<p>设计师 ${esc(sheet.designer)} · ${esc(sheet.date)} · 由 LogoStudio 生成。CMYK 为近似换算，印刷前打样；不提供 Pantone 色号（专有数据）。</p>
<h2>主标志</h2><div class="box" style="max-width:520px">${primarySvg}</div>
<h2>标志变体</h2><div class="grid">${variantCards}</div>
<h2>安全区 Clear Space</h2>
<div class="clearspace"><span class="x" style="top:22px;left:50%">x</span><span class="x" style="bottom:22px;left:50%">x</span><span class="x" style="left:26px;top:50%">x</span><span class="x" style="right:26px;top:50%">x</span>${serializeProject(project, 360)}</div>
<p>四周留白至少为标志高度的 1/4（x）。最小使用尺寸：印刷 ≥ 12mm，屏幕 ≥ 24px；16px 下仅用简化图标版。</p>
<h2>品牌色</h2><table>${colorRows}</table>
<h2>字体 Typography</h2>
<p>${textLayer ? `字标字体预设：${esc(textLayer.fontFamily ?? '默认')} · 字重 ${textLayer.fontWeight ?? 800} · 字距 ${textLayer.letterSpacing ?? 0}` : '无字标文字层；正文建议系统无衬线（PingFang SC / Microsoft YaHei / Inter）。'}</p>
<h2>构造图</h2><div class="box" style="max-width:640px">${constructionViewSvg(project, project.guides ?? [])}</div>
<p>构造图为比例说明，圆与曲线贴合程度取决于手动对齐。完整蓝图纸见构造图纸导出。</p>
<h2>错误用法 Misuse</h2><div class="grid">
${misuse('不要拉伸变形', 'transform:scaleX(1.45)')}
${misuse('不要旋转', 'transform:rotate(24deg)')}
${misuse('不要改色', 'filter:hue-rotate(140deg) saturate(2)')}
${misuse('不要低对比背景', 'opacity:.45', '#B8B8B8')}
</div>
<p style="color:#666">辅助线注记：${esc(guidesSvg(project.guides ?? [], 1, 1) ? '构造辅助层见上图' : '未设置构造辅助层')}</p>
</body></html>`;
}

export const newSwatch = (color: string, name?: string): Swatch => ({
  id: uid(), name: name ?? `色板 ${color}`, color: color.toUpperCase(),
});
