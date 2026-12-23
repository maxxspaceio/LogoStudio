/**
 * Sanity check（Node 直接跑 TS 源码，Node ≥22 类型剥离）：
 * 模板/元素/图标计数、SVG 序列化、ICO/ZIP 头、工程往返、自动生成确定性、
 * 灵感库/规范库种子与 URL、验收检查、平台预设、展示 HTML、资产包清单。
 */
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const {
  serializeProject, buildIco, buildZip, validateProject, cloneProject,
  generateVariants, transformAppearance, iosFullBleed, macosInset, androidForeground,
} = await import('../src/model.ts');
const { templates } = await import('../src/templates.ts');
const { glyphs } = await import('../src/glyphs.ts');
const { elements } = await import('../src/elements.ts');
const { generateConcepts, replaceConcept, combineConcepts, buildImagePrompt } = await import('../src/generator.ts');
const { runChecks, semanticColors } = await import('../src/checks.ts');
const { inspirationSeeds, filterInspiration } = await import('../src/inspiration.ts');
const { designSystems } = await import('../src/designSystems.ts');
const { ipDirections, generateIpConcepts, buildIpPrompt, IP_SPECIES } = await import('../src/ipMascot.ts');
const { webManifest, iosContentsJson, choicesMd, IOS_ICON_SIZES } = await import('../src/exportPacks.ts');
const { showcaseBgs, buildShowcaseHtml, recommendShowcase } = await import('../src/showcase.ts');

let passed = 0;
const ok = (cond, label) => { assert.ok(cond, label); passed++; console.log(`  ✓ ${label}`); };

console.log('== 计数 ==');
ok(templates.length >= 30, `模板 ${templates.length} ≥ 30`);
const tplCats = {};
for (const t of templates) tplCats[t.category] = (tplCats[t.category] ?? 0) + 1;
console.log('  模板分类:', JSON.stringify(tplCats));
ok(glyphs.length >= 48, `基础图标 glyph ${glyphs.length} ≥ 48`);
ok(elements.length >= 80, `基础元素 ${elements.length} ≥ 80`);
const elCats = {};
for (const e of elements) elCats[e.category] = (elCats[e.category] ?? 0) + 1;
console.log('  元素分类:', JSON.stringify(elCats));
ok(inspirationSeeds.length >= 30, `灵感库种子 ${inspirationSeeds.length} ≥ 30`);
ok(designSystems.length >= 18, `规范库种子 ${designSystems.length} ≥ 18`);
ok(showcaseBgs.length === 13 && showcaseBgs.some((b) => b.id === 'dark-construction'), '展示背景 13 种（含深色构造展示）');
ok(['eyes-only','vehicle-face','orbit-atom','wireframe-poly','petal-butterfly','split-face'].every((id) => elements.some((e) => e.id === id)), 'Moon 方法元素 6 个齐全');
ok(['eyes-only-character','vehicle-face','orbit-atom','wireframe-poly','petal-butterfly','split-face'].every((id) => templates.some((t) => t.id === id)), 'Moon 方法模板 6 个齐全');
ok(inspirationSeeds.some((x) => x.id === 'sdymoon-favorite-icons' && x.url.includes('2134632852541341735')), 'SDYMOONDESIGN 灵感种子 link-out');

console.log('== 模板与序列化 ==');
for (const t of templates) {
  assert.ok(t.project.layers.length >= 1, `${t.id} 有图层`);
  for (const l of t.project.layers) {
    assert.ok(Number.isFinite(l.x) && Number.isFinite(l.w) && l.w > 0, `${t.id}/${l.name} 几何合法`);
  }
  const svg = serializeProject(t.project);
  assert.ok(svg.startsWith('<svg') && svg.includes('viewBox'), `${t.id} SVG 可序列化`);
}
ok(true, `全部 ${templates.length} 个模板图层合法且可序列化`);
const logoTpl = templates.find((t) => t.id === 'letter-a');
ok(logoTpl.project.bg.transparent === true, 'Logo 模板透明背景');
ok(!serializeProject(logoTpl.project).includes('<rect x="0" y="0" width="1024" height="1024" fill='),
  '透明背景 SVG 无背景矩形');
const horiz = templates.find((t) => t.project.mode === 'horizontal');
ok(serializeProject(horiz.project).includes('viewBox="0 0 1600 600"'), '横版画板 1600×600');
const character = templates.filter((t) => t.category === '物件角色');
ok(character.length >= 3, `物件角色模板 ${character.length} ≥ 3`);
ok(character.every((t) => t.project.layers.some((l) => l.stickerWidth > 0)), '物件角色带贴纸描边');
ok(serializeProject(character[0].project).includes('feMorphology'), '贴纸描边序列化为 feMorphology 滤镜');

console.log('== 工程往返 / 变体 / 外观 ==');
const roundTrip = validateProject(JSON.parse(JSON.stringify(templates[0].project)));
ok(roundTrip && roundTrip.layers.length === templates[0].project.layers.length, '工程 JSON 往返');
const variants = generateVariants(templates[0].project);
ok(variants.length === 6, '概念变体 6 个');
for (const mode of ['dark', 'clear', 'tinted']) {
  const p = transformAppearance(templates[0].project, mode);
  assert.ok(serializeProject(p).startsWith('<svg'), `${mode} 外观可序列化`);
}
ok(transformAppearance(templates[0].project, 'clear').bg.transparent === true, 'Clear 外观底板透明');

console.log('== 平台预设 ==');
const ios = iosFullBleed(templates[0].project);
ok(ios.bg.radius === 0 && !ios.bg.transparent, 'iOS 满幅母版直角不透明');
const mac = macosInset(templates[0].project);
ok(mac.bg.transparent === true && mac.layers[0].name.includes('Squircle'), 'macOS 内收 Squircle + 透明底');
const android = androidForeground(templates[0].project);
const maxRight = Math.max(...android.layers.map((l) => l.x + l.w));
ok(maxRight <= 1024 * (1 - (1 - 66 / 108) / 2) + 2, `Android 前景在 66dp 安全区内（右缘 ${Math.round(maxRight)}）`);

console.log('== ICO / ZIP ==');
const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
const ico = buildIco([{ size: 256, png: fakePng }, { size: 32, png: fakePng }, { size: 16, png: fakePng }]);
ok(ico[0] === 0 && ico[2] === 1 && ico[4] === 3, 'ICO 头：reserved=0 type=1 count=3');
ok(ico[6] === 0 && ico[6 + 16] === 32, 'ICO 256 记为 0、32 记为 32');
const zip = buildZip([
  { name: 'a.txt', data: new TextEncoder().encode('hello') },
  { name: 'dir/b.json', data: new TextEncoder().encode('{}') },
]);
ok(zip[0] === 0x50 && zip[1] === 0x4b, 'ZIP 魔数 PK');
const dir = mkdtempSync(join(tmpdir(), 'iconstudio-check-'));
const zipPath = join(dir, 'test.zip');
writeFileSync(zipPath, zip);
const listing = execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8' });
ok(listing.includes('a.txt') && listing.includes('dir/b.json'), 'unzip -l 可列出 ZIP 内容');

