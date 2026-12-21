/**
 * 原创可编辑模板：借鉴参考图与 Kubai 作品集的通用规律
 * （单一强主体、安全区留白、柔和立体+rim light、克制配色），
 * 不复制任何具体品牌/作者图标。每个模板都是图层组合，可逐层编辑。
 */
import { makeLayer, type ArtboardMode, type Bg, type Layer, type LayerType, type Project } from './model.ts';
import { buildIpProject, ipDirections, type IpInput } from './ipMascot.ts';

export interface Template {
  id: string;
  name: string;
  category: string;
  project: Project;
}

const L = (type: LayerType, name: string, x: number, y: number, w: number, h: number, patch: Partial<Layer> = {}): Layer =>
  makeLayer(type, { name, x, y, w, h, ...patch });

const bg = (c1: string, c2: string, angle = 135): Bg => ({ fillType: 'gradient', c1, c2, angle, radius: 228 });
const soft = { shadowBlur: 38, shadowY: 22, shadowOpacity: 0.26, gloss: 0.4 } satisfies Partial<Layer>;
const face = (x: number, y: number, w: number, ink = '#1B1E28', cheek = '#FF9EBB', patch: Partial<Layer> = {}) =>
  L('mascot', '吉祥物脸', x, y, w, w * 0.82, { strokeColor: ink, c1: cheek, ...patch });

const T = (id: string, name: string, category: string, b: Bg, layers: Layer[], mode: ArtboardMode = 'icon'): Template => ({
  id, name, category, project: { version: 2, name, mode, bg: b, layers },
});
const transparent: Bg = { transparent: true, fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 135, radius: 0 };
const word = (text: string, x: number, y: number, w: number, size: number, color: string, patch: Partial<Layer> = {}) =>
  L('text', '品牌名', x, y, w, size * 1.5, { text, fontSize: size, fillType: 'solid', c1: color, fontFamily: 'grotesk', ...patch });

