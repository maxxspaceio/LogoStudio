/**
 * 文字转轮廓：opentype.js + 内置 Inter Bold（OFL 授权，拉丁字符）。
 * 中文不在内置字体内：明确报错，UI 提供描摹近似兜底（标注 approximate）。
 */
// @ts-expect-error opentype.js 无官方类型
import opentype from 'opentype.js';

export interface TextOutlineResult {
  d: string;
  width: number;
  height: number;
  missing: string[];
}

export function textToOutline(fontBuffer: ArrayBuffer, text: string, fontSize: number, letterSpacing = 0): TextOutlineResult {
  const font = (opentype.default ?? opentype).parse(fontBuffer);
  const missing: string[] = [];
  for (const ch of text) {
    if (ch.trim() && font.charToGlyph(ch).index === 0) missing.push(ch);
  }
  if (missing.length) {
    return { d: '', width: 0, height: 0, missing: [...new Set(missing)] };
  }
  const scale = fontSize / font.unitsPerEm;
  let x = 0;
  const parts: string[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ch of text) {
    const glyph = font.charToGlyph(ch);
    const path = glyph.getPath(x, 0, fontSize);
    const bb = path.getBoundingBox();
    if (bb.x1 !== Infinity) {
      minX = Math.min(minX, bb.x1); maxX = Math.max(maxX, bb.x2);
      minY = Math.min(minY, bb.y1); maxY = Math.max(maxY, bb.y2);
    }
    parts.push(path.toPathData(2));
    x += glyph.advanceWidth * scale + letterSpacing;
  }
  return {
    d: parts.join(' '),
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    missing: [],
  };
}
