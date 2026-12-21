import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARTBOARDS, androidBackground, androidForeground, artboardOf, buildIco, buildZip,
  cloneProject, effectStyles, generateVariants, gradientPresets, iosFullBleed, macosInset,
  makeLayer, palettes, radiusTokens, serializeProject, transformAppearance, typePresets,
  validateProject, type Appearance, type Layer, type LayerType, type Project, type Variant,
} from './model.ts';
import { glyphs } from './glyphs.ts';
import { elementCategories, elements, renderElement } from './elements.ts';
import { templateCategories, templates } from './templates.ts';
import { runChecks } from './checks.ts';
import {
  IOS_ICON_SIZES, MACOS_ICONSET, choicesMd, headSnippet, iosContentsJson, webManifest,
} from './exportPacks.ts';
import { buildShowcaseHtml } from './showcase.ts';
import { download, svgToPng } from './icon.ts';
import type { DesignSystemSeed } from './designSystems.ts';
import {
  AutoPanel, ColorField, InspirationPanel, LayerProps, ShowcasePanel, SliderField, SpecPanel,
} from './panels.tsx';
import './styles.css';

const LS_PROJECT = 'icon-studio-project-v2';
const LS_RECENT = 'icon-studio-recent-v2';
const BASE = 600;

function initialProject(): Project {
  try {
    const raw = localStorage.getItem(LS_PROJECT);
    if (raw) { const p = validateProject(JSON.parse(raw)); if (p) return p; }
  } catch { /* ignore */ }
  return cloneProject(templates[0].project);
}

const SHAPES: { type: LayerType; label: string }[] = [
  { type: 'rect', label: '圆角矩形' }, { type: 'circle', label: '圆形' },
  { type: 'blob', label: '有机团块' }, { type: 'spark', label: '四角星芒' },
  { type: 'ring', label: '圆环' }, { type: 'pill', label: '胶囊' },
  { type: 'triangle', label: '三角' }, { type: 'heart', label: '爱心' },
  { type: 'leaf', label: '叶子' }, { type: 'wave', label: '波浪' },
  { type: 'mascot', label: '吉祥物脸' }, { type: 'text', label: '文字' },
];

type LeftTab = 'auto' | 'templates' | 'components' | 'layers' | 'inspiration' | 'specs' | 'showcase';
type RightTab = 'props' | 'system' | 'variants' | 'checks';

