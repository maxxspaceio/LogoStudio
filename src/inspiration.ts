/**
 * 灵感库种子数据：只存链接与文字笔记，不打包任何他人作品图片。
 * 缩略预览由我们自己的模板/配色生成；案例版权归原作者，点击查看原作。
 */
export interface InspirationSeed {
  id: string;
  title: string;
  kind: 'author' | 'library' | 'style';
  url: string;
  note: string;
  tags: string[];
  palette: string[];
  /** 风格卡：应用的效果 id + 配色下标 */
  effectId?: string;
  paletteIndex?: number;
  templateId?: string;
}

const kubai = (id: string, title: string, tags: string[], note: string, palette: string[]): InspirationSeed => ({
  id: `kubai-${id}`, title: `${title} · Kubai 枯白`, kind: 'author',
  url: 'https://dribbble.com/Kubai087', tags: ['作者案例', ...tags],
  note: `${note}（单一强标记 / 大留白 / rim light / 概念变体组）`, palette,
});

export const inspirationSeeds: InspirationSeed[] = [
  kubai('rockshot', 'Rockshot App Icon', ['摄影', '拟物'], '摄影类图标的概念变体组，先出多版再收敛', ['#3A3F4A', '#38BDF8', '#F4EFE6']),
  kubai('tutti', 'Tutti Logo', ['字标', '品牌'], '字标型 Logo，靠字形本身建立记忆点', ['#17181F', '#F5B544', '#FBF8F1']),
  kubai('ai-studio', 'AI Studio', ['AI 工具', '玻璃'], 'AI 工具图标 + Concept 套装，玻璃质感克制使用', ['#A5F3FC', '#818CF8', '#101116']),
  kubai('musify', 'Musify', ['音乐'], '音乐 App，单一符号 + 强对比', ['#FDE047', '#17181F', '#F43F5E']),
  kubai('joyday', 'Joyday', ['吉祥物', '日常'], '明亮吉祥物向，情绪先行', ['#FDBA74', '#F43F5E', '#FFF7E6']),
  kubai('reed', 'Reed Daily', ['阅读日报'], '日报/阅读类，编辑感排版', ['#F6F1E7', '#23201B', '#B45309']),
  kubai('rove', 'Rove', ['旅行'], '旅行类，定位/路径隐喻', ['#7DD3FC', '#2563EB', '#FDE047']),
  kubai('pockit', 'Pockit', ['记账钱包'], '钱包/记账，小物件拟物', ['#60A5FA', '#FDBA74', '#F8F5EE']),
  kubai('lexi', 'Lexi Deck', ['语言学习', '词卡'], '词卡学习，字母与卡片结合', ['#EEF2FF', '#312E81', '#E11D48']),
  kubai('daydots', 'DayDots', ['打卡点阵'], '打卡点阵，点阵本身就是品牌语言', ['#DC2626', '#F6F1E7', '#23201B']),
  kubai('noolingo', 'Noolingo', ['语言学习', '吉祥物'], '语言学习吉祥物 + 概念变体组', ['#4ADE80', '#16A34A', '#FEF3C7']),
  kubai('cromma', 'Cromma Code', ['代码编辑器'], '代码编辑器，深色 + 符号', ['#1E293B', '#7DD3FC', '#A78BFA']),
  kubai('net-haven', 'Net Haven', ['科技', '安全'], '网络/安全类 + Concept 套装', ['#164E63', '#7DD3FC', '#0B2239']),
  kubai('cavn', 'CAVN AI', ['AI 工具'], 'AI 品牌标记 + 概念变体组', ['#17181F', '#F0ABFC', '#38BDF8']),
  kubai('widgets', 'Some Widgets', ['组件 Widgets'], '桌面组件视觉，信息层级与圆角系统', ['#F4F1EA', '#23201B', '#65A30D']),
  {
    id: 'youmind-soft-neumorphic', title: '轻拟物 App 图标设计 · YouMind 技能', kind: 'author',
    url: 'https://youmind.com/zh-CN/skills/soft-neumorphic-app-icon-design-05WgebDFLQfGhB',
    tags: ['作者案例', '轻拟物', '规范'],
    note: '克制材质感像精致小物件；单隐喻、真实非金属材质；iOS 满幅直角母版 vs macOS 内收 Squircle；验收拦截破边与误套圆角壳。',
    palette: ['#F4F1EA', '#D8D2C4', '#8A8378'], effectId: 'soft-neumorphic',
  },
  {
    id: 'parakeet-atp', title: 'App Icons for ATP · Parakeet', kind: 'author',
    url: 'https://parakeet.co/blog/app-icons-for-atp/',
    tags: ['作者案例', 'Liquid Glass', '规范'],
    note: 'Default/Dark/Clear 外观；底板足够不透明保全尺寸可读，玻璃形承担透光折射；8×8 构造网格；强单隐喻。',
    palette: ['#A5F3FC', '#C4B5FD', '#101116'], effectId: 'glass',
  },
  {
    id: 'qiaomu-icon-generator', title: 'qiaomu-icon-generator · 向阳乔木', kind: 'author',
    url: 'https://github.com/joeseesun/qiaomu-icon-generator',
    tags: ['作者案例', '工作流', 'MIT'],
    note: 'MIT 开源工作流参考：6–12 候选 → contact sheet + 64/32 可读性表 → 选号 → 导出真实 Web/iOS 资产；未选定不覆盖生产图标。',
    palette: ['#17181F', '#65A30D', '#FBF8F1'],
  },
  // 案例库（链接已 curl 验证可达；403 为站点反爬，浏览器可开）
  { id: 'logobook', title: 'Logobook', kind: 'library', url: 'https://logobook.com', tags: ['案例库', '符号'], note: '黑白符号按形状/行业检索，看轮廓与负空间。免费浏览。', palette: ['#17181F', '#FFFFFF', '#8A8378'] },
  { id: 'logolounge', title: 'LogoLounge', kind: 'library', url: 'https://www.logolounge.com', tags: ['案例库', '趋势'], note: '45 万+ Logo 可检索 + 年度趋势报告，部分功能付费。', palette: ['#2563EB', '#F5B544', '#17181F'] },
  { id: 'brandnew', title: 'Brand New', kind: 'library', url: 'https://www.underconsideration.com/brandnew/', tags: ['案例库', '品牌重塑'], note: '品牌重塑点评，看新旧对比与取舍理由。免费。', palette: ['#E11D48', '#17181F', '#FBF8F1'] },
  { id: 'behance', title: 'Behance Branding', kind: 'library', url: 'https://www.behance.net', tags: ['案例库', 'VI 案例'], note: '完整 VI 案例，从标志到应用延展。免费浏览。', palette: ['#2563EB', '#17181F', '#FFFFFF'] },
  { id: 'dribbble', title: 'Dribbble', kind: 'library', url: 'https://dribbble.com', tags: ['案例库', '快速探索'], note: '快速视觉探索，适合找风格方向。免费浏览。', palette: ['#F43F5E', '#FDBA74', '#FFF7E6'] },
  { id: 'logopond', title: 'Logopond', kind: 'library', url: 'https://logopond.com', tags: ['案例库'], note: 'Logo 社区画廊，按风格翻看。免费。', palette: ['#059669', '#17181F', '#ECFDF5'] },
  { id: 'logomoose', title: 'LogoMoose', kind: 'library', url: 'https://www.logomoose.com', tags: ['案例库'], note: 'Logo 展示社区，量大适合扫图。免费。', palette: ['#7C3AED', '#F0ABFC', '#17181F'] },
  { id: 'identity-designed', title: 'Identity Designed', kind: 'library', url: 'https://identitydesigned.com', tags: ['案例库', 'VI 案例'], note: '完整 identity 案例与设计师访谈。免费。', palette: ['#23201B', '#C9B99B', '#F6F1E7'] },
  { id: 'brand-identity', title: 'The Brand Identity', kind: 'library', url: 'https://the-brandidentity.com', tags: ['案例库', 'VI 案例'], note: '品牌识别案例与字体/图形系统拆解。免费。', palette: ['#17181F', '#F5B544', '#FFFFFF'] },
  { id: 'bpando', title: 'BP&O', kind: 'library', url: 'https://bpando.org', tags: ['案例库', '品牌'], note: '品牌与包装设计点评。免费。', palette: ['#0F766E', '#FDE68A', '#FFF7E6'] },
  { id: 'fonts-in-use', title: 'Fonts In Use', kind: 'library', url: 'https://fontsinuse.com', tags: ['案例库', '字标字体'], note: '字标/排印字体参考，看真实使用场景。免费。', palette: ['#3B2F2F', '#B45309', '#FFF7E6'] },
  { id: 'zcool', title: '站酷', kind: 'library', url: 'https://www.zcool.com.cn', tags: ['案例库', '中文案例'], note: '中文设计案例，含大量 Logo/品牌作品。免费浏览。', palette: ['#F59E0B', '#17181F', '#FFF7E6'] },
  { id: 'huaban', title: '花瓣', kind: 'library', url: 'https://huaban.com', tags: ['案例库', '瀑布流'], note: '瀑布流灵感采集，适合建自己的画板。免费。', palette: ['#E11D48', '#FDA4AF', '#FFF1F2'] },
  { id: 'logodesign-cn', title: '标设网', kind: 'library', url: 'https://www.logodesign.cn', tags: ['案例库', '中文案例'], note: '中文 Logo 设计案例与资讯。免费浏览。', palette: ['#2563EB', '#7DD3FC', '#EFF6FF'] },
  // 风格卡（我们自己的模板预览 + 可应用风格包）
  { id: 'style-mascot', title: '风格 · 吉祥物 Mascot', kind: 'style', url: 'https://dribbble.com/Kubai087', tags: ['风格卡', '吉祥物'], note: '大眼睛+简单嘴，动物 IP 尊重结构与自然色，功能融进角色而非贴道具。', palette: ['#A78BFA', '#7C3AED', '#FBF8F1'], effectId: 'cute3d', paletteIndex: 4, templateId: 'mascot-box' },
  { id: 'style-soft3d', title: '风格 · 软 3D', kind: 'style', url: 'https://dribbble.com/Kubai087', tags: ['风格卡', '软3D'], note: '柔和渐变+顶部高光+柔影，主体占 60–80%。', palette: ['#7DD3FC', '#2563EB', '#DBEAFE'], effectId: 'soft3d', paletteIndex: 1, templateId: 'glass-orb' },
  { id: 'style-glass', title: '风格 · 液态玻璃 Liquid Glass', kind: 'style', url: 'https://parakeet.co/blog/app-icons-for-atp/', tags: ['风格卡', '玻璃'], note: '不透明底板保可读，玻璃前景承担透光与 rim light。', palette: ['#A5F3FC', '#C4B5FD', '#F7F5F0'], effectId: 'glass', paletteIndex: 11, templateId: 'glass-orb' },
  { id: 'style-skeuo', title: '风格 · 拟物 Skeuomorphic', kind: 'style', url: 'https://youmind.com/zh-CN/skills/soft-neumorphic-app-icon-design-05WgebDFLQfGhB', tags: ['风格卡', '拟物'], note: '真实材质小物件，克制不堆细节。', palette: ['#4B5563', '#1F2937', '#EDEAE3'], effectId: 'skeuo', paletteIndex: 7, templateId: 'camera-skeuo' },
  { id: 'style-neumorphic', title: '风格 · 轻拟物 Soft Neumorphic', kind: 'style', url: 'https://youmind.com/zh-CN/skills/soft-neumorphic-app-icon-design-05WgebDFLQfGhB', tags: ['风格卡', '轻拟物'], note: '干净克制，像精工小物件，不是卡通贴纸也不是重 3D。', palette: ['#F4F1EA', '#D8D2C4', '#8A8378'], effectId: 'soft-neumorphic', paletteIndex: 0, templateId: 'clock-widget' },
  { id: 'style-ceramic', title: '风格 · Worry Stone 陶瓷', kind: 'style', url: 'https://youmind.com/zh-CN/skills/soft-neumorphic-app-icon-design-05WgebDFLQfGhB', tags: ['风格卡', '陶瓷'], note: '圆润胖乎、手捏釉面，自由轮廓透明 PNG 亦可。', palette: ['#FDE68A', '#F59E0B', '#FFF7E6'], effectId: 'ceramic', paletteIndex: 9, templateId: 'bee' },
  { id: 'style-pixel', title: '风格 · 像素 Pixel', kind: 'style', url: 'https://dribbble.com/Kubai087', tags: ['风格卡', '像素'], note: '硬边小圆角+辉光，复古游戏感。', palette: ['#A3E635', '#65A30D', '#101218'], effectId: 'neon', paletteIndex: 2, templateId: 'pixel-monster' },
  { id: 'style-neon', title: '风格 · 霓虹 Neon', kind: 'style', url: 'https://dribbble.com/Kubai087', tags: ['风格卡', '霓虹'], note: '深底+彩色辉光，全尺寸保持对比。', palette: ['#F0ABFC', '#38BDF8', '#0C0D12'], effectId: 'neon', paletteIndex: 4, templateId: 'spark-gradient' },
  { id: 'style-gradient-spark', title: '风格 · 渐变星芒', kind: 'style', url: 'https://dribbble.com/Kubai087', tags: ['风格卡', '渐变', 'AI'], note: 'AI 工具常见语言：星芒+虹彩渐变。', palette: ['#F0ABFC', '#38BDF8', '#17181F'], effectId: 'soft3d', paletteIndex: 4, templateId: 'spark-gradient' },
  { id: 'style-badge', title: '风格 · 徽章 Badge', kind: 'style', url: 'https://logobook.com', tags: ['风格卡', '徽章'], note: '环形边框+中心符号，餐饮/俱乐部常用。', palette: ['#5B3A29', '#B45309', '#FBF8F1'], effectId: 'flat', paletteIndex: 0, templateId: 'badge-coffee' },
  { id: 'style-lettermark', title: '风格 · 字母标 Lettermark', kind: 'style', url: 'https://logobook.com', tags: ['风格卡', '字母'], note: '首字母+小徽章，粗字重大留白。', palette: ['#2A2E3A', '#F5B544', '#FBF8F1'], effectId: 'soft3d', paletteIndex: 7, templateId: 'letter-a' },
  { id: 'style-wordmark', title: '风格 · 字标 Wordmark', kind: 'style', url: 'https://fontsinuse.com', tags: ['风格卡', '字标'], note: '靠字形与字距建立识别，点缀一个强调色。', palette: ['#17181F', '#65A30D', '#FFFFFF'], effectId: 'flat', paletteIndex: 0, templateId: 'wordmark-dot' },
  { id: 'style-minimal', title: '风格 · 极简线条 Minimal', kind: 'style', url: 'https://logobook.com', tags: ['风格卡', '极简'], note: '单线轮廓，32px 仍可读是硬指标。', palette: ['#17181F', '#FFFFFF', '#E2E8F0'], effectId: 'flat', paletteIndex: 11, templateId: 'minimal-line' },
  { id: 'style-clay', title: '风格 · 黏土 Clay', kind: 'style', url: 'https://dribbble.com/Kubai087', tags: ['风格卡', '黏土'], note: '大圆角哑光柔影，亲和力强。', palette: ['#FDBA74', '#EA580C', '#FFEDD5'], effectId: 'clay', paletteIndex: 3, templateId: 'puzzle' },
];