console.log('== 自动生成 ==');
const input1 = { name: '面小馆', industry: '餐饮', concepts: ['温暖'], styles: ['吉祥物'], primary: '#EA580C', mode: 'logo', seed: 7 };
const c1 = generateConcepts(input1, 12);
ok(c1.length >= 12, `中文名+餐饮生成 ${c1.length} 个候选`);
ok(c1.every((c) => c.project.layers.length >= 2 && c.rationale.length > 8), '候选均有图层与设计理念');
ok(c1[0].id === 'option-01' && c1[11].id === 'option-12', '候选编号 option-01…12');
const combos = new Set(c1.map((c) => `${c.label}|${c.project.bg.c1}`));
ok(combos.size >= 8, `候选组合多样性 ${combos.size} 种`);
const c1Again = generateConcepts(input1, 12);
const strip = (cs) => JSON.stringify(cs.map((c) => ({ label: c.label, layers: c.project.layers.map(({ id: _id, ...rest }) => rest) })));
ok(strip(c1) === strip(c1Again), '同种子生成可复现（确定性）');
const c2 = generateConcepts({ name: 'Cortex', industry: 'tech AI', concepts: ['连接', '专业'], styles: ['几何'], primary: '#2563EB', mode: 'icon', seed: 3 }, 12);
ok(c2.length === 12 && c2.every((c) => serializeProject(c.project).startsWith('<svg')), '英文名+tech 生成 12 个可序列化候选');
const replaced = replaceConcept(input1, 0, 42);
ok(replaced.id === 'option-01' && replaced.project.layers.length >= 2, '换一个只替换单个槽位');
const combined = combineConcepts(c1[0], c1[1]);
ok(combined.rationale.includes('组合'), '组合配色生成新候选');
const prompt = buildImagePrompt({ brand: 'Lumo', func: 'AI icon tool', style: 'soft clay 3D', platform: 'ios', primary: '#2563EB' });
ok(prompt.includes('full-bleed') && prompt.includes('No text') && prompt.includes('Stage 1'), 'AI 提示词含分阶段与负面约束');

console.log('== IP 吉祥物 ==');
const ipInput = { speciesId: 'cat', promise: '陪伴感', bgHex: '#A8C8DC', seed: 5 };
const dirs = ipDirections(ipInput);
ok(dirs.length === 3 && dirs.map((d) => d.id).join('') === 'ABC', 'IP 先出 3 个方向 A/B/C');
const ipConcepts = generateIpConcepts(ipInput);
ok(ipConcepts.length === 6 && ipConcepts.map((c) => c.id).join(',') === 'A1,A2,B1,B2,C1,C2',
  'IP 6 候选按方向分组 A1/A2/B1/B2/C1/C2');
ok(generateIpConcepts(ipInput, ['B']).length === 2, '只选 B 方向生成 2 个');
ok(ipConcepts.every((c) => semanticColors(c.project).length === 3),
  `IP 候选恰好三色（${semanticColors(ipConcepts[0].project).join(' / ')}）`);
const ipMain = ipConcepts.map((c) => [...c.project.layers].sort((a, b) => b.w * b.h - a.w * a.h)[0]);
ok(ipMain.every((l) => l.w / 1024 >= 0.85 && l.x < 0 && l.y + l.h > 1024),
  'IP 主体左下探入、宽度占画布 ≥85% 且被左/下边缘裁切');
ok(ipConcepts.every((c) => c.project.layers.length >= 4 && c.project.layers.length <= 8),
  'IP 图层数 4–8（大形状）');
const twoColor = generateIpConcepts({ ...ipInput, twoColor: true });
ok(twoColor.every((c) => semanticColors(c.project).length === 2), 'IP 双色模式恰好两色（脸部负空间）');
for (const sp of IP_SPECIES) {
  const cs = generateIpConcepts({ speciesId: sp.id, customLabel: '咖啡杯', bgHex: '#E0CDB2', seed: 2 });
  assert.ok(cs.every((c) => semanticColors(c.project).length === 3), `${sp.id} 三色`);
  assert.ok(cs.every((c) => serializeProject(c.project).startsWith('<svg')), `${sp.id} 可序列化`);
}
ok(true, `全部 ${IP_SPECIES.length} 个物种三色且可序列化`);
const ipTemplates = templates.filter((t) => t.category === 'IP 吉祥物');
ok(ipTemplates.length >= 6 && ipTemplates.every((t) => semanticColors(t.project).length === 3),
  `IP 模板 ${ipTemplates.length} ≥ 6 且三色`);
const ipPrompt = buildIpPrompt(ipInput, dirs[0]);
ok(!/\b(logo|brand|icon|app)\b/i.test(ipPrompt), 'IP 提示词不含 logo/brand/icon/app 词');
ok(ipPrompt.includes('lower-left') && ipPrompt.includes('muted sky blue') && ipPrompt.includes('No text'),
  'IP 提示词含左下探入/命名背景色/负面约束');
const ipChecks = runChecks(ipConcepts[0].project);
ok(ipChecks.find((c) => c.id === 'ip-colors')?.status === 'pass'
  && ipChecks.find((c) => c.id === 'ip-silhouette')?.status === 'pass'
  && ipChecks.find((c) => c.id === 'bleed')?.status === 'pass',
  'IP 验收：三色/大轮廓通过，有意出血不误报');

