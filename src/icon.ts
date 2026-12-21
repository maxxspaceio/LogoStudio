export interface Palette { name: string; c1: string; c2: string; ink: string }

export const palettes: Palette[] = [
  { name: '天空蓝', c1: '#2FA3F0', c2: '#0E5FD3', ink: '#FFFFFF' },
  { name: '翡翠绿', c1: '#34D399', c2: '#059669', ink: '#FFFFFF' },
  { name: '珊瑚橙', c1: '#FB923C', c2: '#EA580C', ink: '#FFFFFF' },
  { name: '葡萄紫', c1: '#A78BFA', c2: '#7C3AED', ink: '#FFFFFF' },
  { name: '玫瑰红', c1: '#FB7185', c2: '#E11D48', ink: '#FFFFFF' },
  { name: '深海', c1: '#155E75', c2: '#0B2A4A', ink: '#7DD3FC' },
  { name: '墨黑金', c1: '#374151', c2: '#111827', ink: '#F5B544' },
  { name: '薄荷', c1: '#5EEAD4', c2: '#0D9488', ink: '#FFFFFF' },
];

export type ConceptId = 1 | 2 | 3;
export type BgShape = 'squircle' | 'circle' | 'none';

/** 参考优秀图标拼图提炼的 4 种风格（只借鉴通用规律，不复制具体图标）。 */
export type StyleId = 'mascot' | 'minimal' | 'abstract' | 'soft3d';
export const styles: { id: StyleId; name: string; hint: string }[] = [
  { id: 'mascot', name: '萌系吉祥物', hint: '大眼睛+微笑' },
  { id: 'minimal', name: '极简字母', hint: '纯色大留白' },
  { id: 'abstract', name: '渐变抽象', hint: '色块+星芒' },
  { id: 'soft3d', name: '立体质感', hint: '高光+投影' },
];

export interface EditOptions {
  palette: number;
  c1: string;
  c2: string;
  bg: BgShape;
  radius: number;
  scale: number;
  showName: boolean;
  bold: boolean;
  style: StyleId;
}