inspirationSeeds.push(
  {
    id: 'kubai-x-character', title: '角色风格 App 图标探索 · Kubai (X)', kind: 'author',
    url: 'https://x.com/Kubai087/status/2128190830318141884',
    tags: ['作者案例', '物件角色', '吉祥物'],
    note: '物件角色化：功能物件+极简脸；出血裁切构图、白贴纸描边、软黏土 3D、粉彩底；多模型流水线分环节改善透视与主体理解。',
    palette: ['#5FC9A7', '#FBBF24', '#FB6A3C'], effectId: 'clay', templateId: 'wallet-character',
  },
  { id: 'kubai-icons', title: 'kubaiIcons · Icon Pack & Skill', kind: 'library', url: 'https://kubaiicons.com', tags: ['案例库', '图标包'], note: 'Kubai 的图标包与技能站。', palette: ['#17181F', '#65A30D', '#FBF8F1'] },
  { id: 'lumno', title: 'Lumno · kubai.design', kind: 'library', url: 'https://lumno.kubai.design', tags: ['案例库', '设计系统'], note: 'Lumno 产品与设计语言（液态玻璃/同心圆角/安全区）。', palette: ['#F6F1E7', '#23201B', '#65A30D'] },
  { id: 'vibe-design-tips', title: 'Vibe Design Tips', kind: 'library', url: 'https://vibedesign.tips', tags: ['案例库', '技巧'], note: 'Kubai 的设计技巧站。', palette: ['#FDBA74', '#F43F5E', '#FFF7E6'] },
);