console.log('== 灵感库 / 规范库 ==');
for (const s of inspirationSeeds) assert.ok(/^https:\/\//.test(s.url), `${s.id} URL 合法`);
ok(true, '灵感库种子 URL 全部为 https');
for (const s of designSystems) assert.ok(/^https:\/\//.test(s.url), `${s.id} URL 合法`);
ok(true, '规范库种子 URL 全部为 https');
ok(filterInspiration(inspirationSeeds, '吉祥物', '全部').length >= 3, '灵感库按标签/关键词过滤');
ok(designSystems.filter((s) => s.preset).length >= 8, `可应用规范预设 ${designSystems.filter((s) => s.preset).length} ≥ 8`);
const ant = designSystems.find((s) => s.id === 'ant-design');
ok(ant.preset.gridStep === 128 && ant.preset.strokeWidth === 72, 'Ant Design 预设：网格 128 / 描边 72');
const androidSpec = designSystems.find((s) => s.id === 'android-adaptive');
ok(Math.abs(androidSpec.preset.safeInset - (1 - 66 / 108) / 2) < 1e-9, 'Android 预设安全区 = 66/108');

console.log('== 验收检查 ==');
const bleedingProject = cloneProject(templates[0].project);
bleedingProject.layers[0].x = -40;
const bleedCheck = runChecks(bleedingProject).find((c) => c.id === 'bleed');
ok(bleedCheck.status === 'warn', '破边检测能报警告');
const shellCheck = runChecks(templates[0].project).find((c) => c.id === 'shell');
ok(shellCheck.status === 'warn', 'iOS 模式烘焙圆角被检出');
ok(runChecks(ios).find((c) => c.id === 'shell').status === 'pass', '满幅母版圆角检查通过');
ok(runChecks(templates[0].project).some((c) => c.id === 'principles'), '设计原则检查存在');

console.log('== 资产包清单 / 展示 ==');
const manifest = JSON.parse(webManifest('Lumo'));
ok(manifest.icons.length === 3 && manifest.icons[0].sizes === '192x192', 'site.webmanifest 图标条目');
const contents = JSON.parse(iosContentsJson());
ok(contents.images.length === IOS_ICON_SIZES.length &&
  contents.images.every((i) => i.filename === `icon-${Math.round(parseFloat(i.size) * parseInt(i.scale))}.png`),
  'iOS Contents.json 条目与文件名对应');
const md = choicesMd({ ...templates[0].project, selectedOption: 'option-05' }, runChecks(templates[0].project), { prompt: 'test prompt' });
ok(md.includes('option-05') && md.includes('验收检查') && md.includes('test prompt'), 'choices.md 含选中项/检查/提示词');
const html = buildShowcaseHtml(serializeProject(templates[0].project), 'Lumo');
ok(html.includes('<canvas') && html.includes('prefers-reduced-motion') && html.includes('<svg'), '交互展示 HTML 含动态背景与内嵌 SVG');
ok(recommendShowcase('科技 AI').length === 4, '展示背景推荐 4 种');

console.log('== 绘制操作：布尔 / 偏移 / 描边转轮廓 ==');
const { makeLayer, serializeProject: ser2 } = await import('../src/model.ts');
const geo = await import('../src/geometry.ts');
const rectA = makeLayer('rect', { x: 0, y: 0, w: 200, h: 200, radius: 0 });
const rectB = makeLayer('rect', { x: 100, y: 100, w: 200, h: 200, radius: 0 });
const area = (mp) => Math.round(geo.multiArea(mp));
ok(area(geo.booleanLayers([rectA, rectB], 'union')) === 70000, '布尔联集面积 70000');
ok(area(geo.booleanLayers([rectA, rectB], 'intersect')) === 10000, '布尔交集面积 10000');
ok(area(geo.booleanLayers([rectA, rectB], 'subtract')) === 30000, '布尔差集（顶层减其余）面积 30000');
ok(area(geo.booleanLayers([rectA, rectB], 'xor')) === 60000, '布尔异或面积 60000');
const disc = makeLayer('circle', { x: 50, y: 50, w: 100, h: 100 });
const holed = geo.booleanLayers([disc, rectA], 'subtract'); // 差集=顶层(主体)减其余(挖洞形在下)
ok(holed.length === 1 && holed[0].length === 2, '形状相减挖负形：结果含洞环');
ok(Math.abs(area(holed) - (40000 - Math.PI * 2500)) < 60, `负形面积 ≈ ${Math.round(40000 - Math.PI * 2500)}（实际 ${area(holed)}）`);
const glyphLayer = makeLayer('glyph', { glyphId: 'camera', x: 0, y: 0, w: 480, h: 480, strokeWidth: 46 });
ok(area(geo.booleanLayers([glyphLayer, makeLayer('circle', { x: 240, y: 240, w: 480, h: 480 })], 'union')) > 100000,
  '描边图标可参与布尔');
const elLayer = makeLayer('element', { elementId: 'hexagon', x: 0, y: 0, w: 480, h: 480 });
ok(area(geo.booleanLayers([elLayer, rectA], 'union')) > 100000, '基础元素可参与布尔');
let booleanErr = '';
try { geo.booleanLayers([makeLayer('text', { text: 'A' }), rectA], 'union'); } catch (e) { booleanErr = e.message; }
ok(booleanErr.includes('文字'), '文字图层布尔给出明确不支持提示');
ok(area(geo.offsetLayer(rectA, 20)) > 40000 && area(geo.offsetLayer(rectA, 20)) < 60000, '路径偏移外扩 +20 面积增大');
ok(area(geo.offsetLayer(rectA, -20)) === 25600, '路径偏移内缩 -20 面积 160²=25600');
const stroked = makeLayer('rect', { x: 0, y: 0, w: 200, h: 200, radius: 0, strokeWidth: 20 });
ok(Math.abs(area(geo.strokeToOutline(stroked)) - 16000) < 200, '描边转轮廓环带面积 ≈ 220²-180²=16000');
const openPath = makeLayer('path', {
  x: 0, y: 0, w: 200, h: 100, pathClosed: false, fillNone: true, strokeWidth: 20,
  pathAnchors: [{ x: 0, y: 50 }, { x: 100, y: 50 }],
});
ok(Math.abs(area(geo.strokeToOutline(openPath)) - (200 * 20 + Math.PI * 100)) < 120,
  '开放路径描边转轮廓（胶囊面积）');

console.log('== 钢笔路径序列化 / 对齐分布镜像 ==');
const penLayer = makeLayer('path', {
  name: '钢笔', x: 100, y: 100, w: 400, h: 400, pathClosed: true,
  pathAnchors: [
    { x: 50, y: 0, hIn: [-20, 0], hOut: [20, 0] },
    { x: 100, y: 60, hIn: [0, -20], hOut: [0, 20] },
    { x: 20, y: 100 },
  ],
});
const penProject = { version: 2, name: 'pen', mode: 'logo', bg: { transparent: true, fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 0, radius: 0 }, layers: [penLayer] };
const penRoundTrip = validateProject(JSON.parse(JSON.stringify(penProject)));
ok(penRoundTrip.layers[0].pathAnchors.length === 3 && penRoundTrip.layers[0].pathAnchors[0].hOut[0] === 20,
  '钢笔锚点/手柄工程 JSON 往返');
ok(ser2(penProject).includes('C') && ser2(penProject).includes('Z'), '钢笔路径 SVG 含贝塞尔与闭合');
ok(area(geo.layerOutline(penLayer)) > 40000, '钢笔闭合路径轮廓面积合理');
const alignInput = [
  makeLayer('rect', { x: 10, y: 0, w: 100, h: 50 }),
  makeLayer('rect', { x: 300, y: 80, w: 200, h: 50 }),
];
const aligned = geo.alignLayers(alignInput, 'right', { w: 1024, h: 1024 });
ok(aligned.get(alignInput[0].id).x === 400 && aligned.get(alignInput[1].id).x === 300, '多选右对齐相对选区包围盒');
const singleAligned = geo.alignLayers([alignInput[0]], 'centerX', { w: 1024, h: 1024 });
ok(singleAligned.get(alignInput[0].id).x === 462, '单选水平居中相对画板');
const distInput = [0, 150, 500].map((x) => makeLayer('rect', { x, y: 0, w: 100, h: 50 }));
const distributed = geo.distributeLayers(distInput, 'x');
ok(distributed.get(distInput[1].id).x === 250, '水平等距分布中间层 x=250（间隙相等）');
const mirrored = geo.mirrorGeometry(makeLayer('rect', { x: 100, y: 50, w: 200, h: 100, flipX: false }), 'vertical', 512);
ok(mirrored.x === 724 && mirrored.flipX === true, '竖轴镜像复制位置与翻转');

console.log('== 草图描摹（合成位图） ==');
const TW = 100, TH = 100;
const lum = new Uint8ClampedArray(TW * TH).fill(255);
for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
  if (Math.hypot(x - 30, y - 30) < 20) lum[y * TW + x] = 0;
  if (x > 60 && x < 90 && y > 60 && y < 90) lum[y * TW + x] = 0;
  if (Math.hypot(x - 30, y - 30) < 8) lum[y * TW + x] = 255;
}
const traced = geo.traceBitmap(TW, TH, lum, { threshold: 128, invert: false, simplify: 1 });
ok(traced.length === 2, `描摹轮廓组 ${traced.length} = 2（圆环+方块）`);
ok(traced.some((p) => p.length === 2), '描摹识别出洞（圆环内孔）');
ok(Math.abs(area(traced) - (Math.PI * 400 - Math.PI * 64 + 841)) < 90,
  `描摹面积 ≈ ${Math.round(Math.PI * 336 + 841)}（实际 ${area(traced)}）`);
const tracedInv = geo.traceBitmap(TW, TH, lum, { threshold: 128, invert: true, simplify: 1 });
ok(tracedInv.length >= 1, '描摹反相模式可运行');

console.log('== 三大模块与生成配方 ==');
const mods = await import('../src/modules.ts');
const { RECIPES } = await import('../src/recipes.ts');
ok(mods.MODULES.length === 3 && mods.MODULES.map((m) => m.label).join('/') === '手工设计/AI 生成/灵感库', '三大模块：手工设计/AI 生成/灵感库');
ok(mods.moduleOfTab('layers') === 'manual' && mods.moduleOfTab('components') === 'manual', '手工模块含组件库/图层');
ok(mods.moduleOfTab('recipes') === 'ai' && mods.moduleOfTab('auto') === 'ai', 'AI 模块含生成配方/自动生成');
ok(mods.moduleOfTab('templates') === 'inspiration' && mods.moduleOfTab('specs') === 'inspiration' && mods.moduleOfTab('showcase') === 'inspiration', '灵感模块含模板/规范/展示');
ok(mods.MODULES.every((m) => m.tabs.some((t) => t.id === m.defaultTab)), '每模块默认页签合法（切模块状态保留靠 state 不卸载）');
ok(Object.values(mods.MODULE_CHROME.manual).every(Boolean), '手工模块含工具轨/画布/检查器/预览坞/文件菜单');
ok(['ai', 'inspiration'].every((id) => Object.values(mods.MODULE_CHROME[id]).every((v) => v === false)),
  'AI/灵感模块不显示手工 chrome（工具轨/画布/检查器/预览坞/文件菜单/手工工具行）');
ok(RECIPES.length === 8, `生成配方 ${RECIPES.length} 张（轻拟物/Cute3D/陶瓷/动物IP/ip-as-logo/qiaomu/歸藏/Kubai）`);
ok(RECIPES.every((r) => r.scene && r.steps.length >= 3 && r.prompt.includes('{') && r.local && r.external),
  '每张配方含适用场景/流程/提示词模板/本地与外部标注');

console.log('== 构造图：预设 / 吸附 / 解构 / 图纸 / 显示控制 ==');
const cons = await import('../src/construction.ts');
ok(Math.abs(cons.PHI - 1.6180339887) < 1e-9, '黄金比 φ ≈ 1.618');
const gg = cons.goldenGrid(1024, 1024);
const gv = gg.filter((g) => g.kind === 'line' && Math.round(g.angle) === 90).map((g) => cons.linePoint(g)[0]).sort((a, b) => a - b);
ok(Math.abs(gv[0] - 1024 * (1 - 1 / cons.PHI)) < 1 && Math.abs(gv[1] - 1024 / cons.PHI) < 1,
  `黄金分割竖线在 ${Math.round(gv[0])}/${Math.round(gv[1])}（φ 分割）`);
const gc = cons.goldenCircles(1024, 1024);
ok(gc.length === 6 && gc.every((g) => g.groupId && g.groupId === gc[0].groupId), '黄金圆组 6 圆同组（可整组拖动）');
const diameters = gc.map((g) => g.r * 2).sort((a, b) => a - b);
ok(cons.FIBONACCI.every((d, i) => Math.abs(diameters[i] / diameters[5] - d / 13) < 0.01),
  '黄金圆直径比 = 斐波那契 1/2/3/5/8/13');
ok(cons.grid8x8(1024, 1024).length === 15, '8×8 网格 = 外框 + 14 线');
ok(cons.concentricCircles(1024, 1024).length === 5, '同心圆组 5 圆');
ok(cons.GUIDE_PRESETS.length === 6, '构造预设 6 种（黄金圆/黄金网格/三分/对角线/同心圆/8×8）');
const fromRect = cons.guidesFromLayer(makeLayer('rect', { x: 100, y: 100, w: 400, h: 300, radius: 60 }));
ok(fromRect.some((g) => g.kind === 'frame') && fromRect.filter((g) => g.name.includes('圆角圆')).length === 4
  && fromRect.some((g) => g.name === '内切圆') && fromRect.some((g) => g.name === '外接圆'),
  '从选中形状生成：包围框+内切/外接圆+4 圆角圆');
const snap = cons.snapBoxToGuides({ x: 505, y: 100, w: 200, h: 200 },
  [cons.makeGuide('circle', { cx: 512, cy: 512, r: 300 })], 12);
ok(snap.x === 512 && snap.snappedX, '吸附：图层左缘吸到构造圆圆心 x=512');
const diagSnap = cons.snapBoxToGuides({ x: 400, y: 420, w: 100, h: 100 },
  [cons.makeGuide('line', cons.lineFromPoints(0, 0, 45))], 40);
ok(Math.abs((diagSnap.x + 50) - (diagSnap.y + 50)) < 0.2, '吸附：盒中心投影到 45° 构造线');
const guideProject = {
  ...penProject,
  guides: gc, guideDisplay: { visible: false, opacity: 0.5, color: '#D92D20', locked: true },
  construction: { designer: 'Maxx', brand: '示例品牌', date: '2026', reference: '说明文字', finalMono: true },
};
const guideRT = validateProject(JSON.parse(JSON.stringify(guideProject)));
ok(guideRT.guides.length === 6 && guideRT.guideDisplay.visible === false && guideRT.guideDisplay.locked === true
  && guideRT.guideDisplay.color === '#D92D20' && guideRT.construction.brand === '示例品牌',
  '构造辅助层+显示控制+图纸字段工程 JSON 往返');
ok(!ser2(guideProject).includes('黄金圆') && ser2(guideProject).includes('viewBox'),
  '普通 SVG 导出不含构造辅助层');
const decon = cons.deconstructedProject(templates[0].project);
ok(decon.layers.every((l) => l.c1 === cons.DECONSTRUCT_GRAY && l.shadowBlur === 0 && l.gloss === 0),
  '解构视图：扁平灰填充、关阴影高光');
ok(cons.constructionViewSvg(guideProject, gc).includes(cons.DECONSTRUCT_GRAY), '构造视图含灰标记');
const sheetSvg = cons.buildConstructionSheetSvg(guideProject, gc, guideProject.construction);
ok(sheetSvg.includes('DESIGNER') && sheetSvg.includes('Maxx') && sheetSvg.includes('示例品牌')
  && sheetSvg.includes('REFERENCE') && sheetSvg.includes('说明文字'),
  '构造图纸含表头/品牌/REFERENCE');
ok((sheetSvg.match(/<circle/g) ?? []).length >= 6, '构造图纸含全部构造圆（总开关隐藏也包含）');
ok(sheetSvg.includes(`viewBox="0 0 ${cons.SHEET_W} ${cons.SHEET_H}"`) && sheetSvg.includes(cons.PAPER),
  '构造图纸尺寸与米白纸面');
ok(inspirationSeeds.some((x) => x.id === 'style-construction-grid' && x.note.includes('后人反推')),
  '灵感库构造图风格卡（含黄金比例诚实注记）');


console.log('== v0.3.2 必备：颜色/形状/导入/变体/交付/转轮廓 ==');
const ess = await import('../src/essentials.ts');
const model = await import('../src/model.ts');
ok(JSON.stringify(ess.rgbToCmyk(ess.hexToRgb('#FF0000'))) === JSON.stringify({ c: 0, m: 100, y: 100, k: 0 }),
  'CMYK 换算：纯红 = 0/100/100/0');
ok(ess.rgbToCmyk(ess.hexToRgb('#000000')).k === 100 && ess.hexToRgb('#D92D20').r === 217, 'HEX/RGB/CMYK 读数');
const starPts = model.starPath(200, 200, 5, 0.45).match(/L/g).length;
ok(starPts === 9, '星形路径 5 角 = 10 顶点');
ok(model.polygonPath(200, 200, 6).match(/L/g).length === 5, '多边形路径 6 边');
ok(model.roundedRectPath(200, 100, [10, 20, 30, 40]).includes('A40 40'), '四角独立半径路径');
const gradLayer = makeLayer('rect', {
  fillType: 'gradient', gradientType: 'radial',
  gradientStops: [{ offset: 0, color: '#FFFFFF' }, { offset: 0.5, color: '#F97316' }, { offset: 1, color: '#D92D20' }],
});
const gradSvg = ser2({ ...penProject, layers: [gradLayer] });
ok(gradSvg.includes('radialGradient') && gradSvg.includes('offset="0.5"'), '渐变色标+径向序列化');
const imported = ess.parseSvgToLayers(
  '<svg viewBox="0 0 100 100"><rect x="10" y="10" width="40" height="40" rx="6" fill="#FF0000"/>'
  + '<circle cx="70" cy="30" r="15" fill="#00FF00"/><path d="M10 80 L50 60 L90 80 Z" fill="#0000FF"/>'
  + '<text x="50" y="95" font-size="12">Lumo</text></svg>');
ok(imported.length === 4 && imported[0].type === 'rect' && imported[1].type === 'circle'
  && imported[3].type === 'text' && imported[3].text === 'Lumo', 'SVG 导入解析为可编辑图层（rect/circle/path/text）');
ok(imported[0].x > 80 && imported[0].w > 300, 'SVG 导入按 viewBox 缩放到 1024');
const variants2 = ess.generateLogoVariants(templates[0].project);
ok(variants2.length === 6 && variants2.map((v) => v.id).join(',') === 'primary,horizontal,vertical,icon,mono,reversed',
  '标志变体 6 种（主/横/竖/图标/单色/反白）');
ok(variants2[4].project.layers.every((l) => l.c1 === '#141414'), '单色变体全黑');
const lockup = ess.wordmarkLockup(templates[0].project, 'horizontal');
ok(lockup.mode === 'horizontal' && lockup.layers.some((l) => l.type === 'text'), '字标横版组合预设');
const guideHtml = ess.buildBrandGuidelinesHtml({ ...templates[0].project, swatches: [ess.newSwatch('#D92D20', '品牌红')] });
ok(guideHtml.includes('品牌规范') && guideHtml.includes('安全区') && guideHtml.includes('错误用法')
  && guideHtml.includes('CMYK') && guideHtml.includes('不要拉伸'), '品牌规范含安全区/色值/错误用法');
const { buildVectorPdf } = await import('../src/pdf.ts');
const pdf = buildVectorPdf(templates[0].project);
ok(new TextDecoder().decode(pdf.slice(0, 8)) === '%PDF-1.4' && pdf.length > 500, '矢量 PDF 生成（%PDF 头）');
const ase = ess.swatchesToAse([ess.newSwatch('#D92D20', '品牌红')]);
ok(new TextDecoder().decode(ase.slice(0, 4)) === 'ASEF', 'ASE 色板二进制头');
ok(ess.swatchesToGpl([ess.newSwatch('#FF0000', '红')]).includes('255 0 0'), 'GPL 色板导出');
const fakePixels = new Uint8ClampedArray(400 * 4);
for (let i = 0; i < 400; i++) {
  const c = i < 300 ? [217, 45, 32] : [37, 99, 235];
  fakePixels.set([...c, 255], i * 4);
}
ok(ess.extractPalette(fakePixels, 2)[0] === '#D92D20', '图片主色提取');
const { textToOutline } = await import('../src/textOutline.ts');
const { readFileSync } = await import('node:fs');
const fontBuf = readFileSync(new URL('../node_modules/@fontsource/inter/files/inter-latin-700-normal.woff', import.meta.url));
const outline = textToOutline(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength), 'Lumo', 120);
ok(outline.d.length > 200 && outline.width > 100 && outline.missing.length === 0,
  `文字转轮廓（Inter 拉丁）路径非空，宽 ${Math.round(outline.width)}`);
