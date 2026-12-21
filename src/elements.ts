/**
 * 基础图像/元素库：参数化 SVG（100×100 单位盒），全部可重新着色。
 * 模板字符串中 {p}=填充色/渐变，{i}=描边/墨色，{a}=辅助色（渐变第二色）。
 */
export interface ElementDef {
  id: string;
  zh: string;
  en: string;
  category: string;
  svg: string;
}

const F = 'fill="{p}"';
const S = 'fill="none" stroke="{p}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"';
const SI = 'fill="none" stroke="{i}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';

type Row = [string, string, string, string, string];
const rows: Row[] = [
  // 基础形状
  ['blob', '有机团块', 'blob organic', '基础形状', `<path d="M50 3 C74 1 95 20 97 45 C99 71 84 95 58 98 C33 101 7 88 3.5 62 C0 37 15 9 38 4.5 C42 3.7 46 3.1 50 3 Z" ${F}/>`],
  ['arc', '弧线', 'arc', '基础形状', `<path d="M12 78 A42 42 0 0 1 88 78" ${S}/>`],
  ['ring', '圆环', 'ring donut', '基础形状', `<circle cx="50" cy="50" r="36" fill="none" stroke="{p}" stroke-width="16"/>`],
  ['half-circle', '半圆', 'half circle', '基础形状', `<path d="M8 62 A42 42 0 0 1 92 62 Z" ${F}/>`],
  ['triangle', '圆角三角', 'triangle', '基础形状', `<path d="M50 8 L92 86 Q94 92 87 92 L13 92 Q6 92 8 86 Z" ${F}/>`],
  ['pill', '胶囊', 'pill capsule', '基础形状', `<rect x="8" y="32" width="84" height="36" rx="18" ${F}/>`],
  ['star5', '五角星', 'star', '基础形状', `<path d="M50 5 L62 38 L97 39 L69 60 L79 94 L50 73 L21 94 L31 60 L3 39 L38 38 Z" ${F}/>`],
  ['spark', '四角星芒', 'spark star', '基础形状', `<path d="M50 0 C56 32 68 44 100 50 C68 56 56 68 50 100 C44 68 32 56 0 50 C32 44 44 32 50 0 Z" ${F}/>`],
  ['heart', '爱心', 'heart', '基础形状', `<path d="M50 90 C24 68 7 51 7 32 C7 17 18 7 31 7 C40 7 47 12 50 19 C53 12 60 7 69 7 C82 7 93 17 93 32 C93 51 76 68 50 90 Z" ${F}/>`],
  ['leaf', '叶子', 'leaf', '基础形状', `<path d="M14 86 C12 44 38 14 88 10 C90 58 64 88 22 88 C19 88 16 87 14 86 Z" ${F}/><path d="M20 82 C34 58 54 38 78 22" fill="none" stroke="{i}" stroke-width="5" stroke-linecap="round" opacity="0.45"/>`],
  ['drop', '水滴', 'drop droplet', '基础形状', `<path d="M50 4 C62 26 82 44 82 64 A32 32 0 0 1 18 64 C18 44 38 26 50 4 Z" ${F}/>`],
  ['hexagon', '六边形', 'hexagon', '基础形状', `<path d="M50 4 L90 27 V73 L50 96 L10 73 V27 Z" ${F}/>`],
  ['shield', '盾牌', 'shield', '基础形状', `<path d="M50 4 L88 16 V46 C88 70 72 86 50 96 C28 86 12 70 12 46 V16 Z" ${F}/>`],
  ['diamond', '菱形', 'diamond', '基础形状', `<path d="M50 4 L92 50 L50 96 L8 50 Z" ${F}/>`],
  ['pentagon', '五边形', 'pentagon', '基础形状', `<path d="M50 5 L95 38 L78 92 L22 92 L5 38 Z" ${F}/>`],
  ['octagon', '八边形', 'octagon', '基础形状', `<path d="M32 6 H68 L94 32 V68 L68 94 H32 L6 68 V32 Z" ${F}/>`],
  ['plus-shape', '十字块', 'plus cross shape', '基础形状', `<path d="M38 8 H62 V38 H92 V62 H62 V92 H38 V62 H8 V38 H38 Z" ${F}/>`],
  ['crescent', '月牙', 'crescent moon', '基础形状', `<path d="M78 12 A42 42 0 1 0 78 88 A34 34 0 1 1 78 12 Z" ${F}/>`],
  ['semicircle-ring', '半环', 'half ring', '基础形状', `<path d="M10 66 A40 40 0 0 1 90 66" fill="none" stroke="{p}" stroke-width="17"/>`],
  ['trapezoid', '梯形', 'trapezoid', '基础形状', `<path d="M26 18 H74 L94 84 H6 Z" ${F}/>`],
  // 抽象标记
  ['orbit', '轨道', 'orbit planet', '抽象标记', `<circle cx="50" cy="50" r="17" ${F}/><ellipse cx="50" cy="50" rx="46" ry="17" fill="none" stroke="{p}" stroke-width="6" transform="rotate(-22 50 50)"/><circle cx="88" cy="30" r="7" fill="{a}"/>`],
  ['swirl', '旋涡', 'swirl spiral', '抽象标记', `<path d="M50 50 m-6 0 a6 6 0 0 1 12 0 a13 13 0 0 1 -26 0 a21 21 0 0 1 42 0 a30 30 0 0 1 -60 0 a40 40 0 0 1 80 0" ${S}/>`],
  ['wave-lines', '波浪线', 'wave lines', '抽象标记', `<path d="M6 34 C20 18 34 18 48 34 C62 50 76 50 94 32 M6 60 C20 44 34 44 48 60 C62 76 76 76 94 58" ${S}/>`],
  ['dot-mark', '点阵标记', 'dot grid mark', '抽象标记', `<g fill="{p}"><circle cx="26" cy="26" r="10"/><circle cx="50" cy="26" r="10" opacity="0.55"/><circle cx="74" cy="26" r="10" opacity="0.3"/><circle cx="26" cy="50" r="10" opacity="0.55"/><circle cx="50" cy="50" r="12"/><circle cx="74" cy="50" r="10" opacity="0.55"/><circle cx="26" cy="74" r="10" opacity="0.3"/><circle cx="50" cy="74" r="10" opacity="0.55"/><circle cx="74" cy="74" r="10"/></g>`],
  ['concentric', '同心圆', 'concentric circles', '抽象标记', `<g fill="none" stroke="{p}"><circle cx="50" cy="50" r="44" stroke-width="7"/><circle cx="50" cy="50" r="29" stroke-width="7" opacity="0.6"/><circle cx="50" cy="50" r="14" stroke-width="7" opacity="0.35"/></g>`],
  ['quartered', '四分圆', 'quartered circle', '抽象标记', `<path d="M50 6 A44 44 0 0 1 94 50 L50 50 Z" ${F}/><path d="M50 94 A44 44 0 0 1 6 50 L50 50 Z" fill="{a}"/><circle cx="50" cy="50" r="44" fill="none" stroke="{p}" stroke-width="5"/>`],
  ['neg-space', '负空间方圆', 'negative space', '抽象标记', `<path d="M10 10 H90 V90 H10 Z M50 24 A26 26 0 1 0 50 76 A26 26 0 1 0 50 24 Z" fill="{p}" fill-rule="evenodd"/>`],
  ['yin-yang', '太极', 'yin yang balance', '抽象标记', `<circle cx="50" cy="50" r="45" fill="{a}"/><path d="M50 5 A45 45 0 0 1 50 95 A22.5 22.5 0 0 1 50 50 A22.5 22.5 0 0 0 50 5 Z" ${F}/><circle cx="50" cy="27" r="7" fill="{a}"/><circle cx="50" cy="73" r="7" ${F}/>`],
  ['interlock', '交叠双环', 'interlock rings', '抽象标记', `<circle cx="36" cy="50" r="27" fill="none" stroke="{p}" stroke-width="11"/><circle cx="64" cy="50" r="27" fill="none" stroke="{a}" stroke-width="11" opacity="0.85"/>`],
  ['split-circle', '对半圆', 'split circle', '抽象标记', `<path d="M50 5 A45 45 0 0 0 50 95 Z" ${F}/><path d="M50 5 A45 45 0 0 1 50 95 Z" fill="{a}"/>`],
  ['bars', '柱状条', 'bars chart', '抽象标记', `<g fill="{p}"><rect x="14" y="52" width="16" height="38" rx="5"/><rect x="42" y="32" width="16" height="58" rx="5" opacity="0.7"/><rect x="70" y="12" width="16" height="78" rx="5" opacity="0.45"/></g>`],
  ['pie', '饼图缺口', 'pie chart', '抽象标记', `<path d="M50 50 L50 6 A44 44 0 1 0 94 50 Z" ${F}/><path d="M58 42 L58 6 A44 44 0 0 1 94 42 Z" fill="{a}"/>`],
  ['aperture', '光圈', 'aperture camera', '抽象标记', `<g fill="none" stroke="{p}" stroke-width="7"><circle cx="50" cy="50" r="44"/><path d="M50 6 L50 38 M88 28 L60 44 M88 72 L60 58 M50 94 L50 62 M12 72 L40 58 M12 28 L40 42"/></g>`],
  ['radar', '雷达扇面', 'radar scan', '抽象标记', `<circle cx="50" cy="50" r="44" fill="none" stroke="{p}" stroke-width="5" opacity="0.5"/><circle cx="50" cy="50" r="27" fill="none" stroke="{p}" stroke-width="5" opacity="0.5"/><path d="M50 50 L50 6 A44 44 0 0 1 88 72 Z" fill="{p}" opacity="0.75"/><circle cx="50" cy="50" r="6" ${F}/>`],
  ['nodes', '节点网络', 'node network', '抽象标记', `<g stroke="{p}" stroke-width="5"><path d="M26 30 L52 52 L78 26 M52 52 L50 80 M26 30 L50 80 L78 26"/></g><g fill="{p}"><circle cx="26" cy="30" r="10"/><circle cx="78" cy="26" r="10"/><circle cx="50" cy="80" r="10"/><circle cx="52" cy="52" r="8" fill="{a}"/></g>`],
  ['infinity', '无穷环', 'infinity loop', '抽象标记', `<path d="M28 50 C28 34 46 34 50 50 C54 66 72 66 72 50 C72 34 54 34 50 50 C46 66 28 66 28 50 Z" fill="none" stroke="{p}" stroke-width="9"/>`],
  ['spiral-square', '方形螺旋', 'square spiral', '抽象标记', `<path d="M50 50 H62 V38 H38 V64 H76 V24 H24 V80 H90" ${S}/>`],
  ['checker-circle', '棋盘圆', 'checker circle', '抽象标记', `<clipPath id="cc-clip-x"><circle cx="50" cy="50" r="45"/></clipPath><g clip-path="url(#cc-clip-x)" fill="{p}"><rect x="5" y="5" width="23" height="23"/><rect x="51" y="5" width="23" height="23"/><rect x="28" y="28" width="23" height="23"/><rect x="74" y="28" width="23" height="23"/><rect x="5" y="51" width="23" height="23"/><rect x="51" y="51" width="23" height="23"/><rect x="28" y="74" width="23" height="23"/><rect x="74" y="74" width="23" height="23"/></g>`],
  // 自然
  ['sun', '太阳', 'sun', '自然', `<circle cx="50" cy="50" r="19" ${F}/><g stroke="{p}" stroke-width="7" stroke-linecap="round"><path d="M50 8 V18 M50 82 V92 M8 50 H18 M82 50 H92 M20 20 L27 27 M73 73 L80 80 M80 20 L73 27 M27 73 L20 80"/></g>`],
  ['moon-stars', '月亮星星', 'moon stars night', '自然', `<path d="M72 12 A40 40 0 1 0 72 88 A32 32 0 1 1 72 12 Z" ${F}/><path d="M78 22 L81 31 L90 34 L81 37 L78 46 L75 37 L66 34 L75 31 Z" fill="{a}"/>`],
  ['mountain', '山峰', 'mountain', '自然', `<path d="M6 86 L38 34 L56 62 L68 44 L94 86 Z" ${F}/><circle cx="76" cy="22" r="10" fill="{a}"/>`],
  ['ocean-wave', '海浪', 'ocean wave', '自然', `<path d="M4 66 C18 42 36 42 50 62 C64 82 82 82 96 58 L96 96 L4 96 Z" ${F}/><path d="M4 44 C18 24 34 24 46 40" fill="none" stroke="{a}" stroke-width="7" stroke-linecap="round"/>`],
  ['flower', '花朵', 'flower bloom', '自然', `<g fill="{p}"><ellipse cx="50" cy="24" rx="14" ry="20"/><ellipse cx="50" cy="76" rx="14" ry="20"/><ellipse cx="24" cy="50" rx="20" ry="14"/><ellipse cx="76" cy="50" rx="20" ry="14"/></g><circle cx="50" cy="50" r="13" fill="{a}"/>`],
  ['cloud', '云朵', 'cloud', '自然', `<path d="M28 78 A18 18 0 0 1 30 43 A24 24 0 0 1 76 40 A17 17 0 0 1 74 78 Z" ${F}/>`],
  ['lightning', '闪电', 'lightning bolt', '自然', `<path d="M56 4 L20 56 H44 L38 96 L80 42 H54 Z" ${F}/>`],
  ['flame', '火焰', 'flame fire', '自然', `<path d="M50 96 A30 30 0 0 1 20 66 C20 46 38 34 44 16 C54 28 56 38 56 48 C63 42 67 34 69 24 C78 38 80 52 80 66 A30 30 0 0 1 50 96 Z" ${F}/>`],
  ['snow', '雪花', 'snowflake', '自然', `<g stroke="{p}" stroke-width="7" stroke-linecap="round"><path d="M50 8 V92 M14 29 L86 71 M86 29 L14 71 M50 8 L40 20 M50 8 L60 20 M50 92 L40 80 M50 92 L60 80"/></g>`],
  ['tree', '松树', 'tree pine', '自然', `<path d="M50 6 L76 44 H62 L84 74 H56 V94 H44 V74 H16 L38 44 H24 Z" ${F}/>`],
  ['sprout', '新芽', 'sprout grow', '自然', `<path d="M50 92 V52 M50 52 C50 34 36 24 18 24 C18 42 30 54 50 52 M50 44 C50 28 62 18 80 18 C80 36 68 46 50 44" ${S}/>`],
  ['rainbow', '彩虹', 'rainbow', '自然', `<path d="M10 82 A40 40 0 0 1 90 82" fill="none" stroke="{p}" stroke-width="11"/><path d="M24 82 A26 26 0 0 1 76 82" fill="none" stroke="{a}" stroke-width="11"/><path d="M38 82 A12 12 0 0 1 62 82" fill="none" stroke="{i}" stroke-width="11" opacity="0.55"/>`],
  // 表情部件
  ['eyes-round', '圆眼睛', 'eyes round', '表情部件', `<ellipse cx="32" cy="50" rx="9" ry="15" fill="{i}"/><ellipse cx="68" cy="50" rx="9" ry="15" fill="{i}"/><circle cx="35" cy="44" r="3.4" fill="#FFFFFF"/><circle cx="71" cy="44" r="3.4" fill="#FFFFFF"/>`],
  ['eyes-happy', '笑眼睛', 'eyes happy', '表情部件', `<path d="M18 56 Q32 38 46 56 M54 56 Q68 38 82 56" ${SI}/>`],
  ['eyes-wink', '眨眼睛', 'eyes wink', '表情部件', `<ellipse cx="32" cy="50" rx="9" ry="15" fill="{i}"/><circle cx="35" cy="44" r="3.4" fill="#FFFFFF"/><path d="M54 50 Q68 60 82 50" ${SI}/>`],
  ['eyes-sleepy', '困眼睛', 'eyes sleepy', '表情部件', `<path d="M18 46 Q32 60 46 46 M54 46 Q68 60 82 46" ${SI}/>`],
  ['eyes-star', '星星眼', 'eyes star', '表情部件', `<path d="M32 32 L36 44 L49 44 L39 52 L42 65 L32 57 L22 65 L25 52 L15 44 L28 44 Z" fill="{i}"/><path d="M68 32 L72 44 L85 44 L75 52 L78 65 L68 57 L58 65 L61 52 L51 44 L64 44 Z" fill="{i}"/>`],
  ['mouth-smile', '微笑嘴', 'mouth smile', '表情部件', `<path d="M26 38 Q50 68 74 38" ${SI}/>`],
  ['mouth-open', '张嘴笑', 'mouth open', '表情部件', `<path d="M28 34 Q50 78 72 34 Q50 46 28 34 Z" fill="{i}"/><ellipse cx="50" cy="56" rx="10" ry="6" fill="{p}"/>`],
  ['mouth-cat', '猫嘴', 'mouth cat', '表情部件', `<path d="M50 40 Q40 54 28 44 M50 40 Q60 54 72 44" ${SI}/>`],
  ['cheeks', '腮红', 'cheeks blush', '表情部件', `<ellipse cx="24" cy="50" rx="16" ry="9" fill="{p}" opacity="0.8"/><ellipse cx="76" cy="50" rx="16" ry="9" fill="{p}" opacity="0.8"/>`],
  ['ears-cat', '猫耳朵', 'ears cat', '表情部件', `<path d="M14 84 L20 24 L52 58 Z" ${F}/><path d="M86 84 L80 24 L48 58 Z" ${F}/><path d="M24 68 L27 42 L42 58 Z" fill="{a}"/><path d="M76 68 L73 42 L58 58 Z" fill="{a}"/>`],
  ['ears-bear', '熊耳朵', 'ears bear', '表情部件', `<circle cx="24" cy="30" r="19" ${F}/><circle cx="76" cy="30" r="19" ${F}/><circle cx="24" cy="30" r="9" fill="{a}"/><circle cx="76" cy="30" r="9" fill="{a}"/>`],
  ['horns', '小角', 'horns', '表情部件', `<path d="M26 78 C16 52 22 30 40 16 C36 40 40 58 50 72 Z" ${F}/><path d="M74 78 C84 52 78 30 60 16 C64 40 60 58 50 72 Z" ${F}/>`],
  ['whiskers', '胡须', 'whiskers', '表情部件', `<g stroke="{i}" stroke-width="5" stroke-linecap="round"><path d="M6 38 L34 46 M6 62 L34 56 M94 38 L66 46 M94 62 L66 56"/></g>`],
  ['nose', '小鼻子', 'nose', '表情部件', `<path d="M38 40 Q50 34 62 40 Q58 56 50 58 Q42 56 38 40 Z" fill="{p}"/>`],
  // 边框徽章
  ['ring-frame', '圆环边框', 'ring frame badge', '边框徽章', `<circle cx="50" cy="50" r="43" fill="none" stroke="{p}" stroke-width="8"/>`],
  ['double-ring', '双环边框', 'double ring frame', '边框徽章', `<circle cx="50" cy="50" r="45" fill="none" stroke="{p}" stroke-width="6"/><circle cx="50" cy="50" r="35" fill="none" stroke="{p}" stroke-width="3" opacity="0.6"/>`],
  ['shield-frame', '盾形边框', 'shield frame', '边框徽章', `<path d="M50 5 L87 17 V46 C87 69 72 85 50 95 C28 85 13 69 13 46 V17 Z" fill="none" stroke="{p}" stroke-width="7"/>`],
  ['ribbon', '缎带', 'ribbon banner', '边框徽章', `<path d="M14 34 H86 L78 50 L86 66 H14 L22 50 Z" ${F}/>`],
  ['laurel', '月桂枝', 'laurel wreath', '边框徽章', `<g fill="{p}"><ellipse cx="24" cy="72" rx="8" ry="14" transform="rotate(-38 24 72)"/><ellipse cx="16" cy="50" rx="8" ry="14" transform="rotate(-14 16 50)"/><ellipse cx="22" cy="28" rx="8" ry="14" transform="rotate(18 22 28)"/><ellipse cx="76" cy="72" rx="8" ry="14" transform="rotate(38 76 72)"/><ellipse cx="84" cy="50" rx="8" ry="14" transform="rotate(14 84 50)"/><ellipse cx="78" cy="28" rx="8" ry="14" transform="rotate(-18 78 28)"/></g>`],
  ['scallop-badge', '齿边徽章', 'scallop badge seal', '边框徽章', `<path d="M50 4 L58 14 L71 8 L75 21 L89 20 L88 34 L100 40 L93 50 L100 60 L88 66 L89 80 L75 79 L71 92 L58 86 L50 96 L42 86 L29 92 L25 79 L11 80 L12 66 L0 60 L7 50 L0 40 L12 34 L11 20 L25 21 L29 8 L42 14 Z" ${F}/>`],
  ['hex-frame', '六边边框', 'hexagon frame', '边框徽章', `<path d="M50 5 L89 27 V73 L50 95 L11 73 V27 Z" fill="none" stroke="{p}" stroke-width="7"/>`],
  ['corner-frame', '四角框', 'corner frame focus', '边框徽章', `<g fill="none" stroke="{p}" stroke-width="8" stroke-linecap="round"><path d="M34 12 H14 V34 M66 12 H86 V34 M86 66 V88 H66 M34 88 H14 V66"/></g>`],
  ['dotted-ring', '点线圆环', 'dotted ring', '边框徽章', `<circle cx="50" cy="50" r="42" fill="none" stroke="{p}" stroke-width="7" stroke-dasharray="0.1 13" stroke-linecap="round"/>`],
  ['banner-flag', '旗帜', 'flag banner', '边框徽章', `<path d="M24 6 V94" stroke="{i}" stroke-width="7" stroke-linecap="round"/><path d="M24 12 H84 L72 30 L84 48 H24 Z" ${F}/>`],
  // 图案纹理（参数化生成，见下方 special）
  ['pattern-dots', '圆点图案', 'dot pattern texture', '图案纹理', ''],
  ['pattern-stripes', '斜纹图案', 'diagonal stripes pattern', '图案纹理', ''],
  ['pattern-checker', '棋盘图案', 'checker pattern', '图案纹理', ''],
  ['pattern-halftone', '半调网点', 'halftone pattern', '图案纹理', ''],
  ['pattern-crosshatch', '交叉线图案', 'crosshatch pattern', '图案纹理', ''],
  ['pattern-rings', '同心纹理', 'concentric pattern', '图案纹理', ''],
  // 箭头与符号
  ['arrow-right', '右箭头', 'arrow right', '箭头符号', `<path d="M10 50 H82 M58 26 L84 50 L58 74" ${S}/>`],
  ['arrow-up-right', '斜上箭头', 'arrow up right', '箭头符号', `<path d="M24 76 L76 24 M38 22 H78 V62" ${S}/>`],
  ['arrow-curved', '弯箭头', 'curved arrow', '箭头符号', `<path d="M16 82 C16 44 44 22 78 24 M60 10 L80 24 L64 42" ${S}/>`],
  ['plus-sign', '加号', 'plus sign', '箭头符号', `<path d="M50 14 V86 M14 50 H86" stroke="{p}" stroke-width="13" stroke-linecap="round"/>`],
  ['check-sign', '对勾', 'check tick', '箭头符号', `<path d="M14 54 L40 78 L86 24" fill="none" stroke="{p}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`],
  ['cross-x', '叉号', 'cross x', '箭头符号', `<path d="M24 24 L76 76 M76 24 L24 76" stroke="{p}" stroke-width="13" stroke-linecap="round"/>`],
  ['asterisk', '星号', 'asterisk', '箭头符号', `<g stroke="{p}" stroke-width="12" stroke-linecap="round"><path d="M50 12 V88 M17 31 L83 69 M83 31 L17 69"/></g>`],
  ['percent', '百分号', 'percent', '箭头符号', `<circle cx="30" cy="30" r="13" fill="none" stroke="{p}" stroke-width="9"/><circle cx="70" cy="70" r="13" fill="none" stroke="{p}" stroke-width="9"/><path d="M76 16 L24 84" stroke="{p}" stroke-width="9" stroke-linecap="round"/>`],
  ['at-sign', '艾特符号', 'at sign', '箭头符号', `<circle cx="50" cy="50" r="17" fill="none" stroke="{p}" stroke-width="8"/><path d="M67 38 V58 A10 10 0 0 0 87 56 A38 38 0 1 0 88 50" fill="none" stroke="{p}" stroke-width="8" stroke-linecap="round"/>`],
  ['hash', '井号', 'hash hashtag', '箭头符号', `<g stroke="{p}" stroke-width="10" stroke-linecap="round"><path d="M38 12 L30 88 M70 12 L62 88 M14 38 H90 M10 64 H86"/></g>`],
  ['question', '问号', 'question mark', '箭头符号', `<path d="M34 34 A17 17 0 1 1 52 58 V68" fill="none" stroke="{p}" stroke-width="11" stroke-linecap="round"/><circle cx="51" cy="86" r="7" ${F}/>`],
  ['exclaim', '感叹号', 'exclamation mark', '箭头符号', `<path d="M50 12 V62" stroke="{p}" stroke-width="13" stroke-linecap="round"/><circle cx="50" cy="84" r="8" ${F}/>`],
  // 极简角色 / 构造展示（原创实现，方法参考深色构造展示案例）
  ['eyes-only', '双眼极简角色', 'eyes only character minimal', '表情部件', `<ellipse cx="34" cy="50" rx="11" ry="17" ${F}/><ellipse cx="66" cy="50" rx="11" ry="17" ${F}/>`],
  ['vehicle-face', '交通工具脸', 'vehicle tram bus face front', '表情部件', `<rect x="14" y="10" width="72" height="68" rx="16" ${F}/><rect x="24" y="20" width="52" height="24" rx="9" fill="{a}"/><circle cx="36" cy="58" r="6" fill="{i}"/><circle cx="64" cy="58" r="6" fill="{i}"/><path d="M40 70 Q50 77 60 70" fill="none" stroke="{i}" stroke-width="5" stroke-linecap="round"/><circle cx="30" cy="86" r="8" fill="{i}"/><circle cx="70" cy="86" r="8" fill="{i}"/>`],
  ['orbit-atom', '轨道原子', 'orbit atom ellipses nucleus', '抽象标记', `<circle cx="50" cy="50" r="10" ${F}/><g fill="none" stroke="{p}" stroke-width="5"><ellipse cx="50" cy="50" rx="46" ry="17"/><ellipse cx="50" cy="50" rx="46" ry="17" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="46" ry="17" transform="rotate(120 50 50)"/></g><circle cx="92" cy="38" r="6" fill="{a}"/>`],
  ['wireframe-poly', '线框多面体', 'wireframe polyhedron geometry', '抽象标记', `<g fill="none" stroke="{p}" stroke-width="5" stroke-linejoin="round"><path d="M50 6 L90 34 L74 88 L26 88 L10 34 Z"/><path d="M50 6 L50 50 L90 34 M50 50 L74 88 M50 50 L26 88 M50 50 L10 34"/></g><circle cx="50" cy="50" r="5" fill="{a}"/>`],
  ['petal-butterfly', '花瓣蝴蝶', 'petal butterfly flower wings', '自然', `<ellipse cx="30" cy="30" rx="19" ry="13" transform="rotate(-32 30 30)" ${F}/><ellipse cx="70" cy="30" rx="19" ry="13" transform="rotate(32 70 30)" fill="{a}"/><ellipse cx="32" cy="64" rx="16" ry="11" transform="rotate(28 32 64)" fill="{a}" opacity="0.75"/><ellipse cx="68" cy="64" rx="16" ry="11" transform="rotate(-28 68 64)" ${F} opacity="0.75"/><ellipse cx="50" cy="52" rx="7" ry="26" fill="{i}"/><path d="M46 28 Q36 12 26 10 M54 28 Q64 12 74 10" fill="none" stroke="{i}" stroke-width="5" stroke-linecap="round"/>`],
  ['split-face', '半脸拼贴', 'split face half character collage', '表情部件', `<path d="M50 6 A44 44 0 0 0 50 94 Z" ${F}/><path d="M50 6 A44 44 0 0 1 50 94 Z" fill="{a}"/><circle cx="34" cy="44" r="6" fill="{i}"/><circle cx="66" cy="44" r="6" fill="#FFFFFF"/><path d="M36 68 Q50 78 64 68" fill="none" stroke="{i}" stroke-width="5" stroke-linecap="round"/>`],
];