export default function App() {
  const [project, setProject] = useState<Project>(initialProject);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return (['auto', 'templates', 'components', 'layers', 'inspiration', 'specs', 'showcase'] as const)
      .includes(t as LeftTab) ? (t as LeftTab) : 'auto';
  });
  const [rightTab, setRightTab] = useState<RightTab>('props');
  const [zoom, setZoom] = useState(0.92);
  const [gridMode, setGridMode] = useState<'off' | 'fine' | '8x8'>('off');
  const [gridStep, setGridStep] = useState(64);
  const [safeInset, setSafeInset] = useState(0.1);
  const [showSafe, setShowSafe] = useState(true);
  const [tplCat, setTplCat] = useState('全部');
  const [glyphQuery, setGlyphQuery] = useState('');
  const [elementQuery, setElementQuery] = useState('');
  const [elementCat, setElementCat] = useState('全部');
  const [swapMode, setSwapMode] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [appearance, setAppearance] = useState<Appearance>('default');
  const [msg, setMsg] = useState('');
  const [recent, setRecent] = useState<Project[]>(() => {
    try { return (JSON.parse(localStorage.getItem(LS_RECENT) ?? '[]') as unknown[])
      .map(validateProject).filter(Boolean) as Project[]; } catch { return []; }
  });
  const [hist, setHist] = useState({ past: 0, future: 0 });

  const projectRef = useRef(project);
  useEffect(() => { projectRef.current = project; }, [project]);
  const pastRef = useRef<Project[]>([]);
  const futureRef = useRef<Project[]>([]);
  const coalesceRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  const boardRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<null | {
    mode: 'move' | 'resize' | 'rotate'; id: string;
    startX: number; startY: number; layer: Layer; snapshot: Project;
    centerClient: { x: number; y: number }; startAngle: number;
  }>(null);

  const selected = project.layers.find((l) => l.id === selectedId) ?? null;
  const dims = artboardOf(project);
  const scale = (BASE * zoom * (dims.w > dims.h ? 1.35 : 1)) / Math.max(dims.w, dims.h);
  const displayProject = useMemo(() => transformAppearance(project, appearance), [project, appearance]);
  const svg = useMemo(() => serializeProject(displayProject), [displayProject]);
  const checks = useMemo(() => runChecks(project), [project]);

  const apply = (next: Project, opts: { history?: boolean; coalesce?: string } = {}) => {
    const { history = true, coalesce } = opts;
    if (history) {
      const now = Date.now();
      const merge = coalesce && coalesceRef.current.key === coalesce && now - coalesceRef.current.at < 800;
      if (!merge) {
        pastRef.current.push(cloneProject(projectRef.current));
        if (pastRef.current.length > 90) pastRef.current.shift();
      }
      if (coalesce) coalesceRef.current = { key: coalesce, at: now };
      futureRef.current = [];
      setHist({ past: pastRef.current.length, future: futureRef.current.length });
    }
    projectRef.current = next;
    setProject(next);
  };
  const mutate = (fn: (p: Project) => void, coalesce?: string) => {
    const next = cloneProject(projectRef.current);
    fn(next);
    apply(next, { coalesce });
  };
  const patchLayer = (id: string, patch: Partial<Layer>, coalesce?: string) =>
    mutate((p) => { const l = p.layers.find((x) => x.id === id); if (l) Object.assign(l, patch); },
      coalesce ?? `patch-${id}-${Object.keys(patch).join(',')}`);

  const undo = () => {
    const prev = pastRef.current.pop(); if (!prev) return;
    futureRef.current.push(cloneProject(projectRef.current));
    projectRef.current = prev; setProject(prev); setHist({ past: pastRef.current.length, future: futureRef.current.length });
  };
  const redo = () => {
    const next = futureRef.current.pop(); if (!next) return;
    pastRef.current.push(cloneProject(projectRef.current));
    projectRef.current = next; setProject(next); setHist({ past: pastRef.current.length, future: futureRef.current.length });
  };

  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem(LS_PROJECT, JSON.stringify(project)); } catch { /* ignore */ }
    }, 400);
    return () => clearTimeout(t);
  }, [project]);

  const flash = (s: string) => { setMsg(s); setTimeout(() => setMsg(''), 3200); };

  const pushRecent = (p: Project) => {
    setRecent((list) => {
      const next = [cloneProject(p), ...list.filter((x) => x.name !== p.name)].slice(0, 6);
      try { localStorage.setItem(LS_RECENT, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const loadProject = (p: Project, optionId?: string) => {
    const next = cloneProject(p);
    if (optionId) next.selectedOption = optionId;
    apply(next);
    setSelectedId(null);
    pushRecent(next);
    flash(optionId ? `已载入 ${optionId}，可继续二次设计` : `已载入「${next.name}」`);
  };

  const addLayer = (layer: Layer) => {
    // 换符号：选中 glyph/element 且开启替换时，保留变换与填充
    if (swapMode && selected && (selected.type === 'glyph' || selected.type === 'element') &&
        (layer.type === 'glyph' || layer.type === 'element')) {
      patchLayer(selected.id, {
        type: layer.type, glyphId: layer.glyphId, elementId: layer.elementId, name: layer.name,
      });
      flash(`已替换符号为「${layer.name}」（保留位置与颜色）`);
      return;
    }
    mutate((p) => { p.layers.push(layer); });
    setSelectedId(layer.id);
    setRightTab('props');
  };

  const duplicateLayer = (id: string) => {
    const src = projectRef.current.layers.find((l) => l.id === id);
    if (!src) return;
    const copy: Layer = { ...JSON.parse(JSON.stringify(src)), id: makeLayer(src.type).id, name: `${src.name} 副本`, x: src.x + 36, y: src.y + 36, locked: false };
    mutate((p) => { p.layers.push(copy); });
    setSelectedId(copy.id);
  };
  const deleteLayer = (id: string) => {
    mutate((p) => { p.layers = p.layers.filter((l) => l.id !== id); });
    if (selectedId === id) setSelectedId(null);
  };
  const moveLayerOrder = (id: string, dir: 1 | -1) => mutate((p) => {
    const i = p.layers.findIndex((l) => l.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= p.layers.length) return;
    [p.layers[i], p.layers[j]] = [p.layers[j], p.layers[i]];
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (typing) return;
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); if (selectedId) duplicateLayer(selectedId); return; }
      if (!selectedId) return;
      const layer = projectRef.current.layers.find((l) => l.id === selectedId);
      if (!layer || layer.locked) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteLayer(selectedId); }
      const step = e.shiftKey ? 10 : 1;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
      };
      const m = moves[e.key];
      if (m) { e.preventDefault(); patchLayer(selectedId, { x: layer.x + m[0], y: layer.y + m[1] }, `nudge-${selectedId}`); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const onLayerPointerDown = (e: React.PointerEvent, layer: Layer, mode: 'move' | 'resize' | 'rotate') => {
    if (layer.locked) return;
    e.stopPropagation();
    setSelectedId(layer.id);
    const rect = boardRef.current?.getBoundingClientRect();
    const centerClient = rect
      ? { x: rect.left + (layer.x + layer.w / 2) * scale, y: rect.top + (layer.y + layer.h / 2) * scale }
      : { x: e.clientX, y: e.clientY };
    dragRef.current = {
      mode, id: layer.id, startX: e.clientX, startY: e.clientY,
      layer: { ...layer }, snapshot: cloneProject(projectRef.current), centerClient,
      startAngle: Math.atan2(e.clientY - centerClient.y, e.clientX - centerClient.x) * 180 / Math.PI,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / scale;
    const dy = (e.clientY - d.startY) / scale;
    const next = cloneProject(projectRef.current);
    const l = next.layers.find((x) => x.id === d.id);
    if (!l) return;
    if (d.mode === 'move') { l.x = Math.round(d.layer.x + dx); l.y = Math.round(d.layer.y + dy); }
    if (d.mode === 'resize') {
      l.w = Math.max(24, Math.round(d.layer.w + dx));
      l.h = Math.max(24, Math.round(d.layer.h + dy));
    }
    if (d.mode === 'rotate') {
      const ang = Math.atan2(e.clientY - d.centerClient.y, e.clientX - d.centerClient.x) * 180 / Math.PI;
      let rot = d.layer.rotation + (ang - d.startAngle);
      if (e.shiftKey) rot = Math.round(rot / 15) * 15;
      l.rotation = Math.round(rot * 10) / 10;
    }
    apply(next, { history: false });
  };
  const onPointerUp = () => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    pastRef.current.push(d.snapshot);
    futureRef.current = [];
    setHist({ past: pastRef.current.length, future: futureRef.current.length });
  };

  const fitZoom = () => {
    const el = centerRef.current;
    if (!el) { setZoom(0.92); return; }
    const z = Math.min((el.clientWidth - 90) / (BASE * (dims.w > dims.h ? 1.35 : 1)), (el.clientHeight - 200) / BASE);
    setZoom(Math.max(0.35, Math.min(1.6, z)));
  };

  const switchMode = (mode: Project['mode']) => mutate((p) => {
    p.mode = mode;
    if (mode === 'icon') p.bg.transparent = false;
    else if (p.bg.transparent === undefined) p.bg.transparent = true;
  });

  /* ---------- 导出 ---------- */
  const fileBase = () => (project.name.trim() || 'icon').replace(/[\\/:*?"<>|]/g, '-');
  const warnChecks = () => {
    const failed = checks.filter((c) => c.status === 'warn' && c.id !== 'principles');
    if (failed.length) flash(`注意：验收有 ${failed.length} 项警告（${failed.map((c) => c.name).join('、')}），已按你的选择继续导出`);
    return failed.length === 0;
  };
  const pngOf = async (p: Project, size: number) => svgToPng(serializeProject(p, size), size);
  const exportSvg = () => { download(`${fileBase()}.svg`, new Blob([svg], { type: 'image/svg+xml' })); flash('SVG 已导出'); };
  const exportPng = async (size: number) => {
    const p = displayProject;
    const d = artboardOf(p);
    const blob = await svgToPng(serializeProject(p, size), size);
    // 非方形画板：svgToPng 按方形栅格会拉伸，改为按比例重绘
    if (d.w !== d.h) {
      const img = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = Math.round(size * d.h / d.w);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => { if (b) download(`${fileBase()}-${size}.png`, b); }, 'image/png');
    } else download(`${fileBase()}-${size}.png`, blob);
    flash(`PNG ${size} 已导出${appearance !== 'default' ? `（${appearance} 外观）` : ''}`);
  };
  const icoBytes = async (p: Project, sizes: number[]) => {
    const images = await Promise.all(sizes.map(async (size) => ({
      size, png: new Uint8Array(await (await pngOf(p, size)).arrayBuffer()),
    })));
    return buildIco(images);
  };
  const exportIco = async () => {
    download(`${fileBase()}.ico`, new Blob([await icoBytes(iosFullBleed(project), [256, 64, 48, 32, 16]) as BlobPart], { type: 'image/x-icon' }));
    flash('ICO（256/64/48/32/16）已导出');
  };
  const zipDownload = (name: string, files: { name: string; data: Uint8Array }[]) =>
    download(name, new Blob([buildZip(files) as BlobPart], { type: 'application/zip' }));
  const enc = (s: string) => new TextEncoder().encode(s);
  const pngEntry = async (name: string, p: Project, size: number) => ({
    name, data: new Uint8Array(await (await pngOf(p, size)).arrayBuffer()),
  });

  const exportWebPack = async () => {
    warnChecks();
    const p = iosFullBleed(project);
    const files = [
      { name: 'favicon.ico', data: await icoBytes(p, [48, 32, 16]) },
      await pngEntry('icon-32.png', p, 32), await pngEntry('icon-64.png', p, 64),
      await pngEntry('icon-180.png', p, 180), await pngEntry('icon-192.png', p, 192),
      await pngEntry('icon-512.png', p, 512), await pngEntry('icon-1024.png', p, 1024),
      { name: 'site.webmanifest', data: enc(webManifest(project.name)) },
      { name: 'head-snippet.html', data: enc(headSnippet()) },
      { name: 'choices.md', data: enc(choicesMd(project, checks)) },
    ];
    zipDownload(`${fileBase()}-web-favicon.zip`, files);
    flash('Web favicon 包已导出');
  };
  const exportIosPack = async () => {
    warnChecks();
    const p = iosFullBleed(project);
    const seen = new Set<number>();
    const files: { name: string; data: Uint8Array }[] = [];
    for (const s of IOS_ICON_SIZES) {
      if (seen.has(s.px)) continue;
      seen.add(s.px);
      files.push(await pngEntry(`AppIcon.appiconset/icon-${s.px}.png`, p, s.px));
    }
    files.push({ name: 'AppIcon.appiconset/Contents.json', data: enc(iosContentsJson()) });
    files.push({ name: 'choices.md', data: enc(choicesMd(project, checks)) });
    zipDownload(`${fileBase()}-ios-appicon.zip`, files);
    flash('iOS AppIcon 包已导出（满幅不透明母版）');
  };
  const exportAndroidPack = async () => {
    warnChecks();
    const files = [
      await pngEntry('adaptive-foreground-432.png', androidForeground(project), 432),
      await pngEntry('adaptive-background-432.png', androidBackground(project), 432),
      await pngEntry('legacy-icon-192.png', iosFullBleed(project), 192),
      { name: 'README.txt', data: enc('Android Adaptive Icon：108dp 画布、72dp 可见、66dp 安全区。前景层已缩进安全区，背景层为纯背景；圆形/圆角方/水滴遮罩由系统裁切。') },
      { name: 'choices.md', data: enc(choicesMd(project, checks)) },
    ];
    zipDownload(`${fileBase()}-android-adaptive.zip`, files);
    flash('Android Adaptive 包已导出');
  };
  const exportMacosPack = async () => {
    warnChecks();
    const p = macosInset(project);
    const files: { name: string; data: Uint8Array }[] = [];
    for (const e of MACOS_ICONSET) files.push(await pngEntry(`AppIcon.iconset/${e.filename}`, p, e.px));
    files.push({ name: 'README.txt', data: enc('在 macOS 上运行：iconutil -c icns AppIcon.iconset 生成 AppIcon.icns。图标为内收 Squircle + 透明边距。') });
    files.push({ name: 'choices.md', data: enc(choicesMd(project, checks)) });
    zipDownload(`${fileBase()}-macos-iconset.zip`, files);
    flash('macOS iconset 包已导出（内收 Squircle）');
  };
  const exportTauriSet = async () => {
    const p = iosFullBleed(project);
    const entries: [string, number][] = [
      ['icons/32x32.png', 32], ['icons/128x128.png', 128], ['icons/128x128@2x.png', 256],
      ['icons/icon.png', 512], ['icons/1024x1024.png', 1024],
    ];
    const files: { name: string; data: Uint8Array }[] = [];
    for (const [name, size] of entries) files.push(await pngEntry(name, p, size));
    files.push({ name: 'icons/icon.ico', data: await icoBytes(p, [256, 64, 48, 32, 16]) });
    files.push({ name: 'icon.svg', data: enc(serializeProject(p)) });
    zipDownload(`${fileBase()}-tauri-icons.zip`, files);
    flash('Tauri 图标集 zip 已导出');
  };
  const saveProjectFile = () => {
    download(`${fileBase()}.icon.json`, new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }));
    pushRecent(project);
    flash('工程 JSON 已保存');
  };
  const openProjectFile = async (file: File) => {
    try {
      const p = validateProject(JSON.parse(await file.text()));
      if (!p) { flash('工程文件格式不正确'); return; }
      loadProject(p);
    } catch { flash('工程文件读取失败'); }
  };

  const applyPalette = (i: number, target: 'bg' | 'layer' | 'all') => {
    const pal = palettes[i];
    if (target === 'all') {
      mutate((p) => {
        p.bg = { ...p.bg, fillType: 'gradient', c1: pal.soft, c2: pal.c1, transparent: p.mode === 'icon' ? false : p.bg.transparent };
        const main = [...p.layers].filter((l) => l.visible && l.type !== 'text' && l.type !== 'mascot')
          .sort((a, b) => b.w * b.h - a.w * a.h)[0];
        p.layers = p.layers.map((l) => {
          if (main && l.id === main.id) return { ...l, fillType: 'gradient' as const, c1: pal.c1, c2: pal.c2 };
          if (l.type === 'text') return { ...l, fillType: 'solid' as const, c1: pal.ink };
          return l;
        });
      });
      flash(`整图已换色「${pal.name}」`);
    } else if (target === 'bg' || !selected) {
      mutate((p) => { p.bg = { ...p.bg, fillType: 'gradient', c1: pal.c1, c2: pal.c2, transparent: false }; });
      flash(`背景已应用配色「${pal.name}」`);
    } else {
      patchLayer(selected.id, { fillType: 'gradient', c1: pal.c1, c2: pal.c2 });
      flash(`图层已应用配色「${pal.name}」`);
    }
  };
  const applyPaletteColors = (c1: string, c2: string) => {
    if (selected) patchLayer(selected.id, { fillType: 'gradient', c1, c2 });
    else mutate((p) => { p.bg = { ...p.bg, fillType: 'gradient', c1, c2, transparent: false }; });
    flash('灵感配色已应用');
  };
  const applyEffect = (effectId: string, scope: 'layer' | 'all') => {
    const eff = effectStyles.find((e) => e.id === effectId)!;
    mutate((p) => {
      p.layers = p.layers.map((l) => (scope === 'all' || l.id === selectedId ? { ...l, ...eff.apply(l) } : l));
    });
    flash(scope === 'all' ? `整图已应用「${eff.name}」` : `图层已应用「${eff.name}」`);
  };
  const applySpecPreset = (seed: DesignSystemSeed) => {
    if (!seed.preset) return;
    const preset = seed.preset;
    setGridStep(preset.gridStep);
    setGridMode('fine');
    setSafeInset(preset.safeInset);
    setShowSafe(true);
    mutate((p) => {
      if (p.mode === 'icon') p.bg.radius = preset.radius;
      p.layers = p.layers.map((l) => {
        const eff = effectStyles.find((e) => e.id === preset.effectId);
        let next = eff ? { ...l, ...eff.apply(l) } : { ...l };
        if (l.type === 'glyph') next = { ...next, strokeWidth: preset.strokeWidth };
        if (l.type === 'rect') next = { ...next, radius: Math.min(preset.radius, Math.min(l.w, l.h) / 2) };
        return next;
      });
    });
    if (preset.paletteIndex !== undefined) applyPalette(preset.paletteIndex, 'all');
    flash(`规范已应用：网格 ${preset.gridStep}px / 安全区 ${Math.round(preset.safeInset * 100)}% / 圆角 r${preset.radius} / 描边 ${preset.strokeWidth}`);
  };

  const filteredGlyphs = glyphs.filter((g) =>
    !glyphQuery.trim() || g.zh.includes(glyphQuery.trim()) || g.en.toLowerCase().includes(glyphQuery.trim().toLowerCase()));
  const filteredElements = elements.filter((e) =>
    (elementCat === '全部' || e.category === elementCat) &&
    (!elementQuery.trim() || e.zh.includes(elementQuery.trim()) || e.en.toLowerCase().includes(elementQuery.trim().toLowerCase())));
  const filteredTemplates = templates.filter((t) => tplCat === '全部' || t.category === tplCat);
  const tinySelected = selected && Math.min(selected.w, selected.h) < 64;
  const gridSize = gridMode === '8x8' ? (dims.w / 8) * scale : gridStep * scale;

  return (
    <div className="app">
      <header className="toolbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2 C13.4 8.6 15.4 10.6 22 12 C15.4 13.4 13.4 15.4 12 22 C10.6 15.4 8.6 13.4 2 12 C8.6 10.6 10.6 8.6 12 2 Z" fill="#D92D20" /></svg>
          </span>
          <div><strong>LogoStudio</strong><small>v0.2.2</small></div>
        </div>
        <input className="project-name" value={project.name} aria-label="工程名"
          onChange={(e) => mutate((p) => { p.name = e.target.value; }, 'rename-project')} />
        <div className="seg compact" title="画板模式">
          {(Object.keys(ARTBOARDS) as Project['mode'][]).map((m) => (
            <button key={m} className={project.mode === m ? 'on' : ''} onClick={() => switchMode(m)}>{ARTBOARDS[m].label}</button>
          ))}
        </div>
        <div className="tool-group">
          <button className="btn icon" title="撤销 Ctrl+Z" disabled={hist.past === 0} onClick={undo}>↩</button>
          <button className="btn icon" title="重做 Ctrl+Shift+Z" disabled={hist.future === 0} onClick={redo}>↪</button>
        </div>
        <span className="size-label">{dims.w}×{dims.h}pt</span>
        <div className="tool-group">
          <button className="btn icon" title="缩小" onClick={() => setZoom((z) => Math.max(0.3, z - 0.1))}>−</button>
          <span className="zoom-label">{Math.round(zoom * 100)}%</span>
          <button className="btn icon" title="放大" onClick={() => setZoom((z) => Math.min(2.2, z + 0.1))}>+</button>
          <button className="btn" onClick={fitZoom}>适配</button>
        </div>
        <div className="tool-group">
          <button className={`btn toggle${gridMode === 'fine' ? ' on' : ''}`} title={`细网格 ${gridStep}px`}
            onClick={() => setGridMode(gridMode === 'fine' ? 'off' : 'fine')}>网格</button>
          <button className={`btn toggle${gridMode === '8x8' ? ' on' : ''}`} title="8×8 构造网格（Apple 建议）"
            onClick={() => setGridMode(gridMode === '8x8' ? 'off' : '8x8')}>8×8</button>
          <button className={`btn toggle${showSafe ? ' on' : ''}`} title="安全区" onClick={() => setShowSafe((v) => !v)}>安全区</button>
        </div>
        <div className="seg compact appearance-seg" title="外观变体预览">
          {([['default', 'Default'], ['dark', 'Dark'], ['clear', 'Clear'], ['tinted', 'Tinted']] as [Appearance, string][]).map(([id, label]) => (
            <button key={id} className={appearance === id ? 'on' : ''} onClick={() => setAppearance(id)}>{label}</button>
          ))}
        </div>
        <div className="spacer" />
        {msg && <span className="toast">{msg}</span>}
        <button className="btn" onClick={() => fileRef.current?.click()}>打开</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void openProjectFile(f); e.target.value = ''; }} />
        <button className="btn" onClick={saveProjectFile}>保存</button>
        <div className="export-wrap">
          <button className="btn primary" onClick={() => setExportOpen((v) => !v)}>导出 ▾</button>
          {exportOpen && (
            <div className="export-menu" onMouseLeave={() => setExportOpen(false)}>
              <span className="export-head">基础</span>
              <button onClick={() => { exportSvg(); setExportOpen(false); }}>SVG 矢量</button>
              {[1024, 512, 256, 180].map((s) => (
                <button key={s} onClick={() => { void exportPng(s); setExportOpen(false); }}>PNG {s}</button>
              ))}
              <button onClick={() => { void exportIco(); setExportOpen(false); }}>ICO 多尺寸（Windows）</button>
              <span className="export-head">平台资产包</span>
              <button onClick={() => { void exportWebPack(); setExportOpen(false); }}>Web favicon 包 .zip</button>
              <button onClick={() => { void exportIosPack(); setExportOpen(false); }}>iOS AppIcon 包 .zip</button>
              <button onClick={() => { void exportAndroidPack(); setExportOpen(false); }}>Android Adaptive 包 .zip</button>
              <button onClick={() => { void exportMacosPack(); setExportOpen(false); }}>macOS iconset 包 .zip</button>
              <button onClick={() => { void exportTauriSet(); setExportOpen(false); }}>Tauri 图标集 .zip</button>
              <button onClick={() => {
                download(`${fileBase()}-showcase.html`, new Blob([buildShowcaseHtml(svg, project.name)], { type: 'text/html' }));
                setExportOpen(false); flash('交互式展示 HTML 已导出');
              }}>交互式展示 HTML</button>
              <button onClick={() => { saveProjectFile(); setExportOpen(false); }}>工程 JSON</button>
            </div>
          )}
        </div>
      </header>

      <div className="workspace">
        <aside className="panel left">
          <nav className="tabs">
            {([['auto', '自动生成'], ['templates', '模板'], ['components', '组件库'], ['layers', '图层'],
              ['inspiration', '灵感库'], ['specs', '规范库'], ['showcase', '展示']] as [LeftTab, string][]).map(([id, label]) => (
              <button key={id} className={leftTab === id ? 'tab on' : 'tab'} onClick={() => setLeftTab(id)}>{label}</button>
            ))}
          </nav>
          <div className="panel-body">
            {leftTab === 'auto' && <AutoPanel onLoad={loadProject} flash={flash} />}
            {leftTab === 'templates' && (
              <>
                <div className="chips">{templateCategories.map((c) => (
                  <button key={c} className={tplCat === c ? 'chip on' : 'chip'} onClick={() => setTplCat(c)}>{c}</button>
                ))}</div>
                <p className="hint">{templates.length} 个原创模板，点选载入为可编辑图层；改名/换色/换符号即可二次设计。</p>
                <div className="tpl-grid">
                  {filteredTemplates.map((t) => (
                    <button key={t.id} className="tpl-card" title={`${t.name} · ${t.category}`}
                      onClick={() => loadProject(t.project)}>
                      <span className={`tpl-thumb${t.project.bg.transparent ? ' checker' : ''}`}
                        dangerouslySetInnerHTML={{ __html: serializeProject(t.project, 160) }} />
                      <span className="tpl-name">{t.name}</span>
                      <span className="tpl-cat">{t.category} · {ARTBOARDS[t.project.mode].label}</span>
                    </button>
                  ))}
                </div>
                {recent.length > 0 && <>
                  <h3>最近工程</h3>
                  <div className="chips">{recent.map((r, i) => (
                    <button key={i} className="chip" onClick={() => loadProject(r)}>{r.name}</button>
                  ))}</div>
                </>}
              </>
            )}
            {leftTab === 'components' && (
              <>
                <label className="check-row">
                  <input type="checkbox" checked={swapMode} onChange={(e) => setSwapMode(e.target.checked)} />
                  替换选中符号（保留位置与颜色）
                </label>
                <h3>形状与组件</h3>
                <div className="shape-grid">
                  {SHAPES.map((s) => (
                    <button key={s.type} className="shape-btn"
                      onClick={() => addLayer(makeLayer(s.type, {
                        name: s.label,
                        ...(s.type === 'text' ? { x: 262, y: 362, w: 500, h: 300, fillType: 'solid' as const, c1: '#23201B' } : {}),
                        ...(s.type === 'mascot' ? { x: 312, y: 348, w: 400, h: 328 } : {}),
                        ...(s.type === 'pill' ? { y: 412, h: 200 } : {}),
                        ...(s.type === 'wave' ? { y: 612, h: 412, x: 0, w: 1024 } : {}),
                      }))}>{s.label}</button>
                  ))}
                </div>
                <h3>基础元素（{elements.length}）</h3>
                <input className="search" placeholder="搜索元素：轨道 / orbit / 徽章…" value={elementQuery}
                  onChange={(e) => setElementQuery(e.target.value)} />
                <div className="chips">{elementCategories.map((c) => (
                  <button key={c} className={elementCat === c ? 'chip on' : 'chip'} onClick={() => setElementCat(c)}>{c}</button>
                ))}</div>
                <div className="glyph-grid">
                  {filteredElements.map((el) => (
                    <button key={el.id} className="glyph-btn" title={`${el.zh} · ${el.en} · ${el.category}`}
                      onClick={() => addLayer(makeLayer('element', {
                        name: el.zh, elementId: el.id, x: 272, y: 272, w: 480, h: 480,
                        fillType: 'solid', c1: '#23201B', c2: '#D92D20', strokeColor: '#23201B',
                      }))}>
                      <svg viewBox="0 0 100 100" width="30" height="30"
                        dangerouslySetInnerHTML={{ __html: renderElement(el.id, '#3A3F4A', '#17181F', '#D92D20') }} />
                      <span>{el.zh}</span>
                    </button>
                  ))}
                </div>
                <h3>基础图标库（{glyphs.length}）</h3>
                <input className="search" placeholder="搜索：相机 / camera / AI…" value={glyphQuery}
                  onChange={(e) => setGlyphQuery(e.target.value)} />
                <div className="glyph-grid">
                  {filteredGlyphs.map((g) => (
                    <button key={g.id} className="glyph-btn" title={`${g.zh} · ${g.en}`}
                      onClick={() => addLayer(makeLayer('glyph', {
                        name: g.zh, glyphId: g.id, x: 272, y: 272, w: 480, h: 480,
                        fillType: 'solid', c1: '#23201B', strokeWidth: 46,
                      }))}>
                      <svg viewBox="0 0 24 24" width="26" height="26"
                        fill={g.fill ? 'currentColor' : 'none'} stroke="currentColor"
                        strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d={g.d} />
                      </svg>
                      <span>{g.zh}</span>
                    </button>
                  ))}
                  {filteredGlyphs.length === 0 && <p className="hint">没有匹配的图标。</p>}
                </div>
              </>
            )}
            {leftTab === 'layers' && (
              <>
                <p className="hint">从上到下为顶层到顶层之下。</p>
                <div className="layer-list">
                  {[...project.layers].reverse().map((l) => (
                    <div key={l.id} className={`layer-row${l.id === selectedId ? ' on' : ''}${l.visible ? '' : ' hidden-layer'}`}
                      onClick={() => setSelectedId(l.id)}>
                      <span className="layer-type">{l.type}</span>
                      <input className="layer-name" value={l.name} aria-label="图层名"
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => patchLayer(l.id, { name: e.target.value }, `rename-${l.id}`)} />
                      <button className="mini" title="上移一层" onClick={(e) => { e.stopPropagation(); moveLayerOrder(l.id, 1); }}>↑</button>
                      <button className="mini" title="下移一层" onClick={(e) => { e.stopPropagation(); moveLayerOrder(l.id, -1); }}>↓</button>
                      <button className="mini" title={l.visible ? '隐藏' : '显示'}
                        onClick={(e) => { e.stopPropagation(); patchLayer(l.id, { visible: !l.visible }); }}>{l.visible ? '显' : '隐'}</button>
                      <button className="mini" title={l.locked ? '解锁' : '锁定'}
                        onClick={(e) => { e.stopPropagation(); patchLayer(l.id, { locked: !l.locked }); }}>{l.locked ? '锁' : '开'}</button>
                      <button className="mini" title="复制 Ctrl+D" onClick={(e) => { e.stopPropagation(); duplicateLayer(l.id); }}>复</button>
                      <button className="mini danger" title="删除" onClick={(e) => { e.stopPropagation(); deleteLayer(l.id); }}>删</button>
                    </div>
                  ))}
                  {project.layers.length === 0 && <p className="hint">暂无图层，去模板或组件库添加。</p>}
                </div>
                <div className="layer-row bg-row" onClick={() => setSelectedId(null)}>
                  <span className="layer-type">bg</span>
                  <span className="layer-name-static">背景（点选编辑）{project.bg.transparent ? ' · 透明' : ''}</span>
                  <span className="swatch" style={{ background: project.bg.transparent ? 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/10px 10px' : `linear-gradient(135deg, ${project.bg.c1}, ${project.bg.c2})` }} />
                </div>
              </>
            )}
            {leftTab === 'inspiration' && (
              <InspirationPanel onApplyPalette={applyPaletteColors}
                onApplyStyle={(effectId, paletteIndex) => {
                  applyEffect(effectId, 'all');
                  if (paletteIndex !== undefined) applyPalette(paletteIndex, 'all');
                }}
                flash={flash} />
            )}
            {leftTab === 'specs' && <SpecPanel onApplyPreset={applySpecPreset} flash={flash} />}
            {leftTab === 'showcase' && <ShowcasePanel project={project} flash={flash} />}
          </div>
        </aside>

        <main className="center" ref={centerRef}>
          <div className="canvas-scroll">
            <div className={`board${project.bg.transparent && appearance !== 'dark' && appearance !== 'tinted' ? ' checker' : ''}`}
              ref={boardRef}
              style={{ width: dims.w * scale, height: dims.h * scale }}
              onPointerDown={() => setSelectedId(null)}
              onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
              <div className="board-svg" style={{ borderRadius: (project.mode === 'icon' ? project.bg.radius : 0) * scale }}
                dangerouslySetInnerHTML={{ __html: svg }} />
              {gridMode !== 'off' && (
                <div className="grid-overlay" style={{ backgroundSize: `${gridSize}px ${gridSize}px` }} />
              )}
              {showSafe && (
                <div className="safe-overlay" style={{
                  left: dims.w * safeInset * scale, top: dims.h * safeInset * scale,
                  right: dims.w * safeInset * scale, bottom: dims.h * safeInset * scale,
                }} />
              )}
              {project.layers.filter((l) => l.visible).map((l) => (
                <div key={l.id}
                  className={`hit${l.id === selectedId ? ' selected' : ''}${l.locked ? ' locked' : ''}`}
                  style={{
                    left: l.x * scale, top: l.y * scale, width: l.w * scale, height: l.h * scale,
                    transform: `rotate(${l.rotation}deg)`,
                  }}
                  onPointerDown={(e) => onLayerPointerDown(e, l, 'move')}>
                  {l.id === selectedId && !l.locked && <>
                    <span className="handle rotate" title="拖动旋转（Shift 吸附 15°）"
                      onPointerDown={(e) => onLayerPointerDown(e, l, 'rotate')} />
                    <span className="handle resize" title="拖动缩放"
                      onPointerDown={(e) => onLayerPointerDown(e, l, 'resize')} />
                  </>}
                </div>
              ))}
            </div>
          </div>
          <div className="preview-strip">
            <div className="platform-badges">
              <span className="platform-badge">{ARTBOARDS[project.mode].label}</span>
              <span className="platform-badge">{dims.w}×{dims.h}{project.bg.transparent ? ' · 透明' : ''}</span>
            </div>
            <span className="preview-label">小尺寸检查</span>
            {[180, 120, 64, 32].map((s) => (
              <figure key={s} className="preview-item">
                <span className="preview-chip light">
                  <span className="masked" style={{ width: Math.min(s, 44), height: Math.min(s, 44) }}
                    dangerouslySetInnerHTML={{ __html: svg }} />
                </span>
                <figcaption>{s}px</figcaption>
              </figure>
            ))}
            <figure className="preview-item">
              <span className="preview-chip dark">
                <span className="masked" style={{ width: 44, height: 44 }} dangerouslySetInnerHTML={{ __html: svg }} />
              </span>
              <figcaption>深色底 64</figcaption>
            </figure>
            <figure className="preview-item">
              <span className="preview-chip light">
                <span className="mask-circle" style={{ width: 44, height: 44 }} dangerouslySetInnerHTML={{ __html: svg }} />
              </span>
              <figcaption>圆形遮罩</figcaption>
            </figure>
            {tinySelected
              ? <span className="warn">选中图层小于 64px，32px 下细节可能丢失</span>
              : <span className="preview-note">{project.selectedOption ? `已选 ${project.selectedOption}` : ''}</span>}
            <div className="appearance-thumbs" title="外观变体">
              {([['default', 'Default'], ['dark', 'Dark'], ['clear', 'Clear'], ['tinted', 'Tinted']] as [Appearance, string][]).map(([id, label]) => (
                <button key={id} className={`appearance-thumb${appearance === id ? ' on' : ''}`}
                  onClick={() => setAppearance(id)} title={`${label} 外观`}>
                  <span className="masked" dangerouslySetInnerHTML={{ __html: serializeProject(transformAppearance(project, id), 96) }} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </main>

        <aside className="panel right">
          <nav className="tabs">
            {([['props', '属性'], ['system', '设计系统'], ['variants', '概念变体'], ['checks', '验收']] as [RightTab, string][]).map(([id, label]) => (
              <button key={id} className={rightTab === id ? 'tab on' : 'tab'} onClick={() => setRightTab(id)}>
                {label}{id === 'checks' && checks.some((c) => c.status === 'warn') ? ` (${checks.filter((c) => c.status === 'warn').length})` : ''}
              </button>
            ))}
          </nav>
          <div className="panel-body">
            {rightTab === 'props' && (selected ? (
              <LayerProps layer={selected}
                onPatch={(patch, coalesce) => patchLayer(selected.id, patch, coalesce)}
                onDuplicate={() => duplicateLayer(selected.id)}
                onDelete={() => deleteLayer(selected.id)} />
            ) : (
              <section>
                <h3>背景</h3>
                <p className="hint">未选中图层时编辑背景；点画布元素选中图层。Logo 模式可透明导出。</p>
                <label className="check-row">
                  <input type="checkbox" checked={!!project.bg.transparent}
                    onChange={(e) => mutate((p) => { p.bg.transparent = e.target.checked; })} />
                  透明背景（PNG/SVG 透明）
                </label>
                {!project.bg.transparent && <>
                  <div className="seg">
                    <button className={project.bg.fillType === 'solid' ? 'on' : ''} onClick={() => mutate((p) => { p.bg.fillType = 'solid'; })}>纯色</button>
                    <button className={project.bg.fillType === 'gradient' ? 'on' : ''} onClick={() => mutate((p) => { p.bg.fillType = 'gradient'; })}>渐变</button>
                  </div>
                  <ColorField label="颜色 1" value={project.bg.c1} onChange={(v) => mutate((p) => { p.bg.c1 = v; }, 'bg-c1')} />
                  {project.bg.fillType === 'gradient' && <>
                    <ColorField label="颜色 2" value={project.bg.c2} onChange={(v) => mutate((p) => { p.bg.c2 = v; }, 'bg-c2')} />
                    <SliderField label="渐变角度" value={project.bg.angle} min={0} max={360}
                      onChange={(v) => mutate((p) => { p.bg.angle = v; }, 'bg-angle')} format={(v) => `${Math.round(v)}°`} />
                  </>}
                  <SliderField label="Squircle 圆角" value={project.bg.radius} min={0} max={480}
                    onChange={(v) => mutate((p) => { p.bg.radius = v; }, 'bg-radius')} />
                  <div className="chips">{radiusTokens.map((r) => (
                    <button key={r} className={project.bg.radius === r ? 'chip on' : 'chip'}
                      onClick={() => mutate((p) => { p.bg.radius = r; })}>r{r}</button>
                  ))}</div>
                </>}
              </section>
            ))}
            {rightTab === 'system' && (
              <section>
                <h3>配色 Token</h3>
                <p className="hint">点色卡应用到{selected ? '选中图层' : '背景'}；「整图」一键换色，「背景」强制应用到背景。</p>
                <div className="palette-list">
                  {palettes.map((pal, i) => (
                    <div key={pal.name} className="palette-row">
                      <button className="palette-main" onClick={() => applyPalette(i, selected ? 'layer' : 'bg')}>
                        <span className="swatch big" style={{ background: `linear-gradient(135deg, ${pal.c1}, ${pal.c2})` }} />
                        <span className="palette-meta"><b>{pal.name}</b><small>{pal.c1} → {pal.c2}</small></span>
                      </button>
                      <button className="btn small" onClick={() => applyPalette(i, 'all')}>整图</button>
                      <button className="btn small" onClick={() => applyPalette(i, 'bg')}>背景</button>
                    </div>
                  ))}
                </div>
                <h3>渐变预设</h3>
                <div className="chips">{gradientPresets.map((g) => (
                  <button key={g.name} className="chip grad" title={`${g.c1} → ${g.c2} · ${g.angle}°`}
                    style={{ background: `linear-gradient(135deg, ${g.c1}, ${g.c2})` }}
                    onClick={() => {
                      if (selected) patchLayer(selected.id, { fillType: 'gradient', c1: g.c1, c2: g.c2, angle: g.angle });
                      else mutate((p) => { p.bg = { ...p.bg, fillType: 'gradient', c1: g.c1, c2: g.c2, angle: g.angle, transparent: false }; });
                    }}>{g.name}</button>
                ))}</div>
                <h3>效果风格</h3>
                <div className="effect-list">
                  {effectStyles.map((eff) => (
                    <div key={eff.id} className="effect-row">
                      <span className="effect-meta"><b>{eff.name}</b><small>{eff.hint}</small></span>
                      <button className="btn small" disabled={!selected} onClick={() => applyEffect(eff.id, 'layer')}>图层</button>
                      <button className="btn small" onClick={() => applyEffect(eff.id, 'all')}>整图</button>
                    </div>
                  ))}
                </div>
                <h3>圆角 Token</h3>
                <div className="chips">{radiusTokens.map((r) => (
                  <button key={r} className="chip" disabled={!selected}
                    onClick={() => selected && patchLayer(selected.id, { radius: r })}>r{r}</button>
                ))}</div>
                <h3>字体预设</h3>
                <div className="chips">{typePresets.map((t) => (
                  <button key={t.id} className="chip" disabled={!selected || selected.type !== 'text'}
                    onClick={() => selected && patchLayer(selected.id, {
                      fontFamily: t.id, fontWeight: t.weight, letterSpacing: t.spacing,
                    })}>{t.name}</button>
                ))}</div>
                <p className="hint">同心圆角 inner = outer − padding；液态玻璃 = rim light + 顶部高光 + 柔影；安全区内缩 {Math.round(safeInset * 100)}%。</p>
              </section>
            )}
            {rightTab === 'variants' && (
              <section>
                <h3>概念变体 Concept variants</h3>
                <p className="hint">从当前设计一键生成 6 个变体（配色 + 效果 + 背景），点选应用，可撤销。</p>
                <button className="btn primary wide" onClick={() => setVariants(generateVariants(projectRef.current))}>生成 6 个变体</button>
                <div className="variant-grid">
                  {variants.map((v) => (
                    <button key={v.id} className="tpl-card" title={`应用变体：${v.label}`}
                      onClick={() => { apply(cloneProject(v.project)); flash(`已应用变体「${v.label}」`); }}>
                      <span className="tpl-thumb" dangerouslySetInnerHTML={{ __html: serializeProject(v.project, 160) }} />
                      <span className="tpl-name">{v.label}</span>
                    </button>
                  ))}
                </div>
                {variants.length === 0 && <p className="hint">还没有变体，先点上面的按钮。</p>}
              </section>
            )}
            {rightTab === 'checks' && (
              <section>
                <h3>验收检查</h3>
                <p className="hint">破边 / 圆角壳 / 安全区 / 小尺寸 / 对比度 / 设计原则，真实计算图层包围盒与颜色。</p>
                {checks.map((c) => (
                  <article key={c.id} className={`check-card ${c.status}`}>
                    <b>{c.status === 'pass' ? '通过' : '警告'} · {c.name}</b>
                    <p>{c.detail}</p>
                    {c.status === 'warn' && <small>修复：{c.fix}</small>}
                  </article>
                ))}
                <h3>外观变体导出</h3>
                <p className="hint">核心形状不变，切换顶栏 Default/Dark/Clear/Tinted 后用导出菜单导出 PNG/SVG。</p>
                <div className="row-2">
                  <button className="btn" onClick={() => { setAppearance('dark'); flash('已切换 Dark 外观预览'); }}>Dark 预览</button>
                  <button className="btn" onClick={() => { setAppearance('clear'); flash('已切换 Clear 玻璃外观预览'); }}>Clear 预览</button>
                </div>
              </section>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
