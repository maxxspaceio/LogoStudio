/**
 * Logo 构造图（construction grid）：构造辅助层、预设生成、吸附、
 * 解构视图（灰填充 + 黑构造线）、蓝图纸导出。纯逻辑，可在 Node 跑 check。
 *
 * 诚实边界：构造图是比例说明与对齐工具，圆/线与曲线轮廓的贴合程度
 * 取决于手动对齐；黄金比例构造图多为后人反推，网格构造才是常用规范。
 */
import {
  artboardOf, cloneProject, serializeLayer, serializeProject, uid,
  type ConstructionSheet, type Guide, type Layer, type Project,
} from './model.ts';

export const PHI = (1 + Math.sqrt(5)) / 2;
export const FIBONACCI = [1, 2, 3, 5, 8, 13];
export const DECONSTRUCT_GRAY = '#8A8A8A';
export const PAPER = '#F4F2ED';
export const GUIDE_INK = '#1A1A1A';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const makeGuide = (kind: Guide['kind'], patch: Partial<Guide> = {}): Guide => ({
  id: uid(), kind, name: kind === 'circle' ? '构造圆' : kind === 'line' ? '构造线' : '构造框',
  visible: true, dashed: false, ...patch,
});

/** 直线：方向角 angle（度），offset 为到原点的有符号法向距离。
 * 法向 n = (-sinθ, cosθ)，线上点满足 n·p = offset。 */
export function lineFromPoints(x: number, y: number, angleDeg: number): { angle: number; offset: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { angle: angleDeg, offset: -Math.sin(rad) * x + Math.cos(rad) * y };
}
export function linePoint(g: Guide): [number, number] {
  const rad = ((g.angle ?? 0) * Math.PI) / 180;
  const off = g.offset ?? 0;
  return [-Math.sin(rad) * off, Math.cos(rad) * off];
}
export function lineEndpoints(g: Guide, w: number, h: number): [[number, number], [number, number]] {
  const rad = ((g.angle ?? 0) * Math.PI) / 180;
  const [px, py] = linePoint(g);
  const len = Math.hypot(w, h);
  const dx = Math.cos(rad) * len, dy = Math.sin(rad) * len;
  return [[px - dx, py - dy], [px + dx, py + dy]];
}

/* ---------------- 预设生成器 ---------------- */

export interface GuidePreset { id: string; label: string; hint: string; build: (w: number, h: number) => Guide[] }

function grouped(name: string, guides: Guide[]): Guide[] {
  const groupId = uid();
  return guides.map((g) => ({ ...g, groupId, groupName: name }));
}

/** 黄金圆组：斐波那契直径 1/2/3/5/8/13，按最大圆贴合画板短边缩放，沿对角排布。 */
export function goldenCircles(w: number, h: number): Guide[] {
  const unit = (Math.min(w, h) * 0.92) / 13;
  const cx = w / 2, cy = h / 2;
  return grouped('黄金圆组', FIBONACCI.map((d, i) => {
    const r = (d * unit) / 2;
    // 大圆居中，小圆沿左上方向逐个内切排布，便于手动拖到曲线处贴合
    const t = i / (FIBONACCI.length - 1);
    return makeGuide('circle', {
      name: `黄金圆 Ø${d}`,
      cx: r1(cx - (1 - t) * w * 0.18), cy: r1(cy - (1 - t) * h * 0.18), r: r1(r),
    });
  }));
}

/** 黄金分割网格：φ 分割线（1/φ 与 1-1/φ 两处）双轴 + 外框。 */
export function goldenGrid(w: number, h: number): Guide[] {
  const a = 1 / PHI, b = 1 - 1 / PHI;
  const lines: Guide[] = [];
  for (const t of [b, a]) {
    lines.push(makeGuide('line', { name: `黄金分割竖线 ${Math.round(t * 100)}%`, ...lineFromPoints(w * t, 0, 90) }));
    lines.push(makeGuide('line', { name: `黄金分割横线 ${Math.round(t * 100)}%`, ...lineFromPoints(0, h * t, 0) }));
  }
  lines.push(makeGuide('frame', { name: '黄金网格外框', x: 0, y: 0, w, h }));
  return grouped('黄金分割网格', lines);
}