const cjkOutline = textToOutline(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength), '品牌', 120);
ok(cjkOutline.missing.length === 2 && cjkOutline.d === '', '中文转轮廓明确报缺字（走描摹近似兜底）');
const deliveryChecks = runChecks(templates[0].project);
ok(['mono-test', 'tiny-16', 'clearspace', 'minsize'].every((id) => deliveryChecks.some((c) => c.id === id)),
  '交付清单：单色/16px/安全区/最小尺寸');
ok(ess.wireframeProject(templates[0].project).layers.every((l) => l.fillNone), '线框视图全描边无填充');



console.log('== 审计扩充：全量渲染 / 非法输入 / 映射 ==');
const { renderElement } = await import('../src/elements.ts');
for (const e of elements) {
  const out = renderElement(e.id, '#111111', '#222222', '#333333');
  assert.ok(out.length > 10 && !out.includes('undefined') && !out.includes('NaN'), `元素 ${e.id} 渲染`);
}
ok(true, `全部 ${elements.length} 个基础元素渲染无 undefined/NaN`);
for (const g of glyphs) {
  const layer = makeLayer('glyph', { glyphId: g.id, x: 0, y: 0, w: 240, h: 240 });
  const svg = ser2({ ...penProject, layers: [layer] });
  assert.ok(svg.includes('<path') && !svg.includes('NaN'), `图标 ${g.id} 序列化`);
}
ok(true, `全部 ${glyphs.length} 个基础图标序列化`);
const allTypes = ['rect','circle','blob','spark','ring','pill','triangle','heart','leaf','wave','glyph','text','mascot','svg','element','path','polygon','star','arc','line','image'];
for (const t of allTypes) {
  const layer = makeLayer(t, { x: 10, y: 10, w: 300, h: 300, text: 'Lumo', svgInner: '<circle cx="512" cy="512" r="200" fill="#D92D20"/>' });
  const svg = ser2({ ...penProject, layers: [layer] });
  assert.ok(svg.startsWith('<svg') && !svg.includes('NaN') && !svg.includes('undefined'), `图层类型 ${t} 序列化`);
}
ok(true, `全部 ${allTypes.length} 种图层类型序列化无 NaN/undefined`);
for (const t of templates) {
  const v = validateProject(JSON.parse(JSON.stringify(t.project)));
  assert.ok(v && v.layers.length === t.project.layers.length, `模板 ${t.id} 工程往返`);
}
ok(true, `全部 ${templates.length} 个模板工程 JSON 往返`);
ok(validateProject(null) === null && validateProject({}) === null && validateProject('x') === null,
  '非法工程输入返回 null 不崩溃');
