/**
 * 图标验收检查（真实计算图层包围盒与颜色）：
 * 破边 / 误套圆角壳 / 安全区溢出 / 小尺寸可读 / 对比度。
 */
import { artboardOf, contrastRatio, type Project } from './model.ts';

export interface CheckResult {
  id: string;
  name: string;
  status: 'pass' | 'warn';
  detail: string;
  fix: string;
}

export function runChecks(p: Project): CheckResult[] {
  const { w, h } = artboardOf(p);
  const visible = p.layers.filter((l) => l.visible);
  const out: CheckResult[] = [];

  // 破边：前景层触及/越出画板边缘（iOS 满幅母版尤其忌讳主体破边）
  const bleeding = visible.filter((l) => l.x < 4 || l.y < 4 || l.x + l.w > w - 4 || l.y + l.h > h - 4);
  out.push({
    id: 'bleed', name: '破边检测',
    status: bleeding.length ? 'warn' : 'pass',
    detail: bleeding.length
      ? `${bleeding.length} 个图层贴边/越界：${bleeding.map((l) => l.name).join('、')}`
      : '所有前景图层都在画板内，未破边',
    fix: '把主体内收，至少留出画布 6% 的呼吸边距；背景色块除外可删此层或改背景。',
  });

  // 误套圆角壳：iOS 满幅母版不应烘焙圆角
  const bakedShell = p.mode === 'icon' && !p.bg.transparent && p.bg.radius > 0;
  out.push({
    id: 'shell', name: '圆角壳检查',
    status: bakedShell ? 'warn' : 'pass',
    detail: bakedShell
      ? `当前背景圆角 r=${Math.round(p.bg.radius)}，导出 PNG 会烘焙圆角壳；iOS 母版应为满幅直角，系统自动裁圆角`
      : '未烘焙圆角壳（或为透明/Logo 模式）',
    fix: 'iOS 导出请用「iOS 满幅母版」预设（自动直角满幅）；macOS 才用内收 Squircle。',
  });

  // 安全区：Android Adaptive 66/108 安全区 + 通用内缩 10%
  const safe = p.mode === 'icon' ? (1 - 66 / 108) / 2 : 0.1;
  const sx = w * safe, sy = h * safe;
  const outside = visible.filter((l) => l.x < sx || l.y < sy || l.x + l.w > w - sx || l.y + l.h > h - sy);
  out.push({
    id: 'safezone', name: '安全区检查',
    status: outside.length ? 'warn' : 'pass',
    detail: outside.length
      ? `${outside.length} 个图层超出安全区（${p.mode === 'icon' ? 'Android 66dp/108dp' : '内缩 10%'}）：${outside.map((l) => l.name).join('、')}`
      : '主体都在安全区内，各种遮罩裁切都不会切掉关键内容',
    fix: '缩小或内移主体到安全区虚线内；Android 导出前景会自动缩进安全区。',
  });

  // 小尺寸可读：小图层数量 + 主体占比
  const tiny = visible.filter((l) => Math.min(l.w, l.h) < 56);
  const main = [...visible].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const coverage = main ? (main.w * main.h) / (w * h) : 0;
  const smallWarn = tiny.length >= 4 || (main !== undefined && coverage < 0.12);
  out.push({
    id: 'small', name: '小尺寸可读（32px）',
    status: smallWarn ? 'warn' : 'pass',
    detail: `细小图层 ${tiny.length} 个；主体占比约 ${Math.round(coverage * 100)}%（建议 35–70%）`,
    fix: '删减/放大细节，主体放大到画布 60–80%，32px 预览里仍能一眼认出。',
  });

  // 对比度：主体/文字 vs 背景
  if (!p.bg.transparent && main) {
    const ratio = contrastRatio(main.c1, p.bg.c1);
    out.push({
      id: 'contrast', name: '对比度',
      status: ratio >= 2.2 ? 'pass' : 'warn',
      detail: `主体色 ${main.c1} 与背景 ${p.bg.c1} 对比度约 ${ratio.toFixed(2)}:1`,
      fix: '拉开明暗差：深底配亮主体，或给主体加描边/阴影；玻璃外观也要保证底板足够不透明。',
    });
  } else {
    out.push({
      id: 'contrast', name: '对比度',
      status: 'pass',
      detail: p.bg.transparent ? '透明背景：请分别在浅色/深色底预览确认可读' : '无前景图层，跳过对比度计算',
      fix: '用预览条的深色底 64px 检查一遍。',
    });
  }
  // 设计原则（建议项）：核心元素数 / 留白 / 单一焦点 / 线宽一致
  const coreCount = visible.filter((l) => l.type !== 'text').length;
  const covered = visible.reduce((sum, l) => sum + Math.min(l.w * l.h, w * h), 0) / (w * h);
  const negative = Math.max(0, 1 - Math.min(1, covered));
  const strokeWidths = visible.filter((l) => l.strokeWidth > 0).map((l) => Math.round(l.strokeWidth));
  const strokeSpread = strokeWidths.length > 1 ? Math.max(...strokeWidths) - Math.min(...strokeWidths) : 0;
  out.push({
    id: 'principles', name: '设计原则（建议）',
    status: coreCount <= 6 && negative >= 0.25 ? 'pass' : 'warn',
    detail: `核心元素 ${coreCount} 个（建议 1–2 个主体）；留白约 ${Math.round(negative * 100)}%（建议 40–50%）；线宽种类 ${new Set(strokeWidths).size} 种${strokeSpread > 30 ? `，跨度 ${strokeSpread} 偏大` : ''}`,
    fix: '删到单一焦点、放大留白、统一线宽；不对称可以制造张力，但别堆元素。',
  });
  return out;
}
