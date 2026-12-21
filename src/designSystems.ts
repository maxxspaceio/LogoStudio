/**
 * 设计系统规范案例库：种子数据 + 可应用到编辑器的 token 预设。
 * 链接均经 curl 验证可达（2026-12-21）；Airbnb Design 超时、NASA 旧页 404，已剔除。
 */
export interface SpecTokens {
  grid: string;
  spacing: string;
  radius: string;
  typeScale: string;
  color: string;
  shadow: string;
  iconGrid: string;
  stroke: string;
  safeZone: string;
}

export interface DesignSystemSeed {
  id: string;
  name: string;
  owner: string;
  category: '平台规范' | 'UI设计系统' | '图标规范' | '品牌规范';
  summary: string;
  url: string;
  tags: string[];
  tokens: SpecTokens;
  /** 应用预设：编辑器网格步长(px@1024)、安全区内缩比例、默认圆角、默认描边、效果 id */
  preset?: { gridStep: number; safeInset: number; radius: number; strokeWidth: number; effectId: string; paletteIndex?: number };
}

const T = (grid: string, spacing: string, radius: string, typeScale: string, color: string, shadow: string, iconGrid: string, stroke: string, safeZone: string): SpecTokens =>
  ({ grid, spacing, radius, typeScale, color, shadow, iconGrid, stroke, safeZone });

