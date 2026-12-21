/**
 * 真实资产导出包的纯逻辑部分：manifest / Contents.json / choices.md 生成。
 * PNG 栅格化与 zip 组装在 App 层完成；此处可被 Node check 直接验证。
 */
import type { Project } from './model.ts';
import type { CheckResult } from './checks.ts';

export function webManifest(name: string): string {
  return JSON.stringify({
    name: name || 'App',
    short_name: (name || 'App').slice(0, 12),
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-1024.png', sizes: '1024x1024', type: 'image/png' },
    ],
    theme_color: '#ffffff',
    background_color: '#ffffff',
    display: 'standalone',
  }, null, 2);
}

export function headSnippet(): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png">',
    '<link rel="icon" type="image/png" sizes="64x64" href="/icon-64.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">',
    '<link rel="manifest" href="/site.webmanifest">',
  ].join('\n');
}

export interface IosIconEntry { size: string; idiom: string; filename: string; scale: string }
export const IOS_ICON_SIZES: { px: number; size: string; idiom: string; scale: string }[] = [
  { px: 1024, size: '1024x1024', idiom: 'ios-marketing', scale: '1x' },
  { px: 180, size: '60x60', idiom: 'iphone', scale: '3x' },
  { px: 120, size: '60x60', idiom: 'iphone', scale: '2x' },
  { px: 167, size: '83.5x83.5', idiom: 'ipad', scale: '2x' },
  { px: 152, size: '76x76', idiom: 'ipad', scale: '2x' },
  { px: 120, size: '40x40', idiom: 'iphone', scale: '3x' },
  { px: 80, size: '40x40', idiom: 'iphone', scale: '2x' },
  { px: 87, size: '29x29', idiom: 'iphone', scale: '3x' },
  { px: 58, size: '29x29', idiom: 'iphone', scale: '2x' },
  { px: 40, size: '20x20', idiom: 'iphone', scale: '2x' },
  { px: 60, size: '20x20', idiom: 'iphone', scale: '3x' },
];

export function iosContentsJson(): string {
  const images: IosIconEntry[] = IOS_ICON_SIZES.map((s) => ({
    size: s.size, idiom: s.idiom, filename: `icon-${s.px}.png`, scale: s.scale,
  }));
  return JSON.stringify({ images, info: { version: 1, author: 'Icon Studio' } }, null, 2);
}

export const MACOS_ICONSET: { px: number; filename: string }[] = [
  { px: 16, filename: 'icon_16x16.png' },
  { px: 32, filename: 'icon_16x16@2x.png' },
  { px: 32, filename: 'icon_32x32.png' },
  { px: 64, filename: 'icon_32x32@2x.png' },
  { px: 128, filename: 'icon_128x128.png' },
  { px: 256, filename: 'icon_128x128@2x.png' },
  { px: 256, filename: 'icon_256x256.png' },
  { px: 512, filename: 'icon_256x256@2x.png' },
  { px: 512, filename: 'icon_512x512.png' },
  { px: 1024, filename: 'icon_512x512@2x.png' },
];

export function choicesMd(
  project: Project,
  checks: CheckResult[],
  extra: { style?: string; prompt?: string; date?: string } = {},
): string {
  const date = extra.date ?? new Date().toISOString().slice(0, 10);
  const lines = [
    `# ${project.name} — 图标选择记录`,
    '',
    `- 导出日期：${date}`,
    `- 选中候选：${project.selectedOption ?? '（画布当前设计，未标记候选编号）'}`,
    `- 画板模式：${project.mode}`,
    `- 背景：${project.bg.transparent ? '透明' : `${project.bg.c1} → ${project.bg.c2}`}`,
    `- 图层数：${project.layers.length}`,
    extra.style ? `- 风格：${extra.style}` : '',
    '',
    '## 验收检查',
    ...checks.map((c) => `- [${c.status === 'pass' ? 'x' : ' '}] ${c.name}：${c.detail}`),
    '',
    '## 说明',
    '- 候选未选定前不覆盖生产图标；最终 Web/iOS PNG 为方形不透明，圆角由系统遮罩统一裁切。',
    '- 参考图仅用于风格，不复制商标与构图。',
  ].filter(Boolean);
  if (extra.prompt) {
    lines.push('', '## AI 提示词（外部图像模型）', '', '```', extra.prompt, '```');
  }
  return lines.join('\n') + '\n';
}