export function thirdsGrid(w: number, h: number): Guide[] {
  const lines: Guide[] = [];
  for (const t of [1 / 3, 2 / 3]) {
    lines.push(makeGuide('line', { name: '三分竖线', ...lineFromPoints(w * t, 0, 90) }));
    lines.push(makeGuide('line', { name: '三分横线', ...lineFromPoints(0, h * t, 0) }));
  }
  lines.push(makeGuide('frame', { name: '三分网格外框', x: 0, y: 0, w, h }));
  return grouped('三分网格', lines);
}

export function diagonalGrid(w: number, h: number): Guide[] {
  const ang = Math.atan2(h, w) * 180 / Math.PI;
  return grouped('对角线网格', [
    makeGuide('frame', { name: '对角线外框', x: 0, y: 0, w, h }),
    makeGuide('line', { name: '对角线 ↘', ...lineFromPoints(0, 0, ang) }),
    makeGuide('line', { name: '对角线 ↙', ...lineFromPoints(w, 0, 180 - ang) }),
    makeGuide('line', { name: '中轴竖线', ...lineFromPoints(w / 2, 0, 90) }),
    makeGuide('line', { name: '中轴横线', ...lineFromPoints(0, h / 2, 0) }),
  ]);
}

export function concentricCircles(w: number, h: number, steps = 5): Guide[] {
  const maxR = Math.min(w, h) / 2;
  return grouped('同心圆组', Array.from({ length: steps }, (_, i) => makeGuide('circle', {
    name: `同心圆 r${Math.round((maxR * (i + 1)) / steps)}`,
    cx: w / 2, cy: h / 2, r: r1((maxR * (i + 1)) / steps),
  })));
}

export function grid8x8(w: number, h: number): Guide[] {
  const lines: Guide[] = [makeGuide('frame', { name: '8×8 外框', x: 0, y: 0, w, h })];
  for (let i = 1; i < 8; i++) {
    lines.push(makeGuide('line', { name: `8×8 竖线 ${i}`, ...lineFromPoints((w / 8) * i, 0, 90) }));
    lines.push(makeGuide('line', { name: `8×8 横线 ${i}`, ...lineFromPoints(0, (h / 8) * i, 0) }));
  }
  return grouped('8×8 网格', lines);
}

export const GUIDE_PRESETS: GuidePreset[] = [
  { id: 'golden-circles', label: '黄金圆组', hint: '斐波那契直径 1/2/3/5/8/13，拖圆贴合曲线', build: goldenCircles },
  { id: 'golden-grid', label: '黄金分割网格', hint: 'φ 分割双轴', build: goldenGrid },
  { id: 'thirds', label: '三分网格', hint: '三等分双轴', build: thirdsGrid },
  { id: 'diagonals', label: '对角线网格', hint: '对角线 + 中轴', build: diagonalGrid },
  { id: 'concentric', label: '同心圆组', hint: '等步长半径', build: concentricCircles },
  { id: 'grid8', label: '8×8 网格', hint: 'Apple 建议构造网格', build: grid8x8 },
];

