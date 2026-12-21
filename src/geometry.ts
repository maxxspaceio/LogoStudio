/**
 * 绘制几何核心：SVG 路径解析/采样、图层轮廓提取、布尔运算（polygon-clipping, MIT）、
 * 路径偏移、描边转轮廓、对齐/分布/镜像、草图描摹（marching squares 式边界追踪）。
 * 纯逻辑无 DOM，可在 Node check 里验证面积数学。
 */
import pc from 'polygon-clipping';
import type { Layer, PathAnchor } from './model.ts';
import { UNIT_PATHS, arcPath, polygonPath, roundedRectPath, starPath } from './model.ts';
import { glyphById } from './glyphs.ts';
import { renderElement } from './elements.ts';

export type Pt = [number, number];
export type Ring = Pt[];
export type Polygon = Ring[];
export type MultiPolygon = Polygon[];

const TAU = Math.PI * 2;
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------------- SVG 路径解析与采样 ---------------- */

export interface Subpath { pts: Pt[]; closed: boolean }

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, out: Pt[], seg = 24) {
  for (let i = 1; i <= seg; i++) {
    const t = i / seg, u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
}
function quad(p0: Pt, p1: Pt, p2: Pt, out: Pt[], seg = 18) {
  for (let i = 1; i <= seg; i++) {
    const t = i / seg, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
}
function arcTo(p0: Pt, rx: number, ry: number, rotDeg: number, large: number, sweep: number, p1: Pt, out: Pt[]) {
  if (rx === 0 || ry === 0 || (p0[0] === p1[0] && p0[1] === p1[1])) { out.push(p1); return; }
  rx = Math.abs(rx); ry = Math.abs(ry);
  const phi = (rotDeg * Math.PI) / 180;
  const cosP = Math.cos(phi), sinP = Math.sin(phi);
  const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2;
  const x1p = cosP * dx + sinP * dy, y1p = -sinP * dx + cosP * dy;
  let lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cosP * cxp - sinP * cyp + (p0[0] + p1[0]) / 2;
  const cy = sinP * cxp + cosP * cyp + (p0[1] + p1[1]) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const d = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    let a = Math.acos(Math.min(1, Math.max(-1, (ux * vx + uy * vy) / d)));
    if (ux * vy - uy * vx < 0) a = -a;
    return a;
  };
  const ux = (x1p - cxp) / rx, uy = (y1p - cyp) / ry;
  const theta1 = ang(1, 0, ux, uy);
  let dTheta = ang(ux, uy, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dTheta > 0) dTheta -= TAU;
  if (sweep && dTheta < 0) dTheta += TAU;
  const seg = Math.max(8, Math.ceil(Math.abs(dTheta) / (Math.PI / 16)));
  for (let i = 1; i <= seg; i++) {
    const t = theta1 + (dTheta * i) / seg;
    const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    out.push([cosP * ex - sinP * ey + cx, sinP * ex + cosP * ey + cy]);
  }
}

/** 解析 SVG path d（M/L/H/V/C/S/Q/T/A/Z，绝对与相对），曲线采样为折线子路径。 */
export function parseSvgPath(d: string): Subpath[] {
  const normalized = d.replace(/([Aa])\s*(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)[ ,]+([01])([01])(?=[ ,+-]|\d)/g, '$1 $2 $3 $4 $5 $6 ');
  const tokens = normalized.match(/[MLHVCSQTAZmlhvcsqtaz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const subs: Subpath[] = [];
  let i = 0, cmd = '', cur: Pt = [0, 0], start: Pt = [0, 0];
  let pts: Pt[] = [];
  let prevCubic: Pt | null = null, prevQuad: Pt | null = null;
  const num = () => { const v = parseFloat(tokens[i++]); return Number.isFinite(v) ? v : 0; };
  const hasNums = (count: number) => tokens.slice(i, i + count).length === count && tokens.slice(i, i + count).every((t) => !isCmd(t));
  const flush = (closed: boolean) => { if (pts.length > 1) subs.push({ pts, closed }); pts = []; };
  const isCmd = (t: string) => /^[MLHVCSQTAZmlhvcsqtaz]$/.test(t);
  while (i < tokens.length) {
    if (isCmd(tokens[i])) { cmd = tokens[i++]; } else if (!cmd) break;
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const relPt = (x: number, y: number): Pt => (rel ? [cur[0] + x, cur[1] + y] : [x, y]);
    if (C === 'Z') {
      if (pts.length && dist(pts[pts.length - 1], start) > 1e-6) pts.push([...start]);
      flush(true); cur = [...start]; cmd = ''; prevCubic = prevQuad = null; continue;
    }
    const arity: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 };
    if (!hasNums(arity[C] ?? 0)) break;
    if (C === 'M') {
      flush(false);
      cur = relPt(num(), num()); start = [...cur]; pts = [[...cur]];
      cmd = rel ? 'l' : 'L'; prevCubic = prevQuad = null; continue;
    }
    if (!pts.length) pts = [[...cur]];
    if (C === 'L') { cur = relPt(num(), num()); pts.push([...cur]); prevCubic = prevQuad = null; }
    else if (C === 'H') { const x = num(); cur = [rel ? cur[0] + x : x, cur[1]]; pts.push([...cur]); prevCubic = prevQuad = null; }
    else if (C === 'V') { const y = num(); cur = [cur[0], rel ? cur[1] + y : y]; pts.push([...cur]); prevCubic = prevQuad = null; }
    else if (C === 'C' || C === 'S') {
      let c1: Pt;
      if (C === 'C') c1 = relPt(num(), num());
      else c1 = prevCubic ? [2 * cur[0] - prevCubic[0], 2 * cur[1] - prevCubic[1]] : [...cur];
      const c2 = relPt(num(), num()); const end = relPt(num(), num());
      cubic(cur, c1, c2, end, pts); prevCubic = c2; prevQuad = null; cur = end;
    } else if (C === 'Q' || C === 'T') {
      let q: Pt;
      if (C === 'Q') q = relPt(num(), num());
      else q = prevQuad ? [2 * cur[0] - prevQuad[0], 2 * cur[1] - prevQuad[1]] : [...cur];
      const end = relPt(num(), num());
      quad(cur, q, end, pts); prevQuad = q; prevCubic = null; cur = end;
    } else if (C === 'A') {
      const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
      const end = relPt(num(), num());
      arcTo(cur, rx, ry, rot, large, sweep, end, pts);
      prevCubic = prevQuad = null; cur = end;
    } else break;
  }
  flush(false);
  return subs;
}

/* ---------------- 多边形基础 ---------------- */

export function ringArea(ring: Ring): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
export function multiArea(mp: MultiPolygon): number {
  let total = 0;
  for (const poly of mp) poly.forEach((ring, idx) => {
    total += (idx === 0 ? 1 : -1) * Math.abs(ringArea(ring));
  });
  return total;
}
export function multiBBox(mp: MultiPolygon): { x: number; y: number; w: number; h: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}
export function pointInRing(pt: Pt, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Douglas-Peucker 简化闭合环（无重复首尾点）。 */
export function simplifyRing(input: Pt[], epsilon: number): Pt[] {
  let pts = input;
  if (pts.length > 1 && dist(pts[0], pts[pts.length - 1]) < 1e-6) pts = pts.slice(0, -1);
  if (pts.length <= 4 || epsilon <= 0) return pts;
  // 以 0 与离它最远点为双锚，分两条链分别 DP
  let far = 0, farD = -1;
  pts.forEach((p, i) => { const d = dist(p, pts[0]); if (d > farD) { farD = d; far = i; } });
  const chain = (idxs: number[]): number[] => {
    if (idxs.length <= 2) return idxs;
    const keep = new Set<number>([idxs[0], idxs[idxs.length - 1]]);
    const stack: [number, number][] = [[0, idxs.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop()!;
      if (b <= a + 1) continue;
      const [ax, ay] = pts[idxs[a]], [bx, by] = pts[idxs[b]];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      let maxD = 0, maxI = -1;
      for (let k = a + 1; k < b; k++) {
        const p = pts[idxs[k]];
        const d = Math.abs((by - ay) * p[0] - (bx - ax) * p[1] + bx * ay - by * ax) / len;
        if (d > maxD) { maxD = d; maxI = k; }
      }
      if (maxD > epsilon && maxI > 0) { keep.add(idxs[maxI]); stack.push([a, maxI], [maxI, b]); }
    }
    return idxs.filter((i) => keep.has(i));
  };
  const idxA = Array.from({ length: far + 1 }, (_, i) => i);
  const idxB = [...Array.from({ length: pts.length - far }, (_, i) => far + i), 0];
  const kept = new Set<number>([...chain(idxA), ...chain(idxB)]);
  return pts.filter((_, i) => kept.has(i));
}

const cleanRing = (ring: Ring): Ring => {
  const out: Pt[] = [];
  for (const p of ring) if (!out.length || dist(out[out.length - 1], p) > 1e-6) out.push(p);
  if (out.length > 1 && dist(out[0], out[out.length - 1]) < 1e-6) out.pop();
  return out;
};

/** 子路径组 -> MultiPolygon（按嵌套深度分外环/洞，evenodd 语义）。 */
export function subpathsToMulti(subs: Subpath[]): MultiPolygon {
  const rings = subs.map((s) => cleanRing(s.pts)).filter((r) => r.length >= 3);
  const depth = rings.map((r, i) =>
    rings.reduce((acc, o, j) => acc + (i !== j && pointInRing(r[0], o) ? 1 : 0), 0));
  const polys: Polygon[] = [];
  const outerIdx: number[] = [];
  rings.forEach((r, i) => { if (depth[i] % 2 === 0) { polys.push([r]); outerIdx.push(i); } });
  rings.forEach((r, i) => {
    if (depth[i] % 2 === 1) {
      // 洞归属包含它的最小外环
      let best = -1, bestArea = Infinity;
      outerIdx.forEach((oi, pi) => {
        if (pointInRing(r[0], rings[oi]) && Math.abs(ringArea(rings[oi])) < bestArea) {
          bestArea = Math.abs(ringArea(rings[oi])); best = pi;
        }
      });
      if (best >= 0) polys[best].push(r);
    }
  });
  return polys;
}

const roundMulti = (mp: MultiPolygon): MultiPolygon =>
  mp.map((poly) => poly.map((ring) => cleanRing(ring.map(([x, y]) =>
    [Math.round(x * 100) / 100, Math.round(y * 100) / 100] as Pt))));

/** 顺序两两并集 + 坐标取整，避开 polygon-clipping 大批量并集的数值退化。 */
export const unionAll = (mps: MultiPolygon[]): MultiPolygon => {
  const valid = mps.filter((m) => m.length).map(roundMulti);
  if (!valid.length) return [];
  let result = valid[0];
  for (let i = 1; i < valid.length; i++) {
    try {
      result = roundMulti(pc.union(result, valid[i]) as MultiPolygon);
    } catch {
      // 退化时简化双方再试一次
      const simp = (mp: MultiPolygon) => mp.map((poly) => poly.map((r) => simplifyRing(r, 0.8)));
      result = roundMulti(pc.union(simp(result), simp(valid[i])) as MultiPolygon);
    }
  }
  return result;
};

/* ---------------- 描边轮廓 / 偏移 ---------------- */

function capsule(a: Pt, b: Pt, r: number): Polygon {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const pts: Pt[] = [];
  const seg = 7;
  for (let i = 0; i <= seg; i++) {
    const t = ang + Math.PI / 2 - (Math.PI * i) / seg;
    pts.push([b[0] + r * Math.cos(t), b[1] + r * Math.sin(t)]);
  }
  for (let i = 0; i <= seg; i++) {
    const t = ang - Math.PI / 2 - (Math.PI * i) / seg;
    pts.push([a[0] + r * Math.cos(t), a[1] + r * Math.sin(t)]);
  }
  return [pts];
}
function disc(c: Pt, r: number): Polygon {
  const pts: Pt[] = [];
  for (let i = 0; i < 24; i++) pts.push([c[0] + r * Math.cos((i / 24) * TAU), c[1] + r * Math.sin((i / 24) * TAU)]);
  return [pts];
}

/** 开放/闭合折线的描边轮廓（圆头圆角）。 */
export function strokePolyline(pts: Pt[], width: number, closed: boolean): MultiPolygon {
  const r = width / 2;
  const pieces: MultiPolygon[] = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) pieces.push([capsule(pts[i], pts[(i + 1) % pts.length], r)]);
  if (!closed && pts.length === 1) pieces.push([disc(pts[0], r)]);
  return unionAll(pieces);
}

function offsetPositive(mp: MultiPolygon, d: number): MultiPolygon {
  const pieces: MultiPolygon[] = [mp];
  for (const poly of mp) for (const ring of poly) {
    const simp = simplifyRing(ring, Math.min(2, d * 0.08));
    for (let i = 0; i < simp.length; i++) {
      pieces.push([capsule(simp[i], simp[(i + 1) % simp.length], d)]);
    }
  }
  return unionAll(pieces);
}

/** 路径偏移：d>0 外扩，d<0 内缩（补集法）。圆角连接。 */
export function offsetMulti(mp: MultiPolygon, d: number): MultiPolygon {
  if (!Number.isFinite(d)) throw new OutlineError('偏移距离不是有效数字');
  if (!mp.length || d === 0) return mp;
  if (d > 0) return offsetPositive(mp, d);
  const bb = multiBBox(mp);
  if (!bb) return [];
  const m = Math.abs(d) * 2 + 10;
  const frame: MultiPolygon = [[[
    [bb.x - m, bb.y - m], [bb.x + bb.w + m, bb.y - m],
    [bb.x + bb.w + m, bb.y + bb.h + m], [bb.x - m, bb.y + bb.h + m],
  ]]];
  const complement = pc.difference(frame, mp) as MultiPolygon;
  const grown = offsetPositive(complement, Math.abs(d));
  return pc.difference(frame, grown) as MultiPolygon;
}

/* ---------------- 图层轮廓提取 ---------------- */

export class OutlineError extends Error {}

function transformPt(l: Layer, x: number, y: number): Pt {
  // 局部坐标 (0..w, 0..h) -> 画板坐标：中心旋转 + flipX
  const cx = l.w / 2, cy = l.h / 2;
  let px = x - cx, py = y - cy;
  if (l.flipX) px = -px;
  if (l.flipY) py = -py;
  const rad = (l.rotation * Math.PI) / 180;
  const rx = px * Math.cos(rad) - py * Math.sin(rad);
  const ry = px * Math.sin(rad) + py * Math.cos(rad);
  return [l.x + cx + rx, l.y + cy + ry];
}
const mapMulti = (l: Layer, mp: MultiPolygon): MultiPolygon =>
  mp.map((poly) => poly.map((ring) => ring.map(([x, y]) => transformPt(l, x, y))));

function roundedRectRing(w: number, h: number, r: number): Ring {
  r = Math.min(r, w / 2, h / 2);
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [
    [w - r, r, -Math.PI / 2], [w - r, h - r, 0], [r, h - r, Math.PI / 2], [r, r, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return cleanRing(pts);
}
function ellipseRing(cx: number, cy: number, rx: number, ry: number): Ring {
  const pts: Pt[] = [];
  for (let i = 0; i < 64; i++) pts.push([cx + rx * Math.cos((i / 64) * TAU), cy + ry * Math.sin((i / 64) * TAU)]);
  return pts;
}

/** 锚点（0..100 归一化）采样为局部坐标折线。 */
export function anchorsToPolyline(anchors: PathAnchor[], closed: boolean, w: number, h: number): Pt[] {
  if (!anchors.length) return [];
  const P = (a: PathAnchor): Pt => [(a.x / 100) * w, (a.y / 100) * h];
  const H = (a: PathAnchor, handle?: [number, number] | null): Pt | null =>
    handle ? [((a.x + handle[0]) / 100) * w, ((a.y + handle[1]) / 100) * h] : null;
  const pts: Pt[] = [P(anchors[0])];
  const n = closed ? anchors.length : anchors.length - 1;
  for (let i = 0; i < n; i++) {
    const a = anchors[i], b = anchors[(i + 1) % anchors.length];
    const c1 = H(a, a.hOut), c2 = H(b, b.hIn);
    if (c1 || c2) cubic(P(a), c1 ?? P(a), c2 ?? P(b), P(b), pts);
    else pts.push(P(b));
  }
  return pts;
}

/** 元素 SVG（100 单位盒）-> 局部 MultiPolygon：填充形并集 + 描边形转轮廓。 */
function elementOutline(elementId: string): MultiPolygon {
  const svg = renderElement(elementId, '#000000', '#000000', '#000000');
  const attrOf = (attrs: string, name: string) => {
    const mm = new RegExp(`${name}="([^"]*)"`).exec(attrs);
    return mm ? mm[1] : null;
  };
  const shapeSubs = (tag: string, attrs: string): Subpath[] => {
    const num = (name: string) => parseFloat(attrOf(attrs, name) ?? '0') || 0;
    if (tag === 'path') return parseSvgPath(attrOf(attrs, 'd') ?? '');
    if (tag === 'circle') return [{ pts: ellipseRing(num('cx'), num('cy'), num('r'), num('r')), closed: true }];
    if (tag === 'ellipse') return [{ pts: ellipseRing(num('cx'), num('cy'), num('rx'), num('ry')), closed: true }];
    if (tag === 'rect') {
      const rx = parseFloat(attrOf(attrs, 'rx') ?? '0') || 0;
      return [{ pts: roundedRectRing(num('width'), num('height'), rx).map(([px, py]) => [px + num('x'), py + num('y')] as Pt), closed: true }];
    }
    return [];
  };
  // 先收集 clipPath 定义（pattern/checker 用）
  const clips = new Map<string, MultiPolygon>();
  for (const cm of svg.matchAll(/<clipPath id="([^"]+)">([\s\S]*?)<\/clipPath>/g)) {
    const pieces: MultiPolygon[] = [];
    for (const sm of cm[2].matchAll(/<(path|circle|ellipse|rect)\b([^>]*?)\/?>/g)) {
      pieces.push(subpathsToMulti(shapeSubs(sm[1], sm[2]).map((x) => ({ ...x, closed: true }))));
    }
    clips.set(cm[1], unionAll(pieces));
  }
  interface Ctx { fill: string | null; stroke: string | null; sw: number; opacity: number; clip: string | null }
  const stack: Ctx[] = [{ fill: '#000000', stroke: null, sw: 0, opacity: 1, clip: null }];
  const pieces: MultiPolygon[] = [];
  const tokenRe = /<(\/?)(g|path|circle|ellipse|rect|clipPath)\b([^>]*?)(\/?)>/g;
  let inClip = false;
  for (const m of svg.matchAll(tokenRe)) {
    const [, closing, tag, attrs, selfClose] = m;
    if (tag === 'clipPath') { inClip = !closing; continue; }
    if (inClip) continue;
    const parent = stack[stack.length - 1];
    if (tag === 'g') {
      if (closing) { if (stack.length > 1) stack.pop(); continue; }
      const clipUrl = /url\(#([^)]+)\)/.exec(attrOf(attrs, 'clip-path') ?? '');
      stack.push({
        fill: attrOf(attrs, 'fill') ?? parent.fill,
        stroke: attrOf(attrs, 'stroke') ?? parent.stroke,
        sw: parseFloat(attrOf(attrs, 'stroke-width') ?? '') || parent.sw,
        opacity: parent.opacity * (parseFloat(attrOf(attrs, 'opacity') ?? '1') || 0),
        clip: clipUrl ? clipUrl[1] : parent.clip,
      });
      if (selfClose) stack.pop();
      continue;
    }
    const fill = attrOf(attrs, 'fill') ?? parent.fill;
    const stroke = attrOf(attrs, 'stroke') ?? parent.stroke;
    const sw = parseFloat(attrOf(attrs, 'stroke-width') ?? '') || parent.sw;
    const opacity = parent.opacity * (parseFloat(attrOf(attrs, 'opacity') ?? '1') || 0);
    if (opacity < 0.15) continue;
    let subs = shapeSubs(tag, attrs);
    const transform = attrOf(attrs, 'transform');
    if (transform) {
      const rot = /rotate\((-?[\d.]+)(?:[ ,]+(-?[\d.]+)[ ,]+(-?[\d.]+))?\)/.exec(transform);
      if (rot) {
        const a = (parseFloat(rot[1]) * Math.PI) / 180;
        const cx = parseFloat(rot[2] ?? '50'), cy = parseFloat(rot[3] ?? '50');
        subs = subs.map((sub) => ({
          ...sub,
          pts: sub.pts.map(([x, y]) => {
            const dx = x - cx, dy = y - cy;
            return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)] as Pt;
          }),
        }));
      }
    }
    const local: MultiPolygon[] = [];
    if (fill && fill !== 'none') local.push(subpathsToMulti(subs.map((x) => ({ ...x, closed: true }))));
    if (stroke && stroke !== 'none' && sw > 0) {
      for (const sub of subs) local.push(strokePolyline(sub.pts, sw, sub.closed));
    }
    let merged = unionAll(local);
    const clip = parent.clip ? clips.get(parent.clip) : undefined;
    if (clip?.length && merged.length) merged = pc.intersection(merged, clip) as MultiPolygon;
    if (merged.length) pieces.push(merged);
  }
  const out = unionAll(pieces);
  if (!out.length) throw new OutlineError('该元素没有可提取的轮廓');
  return out;
}

/**
 * 图层在画板坐标系下的填充轮廓。
 * text/mascot/svg 图层不支持，抛 OutlineError（UI 给明确提示）。
 */
export function layerOutline(l: Layer): MultiPolygon {
  let local: MultiPolygon;
  switch (l.type) {
    case 'rect':
      local = l.cornerRadii
        ? subpathsToMulti(parseSvgPath(roundedRectPath(l.w, l.h, l.cornerRadii)).map((x) => ({ ...x, closed: true })))
        : [[roundedRectRing(l.w, l.h, l.radius)]];
      break;
    case 'polygon':
      local = subpathsToMulti(parseSvgPath(polygonPath(l.w, l.h, l.sides ?? 6)).map((x) => ({ ...x, closed: true })));
      break;
    case 'star':
      local = subpathsToMulti(parseSvgPath(starPath(l.w, l.h, l.sides ?? 5, l.innerRatio ?? 0.45)).map((x) => ({ ...x, closed: true })));
      break;
    case 'arc': {
      const sw = Math.max(6, l.strokeWidth || 36);
      const subs = parseSvgPath(arcPath(l.w, l.h, sw));
      local = unionAll(subs.map((x) => strokePolyline(x.pts, sw, false)));
      break;
    }
    case 'line': {
      const sw = Math.max(4, l.strokeWidth || 24);
      local = strokePolyline([[0, l.h / 2], [l.w, l.h / 2]], sw, false);
      break;
    }
    case 'pill': local = [[roundedRectRing(l.w, l.h, l.h / 2)]]; break;
    case 'circle': local = [[ellipseRing(l.w / 2, l.h / 2, l.w / 2, l.h / 2)]]; break;
    case 'ring': {
      const t = Math.max(8, Math.min(l.radius, Math.min(l.w, l.h) / 2 - 4));
      local = [[
        ellipseRing(l.w / 2, l.h / 2, l.w / 2, l.h / 2),
        ellipseRing(l.w / 2, l.h / 2, l.w / 2 - t, l.h / 2 - t),
      ]];
      break;
    }
    case 'blob': case 'spark': case 'heart': case 'leaf': case 'wave': case 'triangle': {
      const subs = parseSvgPath(UNIT_PATHS[l.type]!).map((s) => ({
        closed: true,
        pts: s.pts.map(([x, y]) => [(x / 100) * l.w, (y / 100) * l.h] as Pt),
      }));
      local = subpathsToMulti(subs);
      break;
    }
    case 'glyph': {
      const g = glyphById(l.glyphId ?? 'sparkles');
      const subs = parseSvgPath(g.d).map((s) => ({
        closed: s.closed,
        pts: s.pts.map(([x, y]) => [(x / 24) * l.w, (y / 24) * l.h] as Pt),
      }));
      if (g.fill) local = subpathsToMulti(subs.map((s) => ({ ...s, closed: true })));
      else {
        const sw24 = Math.max(0.8, Math.min(4.5, ((l.strokeWidth || 46) * 24) / Math.max(l.w, 1)));
        const width = sw24 * ((l.w + l.h) / 2 / 24);
        local = unionAll(subs.map((s) => strokePolyline(s.pts, width, s.closed)));
      }
      break;
    }
    case 'element': {
      const unit = elementOutline(l.elementId ?? 'spark');
      local = unit.map((poly) => poly.map((ring) =>
        ring.map(([x, y]) => [(x / 100) * l.w, (y / 100) * l.h] as Pt)));
      break;
    }
    case 'path': {
      if (l.pathPolygons?.length) {
        local = l.pathPolygons.map((poly) => poly.map((ring) =>
          ring.map(([x, y]) => [(x / 100) * l.w, (y / 100) * l.h] as Pt)));
      } else if (l.pathAnchors?.length) {
        const pts = anchorsToPolyline(l.pathAnchors, !!l.pathClosed, l.w, l.h);
        if (l.pathClosed) local = subpathsToMulti([{ pts, closed: true }]);
        else if (l.strokeWidth > 0) local = strokePolyline(pts, l.strokeWidth, false);
        else throw new OutlineError('开放路径没有填充轮廓：先闭合路径或给它描边');
      } else throw new OutlineError('路径图层为空');
      break;
    }
    default:
      throw new OutlineError(`「${l.name}」是${l.type === 'text' ? '文字' : l.type === 'mascot' ? '吉祥物脸' : 'AI SVG'}图层，不支持布尔/偏移，请先用形状或路径图层`);
  }
  if (!local.length) throw new OutlineError(`「${l.name}」轮廓为空`);
  return mapMulti(l, local);
}

/* ---------------- 布尔 / 描边转轮廓 / 偏移（图层级） ---------------- */

export type BooleanOp = 'union' | 'subtract' | 'intersect' | 'xor';
export const BOOLEAN_LABELS: Record<BooleanOp, string> = {
  union: '联集', subtract: '差集', intersect: '交集', xor: '异或',
};

/** layers 按 z 升序（数组序）。差集 = 最顶层减去其余全部。 */
export function booleanLayers(layers: Layer[], op: BooleanOp): MultiPolygon {
  if (layers.length < 2) throw new OutlineError('布尔运算至少需要选中 2 个图层');
  const outlines = layers.map(layerOutline);
  let result: MultiPolygon;
  if (op === 'union') result = unionAll(outlines);
  else if (op === 'intersect') result = pc.intersection(outlines[0], ...outlines.slice(1)) as MultiPolygon;
  else if (op === 'xor') result = pc.xor(outlines[0], ...outlines.slice(1)) as MultiPolygon;
  else {
    const top = outlines[outlines.length - 1];
    const rest = unionAll(outlines.slice(0, -1));
    result = pc.difference(top, rest) as MultiPolygon;
  }
  if (!result.length || multiArea(result) < 1) {
    throw new OutlineError(op === 'intersect' ? '交集为空：选中形状没有重叠区域' : '运算结果为空');
  }
  return result;
}

/** 描边转轮廓：闭合形 = 外扩半宽 − 内缩半宽的环带；开放路径/描边图标 = 描边轮廓本身。 */
export function strokeToOutline(l: Layer): MultiPolygon {
  if (l.type === 'path' && l.pathAnchors?.length && !l.pathClosed) {
    if (l.strokeWidth <= 0) throw new OutlineError('开放路径没有描边宽度');
    const pts = anchorsToPolyline(l.pathAnchors, false, l.w, l.h)
      .map(([x, y]) => transformPt(l, x, y));
    return strokePolyline(pts, l.strokeWidth, false);
  }
  if (l.type === 'glyph' && !glyphById(l.glyphId ?? '').fill) return layerOutline(l);
  if (l.strokeWidth <= 0) throw new OutlineError(`「${l.name}」描边宽度为 0，先在属性里给描边`);
  const outline = layerOutline(l);
  const outer = offsetMulti(outline, l.strokeWidth / 2);
  const inner = offsetMulti(outline, -l.strokeWidth / 2);
  const band = inner.length ? (pc.difference(outer, inner) as MultiPolygon) : outer;
  if (!band.length) throw new OutlineError('描边转轮廓结果为空');
  return band;
}

export function offsetLayer(l: Layer, d: number): MultiPolygon {
  const result = offsetMulti(layerOutline(l), d);
  if (!result.length || multiArea(result) < 1) {
    throw new OutlineError(d < 0 ? '内缩过头：形状已被完全吃掉' : '偏移结果为空');
  }
  return result;
}

/** MultiPolygon（画板坐标）-> 新 path 图层的几何（bbox + 0..100 归一化多边形）。 */
export function multiToLayerGeometry(mp: MultiPolygon): {
  x: number; y: number; w: number; h: number; pathPolygons: MultiPolygon;
} {
  const bb = multiBBox(mp);
  if (!bb || bb.w <= 0 || bb.h <= 0) throw new OutlineError('结果几何为空');
  const pathPolygons = mp.map((poly) => poly.map((ring) =>
    simplifyRing(cleanRing(ring), 0.6).map(([x, y]) =>
      [((x - bb.x) / bb.w) * 100, ((y - bb.y) / bb.h) * 100] as Pt)));
  return { x: Math.round(bb.x), y: Math.round(bb.y), w: Math.round(bb.w), h: Math.round(bb.h), pathPolygons };
}

/* ---------------- 形状构建器（Shape Builder） ---------------- */

/** 原子区域：被同一组图层覆盖、且连通的一块面（画板坐标）。 */
export interface ShapeBuilderRegion {
  id: string;
  mp: MultiPolygon;
  area: number;
  bbox: { x: number; y: number; w: number; h: number };
  /** 覆盖该区域的图层 id（z 升序，末位为最顶层，UI 可据此取色） */
  layerIds: string[];
}

export const SHAPE_BUILDER_MAX_LAYERS = 8;
export const SHAPE_BUILDER_MIN_AREA = 25;

const pcOp = (op: 'intersection' | 'difference', a: MultiPolygon, b: MultiPolygon): MultiPolygon => {
  try {
    return roundMulti(pc[op](roundMulti(a), roundMulti(b)) as MultiPolygon);
  } catch {
    const simp = (mp: MultiPolygon) => mp.map((poly) => poly.map((r) => simplifyRing(r, 0.8)));
    try {
      return roundMulti(pc[op](simp(a), simp(b)) as MultiPolygon);
    } catch {
      throw new OutlineError('形状构建器运算失败：轮廓过于复杂，请减少选中图层');
    }
  }
};

/** MultiPolygon 拆为连通分量（每块一个 Polygon，洞随外环），过滤退化块。 */
const splitComponents = (mp: MultiPolygon): MultiPolygon[] =>
  mp.filter((poly) => poly.length && multiArea([poly]) > 0.01).map((poly) => [poly]);

/**
 * 形状构建器原子区域：把选中图层（z 升序，最多 8 个，超出忽略——UI 应先限制选择数）
 * 的轮廓互相切割，得到互不重叠的原子面：每块面被覆盖的图层集合恒定。
 * 算法：逐层加入，新轮廓与已有区域逐块求交/差分裂，剩余部分自成新区域。
 * 面积 < 25 的碎屑区域丢弃；不可见图层跳过；不支持的图层类型抛 OutlineError（同布尔）。
 * 语义边界：本函数只算区域，点击区域合并/删除（以及落成新图层）由 UI 决定，
 * 合并用 mergeRegions / mergeShapeBuilderRegions，落层用 multiToLayerGeometry。
 */
export function shapeBuilderRegions(layers: Layer[]): ShapeBuilderRegion[] {
  const picked = layers.filter((l) => l.visible).slice(0, SHAPE_BUILDER_MAX_LAYERS);
  let regions: { mp: MultiPolygon; layerIds: string[] }[] = [];
  for (const layer of picked) {
    const outline = roundMulti(layerOutline(layer));
    const next: { mp: MultiPolygon; layerIds: string[] }[] = [];
    let rest = outline;
    for (const region of regions) {
      const inter = pcOp('intersection', region.mp, outline);
      for (const piece of splitComponents(inter)) {
        next.push({ mp: piece, layerIds: [...region.layerIds, layer.id] });
      }
      const diff = pcOp('difference', region.mp, outline);
      for (const piece of splitComponents(diff)) next.push({ mp: piece, layerIds: region.layerIds });
      if (rest.length) rest = pcOp('difference', rest, region.mp);
    }
    for (const piece of splitComponents(rest)) next.push({ mp: piece, layerIds: [layer.id] });
    regions = next;
  }
  return regions
    .map((r) => ({ ...r, area: multiArea(r.mp), bbox: multiBBox(r.mp) }))
    .filter((r): r is typeof r & { bbox: NonNullable<typeof r.bbox> } =>
      r.area >= SHAPE_BUILDER_MIN_AREA && r.bbox !== null)
    .sort((a, b) => b.area - a.area || a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x)
    .map((r, i) => ({ id: `region-${i + 1}`, mp: r.mp, area: r.area, bbox: r.bbox, layerIds: r.layerIds }));
}

/** 合并若干 MultiPolygon 为并集（形状构建器选中区域合并；空输入返回 []）。 */
export function mergeRegions(mps: MultiPolygon[]): MultiPolygon {
  return unionAll(mps.filter((m) => m.length));
}

/** 按区域 id 合并选中的原子区域（未知 id 忽略）；删除语义 = 合并未选区域，由 UI 决定。 */
export function mergeShapeBuilderRegions(regions: ShapeBuilderRegion[], selectedIds: Iterable<string>): MultiPolygon {
  const ids = new Set(selectedIds);
  return mergeRegions(regions.filter((r) => ids.has(r.id)).map((r) => r.mp));
}

/** 画板坐标点命中的原子区域（UI 点击拾取；区域互不重叠，至多命中一块）。 */
export function shapeBuilderRegionAt(regions: ShapeBuilderRegion[], pt: Pt): ShapeBuilderRegion | null {
  for (const region of regions) {
    for (const poly of region.mp) {
      if (poly.length && pointInRing(pt, poly[0])
        && !poly.slice(1).some((hole) => pointInRing(pt, hole))) return region;
    }
  }
  return null;
}

/* ---------------- 对齐 / 分布 / 镜像 / 圆角统一 ---------------- */

export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'middleY' | 'bottom';

/** 返回 id -> {x?,y?} 补丁。单选时相对画板，多选相对选区包围盒。 */
export function alignLayers(layers: Layer[], mode: AlignMode, board: { w: number; h: number }):
  Map<string, { x?: number; y?: number }> {
  const out = new Map<string, { x?: number; y?: number }>();
  if (!layers.length) return out;
  const single = layers.length === 1;
  const minX = single ? 0 : Math.min(...layers.map((l) => l.x));
  const maxX = single ? board.w : Math.max(...layers.map((l) => l.x + l.w));
  const minY = single ? 0 : Math.min(...layers.map((l) => l.y));
  const maxY = single ? board.h : Math.max(...layers.map((l) => l.y + l.h));
  for (const l of layers) {
    if (mode === 'left') out.set(l.id, { x: Math.round(minX) });
    else if (mode === 'right') out.set(l.id, { x: Math.round(maxX - l.w) });
    else if (mode === 'centerX') out.set(l.id, { x: Math.round((minX + maxX) / 2 - l.w / 2) });
    else if (mode === 'top') out.set(l.id, { y: Math.round(minY) });
    else if (mode === 'bottom') out.set(l.id, { y: Math.round(maxY - l.h) });
    else out.set(l.id, { y: Math.round((minY + maxY) / 2 - l.h / 2) });
  }
  return out;
}

/** 等距分布（间隙相等），3+ 图层。 */
export function distributeLayers(layers: Layer[], axis: 'x' | 'y'):
  Map<string, { x?: number; y?: number }> {
  const out = new Map<string, { x?: number; y?: number }>();
  if (layers.length < 3) return out;
  const sorted = [...layers].sort((a, b) => (axis === 'x' ? a.x - b.x : a.y - b.y));
  const start = axis === 'x' ? sorted[0].x : sorted[0].y;
  const last = sorted[sorted.length - 1];
  const end = axis === 'x' ? last.x + last.w : last.y + last.h;
  const totalSize = sorted.reduce((s, l) => s + (axis === 'x' ? l.w : l.h), 0);
  const gap = (end - start - totalSize) / (sorted.length - 1);
  let cursor = start;
  for (const l of sorted) {
    out.set(l.id, axis === 'x' ? { x: Math.round(cursor) } : { y: Math.round(cursor) });
    cursor += (axis === 'x' ? l.w : l.h) + gap;
  }
  return out;
}

/** 镜像复制的几何补丁：沿过轴心的竖/横轴翻转位置并切换 flipX（横轴镜像用 rotation 补偿）。 */
export function mirrorGeometry(l: Layer, axis: 'vertical' | 'horizontal', center: number):
  { x: number; y: number; flipX: boolean; rotation: number } {
  if (axis === 'vertical') {
    return { x: Math.round(2 * center - l.x - l.w), y: l.y, flipX: !l.flipX, rotation: -l.rotation };
  }
  // 横轴镜像 = 竖轴镜像 + 旋转 180° 的等价组合（保持 flipX 语义单一）
  return {
    x: l.x, y: Math.round(2 * center - l.y - l.h),
    flipX: !l.flipX, rotation: 180 - l.rotation,
  };
}

/* ---------------- 草图描摹 ---------------- */

export interface TraceOptions { threshold: number; invert: boolean; simplify: number }

/**
 * 二值化位图 -> 轮廓 MultiPolygon（像素坐标）。
 * 边界边追踪：收集前景/背景交界的有向边并串成闭合环，再按嵌套分洞。
 */
export function traceBitmap(
  width: number, height: number, luminance: Uint8ClampedArray | number[], opts: TraceOptions,
): MultiPolygon {
  const fg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const v = luminance[y * width + x];
    return opts.invert ? v > opts.threshold : v < opts.threshold;
  };
  // 有向边：前景在行进方向左侧（屏幕坐标 y 向下时取顺时针外环）
  const edges = new Map<string, Pt[]>();
  const key = (p: Pt) => `${p[0]},${p[1]}`;
  const addEdge = (a: Pt, b: Pt) => {
    const k = key(a);
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k)!.push(b);
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!fg(x, y)) continue;
    if (!fg(x, y - 1)) addEdge([x, y], [x + 1, y]);
    if (!fg(x + 1, y)) addEdge([x + 1, y], [x + 1, y + 1]);
    if (!fg(x, y + 1)) addEdge([x + 1, y + 1], [x, y + 1]);
    if (!fg(x - 1, y)) addEdge([x, y + 1], [x, y]);
  }
  const rings: Ring[] = [];
  while (edges.size) {
    const [startKey] = edges.entries().next().value as [string, Pt[]];
    const start = startKey.split(',').map(Number) as Pt;
    const ring: Pt[] = [start];
    let cur = start;
    for (;;) {
      const nexts = edges.get(key(cur));
      if (!nexts?.length) break;
      // 优先右转，避免对角相接时串错环
      const prev = ring.length > 1 ? ring[ring.length - 2] : null;
      let pick = 0;
      if (prev && nexts.length > 1) {
        const dirIn = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]);
        let bestScore = Infinity;
        nexts.forEach((nxt, idx) => {
          const dirOut = Math.atan2(nxt[1] - cur[1], nxt[0] - cur[0]);
          let turn = dirOut - dirIn;
          while (turn > Math.PI) turn -= TAU;
          while (turn < -Math.PI) turn += TAU;
          const score = Math.abs(turn - Math.PI / 2); // 偏好右转（y 向下）
          if (score < bestScore) { bestScore = score; pick = idx; }
        });
      }
      const nxt = nexts.splice(pick, 1)[0];
      if (!nexts.length) edges.delete(key(cur));
      if (nxt[0] === start[0] && nxt[1] === start[1]) break;
      ring.push(nxt);
      cur = nxt;
      if (ring.length > width * height * 4) break;
    }
    if (ring.length >= 4) rings.push(ring);
  }
  const eps = Math.max(0.5, opts.simplify);
  const simplified = rings
    .map((r) => simplifyRing([...r, r[0]], eps))
    .map(cleanRing)
    .filter((r) => r.length >= 3 && Math.abs(ringArea(r)) >= 4);
  return subpathsToMulti(simplified.map((pts) => ({ pts, closed: true })));
}