export const templates: Template[] = [
  T('mascot-box', '紫色吉祥物盒', 'AI 工具', bg('#FBF8F1', '#EDE4D3'), [
    L('rect', '盒身', 212, 262, 600, 500, { c1: '#A78BFA', c2: '#7C3AED', radius: 150, ...soft }),
    L('rect', '盒盖', 262, 196, 500, 130, { c1: '#2A2E3A', c2: '#14161C', radius: 60, rotation: -5, shadowBlur: 24, shadowY: 14, shadowOpacity: 0.3, gloss: 0.3 }),
    face(312, 380, 400, '#FFFFFF', '#C4B5FD'),
  ]),
  T('black-cat', '黑猫脸', '亲子宠物', bg('#7DD3FC', '#38BDF8'), [
    L('triangle', '左耳', 238, 196, 200, 220, { c1: '#23262F', c2: '#101218', fillType: 'solid', rotation: -12 }),
    L('triangle', '右耳', 586, 196, 200, 220, { c1: '#23262F', c2: '#101218', fillType: 'solid', rotation: 12 }),
    L('circle', '猫头', 192, 252, 640, 560, { c1: '#2A2E3A', c2: '#101218', ...soft }),
    face(292, 400, 440, '#FFFFFF', '#FDA4AF', { mouth: 'cat' }),
    L('pill', '名牌', 600, 210, 250, 92, { c1: '#FFFFFF', c2: '#FFFFFF', fillType: 'solid', rotation: 8, shadowBlur: 18, shadowY: 8, shadowOpacity: 0.2 }),
    L('text', '名牌字', 600, 210, 250, 92, { text: '8-7', fontSize: 56, fillType: 'solid', c1: '#334155', rotation: 8, fontFamily: 'mono' }),
  ]),
  T('bee', '小蜜蜂', '打卡日常', bg('#FF9A62', '#F97316'), [
    L('circle', '蜂身', 262, 262, 500, 500, { c1: '#FDE047', c2: '#F59E0B', ...soft }),
    L('wave', '条纹', 262, 560, 500, 202, { c1: '#1F2937', c2: '#111827', fillType: 'solid', opacity: 0.92 }),
    L('circle', '左触角点', 392, 196, 54, 54, { c1: '#1F2937', fillType: 'solid' }),
    L('circle', '右触角点', 578, 196, 54, 54, { c1: '#1F2937', fillType: 'solid' }),
    face(352, 360, 320, '#713F12', '#FDBA74', { eyes: 'happy' }),
  ]),
  T('vinyl', '黑胶唱片', '音乐', bg('#F4EFE6', '#E2D8C4'), [
    L('circle', '唱片', 182, 182, 660, 660, { c1: '#3A3F4A', c2: '#0E0F13', shadowBlur: 44, shadowY: 26, shadowOpacity: 0.35, gloss: 0.5 }),
    L('ring', '纹路外', 262, 262, 500, 500, { c1: '#FFFFFF', fillType: 'solid', radius: 10, opacity: 0.16 }),
    L('ring', '纹路内', 342, 342, 340, 340, { c1: '#FFFFFF', fillType: 'solid', radius: 8, opacity: 0.13 }),
    L('circle', '中心标', 402, 402, 220, 220, { c1: '#FDBA74', c2: '#EA580C', gloss: 0.45 }),
    L('glyph', '播放', 462, 462, 100, 100, { glyphId: 'play', fillType: 'solid', c1: '#FFFFFF' }),
  ]),
  T('map-pin', '地图定位脸', '旅行', bg('#E0F2FE', '#BAE6FD'), [
    L('wave', '地图色块', 0, 620, 1024, 404, { c1: '#A7F3D0', c2: '#6EE7B7', opacity: 0.85 }),
    L('glyph', '定位针', 262, 172, 500, 620, { glyphId: 'pin', c1: '#FDE047', c2: '#2563EB', strokeWidth: 30, shadowBlur: 36, shadowY: 20, shadowOpacity: 0.25 }),
    face(392, 330, 240, '#1E3A8A', '#FDBA74', { eyes: 'sleepy', mouth: 'flat' }),
  ]),
  T('wallet-cards', '卡片钱包', '记账钱包', bg('#F8F5EE', '#E9E0CC'), [
    L('rect', '后卡', 300, 240, 470, 330, { c1: '#FDBA74', c2: '#F97316', radius: 56, rotation: 14, ...soft }),
    L('rect', '中卡', 262, 300, 500, 350, { c1: '#CBD5E1', c2: '#94A3B8', radius: 56, rotation: 5, ...soft }),
    L('rect', '主卡', 212, 380, 560, 380, { c1: '#60A5FA', c2: '#2563EB', radius: 64, rotation: -3, ...soft }),
    L('circle', '卡面圆', 640, 640, 92, 92, { c1: '#FFFFFF', fillType: 'solid', opacity: 0.85 }),
  ]),
  T('constellation', '星图星座', 'AI 工具', bg('#1E2A6B', '#0B1030', 160), [
    L('ring', '轨道', 222, 222, 580, 580, { c1: '#A5B4FC', fillType: 'solid', radius: 6, opacity: 0.55 }),
    L('spark', '主星', 412, 412, 200, 200, { c1: '#FFFFFF', c2: '#C7D2FE', gloss: 0.5, shadowBlur: 48, shadowY: 0, shadowOpacity: 0.8, shadowColor: '#818CF8' }),
    L('circle', '星点1', 300, 330, 34, 34, { c1: '#FFFFFF', fillType: 'solid' }),
    L('circle', '星点2', 690, 300, 26, 26, { c1: '#E0E7FF', fillType: 'solid' }),
    L('circle', '星点3', 660, 660, 38, 38, { c1: '#FFFFFF', fillType: 'solid' }),
    L('circle', '星点4', 330, 680, 24, 24, { c1: '#C7D2FE', fillType: 'solid' }),
    L('spark', '小星', 700, 470, 90, 90, { c1: '#FDE68A', fillType: 'solid', opacity: 0.95 }),
  ]),
  T('notebook', '绿色笔记本', '阅读日报', bg('#D9F5E3', '#A7E8C5'), [
    L('rect', '本子', 262, 182, 500, 660, { c1: '#34D399', c2: '#059669', radius: 72, rotation: -4, ...soft }),
    L('rect', '书脊光', 300, 200, 54, 624, { c1: '#FFFFFF', fillType: 'solid', radius: 27, rotation: -4, opacity: 0.35 }),
    face(362, 420, 300, '#064E3B', '#A7F3D0', { eyes: 'happy' }),
    L('pill', '书签', 640, 182, 74, 210, { c1: '#FDE047', c2: '#F59E0B', radius: 20, rotation: -4 }),
  ]),
  T('puzzle', '拼图笑脸', '组件工具', bg('#FBF7EE', '#EFE6D2'), [
    L('blob', '拼图块', 242, 242, 540, 540, { c1: '#F9A8D4', c2: '#8B5CF6', angle: 120, ...soft }),
    L('circle', '凸起', 442, 182, 140, 140, { c1: '#F9A8D4', c2: '#C084FC', gloss: 0.4 }),
    face(352, 400, 320, '#FFFFFF', '#FBCFE8', { eyes: 'wink' }),
  ]),
  T('glass-orb', '虹彩玻璃球', 'AI 工具', bg('#F7F5F0', '#E8E2D4'), [
    L('circle', '玻璃球', 212, 212, 600, 600, { c1: '#A5F3FC', c2: '#C4B5FD', angle: 130, shadowBlur: 46, shadowY: 28, shadowOpacity: 0.22, gloss: 0.75, strokeColor: '#FFFFFF', strokeWidth: 6 }),
    L('blob', '虹彩面', 300, 300, 424, 424, { c1: '#F0ABFC', c2: '#67E8F9', angle: 60, opacity: 0.55 }),
    L('spark', '高光星', 560, 300, 150, 150, { c1: '#FFFFFF', fillType: 'solid', opacity: 0.95 }),
  ]),
  T('film-smile', '胶片笑脸', '视频影音', bg('#FFF7E0', '#FDE9B8'), [
    L('rect', '胶片', 222, 252, 580, 520, { c1: '#FDE047', c2: '#F59E0B', radius: 60, rotation: -4, ...soft }),
    L('rect', '胶片顶', 222, 252, 580, 110, { c1: '#1F2937', fillType: 'solid', radius: 40, rotation: -4 }),
    face(342, 440, 340, '#713F12', '#FDBA74'),
  ]),
  T('spark-gradient', '渐变星芒', 'AI 工具', bg('#17181F', '#0C0D12', 160), [
    L('spark', '星芒', 232, 232, 560, 560, { c1: '#F0ABFC', c2: '#38BDF8', angle: 120, gloss: 0.55, shadowBlur: 56, shadowY: 0, shadowOpacity: 0.75, shadowColor: '#7C3AED' }),
    face(392, 420, 240, '#17181F', '#F0ABFC', { eyes: 'star' }),
    L('spark', '小星芒', 720, 220, 110, 110, { c1: '#FDE68A', fillType: 'solid' }),
  ]),
  T('cherries', '樱桃词卡', '语言学习', bg('#EEF2FF', '#DCE6FF'), [
    L('text', '词卡字母', 232, 560, 560, 300, { text: 'Aa', fontSize: 300, fillType: 'solid', c1: '#312E81', fontFamily: 'rounded' }),
    L('circle', '樱桃左', 330, 300, 190, 190, { c1: '#FDA4AF', c2: '#E11D48', ...soft }),
    L('circle', '樱桃右', 540, 350, 160, 160, { c1: '#FCA5A5', c2: '#DC2626', ...soft }),
    L('leaf', '叶子', 560, 190, 190, 150, { c1: '#4ADE80', c2: '#16A34A', rotation: 18, gloss: 0.4 }),
  ]),
  T('pixel-monster', '像素小怪', '游戏', bg('#1B1E28', '#101218', 160), [
    L('rect', '怪身', 282, 282, 460, 460, { c1: '#A3E635', c2: '#65A30D', radius: 28, shadowBlur: 40, shadowY: 0, shadowOpacity: 0.6, shadowColor: '#65A30D', gloss: 0.22 }),
    L('rect', '左角', 322, 202, 80, 100, { c1: '#A3E635', fillType: 'solid', radius: 14 }),
    L('rect', '右角', 622, 202, 80, 100, { c1: '#A3E635', fillType: 'solid', radius: 14 }),
    face(362, 420, 300, '#1A2E05', '#D9F99D', { eyes: 'star', mouth: 'open' }),
  ]),
  T('camera-skeuo', '拟物相机', '摄影', bg('#EDEAE3', '#D8D2C4'), [
    L('rect', '机身', 172, 292, 680, 470, { c1: '#4B5563', c2: '#1F2937', radius: 72, shadowBlur: 40, shadowY: 24, shadowOpacity: 0.4, gloss: 0.5, strokeColor: '#00000055', strokeWidth: 4 }),
    L('rect', '机顶', 392, 222, 240, 90, { c1: '#6B7280', c2: '#374151', radius: 32, gloss: 0.5 }),
    L('circle', '镜头圈', 352, 352, 320, 320, { c1: '#111827', c2: '#000000', gloss: 0.35, strokeColor: '#9CA3AF', strokeWidth: 10 }),
    L('circle', '镜头', 422, 422, 180, 180, { c1: '#38BDF8', c2: '#1E3A8A', gloss: 0.8 }),
    L('circle', '快门点', 720, 350, 54, 54, { c1: '#F87171', c2: '#DC2626', gloss: 0.6 }),
  ]),
  T('calendar-dots', '打卡日历', '打卡日常', bg('#F6F1E7', '#E7DCC6'), [
    L('rect', '日历页', 212, 222, 600, 600, { c1: '#FFFFFF', c2: '#EDEAE3', radius: 64, shadowBlur: 36, shadowY: 22, shadowOpacity: 0.22, gloss: 0.35 }),
    L('rect', '页眉', 212, 222, 600, 150, { c1: '#F87171', c2: '#DC2626', radius: 64, gloss: 0.45 }),
    L('text', '日期', 312, 420, 400, 300, { text: '24', fontSize: 300, fillType: 'solid', c1: '#23201B', fontFamily: 'grotesk' }),
    L('glyph', '点阵', 640, 640, 130, 130, { glyphId: 'dots', fillType: 'solid', c1: '#DC2626', strokeWidth: 90 }),
  ]),
  T('calculator', '计算器', '组件工具', bg('#23252E', '#14161C', 160), [
    L('rect', '机身', 262, 182, 500, 660, { c1: '#3A3F4A', c2: '#1E2129', radius: 72, gloss: 0.45, shadowBlur: 40, shadowY: 24, shadowOpacity: 0.45 }),
    L('rect', '屏幕', 322, 242, 380, 150, { c1: '#D9F99D', c2: '#A3E635', radius: 36, gloss: 0.55 }),
    L('text', '加号', 322, 460, 170, 170, { text: '+', fontSize: 170, fillType: 'solid', c1: '#F8FAFC' }),
    L('rect', '等号键', 532, 460, 170, 300, { c1: '#FB923C', c2: '#EA580C', radius: 44, gloss: 0.5 }),
    L('text', '等号', 532, 540, 170, 170, { text: '=', fontSize: 150, fillType: 'solid', c1: '#FFFFFF' }),
    L('text', '减号', 322, 620, 170, 140, { text: '−', fontSize: 150, fillType: 'solid', c1: '#CBD5E1' }),
  ]),
  T('clock-widget', '时钟组件', '组件工具', bg('#F4F1EA', '#E4DCCB'), [
    L('circle', '表盘', 202, 202, 620, 620, { c1: '#FFFFFF', c2: '#E7E2D6', shadowBlur: 40, shadowY: 24, shadowOpacity: 0.24, gloss: 0.5, strokeColor: '#D6CDB8', strokeWidth: 6 }),
    L('glyph', '指针', 302, 302, 420, 420, { glyphId: 'clock', fillType: 'solid', c1: '#23201B', strokeWidth: 34 }),
    L('pill', '秒针', 500, 300, 22, 230, { c1: '#E11D48', fillType: 'solid', rotation: 42 }),
  ]),
  T('folder', '蓝色文件夹', '文件效率', bg('#1E2129', '#12141A', 160), [
    L('rect', '文件夹后', 182, 282, 660, 470, { c1: '#60A5FA', c2: '#2563EB', radius: 64, ...soft }),
    L('rect', '文件夹耳', 182, 232, 300, 110, { c1: '#93C5FD', c2: '#3B82F6', radius: 44, gloss: 0.45 }),
    L('rect', '文件夹前', 182, 380, 660, 372, { c1: '#7DD3FC', c2: '#0284C7', radius: 64, gloss: 0.55, shadowBlur: 28, shadowY: 16, shadowOpacity: 0.3 }),
    face(392, 500, 240, '#082F49', '#BAE6FD', { eyes: 'happy' }),
  ]),
  T('gamepad', '游戏手柄', '游戏', bg('#2A1030', '#150818', 160), [
    L('glyph', '手柄', 182, 282, 660, 460, { glyphId: 'gamepad', c1: '#F8FAFC', c2: '#CBD5E1', strokeWidth: 26, shadowBlur: 44, shadowY: 0, shadowOpacity: 0.65, shadowColor: '#D946EF' }),
    L('spark', '彩虹星', 680, 200, 130, 130, { c1: '#FDE047', c2: '#F43F5E', gloss: 0.5 }),
  ]),
  T('phone-flat', '电话', '通讯', bg('#4ADE80', '#16A34A'), [
    L('glyph', '听筒', 262, 262, 500, 500, { glyphId: 'phone', fillType: 'solid', c1: '#FFFFFF', strokeWidth: 40, shadowBlur: 34, shadowY: 18, shadowOpacity: 0.28 }),
  ]),
  T('chat-bubble', '聊天气泡', '通讯', bg('#34D399', '#059669'), [
    L('blob', '气泡', 212, 232, 600, 520, { c1: '#FFFFFF', c2: '#ECFDF5', ...soft }),
    L('triangle', '气泡尾', 300, 690, 170, 150, { c1: '#FFFFFF', fillType: 'solid', rotation: 180 }),
    face(332, 380, 360, '#065F46', '#A7F3D0', { mouth: 'open' }),
  ]),
  T('wordmark', '字标 KINO', '视频影音', bg('#17181F', '#0C0D12', 160), [
    L('blob', '虹彩光晕', 262, 222, 500, 500, { c1: '#4ADE80', c2: '#F43F5E', angle: 60, opacity: 0.5 }),
    L('text', '字标', 142, 392, 740, 240, { text: 'KINO', fontSize: 230, fillType: 'solid', c1: '#FFFFFF', fontFamily: 'grotesk', letterSpacing: 6 }),
  ]),
  T('code-editor', '代码编辑器', '代码开发', bg('#1E293B', '#0F172A', 160), [
    L('rect', '窗口', 192, 222, 640, 580, { c1: '#334155', c2: '#1E293B', radius: 64, gloss: 0.4, shadowBlur: 40, shadowY: 24, shadowOpacity: 0.45 }),
    L('circle', '红点', 262, 282, 44, 44, { c1: '#F87171', fillType: 'solid' }),
    L('circle', '黄点', 330, 282, 44, 44, { c1: '#FACC15', fillType: 'solid' }),
    L('circle', '绿点', 398, 282, 44, 44, { c1: '#4ADE80', fillType: 'solid' }),
    L('glyph', '代码符号', 312, 400, 400, 300, { glyphId: 'code', c1: '#7DD3FC', c2: '#A78BFA', strokeWidth: 42 }),
  ]),
  T('baby-moon', '宝宝月亮', '亲子宠物', bg('#FEF3C7', '#FDE68A'), [
    L('glyph', '月亮', 242, 212, 540, 540, { glyphId: 'moon', c1: '#FDBA74', c2: '#F97316', strokeWidth: 30, shadowBlur: 34, shadowY: 18, shadowOpacity: 0.25 }),
    face(430, 400, 260, '#713F12', '#FDBA74', { eyes: 'sleepy', mouth: 'cat' }),
    L('spark', '星星', 690, 230, 120, 120, { c1: '#F59E0B', fillType: 'solid' }),
  ]),
  T('reading', '阅读书本', '阅读日报', bg('#FFF7E6', '#F5E3C0'), [
    L('glyph', '书本', 222, 262, 580, 500, { glyphId: 'book', c1: '#B45309', c2: '#92400E', strokeWidth: 30, shadowBlur: 32, shadowY: 18, shadowOpacity: 0.24 }),
    L('spark', '灵感星', 660, 220, 120, 120, { c1: '#F59E0B', c2: '#F43F5E', gloss: 0.5 }),
  ]),
];