const weird = validateProject({ version: 2, name: 42, mode: 'bogus', layers: [{ type: 'rect', x: 'a', w: -5 }, null, { type: 'nope' }] });
ok(weird === null || (weird.layers.every((l) => Number.isFinite(l.x) && l.w > 0)), '畸形图层被过滤或修正');
const { recipeForSeed } = await import('../src/recipes.ts');
ok(recipeForSeed('soft-neumorphic') === 'light-skeuo' && recipeForSeed('cute3d') === 'cute-3d'
  && recipeForSeed(undefined, 'Kubai 角色图标') === 'kubai' && recipeForSeed() === 'guizang',
  '灵感案例 -> 预选配方映射');
const { sanitizeSvg, parseAiConcepts } = await import('../src/ai.ts');
ok(sanitizeSvg('<svg onload="alert(1)"><script>alert(2)</script><circle r="5"/></svg>')?.includes('script') === false,
  'AI SVG 清洗去 script/事件');
let aiErr = '';
try { parseAiConcepts('not json at all'); } catch (e) { aiErr = e.message; }
ok(aiErr.includes('JSON'), 'AI 响应非法 JSON 抛明确错误（UI 捕获展示）');
const { buildLogo, symbolFor, initialOf } = await import('../src/icon.ts');
ok(buildLogo(1, 'Lumo', 'music player', (await import('../src/icon.ts')).defaultEdit).startsWith('<svg'),
  'icon.ts buildLogo 可序列化');