/** 从选中形状生成：包围框 + 内切/外接圆 + 中心十字 + 圆角圆/锚点曲率圆。 */
export function guidesFromLayer(layer: Layer): Guide[] {
  const { x, y, w, h } = layer;
  const cx = x + w / 2, cy = y + h / 2;
  const guides: Guide[] = [
    makeGuide('frame', { name: `${layer.name} 包围框`, x, y, w, h }),
    makeGuide('circle', { name: '内切圆', cx, cy, r: r1(Math.min(w, h) / 2) }),
    makeGuide('circle', { name: '外接圆', cx, cy, r: r1(Math.hypot(w, h) / 2) }),
    makeGuide('line', { name: '中心竖线', ...lineFromPoints(cx, 0, 90) }),
    makeGuide('line', { name: '中心横线', ...lineFromPoints(0, cy, 0) }),
  ];
  if ((layer.type === 'rect' || layer.type === 'pill') && layer.radius > 0) {
    const r = Math.min(layer.radius, Math.min(w, h) / 2);
    for (const [px, py] of [[x + r, y + r], [x + w - r, y + r], [x + r, y + h - r], [x + w - r, y + h - r]]) {
      guides.push(makeGuide('circle', { name: `圆角圆 r${Math.round(r)}`, cx: r1(px), cy: r1(py), r: r1(r) }));
    }
  }
  if (layer.type === 'path' && layer.pathAnchors?.length) {
    layer.pathAnchors.forEach((a, i) => {
      const handles = [a.hIn, a.hOut].filter(Boolean) as [number, number][];
      if (!handles.length) return;
      const mag = handles.reduce((s, hd) => s + Math.hypot((hd[0] / 100) * w, (hd[1] / 100) * h), 0) / handles.length;
      const r = Math.max(12, Math.min(mag * 1.5, Math.min(w, h) / 2));
      guides.push(makeGuide('circle', {
        name: `锚点${i + 1} 曲率圆`,
        cx: r1(x + (a.x / 100) * w), cy: r1(y + (a.y / 100) * h), r: r1(r),
      }));
    });
  }
  return grouped(`来自「${layer.name}」`, guides);
}

/* ---------------- 吸附 ---------------- */

export interface SnapResult { x: number; y: number; snappedX: boolean; snappedY: boolean }

/** 图层盒左/中/右、上/中/下吸附到构造圆圆心与切线、构造线、构造框边/中心；
 * 斜线则把盒中心投影吸附到线上。threshold 为画板单位。 */
export function snapBoxToGuides(
  box: { x: number; y: number; w: number; h: number }, guides: Guide[], threshold = 10,
): SnapResult {
  const xs: number[] = [], ys: number[] = [];
  for (const g of guides) {
    if (!g.visible) continue;
    if (g.kind === 'circle') {
      xs.push(g.cx ?? 0, (g.cx ?? 0) - (g.r ?? 0), (g.cx ?? 0) + (g.r ?? 0));
      ys.push(g.cy ?? 0, (g.cy ?? 0) - (g.r ?? 0), (g.cy ?? 0) + (g.r ?? 0));
    } else if (g.kind === 'frame') {
      xs.push(g.x ?? 0, (g.x ?? 0) + (g.w ?? 0) / 2, (g.x ?? 0) + (g.w ?? 0));
      ys.push(g.y ?? 0, (g.y ?? 0) + (g.h ?? 0) / 2, (g.y ?? 0) + (g.h ?? 0));
    } else {
      const ang = ((g.angle ?? 0) % 180 + 180) % 180;
      const [px, py] = linePoint(g);
      if (Math.abs(ang - 90) < 0.5) xs.push(px);
      else if (ang < 0.5 || ang > 179.5) ys.push(py);
    }
  }
  let { x, y } = box;
  let snappedX = false, snappedY = false;
  const snapAxis = (pos: number, size: number, targets: number[]): [number, boolean] => {
    let best = pos, bestD = threshold;
    for (const t of targets) for (const edge of [0, size / 2, size]) {
      const d = Math.abs(pos + edge - t);
      if (d < bestD) { bestD = d; best = t - edge; }
    }
    return [best, best !== pos];
  };
  [x, snappedX] = snapAxis(x, box.w, xs);
  [y, snappedY] = snapAxis(y, box.h, ys);
  if (!snappedX || !snappedY) {
    // 斜线：盒中心到线距离 < threshold 时投影吸附
    for (const g of guides) {
      if (!g.visible || g.kind !== 'line') continue;
      const ang = ((g.angle ?? 0) % 180 + 180) % 180;
      if (ang < 0.5 || Math.abs(ang - 90) < 0.5 || ang > 179.5) continue;
      const rad = ((g.angle ?? 0) * Math.PI) / 180;
      const nx = -Math.sin(rad), ny = Math.cos(rad);
      const cx = x + box.w / 2, cy = y + box.h / 2;
      const dist = nx * cx + ny * cy - (g.offset ?? 0);
      if (Math.abs(dist) < threshold) {
        x -= nx * dist; y -= ny * dist;
        snappedX = snappedY = true;
        break;
      }
    }
  }
  return { x: r1(x), y: r1(y), snappedX, snappedY };
}

