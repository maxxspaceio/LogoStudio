/**
 * 纯布局几何：对齐 / 分布 / 镜像 / MultiPolygon -> 图层几何。
 * 从 geometry.ts 抽出到独立模块，使主包不静态引入 polygon-clipping
 * （布尔/偏移/描边转轮廓/描摹走 dynamic import('./geometry.ts')）。
 *
 * 注意：以下实现与 geometry.ts 中的同名函数为复制关系（geometry.ts
 * 本轮由另一 agent 并发修改，未在此去重）。整合时建议 geometry.ts
 * 改为 `export { alignLayers, distributeLayers, mirrorGeometry,
 * multiToLayerGeometry, BOOLEAN_LABELS, type BooleanOp, type Pt,
 * type MultiPolygon } from './layout.ts'` 并删除其本地副本，
 * 避免两处实现漂移。唯一差异：multiToLayerGeometry 空几何时
 * 这里抛普通 Error（geometry 版抛 OutlineError），消息相同。
 */
import type { Layer } from './model.ts';

export type Pt = [number, number];
export type Ring = Pt[];
export type Polygon = Ring[];
export type MultiPolygon = Polygon[];

export type BooleanOp = 'union' | 'subtract' | 'intersect' | 'xor';
export const BOOLEAN_LABELS: Record<BooleanOp, string> = {
  union: '联集', subtract: '差集', intersect: '交集', xor: '异或',
};

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function multiBBox(mp: MultiPolygon): { x: number; y: number; w: number; h: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Douglas-Peucker 简化闭合环（无重复首尾点）。 */
function simplifyRing(input: Pt[], epsilon: number): Pt[] {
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

/** MultiPolygon（画板坐标）-> 新 path 图层的几何（bbox + 0..100 归一化多边形）。 */
export function multiToLayerGeometry(mp: MultiPolygon): {
  x: number; y: number; w: number; h: number; pathPolygons: MultiPolygon;
} {
  const bb = multiBBox(mp);
  if (!bb || bb.w <= 0 || bb.h <= 0) throw new Error('结果几何为空');
  const pathPolygons = mp.map((poly) => poly.map((ring) =>
    simplifyRing(cleanRing(ring), 0.6).map(([x, y]) =>
      [((x - bb.x) / bb.w) * 100, ((y - bb.y) / bb.h) * 100] as Pt)));
  return { x: Math.round(bb.x), y: Math.round(bb.y), w: Math.round(bb.w), h: Math.round(bb.h), pathPolygons };
}

/* ---------------- 对齐 / 分布 / 镜像 ---------------- */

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