// ---- Logo 模板（透明背景、带可编辑品牌名，二次设计：改名/换色/换符号）----
templates.push(
  T('letter-a', '字母标 A', '字母标志', transparent, [
    L('rect', '字母底板', 272, 172, 480, 480, { c1: '#2A2E3A', c2: '#14161C', radius: 128, ...soft }),
    word('A', 272, 252, 480, 380, '#F5B544', { fontFamily: 'rounded' }),
    word('ATELIER', 212, 720, 600, 92, '#23201B', { letterSpacing: 18 }),
  ], 'logo'),
  T('letter-m', '字母标 M 山形', '字母标志', transparent, [
    L('element', '山形标记', 262, 222, 500, 380, { elementId: 'mountain', c1: '#0F766E', c2: '#F59E0B', fillType: 'solid' }),
    word('MONO', 262, 660, 500, 130, '#134E4A', { letterSpacing: 26 }),
  ], 'logo'),
  T('wordmark-dot', '字标 + 圆点', '字标', transparent, [
    word('lumo', 162, 360, 640, 300, '#17181F', { fontFamily: 'rounded', letterSpacing: -6 }),
    L('circle', '句点', 800, 560, 72, 72, { c1: '#65A30D', fillType: 'solid' }),
    word('DESIGN STUDIO', 212, 660, 600, 58, '#8A8378', { letterSpacing: 22 }),
  ], 'logo'),
  T('wordmark-serif', '衬线字标', '字标', transparent, [
    word('Maison', 112, 340, 800, 270, '#3B2F2F', { fontFamily: 'serif' }),
    L('pill', '细线', 412, 640, 200, 10, { c1: '#B45309', fillType: 'solid' }),
    word('PARIS · EST. 2026', 262, 690, 500, 52, '#97826A', { letterSpacing: 14 }),
  ], 'logo'),
  T('badge-coffee', '咖啡徽章', '徽章', transparent, [
    L('element', '双环徽章', 212, 142, 600, 600, { elementId: 'double-ring', c1: '#5B3A29', fillType: 'solid' }),
    L('glyph', '咖啡杯', 362, 292, 300, 300, { glyphId: 'coffee', fillType: 'solid', c1: '#5B3A29', strokeWidth: 40 }),
    word('BEAN & CO', 262, 790, 500, 84, '#5B3A29', { letterSpacing: 12 }),
  ], 'logo'),
  T('badge-laurel', '月桂徽章', '徽章', transparent, [
    L('element', '月桂', 212, 182, 600, 520, { elementId: 'laurel', c1: '#B45309', fillType: 'solid' }),
    word('V', 362, 300, 300, 300, '#92400E', { fontFamily: 'serif' }),
    word('VICTORY CLUB', 212, 760, 600, 76, '#92400E', { letterSpacing: 16 }),
  ], 'logo'),
  T('minimal-line', '极简线条山', '极简线条', transparent, [
    L('glyph', '线条标记', 312, 212, 400, 400, { glyphId: 'compass', fillType: 'solid', c1: '#17181F', strokeWidth: 30 }),
    word('NORTH', 262, 680, 500, 110, '#17181F', { letterSpacing: 34, fontWeight: 600 }),
  ], 'logo'),
  T('gradient-blob-logo', '渐变有机团块', '渐变有机', transparent, [
    L('blob', '团块', 262, 172, 500, 500, { c1: '#F0ABFC', c2: '#38BDF8', angle: 120, ...soft }),
    L('spark', '星芒', 412, 322, 200, 200, { c1: '#FFFFFF', fillType: 'solid', gloss: 0.5 }),
    word('nova', 312, 720, 400, 150, '#312E81', { fontFamily: 'rounded' }),
  ], 'logo'),
  T('tech-ai-logo', '科技 AI 星芒', '科技AI', transparent, [
    L('rect', '深色板', 272, 172, 480, 480, { c1: '#23242C', c2: '#101116', radius: 128, ...soft }),
    L('glyph', 'AI 星芒', 362, 262, 300, 300, { glyphId: 'sparkles', c1: '#A5F3FC', c2: '#818CF8', strokeWidth: 36 }),
    word('Cortex AI', 212, 720, 600, 104, '#17181F'),
  ], 'logo'),
  T('restaurant-bowl', '餐饮碗面', '餐饮', transparent, [
    L('element', '火焰', 412, 142, 200, 200, { elementId: 'flame', c1: '#F97316', c2: '#DC2626' }),
    L('element', '碗', 232, 360, 560, 300, { elementId: 'half-circle', c1: '#23201B', fillType: 'solid', rotation: 180 }),
    word('面小馆', 312, 730, 400, 140, '#23201B', { fontFamily: 'serif' }),
  ], 'logo'),
  T('nature-leaf-logo', '自然叶子', '自然', transparent, [
    L('circle', '浅绿圆', 262, 172, 500, 500, { c1: '#D1FAE5', c2: '#A7F3D0', gloss: 0.4 }),
    L('element', '叶子', 362, 272, 300, 300, { elementId: 'leaf', c1: '#059669', c2: '#065F46', strokeColor: '#ECFDF5' }),
    word('Verdia', 262, 730, 500, 130, '#065F46', { fontFamily: 'serif' }),
  ], 'logo'),
  T('finance-chart-logo', '金融柱状', '金融', transparent, [
    L('rect', '深蓝板', 272, 172, 480, 480, { c1: '#1E3A8A', c2: '#172554', radius: 112, ...soft }),
    L('element', '柱状条', 352, 252, 320, 320, { elementId: 'bars', c1: '#F5B544', fillType: 'solid' }),
    word('NorthCap', 212, 720, 600, 108, '#172554'),
  ], 'logo'),
  T('education-book-logo', '教育书本', '教育', transparent, [
    L('glyph', '书本', 262, 212, 500, 420, { glyphId: 'book', c1: '#7C3AED', c2: '#4C1D95', strokeWidth: 32 }),
    L('spark', '灵感', 660, 180, 110, 110, { c1: '#F59E0B', fillType: 'solid' }),
    word('知行学堂', 262, 700, 500, 126, '#2E1065'),
  ], 'logo'),
  T('music-note-logo', '音乐音符', '音乐', transparent, [
    L('circle', '唱片圆', 272, 172, 480, 480, { c1: '#17181F', c2: '#000000', gloss: 0.5, shadowBlur: 36, shadowY: 20, shadowOpacity: 0.3 }),
    L('glyph', '音符', 382, 282, 260, 260, { glyphId: 'music', fillType: 'solid', c1: '#FDE047', strokeWidth: 42 }),
    word('Musify', 262, 720, 500, 128, '#17181F', { fontFamily: 'rounded' }),
  ], 'logo'),
  T('travel-plane-logo', '旅行飞机', '旅行', transparent, [
    L('element', '轨道', 262, 172, 500, 500, { elementId: 'orbit', c1: '#0284C7', c2: '#F97316', fillType: 'solid' }),
    L('glyph', '飞机', 392, 302, 240, 240, { glyphId: 'plane', fillType: 'solid', c1: '#0C4A6E', strokeWidth: 40 }),
    word('ROVE', 312, 730, 400, 126, '#0C4A6E', { letterSpacing: 30 }),
  ], 'logo'),
  T('photo-aperture-logo', '摄影光圈', '摄影', transparent, [
    L('element', '光圈', 262, 172, 500, 500, { elementId: 'aperture', c1: '#17181F', fillType: 'solid' }),
    word('Rockshot', 212, 730, 600, 116, '#17181F'),
  ], 'logo'),
  T('ecommerce-bag-logo', '电商购物袋', '电商', transparent, [
    L('rect', '袋身', 292, 272, 440, 420, { c1: '#FB923C', c2: '#EA580C', radius: 64, ...soft }),
    L('element', '提手', 392, 172, 240, 180, { elementId: 'arc', c1: '#9A3412', c2: '#9A3412', fillType: 'solid', strokeColor: '#9A3412' }),
    face(392, 420, 240, '#FFFFFF', '#FED7AA', { eyes: 'happy' }),
    word('Pockit', 312, 760, 400, 122, '#7C2D12', { fontFamily: 'rounded' }),
  ], 'logo'),
  T('sport-bolt-logo', '运动闪电', '运动', transparent, [
    L('element', '闪电', 312, 142, 400, 520, { elementId: 'lightning', c1: '#A3E635', c2: '#65A30D' }),
    word('VOLT', 312, 720, 400, 140, '#1A2E05', { letterSpacing: 24, fontWeight: 900 }),
  ], 'logo'),
  T('beauty-flower-logo', '美妆花朵', '美妆', transparent, [
    L('element', '花朵', 312, 182, 400, 400, { elementId: 'flower', c1: '#F9A8D4', c2: '#FDE047', fillType: 'solid' }),
    word('Bloomé', 262, 660, 500, 138, '#831843', { fontFamily: 'serif' }),
    word('BEAUTY', 362, 820, 300, 56, '#BE7B9B', { letterSpacing: 26 }),
  ], 'logo'),
  T('geometric-orbit-logo', '几何轨道', '几何抽象', transparent, [
    L('element', '轨道标记', 262, 212, 500, 420, { elementId: 'orbit', c1: '#17181F', c2: '#65A30D', fillType: 'solid' }),
    word('ORBITAL', 212, 700, 600, 96, '#17181F', { letterSpacing: 20 }),
  ], 'logo'),
  T('horizontal-lockup', '横版组合', '横版组合', transparent, [
    L('rect', '标记板', 90, 90, 420, 420, { c1: '#65A30D', c2: '#3F6212', radius: 110, ...soft }),
    L('spark', '标记', 200, 200, 200, 200, { c1: '#FFFFFF', fillType: 'solid', gloss: 0.5 }),
    word('Markly', 580, 170, 760, 190, '#17181F', { fontFamily: 'rounded' }),
    word('DESIGN TOOLS', 590, 400, 700, 62, '#8A8378', { letterSpacing: 20 }),
  ], 'horizontal'),
  T('vertical-lockup', '竖版组合', '竖版组合', transparent, [
    L('blob', '标记团块', 312, 140, 400, 400, { c1: '#FDBA74', c2: '#F43F5E', angle: 120, ...soft }),
    face(402, 270, 220, '#FFFFFF', '#FECDD3', { eyes: 'happy', mouth: 'open' }),
    word('Joyday', 212, 620, 600, 170, '#881337', { fontFamily: 'rounded' }),
    word('MAKE EVERY DAY', 262, 840, 500, 58, '#B08A96', { letterSpacing: 18 }),
  ], 'vertical'),
);

