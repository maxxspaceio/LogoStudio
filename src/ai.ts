export interface AiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface AiConcept {
  title: string;
  rationale: string;
  svg: string;
}

const LS_KEY = 'logo-designer-ai-settings';

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '', ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' };
}

export function saveAiSettings(s: AiSettings) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* 配额满时不崩溃 */ }
}

const ALLOWED_TAGS = new Set([
  'svg', 'defs', 'lineargradient', 'radialgradient', 'stop', 'g', 'path', 'rect', 'circle',
  'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'title', 'desc',
]);

/**
 * 清洗模型返回的 SVG：只保留白名单标签，移除事件属性与 javascript: 链接。
 * 在浏览器用 DOMParser；在 Node 测试环境用正则兜底。
 */
export function sanitizeSvg(input: string): string | null {
  const start = input.indexOf('<svg');
  const end = input.lastIndexOf('</svg>');
  if (start < 0 || end < 0) return null;
  let svg = input.slice(start, end + 6);

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
    const walk = (el: Element) => {
      for (const child of Array.from(el.children)) {
        if (!ALLOWED_TAGS.has(child.tagName.toLowerCase())) { child.remove(); continue; }
        walk(child);
      }
      for (const attr of Array.from(el.attributes)) {
        const n = attr.name.toLowerCase();
        const v = attr.value.trim().toLowerCase();
        if (n.startsWith('on') || n === 'style' || ((n === 'href' || n === 'xlink:href') && !v.startsWith('#')) || v.includes('javascript:')) {
          el.removeAttribute(attr.name);
        }
      }
    };
    walk(root);
    if (!root.getAttribute('viewBox')) root.setAttribute('viewBox', '0 0 1024 1024');
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(root);
  }

  // Node 兜底：去掉危险标签与属性
  svg = svg
    .replace(/<(script|foreignObject|iframe|object|embed|a)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed)[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*"(?!#)[^"]*"/gi, '')
    .replace(/(href|xlink:href)\s*=\s*'(?!#)[^']*'/gi, '')
    .replace(/(href|xlink:href)\s*=\s*(?!#)[^\s>]+/gi, '');
  return svg.includes('<svg') ? svg : null;
}

export function parseAiConcepts(content: string): AiConcept[] {
  const jsonStart = content.indexOf('{');
  const jsonEnd = content.lastIndexOf('}');
  if (jsonStart < 0 || jsonEnd < 0) throw new Error('AI 返回内容里没有 JSON');
  const data = JSON.parse(content.slice(jsonStart, jsonEnd + 1));
  const list = Array.isArray(data.concepts) ? data.concepts : [];
  const out: AiConcept[] = [];
  for (const c of list.slice(0, 3)) {
    const clean = typeof c?.svg === 'string' ? sanitizeSvg(c.svg) : null;
    if (clean) out.push({ title: String(c.title ?? 'AI 方案'), rationale: String(c.rationale ?? ''), svg: clean });
  }
  if (out.length === 0) throw new Error('AI 返回的 SVG 均未通过安全校验');
  return out;
}

/** 调用 OpenAI 兼容的 chat/completions，让模型直接写 3 个 SVG logo 方案。 */
export async function generateAiConcepts(name: string, func: string, s: AiSettings): Promise<AiConcept[]> {
  if (!s.apiKey.trim()) throw new Error('请先填写 API Key');
  const url = s.baseUrl.replace(/\/+$/, '') + '/chat/completions';
  const prompt = `你是一名 logo 设计师。为一个 App 设计 3 个不同的 logo 方案。App 名称：「${name}」，功能：「${func}」。
只返回严格 JSON，不要 markdown 代码块，格式：{"concepts":[{"title":"方案名","rationale":"一句话设计理由","svg":"完整SVG代码"}]}
SVG 要求：根元素 <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">；纯矢量形状（path/rect/circle/text/渐变）；禁止 script、外部图片、外部链接、事件属性；图形居中、留白充足、小尺寸下可辨识；3 个方案风格明显不同（例如字母标、符号标、抽象几何）。
设计原则（参考优秀 app 图标的通用规律，必须原创、不得复制任何现有品牌图标）：单一主体占画布 60-80%、轮廓优先；配色克制，1-2 个主色加黑白、高对比；可用柔和渐变加顶部高光营造软 3D 质感；可尝试吉祥物脸（大眼睛加简单嘴巴）增加记忆点；字母标靠粗字重和大留白；抽象标可用星芒或渐变色块。`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.apiKey.trim()}` },
    body: JSON.stringify({
      model: s.model.trim() || 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
    }),
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`AI 请求失败（${resp.status}）：${text.slice(0, 160)}`);
  }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('AI 返回格式异常');
  return parseAiConcepts(content);
}

/** 给 AI 方案做基础编辑：缩放图形、叠加底板、底部加名称文字。 */
export function editAiSvg(svg: string, opts: { scale: number; bg: 'none' | 'squircle' | 'circle'; c1: string; c2: string; nameText: string }): string {
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
  const plate = opts.bg === 'circle'
    ? `<circle cx="512" cy="512" r="480" fill="url(#aibg)"/>`
    : opts.bg === 'squircle'
      ? `<rect x="32" y="32" width="960" height="960" rx="224" fill="url(#aibg)"/>` : '';
  const safeHex = (v: string, fb: string) => /^#[0-9a-fA-F]{3,8}$/.test(v.trim()) ? v.trim() : fb;
  opts = { ...opts, c1: safeHex(opts.c1, '#7DD3FC'), c2: safeHex(opts.c2, '#2563EB'),
    scale: Math.min(2, Math.max(0.1, Number.isFinite(opts.scale) ? opts.scale : 1)) };
  const name = opts.nameText.trim()
    ? `<text x="512" y="900" text-anchor="middle" font-size="96" font-weight="700" font-family="system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif" fill="${opts.bg === 'none' ? opts.c2 : '#FFFFFF'}">${opts.nameText.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><linearGradient id="aibg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${opts.c1}"/><stop offset="1" stop-color="${opts.c2}"/></linearGradient></defs>${plate}<g transform="translate(512 512) scale(${opts.scale}) translate(-512 -512)">${inner}</g>${name}</svg>`;
}