export const defaultEdit: EditOptions = {
  palette: 0, c1: palettes[0].c1, c2: palettes[0].c2,
  bg: 'squircle', radius: 224, scale: 1, showName: true, bold: true, style: 'mascot',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function initialOf(name: string): string {
  const m = name.trim().match(/[\p{L}\p{N}]/u);
  return m ? m[0].toUpperCase() : 'A';
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export type SymbolId = 'download' | 'chat' | 'music' | 'image' | 'video' | 'shop' | 'finance' | 'health' | 'travel' | 'food' | 'study' | 'tool' | 'abstract';

const keywordMap: [SymbolId, string[]][] = [
  ['download', ['下载', '保存', 'download', 'save', 'fetch']],
  ['chat', ['聊天', '消息', '社交', '通讯', 'chat', 'message', 'social']],
  ['music', ['音乐', '歌曲', '音频', 'music', 'song', 'audio']],
  ['video', ['视频', '播放', '影视', 'video', 'play', 'movie']],
  ['image', ['图片', '照片', '相册', 'image', 'photo', 'picture']],
  ['shop', ['购物', '商城', '电商', 'shop', 'store', 'buy']],
  ['finance', ['记账', '理财', '金融', '支付', 'finance', 'money', 'pay']],
  ['health', ['健康', '运动', '健身', '医疗', 'health', 'fitness']],
  ['travel', ['旅行', '旅游', '出行', 'travel', 'trip']],
  ['food', ['美食', '外卖', '餐饮', 'food', 'eat']],
  ['study', ['学习', '教育', '读书', 'study', 'learn', 'book']],
  ['tool', ['工具', '效率', '设置', 'tool', 'utility']],
];

export function symbolFor(func: string): SymbolId {
  const f = func.toLowerCase();
  for (const [id, words] of keywordMap) if (words.some((w) => f.includes(w))) return id;
  return 'abstract';
}

/** 在 1024 画布中心绘制功能符号（描边风）。 */
function symbolSvg(id: SymbolId, color: string, cx = 512, cy = 470, s = 1): string {
  const t = `transform="translate(${cx} ${cy}) scale(${s}) translate(-512 -470)"`;
  const st = `fill="none" stroke="${color}" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"`;
  switch (id) {
    case 'download': return `<g ${t}><path d="M512 300 V580 M400 476 L512 588 L624 476" ${st}/><path d="M360 660 H664" ${st}/></g>`;
    case 'chat': return `<g ${t}><path d="M320 320 H704 V580 H470 L360 680 V580 H320 Z" ${st}/><circle cx="430" cy="450" r="26" fill="${color}"/><circle cx="512" cy="450" r="26" fill="${color}"/><circle cx="594" cy="450" r="26" fill="${color}"/></g>`;
    case 'music': return `<g ${t}><path d="M560 300 V560" ${st}/><path d="M560 300 L700 340 V600" ${st}/><circle cx="470" cy="570" r="62" ${st}/><circle cx="610" cy="610" r="62" ${st}/></g>`;
    case 'image': return `<g ${t}><rect x="300" y="320" width="424" height="320" rx="40" ${st}/><circle cx="420" cy="430" r="36" fill="${color}"/><path d="M330 610 L480 480 L580 560 L640 510 L694 610" ${st}/></g>`;
    case 'video': return `<g ${t}><rect x="300" y="330" width="424" height="300" rx="44" ${st}/><path d="M470 410 L610 480 L470 550 Z" fill="${color}"/></g>`;
    case 'shop': return `<g ${t}><path d="M350 400 H674 L640 680 H384 Z" ${st}/><path d="M440 400 C440 300 584 300 584 400" ${st}/></g>`;
    case 'finance': return `<g ${t}><path d="M340 660 H700" ${st}/><path d="M420 660 V540 M520 660 V440 M620 660 V340" ${st}/></g>`;
    case 'health': return `<g ${t}><path d="M512 640 C380 540 330 460 330 390 C330 320 390 280 450 300 C480 310 500 330 512 350 C524 330 544 310 574 300 C634 280 694 320 694 390 C694 460 644 540 512 640 Z" ${st}/></g>`;
    case 'travel': return `<g ${t}><path d="M260 520 L780 280 L580 720 L490 560 Z" ${st}/><path d="M490 560 L780 280" ${st}/></g>`;
    case 'food': return `<g ${t}><path d="M300 580 C300 430 400 340 512 340 C624 340 724 430 724 580" ${st}/><path d="M270 640 H754" ${st}/><circle cx="512" cy="300" r="24" fill="${color}"/></g>`;
    case 'study': return `<g ${t}><path d="M512 360 C440 320 360 320 300 340 V640 C360 620 440 620 512 660 C584 620 664 620 724 640 V340 C664 320 584 320 512 360 Z" ${st}/><path d="M512 360 V660" ${st}/></g>`;
    case 'tool': return `<g ${t}><path d="M330 400 H694 M330 560 H694" ${st}/><circle cx="470" cy="400" r="42" ${st}/><circle cx="580" cy="560" r="42" ${st}/></g>`;
    default: return `<g ${t}><circle cx="440" cy="450" r="130" ${st}/><circle cx="590" cy="520" r="130" ${st}/></g>`;
  }
}

function bgSvg(o: EditOptions): string {
  if (o.bg === 'none') return '';
  const fill = o.style === 'minimal' ? o.c2 : 'url(#bg)';
  if (o.bg === 'circle') return `<circle cx="512" cy="512" r="480" fill="${fill}"/>`;
  return `<rect x="32" y="32" width="960" height="960" rx="${o.radius}" fill="${fill}"/>`;
}

/** 风格装饰层：返回图形下方与上方的叠加元素。 */
function styleLayers(o: EditOptions, c1: string, c2: string): { behind: string; front: string; filter: string } {
  if (o.style === 'mascot') {
    const face = `<g><ellipse cx="452" cy="462" rx="27" ry="36" fill="#12233A"/><ellipse cx="572" cy="462" rx="27" ry="36" fill="#12233A"/><circle cx="461" cy="450" r="9" fill="#FFFFFF"/><circle cx="581" cy="450" r="9" fill="#FFFFFF"/><path d="M474 532 Q512 566 550 532" fill="none" stroke="#12233A" stroke-width="20" stroke-linecap="round"/></g>`;
    const glow = `<ellipse cx="390" cy="280" rx="280" ry="150" fill="#FFFFFF" opacity="0.16" transform="rotate(-18 390 280)"/>`;
    return { behind: glow, front: face, filter: '' };
  }
  if (o.style === 'abstract') {
    const blobs = `<g filter="url(#blur)"><circle cx="330" cy="320" r="210" fill="${c1}" opacity="0.75"/><circle cx="700" cy="620" r="240" fill="${c2}" opacity="0.75"/><circle cx="620" cy="300" r="130" fill="#FFFFFF" opacity="0.5"/></g>`;
    const sparkle = `<path d="M770 210 L792 278 L860 300 L792 322 L770 390 L748 322 L680 300 L748 278 Z" fill="#FFFFFF" opacity="0.95"/>`;
    return { behind: blobs, front: sparkle, filter: '' };
  }
  if (o.style === 'soft3d') {
    const glow = `<ellipse cx="380" cy="270" rx="300" ry="160" fill="#FFFFFF" opacity="0.20" transform="rotate(-18 380 270)"/>`;
    return { behind: glow, front: '', filter: ' filter="url(#shadow)"' };
  }
  return { behind: '', front: '', filter: '' };
}

/** 通用生成：名称 + 功能 -> 3 个 logo 方案（纯 SVG 代码）。 */
export function buildLogo(concept: ConceptId, name: string, func: string, o: EditOptions, seed = 0, size = 1024): string {
  const pal = palettes[((Math.round(o.palette + seed) % palettes.length) + palettes.length) % palettes.length];
  const c1 = seed === 0 ? o.c1 : pal.c1;
  const c2 = seed === 0 ? o.c2 : pal.c2;
  const ink = o.bg === 'none' ? c2 : pal.ink;
  const sym = symbolFor(func);
  const initial = initialOf(name);
  const rot = (hash(name + func + seed) % 40) - 20;
  const font = `font-family="system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif" font-weight="${o.bold ? 700 : 400}"`;
  const wordmark = o.showName && name.trim()
    ? `<text x="512" y="848" text-anchor="middle" font-size="104" fill="${ink}" ${font}>${esc(name.trim())}</text>` : '';
  const layers = styleLayers(o, c1, c2);
  const clipShape = o.bg === 'circle'
    ? `<circle cx="512" cy="512" r="480"/>`
    : `<rect x="32" y="32" width="960" height="960" rx="${o.radius}"/>`;
  const behind = o.bg === 'none' ? layers.behind : `<g clip-path="url(#bgclip)">${layers.behind}</g>`;
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#000000" flood-opacity="0.28"/></filter><filter id="blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="60"/></filter><clipPath id="bgclip">${clipShape}</clipPath></defs>${bgSvg(o)}${behind}`;

  if (concept === 1) {
    // 字母标：首字母 + 功能符号小徽章
    const badgeBg = o.bg === 'none' ? c2 : '#FFFFFF';
    const badgeInk = o.bg === 'none' ? '#FFFFFF' : c2;
    const face = layers.front;
    return `${head}<g${layers.filter}><text x="512" y="600" text-anchor="middle" font-size="430" fill="${ink}" ${font}>${esc(initial)}</text></g>${face}<circle cx="720" cy="720" r="118" fill="${badgeBg}"/>${symbolSvg(sym, badgeInk, 720, 720, 0.34)}</svg>`;
  }
  if (concept === 2) {
    // 符号标：功能符号 + 名称
    return `${head}<g${layers.filter}>${symbolSvg(sym, ink, 512, o.showName ? 440 : 512, o.scale)}</g>${layers.front}${wordmark}</svg>`;
  }
  // 抽象几何标：按名称哈希旋转的几何图形 + 名称
  return `${head}<g${layers.filter} transform="rotate(${rot} 512 460)"><rect x="362" y="310" width="300" height="300" rx="64" fill="none" stroke="${ink}" stroke-width="48"/><circle cx="512" cy="460" r="86" fill="${ink}"/></g>${layers.front}${wordmark}</svg>`;
}

export function svgToPng(svg: string, size: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const vb = /viewBox\s*=\s*"[\d.\s,-]+?\s([\d.]+)\s([\d.]+)"/.exec(svg);
      const iw = vb ? parseFloat(vb[1]) : img.naturalWidth || size;
      const ih = vb ? parseFloat(vb[2]) : img.naturalHeight || size;
      canvas.width = Math.max(1, Math.round(size));
      canvas.height = Math.max(1, Math.round(size * (ih / Math.max(1, iw))));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 导出失败'))), 'image/png');
    };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

export async function pngToIco(png: Blob, size = 256): Promise<Blob> {
  const buf = new Uint8Array(await png.arrayBuffer());
  const header = new DataView(new ArrayBuffer(22));
  header.setUint16(2, 1, true);
  header.setUint16(4, 1, true);
  size = Math.round(Math.min(256, Math.max(1, Number.isFinite(size) ? size : 256)));
  header.setUint8(6, size >= 256 ? 0 : size);
  header.setUint8(7, size >= 256 ? 0 : size);
  header.setUint16(10, 1, true);
  header.setUint16(12, 32, true);
  header.setUint32(14, buf.length, true);
  header.setUint32(18, 22, true);
  return new Blob([header.buffer, buf], { type: 'image/x-icon' });
}

export function download(name: string, blob: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