templates.push(
  T('wallet-character', '钱包角色', '物件角色', bg('#DFF5E9', '#B9E8CF'), [
    L('rect', '钱包身', 150, 430, 820, 760, { c1: '#5FC9A7', c2: '#2FA37E', radius: 190, rotation: -7, gloss: 0.42, shadowBlur: 36, shadowY: 20, shadowOpacity: 0.22, stickerWidth: 26, stickerColor: '#FFFFFF' }),
    L('pill', '钱包扣', 760, 640, 300, 190, { c1: '#23262F', fillType: 'solid', rotation: -7, stickerWidth: 20, stickerColor: '#FFFFFF' }),
    L('circle', '扣子', 880, 695, 74, 74, { c1: '#F5B544', fillType: 'solid' }),
    face(330, 620, 380, '#123B2C', '#9FE3C8', { mouth: 'cat', rotation: -7 }),
  ]),
  T('film-canister-character', '胶片罐角色', '物件角色', bg('#FFF3D6', '#FFE3A3'), [
    L('rect', '罐身', 300, 360, 640, 780, { c1: '#FBBF24', c2: '#F59E0B', radius: 210, rotation: 6, gloss: 0.45, shadowBlur: 36, shadowY: 20, shadowOpacity: 0.22, stickerWidth: 26, stickerColor: '#FFFFFF' }),
    L('pill', '罐盖', 270, 300, 700, 150, { c1: '#3A3F4A', c2: '#17181F', rotation: 6, gloss: 0.5, stickerWidth: 20, stickerColor: '#FFFFFF' }),
    L('circle', '盖钮', 560, 235, 130, 90, { c1: '#23262F', fillType: 'solid', rotation: 6, stickerWidth: 16, stickerColor: '#FFFFFF' }),
    face(430, 580, 340, '#713F12', '#FDE68A', { eyes: 'pill', rotation: 6 }),
  ]),
  T('alarm-character', '闹钟角色', '物件角色', bg('#E3ECFD', '#C3D6FA'), [
    L('circle', '钟身', 300, 330, 780, 780, { c1: '#FB6A3C', c2: '#EA580C', rotation: 5, gloss: 0.42, shadowBlur: 38, shadowY: 22, shadowOpacity: 0.24, stickerWidth: 26, stickerColor: '#FFFFFF' }),
    L('element', '左铃', 330, 210, 300, 210, { elementId: 'half-circle', c1: '#232A4A', fillType: 'solid', rotation: -24, stickerWidth: 20, stickerColor: '#FFFFFF' }),
    L('element', '右铃', 760, 180, 320, 220, { elementId: 'half-circle', c1: '#232A4A', fillType: 'solid', rotation: 18, stickerWidth: 20, stickerColor: '#FFFFFF' }),
    L('circle', '表盘', 470, 520, 560, 560, { c1: '#FFF6E8', c2: '#FDEBD2', rotation: 5 }),
    face(590, 680, 360, '#232A4A', '#FDBA74', { eyes: 'halflid', mouth: 'flat', rotation: 5 }),
  ]),
);