/* ---------------- 渲染：构造线 / 解构视图 ---------------- */

export function guideShapeSvg(g: Guide, w: number, h: number, strokeWidth = 2, color = GUIDE_INK): string {
  const dash = g.dashed ? ` stroke-dasharray="${strokeWidth * 5} ${strokeWidth * 4}"` : '';
  const common = `fill="none" stroke="${color}" stroke-width="${strokeWidth}"${dash}`;
  if (g.kind === 'circle') return `<circle cx="${r1(g.cx ?? 0)}" cy="${r1(g.cy ?? 0)}" r="${r1(g.r ?? 0)}" ${common}/>`;
  if (g.kind === 'frame') return `<rect x="${r1(g.x ?? 0)}" y="${r1(g.y ?? 0)}" width="${r1(g.w ?? 0)}" height="${r1(g.h ?? 0)}" ${common}/>`;
  const [[x1, y1], [x2, y2]] = lineEndpoints(g, w, h);
  return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" ${common}/>`;
}

export const guidesSvg = (
  guides: Guide[], w: number, h: number, strokeWidth = 2,
  opts: { color?: string; opacity?: number; includeHidden?: boolean } = {},
): string => {
  const body = guides
    .filter((g) => opts.includeHidden || g.visible)
    .map((g) => guideShapeSvg(g, w, h, strokeWidth, opts.color ?? GUIDE_INK)).join('');
  return opts.opacity !== undefined && opts.opacity < 1 ? `<g opacity="${opts.opacity}">${body}</g>` : body;
};

/** 解构工程：扁平灰填充、关效果/阴影/贴纸，米白底。 */
export function deconstructedProject(base: Project, gray = DECONSTRUCT_GRAY): Project {
  const p = cloneProject(base);
  p.bg = { transparent: false, fillType: 'solid', c1: PAPER, c2: PAPER, angle: 0, radius: 0 };
  p.layers = p.layers.map((l) => ({
    ...l, fillType: 'solid' as const, c1: gray, c2: gray,
    strokeColor: gray, opacity: 1, gloss: 0,
    shadowBlur: 0, shadowY: 0, stickerWidth: 0,
  }));
  return p;
}

/** 单色成稿工程（右下角框内）：黑填充、透明底。 */
export function monoProject(base: Project, ink = '#141414'): Project {
  const p = deconstructedProject(base, ink);
  p.bg = { ...p.bg, transparent: true };
  return p;
}

