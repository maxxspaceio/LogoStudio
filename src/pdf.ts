/**
 * 矢量 PDF 导出（v0.4.0 从 essentials 拆出）：依赖 geometry 轮廓提取
 * （polygon-clipping），单独成 chunk 按需加载，不进主包。
 */
import { artboardOf, type Project } from './model.ts';
import { layerOutline, OutlineError } from './geometry.ts';
import { hexToRgb } from './essentials.ts';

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