ok(symbolFor('下载视频') === 'download' && initialOf('Lumo') === 'L', 'symbolFor/initialOf');
ok(showcaseBgs.every((b) => b.css && b.stops?.length >= 2), '展示背景 12 种均有渐变 stops');
ok(designSystems.every((s) => !s.preset || (s.preset.gridStep > 0 && s.preset.safeInset >= 0 && s.preset.safeInset < 0.5)),
  '规范预设数值合法');
ok(inspirationSeeds.every((s) => s.palette.length >= 2 && s.palette.every((c) => /^#[0-9A-Fa-f]{6}$/.test(c))),
  '灵感种子配色均为合法 HEX');
const emptyGen = generateConcepts({ name: '', industry: '', concepts: [], styles: [], primary: '#000000', mode: 'logo', seed: 0 }, 12);
ok(emptyGen.length === 12, '自动生成空输入不崩溃');
const snapRoundTrip = validateProject(JSON.parse(JSON.stringify({ ...guideProject, swatches: [{ id: 's1', name: '红', color: '#D92D20' }] })));
ok(snapRoundTrip.swatches?.[0]?.color === '#D92D20', '全局色板工程往返（快照同路径）');


console.log('== 逻辑审计补修回归（B1-B11）==');
const evil = validateProject({ version: 2, name: 'x', mode: 'logo',
  bg: { fillType: 'solid', c1: 'red"/><script>alert(1)</script>', c2: '#fff', angle: 'x', radius: 'x' },
  layers: [
    { id: 'dup', type: 'rect', x: 0, y: 0, w: 'wide', h: -5, c1: 'red"/><script>alert(1)</script>', gradientStops: [null, { offset: 2, color: '#f00' }] },
    { id: 'dup', type: 'image', x: 0, y: 0, w: 100, h: 100, imageDataUrl: 'x" onerror="alert(2)' },
    { id: 's1', type: 'svg', x: 0, y: 0, w: 100, h: 100, svgInner: '<script>alert(3)</script><circle r="5" onload=alert(4)/>' },
    { id: 'p1', type: 'path', x: 0, y: 0, w: 100, h: 100, pathPolygons: [[null]], pathAnchors: [null, null], cornerRadii: 'x' },
  ] });
const evilSvg = ser2(evil);
ok(!evilSvg.includes('<script') && !evilSvg.includes('onerror') && !evilSvg.includes('onload') && !evilSvg.includes('NaN'),
  'B1 恶意/畸形工程清洗后序列化无注入无 NaN 不崩溃');
ok(new Set(evil.layers.map((l) => l.id)).size === evil.layers.length, 'B1 重复图层 id 去重');
let elementFails = 0;
for (const e of elements) {
  try {
    const a = geo.multiArea(geo.layerOutline(makeLayer('element', { elementId: e.id, x: 0, y: 0, w: 100, h: 100 })));
    if (!(a > 0 && a <= 11000)) elementFails++;
  } catch { elementFails++; }
}
ok(elementFails === 0, 'B2 全部元素可提取轮廓且面积在盒内（含组级继承/clip）');
const { generateLogoVariants, parseSvgToLayers, hexToRgb, colorReadout, rgbToHex, rgbToCmyk, swatchesToAse, swatchesToGpl } =
  await import('../src/essentials.ts');
const variantBoundsOk = generateLogoVariants(templates[0].project)
  .filter((v) => ['horizontal', 'vertical'].includes(v.id))
  .every((v) => { const b = v.id === 'horizontal' ? [1600, 600] : [1024, 1280];
    return v.project.layers.filter((l) => l.visible).every((l) => l.x >= -1 && l.y >= -1 && l.x + l.w <= b[0] + 1 && l.y + l.h <= b[1] + 1); });
ok(variantBoundsOk, 'B3 横/竖版变体 refit 不裁切');
const importedLayers = parseSvgToLayers('<svg viewBox="0 0 100 100"><g transform="translate(50 0) scale(2)"><rect x="0" y="0" width="10" height="10" fill="#f00"/></g><text x="10" y="20">A &amp; &lt;B&gt;</text></svg>');
ok(importedLayers[0].x === 512 && imported[0].c1 === '#FF0000' && importedLayers[1].text === 'A & <B>',
  'B6 SVG 导入嵌套 g transform/三位色/实体解码');
ok(parseSvgToLayers('<svg viewBox="0 0 0 0"><rect width="10" height="10"/></svg>')[0].w <= 1024,
  'B6 viewBox 0 不飞出画板');
ok(hexToRgb('#F00').r === 255 && colorReadout('#F00').includes('RGB 255 0 0')
  && rgbToHex({ r: NaN, g: 255, b: 0 }) === '#00FF00'
  && Object.values(rgbToCmyk({ r: 300, g: -10, b: NaN })).every(Number.isFinite),
  'B7 颜色解析 3 位/NaN 钳制');
const { contrastRatio } = await import('../src/model.ts');
ok(Math.round(contrastRatio('#FFF', '#000')) === 21, 'B7 对比度 3 位色正确（21:1）');
const zipCn = buildZip([{ name: '品牌/icon-中文.png', data: new Uint8Array([1, 2, 3]) }]);
ok(zipCn[6] === 0x00 && zipCn[7] === 0x08, 'B8 ZIP UTF-8 flag 已设置');
let icoErr = false;
try { buildIco([{ size: 0, png: new Uint8Array([1]) }]); } catch { icoErr = true; }
ok(icoErr && buildIco([{ size: 16.5, png: new Uint8Array([1]) }, { size: 32, png: new Uint8Array([1]) }])[4] === 1,
  'B8 ICO 非法尺寸过滤/空抛错');
const aseEmoji = swatchesToAse([{ id: '1', name: '🎨红', color: '#FF0000' }]);
ok(new DataView(aseEmoji.buffer).getUint32(14) === aseEmoji.length - 18, 'B8 ASE emoji 名块长正确');
ok(!swatchesToGpl([{ id: '1', name: 'a\n255 0 0 fake', color: '#FF0000' }]).includes('\n255 0 0 fake'),
  'B8 GPL 色板名换行注入已清洗');
ok(!buildShowcaseHtml('<svg></svg>', '</title><script>alert(1)</script>').includes('<script>alert'),
  'B9 展示 HTML 项目名转义');
ok(!sanitizeSvg('<svg><circle r="5" onload=alert(1) style="fill:url(javascript:alert(2))"/></svg>').includes('onload')
  && !sanitizeSvg('<svg><circle r="5" style="fill:url(javascript:alert(2))"/></svg>').includes('javascript:'),
  'B9 AI SVG 无引号事件/style 清洗');
ok(geo.parseSvgPath('M10 10 L').length === 0 && geo.parseSvgPath('hello').length === 0
  && geo.parseSvgPath('M0 0 A5 5 0 0110 10')[0].pts.length > 2,
  'B10 路径解析畸形不产 NaN/紧凑弧 flag');
let offsetErr = '';
try { geo.offsetMulti([[[[0,0],[10,0],[10,10],[0,10]]]], NaN); } catch (e) { offsetErr = e.message; }
ok(offsetErr.includes('有效数字'), 'B10 偏移 NaN 抛 OutlineError');
const nanProject = { ...templates[0].project, layers: [makeLayer('rect', { x: NaN, y: 0, w: 100, h: 100 })] };
ok(runChecks(nanProject).some((c) => c.id === 'geometry-valid' && c.status === 'warn')
  && runChecks({ ...templates[0].project, layers: [] }).some((c) => c.status === 'warn'),
  'B11 NaN 坐标/空工程验收不假通过');
const gradProject = { ...templates[0].project, bg: { ...templates[0].project.bg, transparent: true },
  layers: [makeLayer('rect', { fillType: 'gradient', c1: '#f00', c2: '#00f', gradientStops: [{ offset: 0, color: '#0f0' }] })] };
ok(semanticColors(gradProject).length === 3, 'B7/B11 语义色含渐变色标与 3 位色');
const { harmonize, initialOf: genInitial, replaceConcept: replaceConcept2 } = await import('../src/generator.ts');
ok(harmonize('#F00').primary.startsWith('#F') && harmonize('#808080').primary === '#808080'
  && genInitial('🎨Art') === '🎨'
  && replaceConcept2({ name: 'Lumo', industry: '', concepts: [], styles: [], primary: '#2563EB', mode: 'logo', seed: 1 }, 25, 1).id === 'option-02',
  'B7/B10 harmonize 三位色/灰色保持/emoji 首字/槽位取模');
const { headSnippet, MACOS_ICONSET } = await import('../src/exportPacks.ts');
ok(headSnippet().includes('favicon') && MACOS_ICONSET.length >= 10, '导出覆盖补齐 headSnippet/MACOS_ICONSET');
ok(typeof geo.multiToLayerGeometry === 'function'
  && geo.multiToLayerGeometry([[[[0,0],[100,0],[100,100],[0,100]]]]).w === 100,
  '布尔落层 multiToLayerGeometry');

console.log('== 文字路径 / 渐变描边 / 形状构建器 ==');
const arcText = makeLayer('text', {
  text: 'A&B\n品牌', x: 100, y: 100, w: 400, h: 200, fontSize: 80,
  textPath: 'arc-up', textPathRadius: 50,
});
const arcSvg = ser2({ ...penProject, layers: [arcText] });
const tpId = /<path id="([^"]+)" d="([^"]+)"/.exec(arcSvg);
ok(arcSvg.includes('<textPath') && arcSvg.includes('startOffset="50%"')
  && arcSvg.includes('text-anchor="middle"') && tpId
  && arcSvg.includes(`<textPath href="#${tpId[1]}"`) && tpId[2].includes(' A'),
  '文字路径 arc-up：defs 路径 + textPath 50% 居中引用');
ok(arcSvg.includes('A&amp;B 品牌') && !arcSvg.includes('A&B'), '文字路径内容转义且多行合并单行');
ok(tpId[2].includes(' 0 0 1 '), 'arc-up 弧 sweep=1 向上拱');
const downSvg = ser2({ ...penProject, layers: [{ ...arcText, textPath: 'arc-down' }] });
ok(/<path id="[^"]+" d="[^"]* 0 0 0 /.test(downSvg), 'arc-down 弧 sweep=0 向下拱（翻转）');
const circleSvg = ser2({ ...penProject, layers: [{ ...arcText, textPath: 'circle', textPathRadius: 50 }] });
const circleD = /<path id="[^"]+" d="([^"]+)"/.exec(circleSvg)[1];
ok((circleD.match(/A200 200/g) ?? []).length === 2, '文字路径 circle：两段弧整圆，半径=宽 50%=200');
const plainTextSvg = ser2({ ...penProject, layers: [{ ...arcText, textPath: 'none' }] });
ok(!plainTextSvg.includes('<textPath') && plainTextSvg.includes('<tspan'), 'textPath=none 保持普通直排 tspan');
const tpRoundTrip = validateProject(JSON.parse(JSON.stringify({
  ...penProject, layers: [{ ...arcText, strokeGradient: true }],
})));
ok(tpRoundTrip.layers[0].textPath === 'arc-up' && tpRoundTrip.layers[0].textPathRadius === 50
  && tpRoundTrip.layers[0].strokeGradient === true, 'textPath/半径/渐变描边工程 JSON 往返');
const tpBad = validateProject({ ...penProject, layers: [
  { ...arcText, textPath: 'spiral', textPathRadius: 999, strokeGradient: 'yes' },
  { ...arcText, textPathRadius: 1 },
] });
ok(tpBad.layers[0].textPath === undefined && tpBad.layers[0].textPathRadius === 200
  && tpBad.layers[0].strokeGradient === undefined && tpBad.layers[1].textPathRadius === 10,
  'validate 清洗：非法 textPath 丢弃、半径钳制 10–200、strokeGradient 仅 true 保留');
const gradStroke = makeLayer('rect', {
  x: 0, y: 0, w: 200, h: 200, fillType: 'solid', c1: '#FF0000', c2: '#0000FF',
  strokeColor: '#111111', strokeWidth: 10, strokeGradient: true,
});
const gradStrokeSvg = ser2({ ...penProject, layers: [gradStroke] });
const sgId = /stroke="url\(#([^"]+)\)"/.exec(gradStrokeSvg)?.[1];
ok(!!sgId && sgId.includes('sg-') && gradStrokeSvg.includes(`<linearGradient id="${sgId}"`)
  && gradStrokeSvg.includes('stop-color="#FF0000"') && gradStrokeSvg.includes('stop-color="#0000FF"'),
  '渐变描边（纯色填充）：新建 sg- linearGradient 且 stroke=url(#…)');
const reuseSvg = ser2({ ...penProject, layers: [{ ...gradStroke, fillType: 'gradient' }] });
const fillUrl = /fill="url\(#([^"]+)\)"/.exec(reuseSvg)?.[1];
const strokeUrl = /stroke="url\(#([^"]+)\)"/.exec(reuseSvg)?.[1];
ok(fillUrl && fillUrl === strokeUrl && (reuseSvg.match(/<linearGradient/g) ?? []).length === 1,
  '渐变描边（渐变填充）：复用填充渐变 def，不重复定义');