export const elements: ElementDef[] = rows.map(([id, zh, en, category, svg]) => ({ id, zh, en, category, svg }));
export const elementCategories = ['全部', ...Array.from(new Set(elements.map((e) => e.category)))];
export const elementById = (id: string): ElementDef => elements.find((e) => e.id === id) ?? elements[0];

function patternSvg(id: string, paint: string): string {
  const cid = `pat-${id}-${[...paint].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
  const clip = `<clipPath id="${cid}"><rect x="4" y="4" width="92" height="92" rx="18"/></clipPath>`;
  let inner = '';
  if (id === 'pattern-dots') {
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++)
      inner += `<circle cx="${14 + x * 18}" cy="${14 + y * 18}" r="5.5" fill="${paint}"/>`;
  } else if (id === 'pattern-stripes') {
    for (let i = -4; i < 9; i++)
      inner += `<rect x="${i * 16}" y="-10" width="8" height="130" fill="${paint}" transform="rotate(24 50 50)"/>`;
  } else if (id === 'pattern-checker') {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
      if ((x + y) % 2 === 0) inner += `<rect x="${4 + x * 23}" y="${4 + y * 23}" width="23" height="23" fill="${paint}"/>`;
  } else if (id === 'pattern-halftone') {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++)
      inner += `<circle cx="${10 + x * 16}" cy="${10 + y * 16}" r="${1.6 + (x + y) * 0.55}" fill="${paint}"/>`;
  } else if (id === 'pattern-crosshatch') {
    for (let i = -3; i < 8; i++) {
      inner += `<path d="M${i * 18} 0 L${i * 18 + 60} 100" stroke="${paint}" stroke-width="4"/>`;
      inner += `<path d="M${i * 18 + 60} 0 L${i * 18} 100" stroke="${paint}" stroke-width="4" opacity="0.55"/>`;
    }
  } else if (id === 'pattern-rings') {
    for (let r = 46; r > 6; r -= 10)
      inner += `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${paint}" stroke-width="5"/>`;
  }
  return `${clip}<g clip-path="url(#${cid})">${inner}</g>`;
}

/** 渲染元素为 100×100 单位盒内的 SVG 片段。 */
export function renderElement(id: string, paint: string, ink: string, accent: string): string {
  if (id.startsWith('pattern-')) return patternSvg(id, paint.startsWith('url(') ? accent : paint);
  const def = elementById(id);
  return def.svg
    .replaceAll('{p}', paint)
    .replaceAll('{i}', ink)
    .replaceAll('{a}', accent);
}