/** 构造视图 SVG（灰标记 + 构造线），viewBox 为画板坐标。 */
export function constructionViewSvg(project: Project, guides: Guide[]): string {
  const { w, h } = artboardOf(project);
  const gray = deconstructedProject(project);
  const defs: string[] = [];
  const body = gray.layers.map((l) => serializeLayer(l, defs, 'dc-')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>`
    + `<rect x="0" y="0" width="${w}" height="${h}" fill="${PAPER}"/>${body}${guidesSvg(guides, w, h)}</svg>`;
}

/* ---------------- 构造图纸导出 ---------------- */

export const SHEET_W = 1600;
export const SHEET_H = 1900;

export function defaultSheet(project: Project): ConstructionSheet {
  return {
    designer: 'LogoStudio',
    brand: project.name || '未命名品牌',
    date: String(new Date().getFullYear()),
    reference: '标志以单一强轮廓为核心，构造线标示比例与对齐关系：外框限定占位，'
      + '圆与曲线贴合处标示曲率半径，中轴与分割线标示视觉平衡。'
      + '构造图为比例说明，贴合程度取决于手动对齐。',
    finalMono: true,
  };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 按近似字宽折行（CJK 全宽、拉丁半宽）。 */
export function wrapText(text: string, maxUnits: number): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\n+/)) {
    let line = '', units = 0;
    for (const ch of para) {
      const u = /[\u1100-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.55;
      if (units + u > maxUnits && line) { lines.push(line); line = ''; units = 0; }
      line += ch; units += u;
    }
    if (line) lines.push(line);
  }
  return lines.slice(0, 9);
}

const FONT = "system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif";

/** 蓝图纸：表头表 / 中央构造视图 / REFERENCE / 右下成稿框。 */
export function buildConstructionSheetSvg(project: Project, guides: Guide[], sheet: ConstructionSheet): string {
  const { w: aw, h: ah } = artboardOf(project);
  const M = 80; // 页边距
  const innerW = SHEET_W - M * 2;
  const headY = M, headH = 150;
  const col1 = M + innerW * 0.45, col2 = M + innerW * 0.78;
  const viewY = headY + headH + 70;
  const viewH = 940;
  // 构造视图按画板比例适配中央区
  const scale = Math.min(innerW / aw, viewH / ah);
  const vw = aw * scale, vh = ah * scale;
  const vx = M + (innerW - vw) / 2, vy = viewY + (viewH - vh) / 2;
  const gray = deconstructedProject(project);
  const defs: string[] = [];
  const grayBody = gray.layers.map((l) => serializeLayer(l, defs, 'sheet-dc-')).join('');
  const guideStroke = Math.max(1.2, 2 / scale);

  const refY = viewY + viewH + 90;
  const refLines = wrapText(sheet.reference, 34);
  const refText = refLines.map((line, i) =>
    `<text x="${M + 8}" y="${refY + 52 + i * 40}" font-size="27" fill="#222222">${esc(line)}</text>`).join('');

  const boxSize = 380;
  const boxX = SHEET_W - M - boxSize, boxY = SHEET_H - M - boxSize;
  const finalProject = sheet.finalMono ? monoProject(project) : project;
  const finalSvg = serializeProject(finalProject, 760)
    .replace(/<svg [^>]*?viewBox=/, `<svg x="${boxX + 40}" y="${boxY + 40}" width="${boxSize - 80}" height="${boxSize - 80}" preserveAspectRatio="xMidYMid meet" viewBox=`);

  const cell = (x: number, label: string, value: string) =>
    `<text x="${x + 28}" y="${headY + 52}" font-size="24" letter-spacing="3" fill="#333333">${label}</text>`
    + `<text x="${x + 28}" y="${headY + 112}" font-size="38" font-weight="600" fill="#141414">${esc(value)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${SHEET_H}" viewBox="0 0 ${SHEET_W} ${SHEET_H}" font-family="${FONT}">`
    + `<defs>${defs.join('')}</defs>`
    + `<rect x="0" y="0" width="${SHEET_W}" height="${SHEET_H}" fill="${PAPER}"/>`
    + `<rect x="${M}" y="${M}" width="${innerW}" height="${SHEET_H - M * 2}" fill="none" stroke="${GUIDE_INK}" stroke-width="3"/>`
    // 表头
    + `<line x1="${M}" y1="${headY + headH}" x2="${SHEET_W - M}" y2="${headY + headH}" stroke="${GUIDE_INK}" stroke-width="2"/>`
    + `<line x1="${col1}" y1="${headY}" x2="${col1}" y2="${headY + headH}" stroke="${GUIDE_INK}" stroke-width="2"/>`
    + `<line x1="${col2}" y1="${headY}" x2="${col2}" y2="${headY + headH}" stroke="${GUIDE_INK}" stroke-width="2"/>`
    + cell(M, 'DESIGNER 设计师', sheet.designer)
    + cell(col1, 'BRAND 品牌', sheet.brand)
    + cell(col2, 'DATE 日期', sheet.date)
    // 中央构造视图
    + `<g transform="translate(${r1(vx)} ${r1(vy)}) scale(${scale})">${grayBody}${guidesSvg(guides, aw, ah, guideStroke, { includeHidden: true })}</g>`
    // REFERENCE
    + `<text x="${M + 8}" y="${refY}" font-size="26" font-weight="700" letter-spacing="4" fill="#141414">REFERENCE 说明</text>`
    + refText
    + `<text x="${M + 8}" y="${SHEET_H - M - 28}" font-size="21" fill="#666666">构造图为比例说明，圆与曲线贴合程度取决于手动对齐 · LogoStudio</text>`
    // 右下成稿框
    + `<rect x="${boxX}" y="${boxY}" width="${boxSize}" height="${boxSize}" fill="${PAPER}" stroke="${GUIDE_INK}" stroke-width="3"/>`
    + finalSvg
    + '</svg>';
}