const plainStrokeSvg = ser2({ ...penProject, layers: [{ ...gradStroke, strokeGradient: false }] });
ok(plainStrokeSvg.includes('stroke="#111111"') && !plainStrokeSvg.includes('sg-'),
  '渐变描边默认关：描边仍为 strokeColor');
const ringGradSvg = ser2({ ...penProject, layers: [makeLayer('ring', {
  x: 0, y: 0, w: 200, h: 200, radius: 30, fillType: 'solid', c1: '#FF0000', c2: '#0000FF',
  strokeWidth: 0, strokeGradient: true,
})] });
ok(/stroke="url\(#[^"]*sg-/.test(ringGradSvg), '渐变描边适用于主体即描边的 ring（strokeWidth=0）');
const sbRegions = geo.shapeBuilderRegions([rectA, rectB]);
ok(sbRegions.length === 3, `形状构建器：两重叠方块切出 3 个原子区域（实际 ${sbRegions.length}）`);
ok(Math.abs(sbRegions.reduce((s, r) => s + r.area, 0) - 70000) < 1,
  '形状构建器区域面积和 = 联集面积 70000');
ok(sbRegions.some((r) => Math.round(r.area) === 10000 && r.layerIds.length === 2)
  && sbRegions.filter((r) => Math.round(r.area) === 30000).length === 2,
  '形状构建器：重叠区 10000（双层覆盖）+ 两块独占区各 30000');