inspirationSeeds.push(
  {
    id: 'guizang-logo-skill', title: 'logo-generator-skill · 歸藏', kind: 'author',
    url: 'https://github.com/op7418/logo-generator-skill',
    tags: ['作者案例', '工作流', 'MIT'],
    note: 'MIT 开源：信息收集→设计模式库生成 6+ SVG 变体（带设计理念）→换一个/组合→12 种展示背景+动态背景→多尺寸交付。极致简洁、留白 40–50%、单一焦点。',
    palette: ['#17181F', '#F43F3F', '#FBF8F1'],
  },
  {
    id: 'guizang-x-article', title: '让 AI 帮你生成 Logo 和图标 · 歸藏 (X)', kind: 'author',
    url: 'https://x.com/op7418/status/2044634498432962806',
    tags: ['作者案例', '文章'],
    note: 'Skill 介绍长文：SVG-first 的理由（精准、可在 Figma 编辑、设计系统与动效友好、无损）。',
    palette: ['#17181F', '#FFFFFF', '#8A8378'],
  },
  {
    id: 'ip-as-logo-skill', title: 'ip-as-logo-skill · IP 吉祥物方法（GitHub）', kind: 'library',
    url: 'https://github.com/s1dashu/ip-as-logo-skill',
    tags: ['案例库', 'IP 吉祥物', '方法'],
    note: '极简 IP 吉祥物工作流（MIT）：单一大轮廓 4–7 个大形状、恰好三色、左下探入占 85–95%、先 3 方向后 6 候选。本应用 IP 模式借鉴其方法，轮廓为原创实现。',
    palette: ['#F2A65A', '#33313B', '#A8C8DC'],
  },
  {
    id: 'visualskills', title: 'visualskills.dev · 现成 Logo 库', kind: 'library',
    url: 'https://visualskills.dev',
    tags: ['案例库', 'IP 吉祥物'],
    note: 'IP 吉祥物技能的配套站：免费现成 Logo（商用条件以站内说明为准）。',
    palette: ['#FAF7F0', '#2B2B33', '#B5C9A8'],
  },
  {
    id: 'style-construction-grid', title: '风格 · 构造图 Construction Grid', kind: 'style',
    url: 'https://logobook.com', tags: ['风格卡', '构造图', '规范'],
    note: '灰填充标记 + 黑构造圆/线/框 + 蓝图纸表头（设计师/品牌/日期）+ 右下成稿框。黄金比例构造多为后人反推，网格构造才是常用规范；构造图为比例说明，贴合靠手动对齐。手工设计「构造图」面板可生成。',
    palette: ['#8A8A8A', '#1A1A1A', '#F4F2ED'], effectId: 'flat', paletteIndex: 11,
  },
  {
    id: 'shineray-logo-tips', title: '尚略 · Logo 设计技巧', kind: 'library',
    url: 'https://www.shinerayad.com/news_info.asp?id=3088',
    tags: ['案例库', '方法', '技巧'],
    note: '品牌设计公司的方法文章（链接外跳阅读）。同站教程归纳简约独特六法：正负空间、几何演绎、线条化、文字商标、多形态、去装饰——下方六张技巧卡逐条对应到本应用功能。',
    palette: ['#1A1A1A', '#D92D20', '#F4F2ED'],
  },
  {
    id: 'hk01-classic-logos', title: 'HK01 · 解構 Apple、Nike、LV 商標背後的故事', kind: 'library',
    url: 'https://www.hk01.com/%E4%B8%80%E7%89%A9/430023/%E8%A7%A3%E6%A7%8Bapple-nike-lv%E5%95%86%E6%A8%99%E8%83%8C%E5%BE%8C%E7%9A%84%E6%95%85%E4%BA%8B-%E8%B2%8C%E4%BC%BC%E7%B0%A1%E5%96%AE%E5%8E%9F%E4%BE%86%E5%A4%A6%E6%9C%89%E6%B7%B1%E6%84%8F',
    tags: ['案例库', '经典商标', '解构'],
    note: '经典商标背后的设计理念与构造分析（链接外跳阅读）：看似简单的标记，弧度、缺口、交叠都有出处。配合构造图面板复盘比例关系。',
    palette: ['#8A8A8A', '#1A1A1A', '#F4F2ED'],
  },
  { id: 'tech-negative-space', title: '技巧 · 正负空间', kind: 'style', url: 'https://www.shinerayad.com/news_info.asp?id=3053', tags: ['技巧卡', '负空间'], note: '用底色挖出第二层含义，一个形讲两件事。本应用：布尔差集挖负形（挖洞形放主体下层），验收看 16px 是否还读得出。', palette: ['#1A1A1A', '#F4F2ED', '#D92D20'], effectId: 'flat', paletteIndex: 11 },
  { id: 'tech-geometry', title: '技巧 · 几何演绎', kind: 'style', url: 'https://www.shinerayad.com/news_info.asp?id=3053', tags: ['技巧卡', '几何'], note: '圆偏爱/能量/和谐，方偏稳重/信任，三角偏稳定/先锋；填充、透叠、立体都是演绎手段。本应用：基础形状+构造圆/黄金网格先立骨架，再决定填充与透叠。', palette: ['#2563EB', '#F59E0B', '#17181F'], effectId: 'flat', paletteIndex: 0 },
  { id: 'tech-line', title: '技巧 · 线条化', kind: 'style', url: 'https://www.shinerayad.com/news_info.asp?id=3053', tags: ['技巧卡', '线条'], note: '直线偏理性秩序，曲线偏柔韧亲和；一根线的粗细与转折就是性格。本应用：钢笔贝塞尔拉线，描边转轮廓后做偏移与布尔，线宽统一靠圆角统一/偏移数值。', palette: ['#17181F', '#F4F2ED', '#65A30D'], effectId: 'flat', paletteIndex: 11 },
  { id: 'tech-wordmark', title: '技巧 · 文字商标五法', kind: 'style', url: 'https://www.shinerayad.com/news_info.asp?id=3053', tags: ['技巧卡', '字标'], note: '替换、裁切、位置移动、变形、连接——只动一个字母，其余保持可读。本应用：字标组合预设+字距调整，改形前先文字转轮廓再用钢笔/布尔微调。', palette: ['#17181F', '#D92D20', '#FBF8F1'], effectId: 'flat', paletteIndex: 11 },
  { id: 'tech-multiform', title: '技巧 · 多形态标志', kind: 'style', url: 'https://www.shinerayad.com/news_info.asp?id=3053', tags: ['技巧卡', '变体'], note: '同一核心形在不同场景换形态，识别点不变。本应用：标志变体（主/横/竖/图标/单色/反白）+展示 12 背景逐一验证。', palette: ['#7C5CFF', '#F4513C', '#F4F2ED'], effectId: 'flat', paletteIndex: 2 },
  { id: 'tech-subtract', title: '技巧 · 抛去无用色彩和装饰', kind: 'style', url: 'https://www.shinerayad.com/news_info.asp?id=3053', tags: ['技巧卡', '极简'], note: '删到不能再删，剩下的才是标志。本应用：单色测试+16px 验收+交付清单，通不过就继续删。', palette: ['#1A1A1A', '#FFFFFF', '#8A8A8A'], effectId: 'flat', paletteIndex: 11 },
  { id: 'tech-classic-deconstruct', title: '技巧 · 经典商标解构', kind: 'style', url: 'https://www.hk01.com/%E4%B8%80%E7%89%A9/430023/%E8%A7%A3%E6%A7%8Bapple-nike-lv%E5%95%86%E6%A8%99%E8%83%8C%E5%BE%8C%E7%9A%84%E6%95%85%E4%BA%8B-%E8%B2%8C%E4%BC%BC%E7%B0%A1%E5%96%AE%E5%8E%9F%E4%BE%86%E5%A4%A6%E6%9C%89%E6%B7%B1%E6%84%8F', tags: ['技巧卡', '经典商标', '解构'], note: 'Apple 的缺口让苹果在小尺寸仍可辨、Nike 勾带胜利女神羽翼与动势、LV 靠字母交叠成纹样。启示：一个记忆点 + 一个能讲的故事，其余全部让路。', palette: ['#8A8A8A', '#1A1A1A', '#F4F2ED'], effectId: 'flat', paletteIndex: 11 },
  { id: 'guizang-ai', title: 'guizang.ai', kind: 'library', url: 'https://guizang.ai', tags: ['案例库', '作者站'], note: '歸藏个人站与作品。', palette: ['#17181F', '#F5B544', '#FBF8F1'] },
);

