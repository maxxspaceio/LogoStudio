/**
 * 图标验收检查（真实计算图层包围盒与颜色）：
 * 破边 / 误套圆角壳 / 安全区溢出 / 小尺寸可读 / 对比度。
 */
import { artboardOf, contrastRatio, normalizeHex, type Project } from './model.ts';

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
  const invalid = visible.filter((l) => ![l.x, l.y, l.w, l.h].every(Number.isFinite) || l.w <= 0 || l.h <= 0);
  if (invalid.length || !visible.length) {
    out.push({
      id: 'geometry-valid', name: '几何有效性', status: 'warn',
      detail: !visible.length ? '没有可见图层，标志为空' : `${invalid.length} 个图层坐标/尺寸无效：${invalid.map((l) => l.name).join('、')}`,
      fix: '删除或修复无效图层后再导出。',
    });
  }

  // 破边：前景层触及/越出画板边缘（iOS 满幅母版尤其忌讳主体破边）
  const bleeding = visible.filter((l) => l.x < 4 || l.y < 4 || l.x + l.w > w - 4 || l.y + l.h > h - 4);
  out.push({
    id: 'bleed', name: '破边检测',
    status: bleeding.length && !p.ipMode ? 'warn' : 'pass',
    detail: p.ipMode && bleeding.length
      ? `IP 模式有意出血裁切（${bleeding.length} 个图层贴边），属构图需要`
      : bleeding.length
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
    status: outside.length && !p.ipMode ? 'warn' : 'pass',
    detail: p.ipMode && outside.length
      ? 'IP 模式主体有意占满左下，安全区规则不适用；注意关键脸部别被系统遮罩切掉'
      : outside.length
      ? `${outside.length} 个图层超出安全区（${p.mode === 'icon' ? 'Android 66dp/108dp' : '内缩 10%'}）：${outside.map((l) => l.name).join('、')}`
      : '主体都在安全区内，各种遮罩裁切都不会切掉关键内容',
    fix: '缩小或内移主体到安全区虚线内；Android 导出前景会自动缩进安全区。',
  });

  // 小尺寸可读：小图层数量 + 主体占比
  const tiny = visible.filter((l) => Math.min(l.w, l.h) < 56);
  const main = [...visible].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const coverage = main ? (main.w * main.h) / (w * h) : 0;
  const smallWarn = !main || tiny.length >= 4 || coverage < 0.12;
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
  // IP 吉祥物规则（建议项）：恰好三色语义色 / 大轮廓占比 / 无脆弱细节
  if (p.ipMode) {
    const colors = semanticColors(p);
    out.push({
      id: 'ip-colors', name: 'IP 三色规则',
      status: colors.length <= 3 ? 'pass' : 'warn',
      detail: `语义色 ${colors.length} 种：${colors.join(' / ') || '无'}（IP 模式应恰好 3 种：主体基色 + 次色 + 纯色背景）`,
      fix: '把多余颜色并入三色：脸部可用背景色负空间，腮红/高光不要引入第四色。',
    });
    const fill = main ? Math.min(main.w, w) / w : 0;
    const lowerLeft = main !== undefined && main.x < w * 0.08 && main.y + main.h > h * 0.92;
    out.push({
      id: 'ip-silhouette', name: 'IP 大轮廓',
      status: fill >= 0.82 && lowerLeft ? 'pass' : 'warn',
      detail: `主体宽度约占画布 ${Math.round(fill * 100)}%（建议 85–95%），${lowerLeft ? '已从左下探入并被边缘裁切' : '尚未形成左下探入构图'}`,
      fix: '放大主体到画布 85–95%，从左下角探入，让左/下边缘裁掉一部分轮廓。',
    });
    const fragile = visible.filter((l) => Math.min(l.w, l.h) < 70);
    out.push({
      id: 'ip-detail', name: 'IP 细节克制',
      status: fragile.length <= 1 && visible.length <= 8 ? 'pass' : 'warn',
      detail: `图层 ${visible.length} 个（建议 4–7 个大形状），脆弱小图层 ${fragile.length} 个`,
      fix: '删掉非必要线条与小装饰，只留粗圆的大形状；尖角改圆角。',
    });
  }
  // 交付清单：单色测试 / 16px / 安全区留白 / 最小尺寸
  const gradientLayers = visible.filter((l) => l.fillType === 'gradient' || l.gloss > 0 || l.shadowBlur > 0);
  out.push({
    id: 'mono-test', name: '单色测试',
    status: gradientLayers.length ? 'warn' : 'pass',
    detail: gradientLayers.length
      ? `${gradientLayers.length} 个图层依赖渐变/高光/阴影，单色印刷/刻章时需用「单色黑」变体确认轮廓成立`
      : '无渐变/效果依赖，单色下轮廓成立',
    fix: '在变体区查看单色黑与反白版，轮廓不成立就加粗/简化。',
  });
  const at16 = visible.filter((l) => Math.min(l.w, l.h) / w * 16 < 1.2);
  out.push({
    id: 'tiny-16', name: '16px 测试',
    status: at16.length >= 3 ? 'warn' : 'pass',
    detail: `16px 下不足 1.2px 的细节图层 ${at16.length} 个（favicon 尺寸会糊掉）`,
    fix: 'favicon 用简化版：只留主体轮廓，删小装饰。',
  });
  if (visible.length) {
    const minX = Math.min(...visible.map((l) => l.x)), maxX = Math.max(...visible.map((l) => l.x + l.w));
    const minY = Math.min(...visible.map((l) => l.y)), maxY = Math.max(...visible.map((l) => l.y + l.h));
    const clear = Math.min(minX, minY, w - maxX, h - maxY);
    const need = Math.max(maxX - minX, maxY - minY) / 4;
    out.push({
      id: 'clearspace', name: '安全区留白（品牌规范）',
      status: clear >= need * 0.6 || p.mode === 'icon' ? 'pass' : 'warn',
      detail: `内容四周最小留白 ${Math.round(clear)}px，规范建议 ≥ 标志尺寸 1/4（约 ${Math.round(need)}px）`,
      fix: '应用时四周至少留 x = 标志高 1/4，不要贴边排版。',
    });
    out.push({
      id: 'minsize', name: '最小尺寸',
      status: 'pass',
      detail: '建议最小使用：印刷 ≥ 12mm、屏幕 ≥ 24px；更小只用图标版。',
      fix: '小尺寸场景切换到 App 图标变体。',
    });
  }
  return out;
}

/** 语义色：背景 + 可见图层填充/描边/脸部墨色（脸部白色高光等负空间不计）。 */
export function semanticColors(p: Project): string[] {
  const set = new Set<string>();
  const add = (c?: string) => {
    if (!c) return;
    const hex = normalizeHex(c, '');
    if (hex) set.add(hex);
  };
  if (!p.bg.transparent) { add(p.bg.c1); if (p.bg.fillType === 'gradient') add(p.bg.c2); }
  for (const l of p.layers) {
    if (!l.visible) continue;
    if (l.type === 'mascot') {
      add(l.strokeColor);
      if (l.cheeks) add(l.c1);
      continue;
    }
    add(l.c1);
    if (l.fillType === 'gradient') add(l.c2);
    for (const stop of l.gradientStops ?? []) add(stop.color);
    if (l.strokeWidth > 0) add(l.strokeColor);
    if (l.stickerWidth > 0) add(l.stickerColor);
  }
  return [...set];
}