ok(sbRegions.every((r) => r.id && r.bbox && r.bbox.w > 0 && r.bbox.h > 0),
  '形状构建器区域含 id/area/bbox');
ok(area(geo.mergeRegions(sbRegions.map((r) => r.mp))) === 70000, 'mergeRegions 合并全部区域 = 联集 70000');
const overlapRegion = sbRegions.find((r) => r.layerIds.length === 2);
ok(area(geo.mergeShapeBuilderRegions(sbRegions, [overlapRegion.id])) === 10000
  && geo.shapeBuilderRegionAt(sbRegions, [150, 150])?.id === overlapRegion.id
  && geo.shapeBuilderRegionAt(sbRegions, [50, 250]) === null,
  'mergeShapeBuilderRegions 按 id 合并 + 点击命中区域拾取');
const sbMany = geo.shapeBuilderRegions(Array.from({ length: 9 }, (_, i) =>
  makeLayer('rect', { x: i * 300, y: 0, w: 100, h: 100, radius: 0 })));
ok(sbMany.length === 8, '形状构建器图层上限 8（第 9 个忽略）');
const sbTiny = geo.shapeBuilderRegions([makeLayer('rect', { x: 0, y: 0, w: 4, h: 4, radius: 0 })]);
ok(sbTiny.length === 0, '形状构建器丢弃面积 <25 的碎屑区域');

console.log(`\n全部通过：${passed} 项断言`);