export const designSystems: DesignSystemSeed[] = [
  {
    id: 'apple-hig', name: 'Apple Human Interface Guidelines', owner: 'Apple', category: '平台规范',
    summary: 'iOS/macOS 平台规范总纲：清晰、顺从、纵深。',
    url: 'https://developer.apple.com/design/human-interface-guidelines',
    tags: ['iOS', 'macOS', '平台'],
    tokens: T('8pt 基准', '4/8/12/16/20/24', '同心圆角 inner=outer−padding', 'SF Pro，标题 17–34pt', '系统色+语义色，深色模式成对', '柔和分层阴影', '1024 母版', '—', '内容内缩，避开圆角裁切'),
    preset: { gridStep: 128, safeInset: 0.1, radius: 228, strokeWidth: 40, effectId: 'glass' },
  },
  {
    id: 'apple-app-icon', name: 'Apple App Icon / Icon Composer', owner: 'Apple', category: '图标规范',
    summary: '1024 满幅母版不烘焙圆角；Default/Dark/Clear/Tinted 外观；Liquid Glass 分层。',
    url: 'https://developer.apple.com/design/human-interface-guidelines/app-icons',
    tags: ['iOS', '图标', 'Liquid Glass'],
    tokens: T('8×8 构造网格', '—', '系统 squircle 裁切，母版直角', '—', '底板不透明，玻璃前景透光', '系统投影', '1024×1024', '—', '主体居中，四边留白'),
    preset: { gridStep: 128, safeInset: 0.1, radius: 0, strokeWidth: 40, effectId: 'glass' },
  },
  {
    id: 'android-adaptive', name: 'Android Adaptive Icon', owner: 'Google', category: '图标规范',
    summary: '108dp 画布、72dp 可见、66dp 安全区，前景/背景分层。',
    url: 'https://developer.android.com/develop/ui/views/launch/icon_design_adaptive',
    tags: ['Android', '图标', '自适应'],
    tokens: T('108dp 画布', '—', '遮罩形状由系统决定（圆/方/水滴）', '—', '前景/背景分离', '系统阴影', '108dp，前景 72dp', '—', '66dp 安全区内放关键内容'),
    preset: { gridStep: 96, safeInset: (1 - 66 / 108) / 2, radius: 228, strokeWidth: 40, effectId: 'soft3d' },
  },
  {
    id: 'material3', name: 'Material Design 3', owner: 'Google', category: 'UI设计系统',
    summary: '动态色彩、色调层级与大圆角的跨平台系统。',
    url: 'https://m3.material.io', tags: ['Android', 'Web', '动态色彩'],
    tokens: T('8dp 网格', '4dp 基数阶梯', '4/8/12/16/28/full', 'Display→Label 15 级', '种子色生成色调调色板', '色调海拔而非重阴影', '24dp 网格', '2dp', '20dp 活区'),
    preset: { gridStep: 64, safeInset: 0.1, radius: 160, strokeWidth: 46, effectId: 'soft3d', paletteIndex: 1 },
  },
  {
    id: 'material-symbols', name: 'Material Symbols 图标网格', owner: 'Google', category: '图标规范',
    summary: '24px 网格、20px 活区、keyline 形状约束。',
    url: 'https://fonts.google.com/icons', tags: ['图标', '网格'],
    tokens: T('24px 网格', '—', 'keyline：方18/圆20/竖16×20/横20×16', '—', '单色', '无', '24px，活区 20px', '2px', '四边各 2px'),
    preset: { gridStep: 85, safeInset: 0.083, radius: 96, strokeWidth: 46, effectId: 'flat' },
  },
  {
    id: 'fluent2', name: 'Microsoft Fluent 2', owner: 'Microsoft', category: 'UI设计系统',
    summary: '跨 Windows/Web/移动的 Fluent 设计语言与 token。',
    url: 'https://fluent2.microsoft.design', tags: ['Windows', 'Web'],
    tokens: T('4px 基数', '4/8/12/16/24/32', '2/4/6/8/12', 'Segoe UI 字阶', '品牌色+中性色 token', '分层柔影', '20/24/28 图标', '1.5–2px', '—'),
    preset: { gridStep: 64, safeInset: 0.1, radius: 96, strokeWidth: 40, effectId: 'soft-neumorphic', paletteIndex: 1 },
  },
  {
    id: 'fluent-icons', name: 'Fluent System Icons', owner: 'Microsoft', category: '图标规范',
    summary: 'Fluent 线性/填充图标集，多尺寸光学修正。',
    url: 'https://github.com/microsoft/fluentui-system-icons', tags: ['图标', 'Windows'],
    tokens: T('16/20/24/28/32/48', '—', '圆角端点', '—', '单色', '无', '多尺寸分别绘制', '随尺寸调整', '—'),
    preset: { gridStep: 85, safeInset: 0.083, radius: 96, strokeWidth: 40, effectId: 'flat' },
  },
  {
    id: 'carbon', name: 'IBM Carbon', owner: 'IBM', category: 'UI设计系统',
    summary: '企业级系统：严格栅格、2px 圆角、克制色彩。',
    url: 'https://carbondesignsystem.com', tags: ['企业', 'Web'],
    tokens: T('8px 网格（迷你单元）', '2/4/8/12/16/24/32/40/48', '0–2px 为主', 'IBM Plex，productive/expressive', 'Blue 60 主色+灰阶', '轻阴影', '16/20/24/32', '1.5px@32', '—'),
    preset: { gridStep: 64, safeInset: 0.1, radius: 24, strokeWidth: 36, effectId: 'flat', paletteIndex: 11 },
  },
  {
    id: 'spectrum', name: 'Adobe Spectrum', owner: 'Adobe', category: 'UI设计系统',
    summary: 'Adobe 全线产品的设计系统与图标规范。',
    url: 'https://spectrum.adobe.com', tags: ['桌面', '创意工具'],
    tokens: T('4px 基数', '4/8/12/16/24', '4/8/16', 'Adobe Clean', '语义色 token', '分层阴影', '18/24 工作流图标', '—', '—'),
  },
  {
    id: 'atlassian', name: 'Atlassian Design System', owner: 'Atlassian', category: 'UI设计系统',
    summary: 'Jira/Confluence 的系统：token、间距与图标。',
    url: 'https://atlassian.design', tags: ['企业', '协作'],
    tokens: T('8px 网格', '4/8/12/16/24/32', '3/6/8/12', 'Atlassian Sans', '语义 token', 'elevation 层级', '16/24 图标', '—', '—'),
  },
  {
    id: 'polaris', name: 'Shopify Polaris', owner: 'Shopify', category: 'UI设计系统',
    summary: '电商后台设计系统，内容与组件规范细致。',
    url: 'https://polaris.shopify.com', tags: ['电商', '后台'],
    tokens: T('4px 基数', '4/8/12/16/20/24', '4/8/12/16', 'Inter 字阶', '语义色', '卡片柔影', '20px 图标', '—', '—'),
  },
  {
    id: 'lightning', name: 'Salesforce Lightning', owner: 'Salesforce', category: 'UI设计系统',
    summary: '企业 CRM 设计系统，SLDS token 体系。',
    url: 'https://www.lightningdesignsystem.com', tags: ['企业', 'CRM'],
    tokens: T('8px 网格', '4/8/12/16/24', '4/8/16', 'Salesforce Sans', '品牌蓝+语义色', '轻阴影', 'utility 图标', '—', '—'),
  },
  {
    id: 'primer', name: 'GitHub Primer', owner: 'GitHub', category: 'UI设计系统',
    summary: 'GitHub 的设计系统与 Octicons 图标。',
    url: 'https://primer.style', tags: ['开发者', 'Web'],
    tokens: T('4/8px', '4/8/16/24/32', '6/12', '系统字体栈', '功能色 token', '边框优先于阴影', '16/24 Octicons', '—', '—'),
  },
  {
    id: 'uber-base', name: 'Uber Base', owner: 'Uber', category: 'UI设计系统',
    summary: 'Uber 的 Base 设计系统，黑白高对比。',
    url: 'https://base.uber.com', tags: ['移动', '出行'],
    tokens: T('4px 基数', '4/8/12/16/24', '8/12/16', 'Uber Move', '黑白+语义色', '轻阴影', '16/20/24', '—', '—'),
  },
  {
    id: 'ant-design', name: 'Ant Design（含图标规范）', owner: '蚂蚁集团', category: 'UI设计系统',
    summary: '中文企业级系统；图标 1024 画布、描边 72、圆角 72、角度 45° 倍数。',
    url: 'https://ant.design', tags: ['中文', '企业', '图标'],
    tokens: T('8px 网格', '4/8/12/16/24/32', '6/8/12', '14px 基准字阶', '拂晓蓝 #1677FF', '分层柔影', '1024 画布，关键轮廓', '72（@1024）', '出血线内绘制'),
    preset: { gridStep: 128, safeInset: 0.09, radius: 72, strokeWidth: 72, effectId: 'flat', paletteIndex: 1 },
  },
  {
    id: 'arco', name: 'Arco Design', owner: '字节跳动', category: 'UI设计系统',
    summary: '字节跳动企业级设计系统，token 与图标齐全。',
    url: 'https://arco.design', tags: ['中文', '企业'],
    tokens: T('4px 基数', '4/8/12/16/24', '2/4/8', '14px 基准', 'ArcoBlue', '轻阴影', '16/20/24', '—', '—'),
  },
  {
    id: 'tdesign', name: 'TDesign', owner: '腾讯', category: 'UI设计系统',
    summary: '腾讯企业级设计体系，多框架组件。',
    url: 'https://tdesign.tencent.com', tags: ['中文', '企业'],
    tokens: T('8px 网格', '4/8/12/16/24', '3/6/9/12', '14px 基准', '品牌蓝', '轻阴影', '16/24', '—', '—'),
  },
  {
    id: 'semi', name: 'Semi Design', owner: '抖音', category: 'UI设计系统',
    summary: '抖音前端团队的设计系统，主题定制强。',
    url: 'https://semi.design', tags: ['中文', 'Web'],
    tokens: T('4px 基数', '4/8/12/16/24', '3/6/12', '14px 基准', '语义色 token', '轻阴影', '16/20/24', '—', '—'),
  },
  {
    id: 'element-plus', name: 'Element Plus', owner: '饿了么/社区', category: 'UI设计系统',
    summary: 'Vue 生态广泛使用的桌面组件库与规范。',
    url: 'https://element-plus.org', tags: ['中文', 'Vue'],
    tokens: T('4px 基数', '4/8/12/16/24', '4/8/12', '14px 基准', '#409EFF 主色', '卡片阴影', '16/20', '—', '—'),
  },
  {
    id: 'lucide', name: 'Lucide 线性图标', owner: 'Lucide 社区', category: '图标规范',
    summary: '24 网格、描边 2、圆头圆角的开源图标语言。',
    url: 'https://lucide.dev', tags: ['图标', '开源', '线性'],
    tokens: T('24 网格', '—', '圆头/圆角连接', '—', 'currentColor 单色', '无', '24×24', '2', '四边留白'),
    preset: { gridStep: 85, safeInset: 0.083, radius: 96, strokeWidth: 46, effectId: 'flat' },
  },
  {
    id: 'lumno-kubai', name: 'Lumno / Kubai 风格规范', owner: 'Kubai 枯白（参考图）', category: '品牌规范',
    summary: '液态玻璃分层、同心圆角、安全区+延迟、拟物软按钮与克制排印。',
    url: 'https://dribbble.com/Kubai087', tags: ['液态玻璃', '同心圆角', '拟物'],
    tokens: T('8pt + 安全区', 'nudge(n)=10px×0.7ⁿ', 'inner = outer − padding', '小标签精准、tabular-nums', '暖纸+炭黑，单主色', 'ink/rim/tint/lens/blur/shadow 六层', '单一强标记', 'rim light 内描边', 'safe zone + delay'),
    preset: { gridStep: 128, safeInset: 0.1, radius: 228, strokeWidth: 40, effectId: 'glass', paletteIndex: 0 },
  },
  {
    id: 'mozilla-brand', name: 'Mozilla 品牌规范', owner: 'Mozilla', category: '品牌规范',
    summary: '公开品牌指南：标志、色彩、字体与语气。',
    url: 'https://www.mozilla.org/en-US/styleguide/', tags: ['品牌', '开源'],
    tokens: T('—', '标志保护区=字高', '—', 'Zilla Slab + Inter', '黑白+高亮色', '—', '—', '—', '保护区内不放元素'),
  },
  {
    id: 'spotify-design', name: 'Spotify 设计规范', owner: 'Spotify', category: '品牌规范',
    summary: '开发者设计指南：标志使用、色彩与组件。',
    url: 'https://developer.spotify.com/documentation/design', tags: ['品牌', '音乐'],
    tokens: T('—', '标志最小尺寸与留白', '—', 'Circular 字体', 'Spotify Green #1DB954', '—', '—', '—', '留白≥标志高度比例'),
  },
];

export const specCategories = ['全部', '平台规范', 'UI设计系统', '图标规范', '品牌规范'];