/** IP 吉祥物模板：复用 IP 生成器构图（左下探入 + 三色），可逐层二次设计。 */
const ipTemplate = (speciesId: string, zh: string, bgHex: string, dirId: 'A' | 'B' | 'C'): Template => {
  const input: IpInput = { speciesId, bgHex, seed: 7 };
  const dir = ipDirections(input).find((d) => d.id === dirId)!;
  const project = buildIpProject(input, dir, 1);
  return { id: `ip-${speciesId}`, name: `IP ${zh} · 左下探头`, category: 'IP 吉祥物', project: { ...project, name: `IP ${zh}` } };
};
templates.push(
  ipTemplate('cat', '猫', '#A8C8DC', 'A'),
  ipTemplate('panda', '熊猫', '#B5C9A8', 'B'),
  ipTemplate('rabbit', '兔', '#E3B7B2', 'A'),
  ipTemplate('fox', '狐狸', '#E0CDB2', 'B'),
  ipTemplate('penguin', '企鹅', '#AFD8C8', 'A'),
  ipTemplate('ghost', '幽灵', '#C3BDD6', 'C'),
);

/** 极简角色 / 构造展示模板（原创构图，方法参考深色构造展示案例，不复制具体图标）。 */
templates.push(
  T('eyes-only-character', '双眼极简角色', '极简角色', bg('#1E3A8A', '#0B1530'), [
    L('element', '双眼', 262, 372, 500, 280, { elementId: 'eyes-only', c1: '#FFFFFF', fillType: 'solid' }),
  ]),
  T('vehicle-face', '交通工具脸', '极简角色', bg('#FEF9C3', '#FDE68A'), [
    L('element', '电车脸', 212, 172, 600, 680, { elementId: 'vehicle-face', c1: '#FACC15', c2: '#16A34A', fillType: 'solid', strokeColor: '#14532D', ...soft }),
  ]),
  T('orbit-atom', '轨道原子', '构造展示', bg('#111827', '#030712'), [
    L('element', '原子轨道', 162, 162, 700, 700, { elementId: 'orbit-atom', c1: '#22C55E', c2: '#A3E635', fillType: 'solid' }),
  ]),
  T('wireframe-poly', '线框多面体', '构造展示', bg('#18181B', '#000000'), [
    L('element', '多面体线框', 192, 192, 640, 640, { elementId: 'wireframe-poly', c1: '#FFFFFF', c2: '#FACC15', fillType: 'solid' }),
  ]),
  T('petal-butterfly', '花瓣蝴蝶', '极简角色', bg('#FFFBEB', '#FEF3C7'), [
    L('element', '花瓣蝴蝶', 162, 212, 700, 600, { elementId: 'petal-butterfly', c1: '#F59E0B', c2: '#2563EB', fillType: 'solid', strokeColor: '#7C2D12' }),
  ]),
  T('split-face', '半脸拼贴', '极简角色', bg('#F5F0E8', '#E7DFD2'), [
    L('element', '半脸', 192, 192, 640, 640, { elementId: 'split-face', c1: '#F2C9A4', c2: '#64748B', fillType: 'solid', strokeColor: '#1F2937' }),
  ]),
);

export const templateCategories = ['全部', ...Array.from(new Set(templates.map((t) => t.category)))];