inspirationSeeds.push(
  {
    id: 'sdymoon-favorite-icons', title: '年度精选图标 · Moon / SDYMOONDESIGN (X)', kind: 'author',
    url: 'https://x.com/Sdymoondesign/status/2134632852541341735',
    tags: ['作者案例', '极简角色', '构造展示'],
    note: '20 张年度图标精选（链接外跳看原作）：深色展示底 + 构造网格/轨道线延伸到图标之外 + 底部签名；主体极简（双眼、交通工具脸、轨道原子、线框多面体、花瓣蝴蝶、半脸拼贴）。本应用以原创元素/模板实现其方法，展示页「深色构造展示」背景复刻版式。',
    palette: ['#0B1530', '#FACC15', '#22C55E'], effectId: 'flat', templateId: 'eyes-only-character',
  },
  { id: 'style-eyes-only', title: '风格 · 双眼极简角色', kind: 'style', url: 'https://x.com/Sdymoondesign/status/2134632852541341735', tags: ['风格卡', '极简角色'], note: '深色渐变底只留一双眼睛：删到只剩情绪，16px 仍可辨。模板「双眼极简角色」可直接改色。', palette: ['#1E3A8A', '#FFFFFF', '#0B1530'], effectId: 'flat', templateId: 'eyes-only-character' },
  { id: 'style-object-face', title: '风格 · 物件正脸', kind: 'style', url: 'https://x.com/Sdymoondesign/status/2134632852541341735', tags: ['风格卡', '物件角色'], note: '交通工具/物件正视图即一张脸：挡风玻璃是额头、车灯是眼睛。模板「交通工具脸」。', palette: ['#FACC15', '#16A34A', '#FEF9C3'], effectId: 'clay', templateId: 'vehicle-face' },
  { id: 'style-dark-construction-showcase', title: '风格 · 深色构造展示', kind: 'style', url: 'https://x.com/Sdymoondesign/status/2134632852541341735', tags: ['风格卡', '构造展示'], note: '深底 + 构造网格/轨道线越过图标边界 + 底部签名，把过程感做成版式。展示页选「深色构造展示」背景并填签名。', palette: ['#111827', '#FFFFFF', '#22C55E'], effectId: 'flat', templateId: 'orbit-atom' },
);

export interface UserInspiration {
  id: string;
  title: string;
  url: string;
  tags: string[];
  note: string;
  palette: string[];
  imageDataUrl?: string;
  createdAt: number;
}

export function filterInspiration<T extends { title: string; tags: string[]; note: string }>(
  items: T[], query: string, tag: string,
): T[] {
  const q = query.trim().toLowerCase();
  return items.filter((it) =>
    (tag === '全部' || it.tags.includes(tag)) &&
    (!q || it.title.toLowerCase().includes(q) || it.note.toLowerCase().includes(q) ||
      it.tags.some((t) => t.toLowerCase().includes(q))));
}
