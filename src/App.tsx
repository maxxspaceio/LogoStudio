import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARTBOARDS, androidBackground, androidForeground, artboardOf, buildIco, buildZip,
  cloneProject, effectStyles, generateVariants, gradientPresets, iosFullBleed, macosInset,
  makeLayer, palettes, radiusTokens, serializeProject, transformAppearance, typePresets,
  validateProject, DEFAULT_GUIDE_DISPLAY,
  type Appearance, type Guide, type Layer, type LayerType, type Project, type Variant,
} from './model.ts';
import {
  GUIDE_PRESETS, buildConstructionSheetSvg, constructionViewSvg, defaultSheet,
  guidesFromLayer, lineEndpoints, lineFromPoints, makeGuide, snapBoxToGuides,
  SHEET_H, SHEET_W,
} from './construction.ts';
import {
  buildBrandGuidelinesHtml, colorReadout, extractPalette,
  generateLogoVariants, newSwatch, parseSvgToLayers, swatchesToAse, swatchesToGpl,
  swatchesToJson, wireframeProject, wordmarkLockup,
} from './essentials.ts';
import { glyphs } from './glyphs.ts';
// 纯布局函数走 layout.ts（不引 polygon-clipping）；布尔/偏移/描边转轮廓/
// 描摹在用时 dynamic import('./geometry.ts')，文字转轮廓同理懒加载
// textOutline（opentype.js）+ 内置字体，避免进主包。
import {
  BOOLEAN_LABELS, alignLayers, distributeLayers, mirrorGeometry, multiToLayerGeometry,
  type BooleanOp, type MultiPolygon, type Pt,
} from './layout.ts';
import { anchorsToD, polygonsToD, type PathAnchor } from './model.ts';
import { elementCategories, elements, renderElement } from './elements.ts';
import { templateCategories, templates } from './templates.ts';
import { runChecks } from './checks.ts';
import {
  IOS_ICON_SIZES, MACOS_ICONSET, choicesMd, headSnippet, iosContentsJson, webManifest,
} from './exportPacks.ts';
import { buildShowcaseHtml } from './showcase.ts';
import { download, svgToPng } from './icon.ts';
import type { DesignSystemSeed } from './designSystems.ts';
import { ColorField, LayerProps, SliderField } from './panels.tsx';
import { WindowControls } from './titlebar.tsx';
// 重型左面板按需加载（连同 generator/inspiration/designSystems 等拆出主包）
const AutoPanel = lazy(() => import('./panelsLazy.tsx').then((m) => ({ default: m.AutoPanel })));
const RecipePanel = lazy(() => import('./panelsLazy.tsx').then((m) => ({ default: m.RecipePanel })));
const InspirationPanel = lazy(() => import('./panelsLazy.tsx').then((m) => ({ default: m.InspirationPanel })));
const SpecPanel = lazy(() => import('./panelsLazy.tsx').then((m) => ({ default: m.SpecPanel })));
const ShowcasePanel = lazy(() => import('./panelsLazy.tsx').then((m) => ({ default: m.ShowcasePanel })));
import {
  MODULES, defaultTabOf, isModuleId, moduleOfTab, tabsOfModule, type LeftTab, type ModuleId,
} from './modules.ts';
import './styles.css';

const LS_PROJECT = 'icon-studio-project-v2';
const LS_RECENT = 'icon-studio-recent-v2';
const BASE = 600;
const nowMs = () => Date.now(); // 事件处理中取时（非渲染）

/** 几何错误均为中文消息（geometry 的 OutlineError 或 layout 的 Error），原样提示；其余用兜底文案。 */
const outlineErrMsg = (err: unknown, fallback: string) =>
  err instanceof Error && /[一-鿿]/.test(err.message) ? err.message : fallback;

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
  { type: 'polygon', label: '多边形' }, { type: 'star', label: '星形' },
  { type: 'arc', label: '圆弧' }, { type: 'line', label: '直线' },
];

type RightTab = 'props' | 'system' | 'variants' | 'checks';
const LAYER_TYPE_LABEL: Record<string, string> = {
  rect: '矩形', circle: '圆形', blob: '团块', spark: '星芒', ring: '圆环', pill: '胶囊',
  triangle: '三角', heart: '爱心', leaf: '叶子', wave: '波浪', glyph: '图标', text: '文字',
  mascot: '吉祥物', svg: 'SVG', element: '元素', path: '路径', polygon: '多边形',
  star: '星形', arc: '圆弧', line: '直线', image: '图片',
};

export default function App() {
  const [project, setProject] = useState<Project>(initialProject);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedId = selectedIds[selectedIds.length - 1] ?? null;
  const setSelectedId = (id: string | null) => setSelectedIds(id ? [id] : []);
  const [tool, setTool] = useState<'select' | 'pen' | 'hand' | 'eyedropper' | 'shape' | 'text'>('select');
  const [shapeType, setShapeType] = useState<LayerType>('rect');
  const [shapeFlyout, setShapeFlyout] = useState(false);
  const [shapeDraft, setShapeDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const shapeDragRef = useRef<null | { x0: number; y0: number }>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panRef = useRef<null | { sx: number; sy: number; px: number; py: number }>(null);
  const [penDraft, setPenDraft] = useState<{ x: number; y: number; hIn: [number, number] | null; hOut: [number, number] | null }[]>([]);
  const [selectedAnchor, setSelectedAnchor] = useState<number | null>(null);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [offsetVal, setOffsetVal] = useState(24);
  const [builder, setBuilder] = useState<null | {
    regions: { id: string; mp: MultiPolygon; area: number; layerIds: string[]; bbox: { x: number; y: number; w: number; h: number } }[];
    picked: string[]; sourceIds: string[];
  }>(null);
  const [deconstruct, setDeconstruct] = useState(false);
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [sheetPreview, setSheetPreview] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [snapGrid, setSnapGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(true);
  const [boardOffset, setBoardOffset] = useState({ x: 0, y: 0, wellW: 0, wellH: 0 });
  const [symmetry, setSymmetry] = useState<'off' | 'vertical' | 'horizontal'>('off');
  const [smartLines, setSmartLines] = useState<{ x?: number; y?: number }>({});
  const [helpOpen, setHelpOpen] = useState(false);
  const [guidelinesPreview, setGuidelinesPreview] = useState(false);
  const [snapshots, setSnapshots] = useState<{ id: string; name: string; at: number; project: Project }[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('logostudio-snapshots') ?? '[]') as unknown;
      if (!Array.isArray(raw)) return [];
      return raw.flatMap((x) => {
        if (!x || typeof x !== 'object') return [];
        const snap = x as { id?: unknown; name?: unknown; at?: unknown; project?: unknown };
        const project = validateProject(snap.project);
        return project ? [{ id: String(snap.id ?? `snap-${Math.random()}`), name: String(snap.name ?? '快照'), at: Number(snap.at) || 0, project }] : [];
      });
    } catch { return []; }
  });
  const styleClipboardRef = useRef<Partial<Layer> | null>(null);
  const lastTransformRef = useRef<{ dx: number; dy: number; drot: number }>({ dx: 36, dy: 36, drot: 0 });
  const [radiusVal, setRadiusVal] = useState(96);
  const [traceImg, setTraceImg] = useState<{ url: string; w: number; h: number; lum: Uint8ClampedArray; name: string } | null>(null);
  const [traceThreshold, setTraceThreshold] = useState(160);
  const [traceInvert, setTraceInvert] = useState(false);
  const [traceSimplify, setTraceSimplify] = useState(2);
  const [traceSmooth, setTraceSmooth] = useState(true);
  const [traceColor, setTraceColor] = useState('#23201B');
  const [leftTab, setLeftTab] = useState<LeftTab>(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get('tab');
    const all = MODULES.flatMap((m) => m.tabs.map((x) => x.id));
    if (t && all.includes(t as LeftTab)) return t as LeftTab;
    const mod = q.get('module');
    return isModuleId(mod) ? defaultTabOf(mod) : 'layers';
  });
  const [moduleId, setModuleId] = useState<ModuleId>(() => {
    const q = new URLSearchParams(window.location.search);
    const mod = q.get('module');
    if (isModuleId(mod)) return mod;
    const t = q.get('tab');
    return t ? moduleOfTab(t as LeftTab) : 'manual';
  });
  const [recipeHint, setRecipeHint] = useState('');
  const [recipeOpenId, setRecipeOpenId] = useState<string | undefined>(undefined);
  /** 切模块只换左面板；工程/画布/候选/选中状态全部保留。 */
  const lastTabRef = useRef<Partial<Record<ModuleId, LeftTab>>>({});
  const [visitedTabs, setVisitedTabs] = useState<LeftTab[]>(() => [leftTab]);
  const goTab = (t: LeftTab) => {
    setLeftTab(t);
    lastTabRef.current[moduleOfTab(t)] = t;
    setVisitedTabs((v) => (v.includes(t) ? v : [...v, t]));
  };
  useEffect(() => { lastTabRef.current[moduleOfTab(leftTab)] = leftTab; }, [leftTab]);
  const visitedTabsAll: LeftTab[] = visitedTabs.includes(leftTab) ? visitedTabs : [...visitedTabs, leftTab];
  const switchModule = (m: ModuleId) => {
    setModuleId(m);
    goTab(lastTabRef.current[m] ?? defaultTabOf(m));
  };
  const goManual = () => { setModuleId('manual'); goTab('layers'); };
  const [rightTab, setRightTab] = useState<RightTab>('props');
  // 简洁/专业双模式（v0.7.0 渐进披露）：默认简洁，偏好持久化；?mode=pro|simple 覆盖（截图/回归）
  const [uiMode, setUiMode] = useState<'simple' | 'pro'>(() => {
    const q = new URLSearchParams(window.location.search).get('mode');
    if (q === 'pro' || q === 'simple') return q;
    try { return localStorage.getItem('logostudio-ui-mode') === 'pro' ? 'pro' : 'simple'; } catch { return 'simple'; }
  });
  const simple = uiMode === 'simple';
  const switchUiMode = (m: 'simple' | 'pro') => {
    setUiMode(m);
    try { localStorage.setItem('logostudio-ui-mode', m); } catch { /* ignore */ }
    if (m === 'simple') {
      if (tool === 'pen') setTool('select');
      if (rightTab === 'system' || rightTab === 'variants' || rightTab === 'checks') setRightTab('props');
      if (moduleId === 'ai' && leftTab === 'recipes') goTab('auto');
    }
    flash(m === 'simple' ? '简洁模式：只显示核心功能，专业功能在「专业」模式' : '专业模式：全部功能已展开');
  };
  const [guideDismissed, setGuideDismissed] = useState(() => {
    try { return localStorage.getItem('logostudio-guide-dismissed') === '1'; } catch { return false; }
  });
  const [zoom, setZoom] = useState(0.92);
  const viewRef = useRef({ zoom: 0.92, pan: { x: 0, y: 0 }, scale: 1, dims: { w: 1024, h: 1024 } });
  const wheelAnchorRef = useRef<null | { clientX: number; clientY: number; ptX: number; ptY: number; nextScale: number }>(null);
  const [gridMode, setGridMode] = useState<'off' | 'fine' | '8x8'>('off');
  const [gridStep, setGridStep] = useState(64);
  const [safeInset, setSafeInset] = useState(0.1);
  const [showSafe, setShowSafe] = useState(true);
  const [tplCat, setTplCat] = useState('全部');
  const [tplQuery, setTplQuery] = useState('');
  const [tplDetailId, setTplDetailId] = useState<string | null>(null);
  const [glyphQuery, setGlyphQuery] = useState('');
  const [elementQuery, setElementQuery] = useState('');
  const [elementCat, setElementCat] = useState('全部');
  const [layerQuery, setLayerQuery] = useState('');
  const [swapMode, setSwapMode] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [drawOpen, setDrawOpen] = useState<boolean | null>(null);
  const saveRef = useRef<(() => void) | null>(null);
  const layerClipboardRef = useRef<Layer[]>([]);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const manualZoomRef = useRef(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [appearance, setAppearance] = useState<Appearance>('default');
  const [msg, setMsg] = useState('');
  const [recent, setRecent] = useState<Project[]>(() => {
    try { return (JSON.parse(localStorage.getItem(LS_RECENT) ?? '[]') as unknown[])
      .map(validateProject).filter(Boolean) as Project[]; } catch { return []; }
  });
  const [hist, setHist] = useState({ past: 0, future: 0 });
  /** 自上次载入/保存以来是否有未保存修改（覆盖式载入前确认用）。 */
  const dirtyRef = useRef(false);
  const [dirtyTick, setDirtyTick] = useState(false);
  /** pointermove rAF 合并：只存最新事件，每帧处理一次，pointerup 时 flush。 */
  const pendingMoveRef = useRef<{ clientX: number; clientY: number; shiftKey: boolean } | null>(null);
  const moveRafRef = useRef<number | null>(null);
  const marqueeRectRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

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
    group?: { id: string; x: number; y: number }[];
  }>(null);
  const penDragRef = useRef(false);
  const marqueeRef = useRef<null | { x0: number; y0: number; shift: boolean; moved: boolean }>(null);
  const anchorDragRef = useRef<null | {
    kind: 'anchor' | 'hIn' | 'hOut'; index: number; snapshot: Project;
  }>(null);
  const guideDragRef = useRef<null | {
    id: string; mode: 'move' | 'resize'; startPt: Pt; snapshot: Project; orig: Guide[];
  }>(null);

  const selected = project.layers.find((l) => l.id === selectedId) ?? null;
  const dims = artboardOf(project);
  const scale = (BASE * zoom * (dims.w > dims.h ? 1.35 : 1)) / Math.max(dims.w, dims.h);
  const displayProject = useMemo(() => transformAppearance(project, appearance), [project, appearance]);
  const svg = useMemo(() => serializeProject(displayProject), [displayProject]);
  const guides = project.guides ?? [];
  const guideDisplay = project.guideDisplay ?? DEFAULT_GUIDE_DISPLAY;
  const guidesShown = deconstruct || guideDisplay.visible; // 解构视图强制显示构造层
  const sheet = project.construction ?? defaultSheet(project);
  const canvasSvg = useMemo(
    () => (wireframe ? serializeProject(wireframeProject(project))
      : deconstruct ? constructionViewSvg(project, []) : svg),
    [wireframe, deconstruct, project, svg],
  );
  // 图纸 SVG 只在预览打开时构建；导出时按需现算（currentSheetSvg），
  // 避免每次工程变化都白算一遍整张图纸。
  const sheetSvg = useMemo(
    () => (sheetPreview ? buildConstructionSheetSvg(project, guides, sheet) : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sheetPreview, project],
  );
  const checks = useMemo(() => runChecks(project), [project]);

  const apply = (next: Project, opts: { history?: boolean; coalesce?: string } = {}) => {
    const { history = true, coalesce } = opts;
    if (history) {
      dirtyRef.current = true;
      const now = nowMs();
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

  const saveWarnedRef = useRef(false);
  useEffect(() => { setDirtyTick(dirtyRef.current); }, [project]);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(LS_PROJECT, JSON.stringify(project));
        saveWarnedRef.current = false;
      } catch {
        if (!saveWarnedRef.current) {
          saveWarnedRef.current = true;
          setMsg('自动保存失败：本地存储已满（大图图层占空间），请导出工程 JSON 备份');
          setTimeout(() => setMsg(''), 6000);
        }
      }
    }, 400);
    return () => clearTimeout(t);
  }, [project]);

  const flash = (s: string) => { setMsg(s); window.clearTimeout(toastTimerRef.current); toastTimerRef.current = window.setTimeout(() => setMsg(''), 3200); };

  const pushRecent = (p: Project) => {
    setRecent((list) => {
      const next = [cloneProject(p), ...list.filter((x) => x.name !== p.name)].slice(0, 6);
      try { localStorage.setItem(LS_RECENT, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  /** 覆盖当前画布前确认：有未保存修改才问，pristine/首次载入不打扰。取消 = 不做任何事，返回 false。 */
  const confirmOverwrite = (action: string) => {
    if (!dirtyRef.current) return true;
    return window.confirm(
      `当前工程有未保存的修改。\n${action}将替换当前画布内容（自动保存也会随之覆盖），确定继续吗？\n载入后仍可 Ctrl+Z 撤销回来。`);
  };

  const loadProject = (p: Project, optionId?: string): boolean => {
    if (!confirmOverwrite(optionId ? `载入候选 ${optionId} ` : `载入「${p.name}」`)) return false;
    const next = cloneProject(p);
    if (optionId) next.selectedOption = optionId;
    apply(next);
    dirtyRef.current = false;
    setSelectedId(null);
    pushRecent(next);
    goManual();
    flash(optionId ? `已载入 ${optionId}，可继续二次设计` : `已载入「${next.name}」`);
    return true;
  };

  const addLayer = (layer: Layer, opts?: { keepPosition?: boolean }) => {
    // 换符号：选中 glyph/element 且开启替换时，保留变换与填充
    if (swapMode && selected && (selected.type === 'glyph' || selected.type === 'element') &&
        (layer.type === 'glyph' || layer.type === 'element')) {
      patchLayer(selected.id, {
        type: layer.type, glyphId: layer.glyphId, elementId: layer.elementId, name: layer.name,
      });
      flash(`已替换符号为「${layer.name}」（保留位置与颜色）`);
      return;
    }
    if (!opts?.keepPosition) {
      const dimsAdd = artboardOf(projectRef.current);
      layer.x = Math.round((dimsAdd.w - layer.w) / 2);
      layer.y = Math.round((dimsAdd.h - layer.h) / 2);
    }
    const layers = [layer];
    if (symmetry !== 'off') {
      const dimsNow = artboardOf(projectRef.current);
      const mirror = { ...JSON.parse(JSON.stringify(layer)) as Layer, id: makeLayer(layer.type).id, name: `${layer.name} 对称` };
      if (symmetry === 'vertical') { mirror.x = dimsNow.w - layer.x - layer.w; mirror.flipX = !layer.flipX; }
      else { mirror.y = dimsNow.h - layer.y - layer.h; mirror.flipY = !layer.flipY; }
      layers.push(mirror);
    }
    mutate((p) => { p.layers.push(...layers); });
    setSelectedIds(layers.map((l) => l.id));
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
  const duplicateSelected = () => {
    const srcs = projectRef.current.layers.filter((l) => selectedIds.includes(l.id));
    if (!srcs.length) return;
    const copies = srcs.map((src) => ({
      ...JSON.parse(JSON.stringify(src)) as Layer,
      id: makeLayer(src.type).id, name: `${src.name} 副本`, x: src.x + 36, y: src.y + 36, locked: false,
    }));
    mutate((p) => { p.layers.push(...copies); });
    setSelectedIds(copies.map((c) => c.id));
  };
  const deleteSelected = () => {
    if (!selectedIds.length) return;
    mutate((p) => { p.layers = p.layers.filter((l) => !selectedIds.includes(l.id)); });
    setSelectedIds([]);
  };
  const moveLayerOrder = (id: string, dir: 1 | -1) => mutate((p) => {
    const i = p.layers.findIndex((l) => l.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= p.layers.length) return;
    [p.layers[i], p.layers[j]] = [p.layers[j], p.layers[i]];
  });

  const boardPoint = (clientX: number, clientY: number): Pt => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [(clientX - rect.left) / scale, (clientY - rect.top) / scale];
  };

  const finishPen = (closed: boolean) => {
    const draft = penDraft;
    if (draft.length < 2) { setPenDraft([]); flash('钢笔至少落 2 个锚点才能完成路径，已取消'); return; }
    const xs = draft.map((a) => a.x), ys = draft.map((a) => a.y);
    const pad = 24;
    const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
    const w = Math.max(48, Math.max(...xs) - Math.min(...xs) + pad * 2);
    const h = Math.max(48, Math.max(...ys) - Math.min(...ys) + pad * 2);
    const anchors: PathAnchor[] = draft.map((a) => ({
      x: ((a.x - x) / w) * 100, y: ((a.y - y) / h) * 100,
      hIn: a.hIn ? [(a.hIn[0] / w) * 100, (a.hIn[1] / h) * 100] : null,
      hOut: a.hOut ? [(a.hOut[0] / w) * 100, (a.hOut[1] / h) * 100] : null,
    }));
    const layer = makeLayer('path', {
      name: closed ? '钢笔闭合路径' : '钢笔路径',
      x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h),
      pathAnchors: anchors, pathClosed: closed,
      fillNone: !closed, fillType: 'gradient', c1: '#7DD3FC', c2: '#2563EB',
      strokeColor: '#23201B', strokeWidth: closed ? 0 : 14,
    });
    setPenDraft([]);
    setTool('select');
    const penLayers = [layer];
    if (symmetry !== 'off') {
      const dimsNow = artboardOf(projectRef.current);
      const mirror = { ...JSON.parse(JSON.stringify(layer)) as Layer, id: makeLayer('path').id, name: `${layer.name} 对称` };
      if (symmetry === 'vertical') { mirror.x = dimsNow.w - layer.x - layer.w; mirror.flipX = true; }
      else { mirror.y = dimsNow.h - layer.y - layer.h; mirror.flipY = true; }
      penLayers.push(mirror);
    }
    mutate((p) => { p.layers.push(...penLayers); });
    setSelectedIds(penLayers.map((l) => l.id));
    setSelectedAnchor(null);
    flash(closed ? '闭合路径已创建，可拖锚点/手柄继续编辑' : '开放路径已创建（描边）');
  };


  const onLayerPointerDown = (e: React.PointerEvent, layer: Layer, mode: 'move' | 'resize' | 'rotate') => {
    if (tool === 'pen' || tool === 'shape' || tool === 'text') return;
    e.stopPropagation();
    if (layer.locked) { flash('图层已锁定（图层列表点「锁」解锁）'); return; }
    if (e.shiftKey && mode === 'move') {
      setSelectedIds((ids) => (ids.includes(layer.id) ? ids.filter((i) => i !== layer.id) : [...ids, layer.id]));
      return;
    }
    const groupIds = layer.groupId
      ? projectRef.current.layers.filter((l) => l.groupId === layer.groupId).map((l) => l.id)
      : [layer.id];
    const ids = selectedIds.includes(layer.id) ? selectedIds : groupIds;
    if (!selectedIds.includes(layer.id)) setSelectedIds(groupIds);
    setSelectedAnchor(null);
    const rect = boardRef.current?.getBoundingClientRect();
    const centerClient = rect
      ? { x: rect.left + (layer.x + layer.w / 2) * scale, y: rect.top + (layer.y + layer.h / 2) * scale }
      : { x: e.clientX, y: e.clientY };
    dragRef.current = {
      mode, id: layer.id, startX: e.clientX, startY: e.clientY,
      layer: { ...layer }, snapshot: cloneProject(projectRef.current), centerClient,
      startAngle: Math.atan2(e.clientY - centerClient.y, e.clientX - centerClient.x) * 180 / Math.PI,
      group: projectRef.current.layers
        .filter((l) => ids.includes(l.id) && !l.locked)
        .map((l) => ({ id: l.id, x: l.x, y: l.y })),
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onBoardPointerDown = (e: React.PointerEvent) => {
    if (tool === 'eyedropper') { void pickColorAt(boardPoint(e.clientX, e.clientY)); return; }
    if (tool === 'hand') {
      panRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    const pt = boardPoint(e.clientX, e.clientY);
    if (tool === 'pen') {
      if (penDraft.length >= 2 && Math.hypot(pt[0] - penDraft[0].x, pt[1] - penDraft[0].y) < 14 / scale) {
        finishPen(true);
        return;
      }
      setPenDraft((d) => [...d, { x: pt[0], y: pt[1], hIn: null, hOut: null }]);
      penDragRef.current = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    if (tool === 'text') {
      const w = Math.min(520, dims.w * 0.7), h = 220;
      const layer = makeLayer('text', {
        name: '文字', text: '文字',
        x: Math.round(Math.max(0, Math.min(pt[0], dims.w - w))),
        y: Math.round(Math.max(0, Math.min(pt[1], dims.h - h))),
        w: Math.round(w), h, fillType: 'solid', c1: '#23201B',
      });
      addLayer(layer, { keepPosition: true });
      setTool('select');
      flash('文字图层已创建，在右侧检查器编辑内容');
      setTimeout(() => {
        const el = document.getElementById('text-content-input') as HTMLTextAreaElement | null;
        el?.focus(); el?.select();
      }, 80);
      return;
    }
    if (tool === 'shape') {
      shapeDragRef.current = { x0: pt[0], y0: pt[1] };
      setShapeDraft({ x: pt[0], y: pt[1], w: 0, h: 0 });
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    marqueeRef.current = { x0: pt[0], y0: pt[1], shift: e.shiftKey, moved: false };
    marqueeRectRef.current = { x0: pt[0], y0: pt[1], x1: pt[0], y1: pt[1] };
    setMarquee(marqueeRectRef.current);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  /** 实际拖动处理（rAF 合并后调用）；参数为最新指针位置。 */
  const handlePointerMove = (clientX: number, clientY: number, shiftKey: boolean) => {
    if (panRef.current) {
      setPan({ x: panRef.current.px + clientX - panRef.current.sx, y: panRef.current.py + clientY - panRef.current.sy });
      return;
    }
    if (shapeDragRef.current) {
      const pt = boardPoint(clientX, clientY);
      const { x0, y0 } = shapeDragRef.current;
      setShapeDraft({
        x: Math.min(x0, pt[0]), y: Math.min(y0, pt[1]),
        w: Math.abs(pt[0] - x0), h: Math.abs(pt[1] - y0),
      });
      return;
    }
    if (tool === 'pen' && penDragRef.current) {
      const pt = boardPoint(clientX, clientY);
      setPenDraft((d) => {
        if (!d.length) return d;
        const last = d[d.length - 1];
        const vx = pt[0] - last.x, vy = pt[1] - last.y;
        if (Math.hypot(vx, vy) < 3) return d;
        return [...d.slice(0, -1), { ...last, hOut: [vx, vy] as [number, number], hIn: [-vx, -vy] as [number, number] }];
      });
      return;
    }
    if (anchorDragRef.current) {
      const layer = projectRef.current.layers.find((l) => l.id === selectedId);
      if (layer?.pathAnchors) {
        const pt = boardPoint(clientX, clientY);
        const local = boardToLocalNorm(layer, pt);
        const { kind, index } = anchorDragRef.current;
        const anchors = layer.pathAnchors.map((a, i) => {
          if (i !== index) return a;
          if (kind === 'anchor') return { ...a, x: local[0], y: local[1] };
          const handle: [number, number] = [local[0] - a.x, local[1] - a.y];
          if (kind === 'hOut') {
            return { ...a, hOut: handle, hIn: a.hIn ? [-handle[0], -handle[1]] as [number, number] : a.hIn };
          }
          return { ...a, hIn: handle, hOut: a.hOut ? [-handle[0], -handle[1]] as [number, number] : a.hOut };
        });
        const next = cloneProject(projectRef.current);
        const target = next.layers.find((l) => l.id === layer.id);
        if (target) { target.pathAnchors = anchors; target.pathPolygons = undefined; }
        apply(next, { history: false });
      }
      return;
    }
    if (guideDragRef.current) {
      const gd = guideDragRef.current;
      const pt = boardPoint(clientX, clientY);
      const dx = pt[0] - gd.startPt[0], dy = pt[1] - gd.startPt[1];
      const orig = gd.orig.find((g) => g.id === gd.id);
      const next = cloneProject(projectRef.current);
      next.guides = (next.guides ?? []).map((g) => {
        const o = gd.orig.find((x) => x.id === g.id) ?? g;
        const inGroup = orig?.groupId ? o.groupId === orig.groupId : g.id === gd.id;
        if (gd.mode === 'resize') {
          if (g.id !== gd.id) return g;
          if (o.kind === 'circle') return { ...g, r: Math.max(8, Math.round(Math.hypot(pt[0] - (o.cx ?? 0), pt[1] - (o.cy ?? 0)))) };
          if (o.kind === 'frame') return { ...g, w: Math.max(24, Math.round(pt[0] - (o.x ?? 0))), h: Math.max(24, Math.round(pt[1] - (o.y ?? 0))) };
          return g;
        }
        if (!inGroup) return g;
        if (o.kind === 'circle') return { ...g, cx: Math.round((o.cx ?? 0) + dx), cy: Math.round((o.cy ?? 0) + dy) };
        if (o.kind === 'frame') return { ...g, x: Math.round((o.x ?? 0) + dx), y: Math.round((o.y ?? 0) + dy) };
        const rad = ((o.angle ?? 0) * Math.PI) / 180;
        if (shiftKey && g.id === gd.id && !orig?.groupId) {
          // Shift+拖构造线：绕抓取点在原线上的垂足旋转，方向角吸附 15°
          const nx = -Math.sin(rad), ny = Math.cos(rad);
          const footDist = (o.offset ?? 0) - (nx * gd.startPt[0] + ny * gd.startPt[1]);
          const fx = gd.startPt[0] + nx * footDist, fy = gd.startPt[1] + ny * footDist;
          let deg = Math.atan2(pt[1] - fy, pt[0] - fx) * 180 / Math.PI;
          deg = ((deg % 180) + 180) % 180;
          deg = Math.round(deg / 15) * 15 % 180;
          const rad2 = deg * Math.PI / 180;
          return { ...g, angle: deg, offset: Math.round((-Math.sin(rad2) * fx + Math.cos(rad2) * fy) * 10) / 10 };
        }
        return { ...g, offset: Math.round(((o.offset ?? 0) - Math.sin(rad) * dx + Math.cos(rad) * dy) * 10) / 10 };
      });
      apply(next, { history: false });
      return;
    }
    if (marqueeRef.current) {
      const pt = boardPoint(clientX, clientY);
      if (Math.hypot(pt[0] - marqueeRef.current.x0, pt[1] - marqueeRef.current.y0) > 4) {
        marqueeRef.current.moved = true;
      }
      marqueeRectRef.current = { x0: marqueeRef.current.x0, y0: marqueeRef.current.y0, x1: pt[0], y1: pt[1] };
      setMarquee(marqueeRectRef.current);
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    const dx = (clientX - d.startX) / scale;
    const dy = (clientY - d.startY) / scale;
    const next = cloneProject(projectRef.current);
    const l = next.layers.find((x) => x.id === d.id);
    if (!l) return;
    if (d.mode === 'move') {
      for (const g of d.group ?? [{ id: d.id, x: d.layer.x, y: d.layer.y }]) {
        const t = next.layers.find((x) => x.id === g.id);
        if (t) { t.x = Math.round(g.x + dx); t.y = Math.round(g.y + dy); }
      }
      // 吸附到构造辅助层（圆心/切线/构造线/框边），辅助层隐藏时不吸附
      const gd = next.guideDisplay ?? DEFAULT_GUIDE_DISPLAY;
      if ((deconstruct || gd.visible) && next.guides?.length) {
        const moved = next.layers.filter((l) => (d.group ?? []).some((g) => g.id === l.id));
        if (moved.length) {
          const bx = Math.min(...moved.map((l) => l.x)), by = Math.min(...moved.map((l) => l.y));
          const bw = Math.max(...moved.map((l) => l.x + l.w)) - bx;
          const bh = Math.max(...moved.map((l) => l.y + l.h)) - by;
          const snapped = snapBoxToGuides({ x: bx, y: by, w: bw, h: bh }, next.guides, 10 / scale + 4);
          for (const t of moved) { t.x += snapped.x - bx; t.y += snapped.y - by; }
        }
      }
      // 智能参考线：吸附到其他图层中心/边缘 + 吸附网格
      {
        const moved = next.layers.filter((l) => (d.group ?? []).some((g) => g.id === l.id));
        if (moved.length) {
          let bx = Math.min(...moved.map((l) => l.x)), by = Math.min(...moved.map((l) => l.y));
          const bw = Math.max(...moved.map((l) => l.x + l.w)) - bx;
          const bh = Math.max(...moved.map((l) => l.y + l.h)) - by;
          const threshold = 8 / scale + 3;
          const lines: { x?: number; y?: number } = {};
          const others = next.layers.filter((l) => l.visible && !moved.some((m) => m.id === l.id));
          const xTargets = others.flatMap((l) => [l.x, l.x + l.w / 2, l.x + l.w]);
          const yTargets = others.flatMap((l) => [l.y, l.y + l.h / 2, l.y + l.h]);
          if (snapGrid) {
            const gx = Math.round(bx / gridStep) * gridStep;
            if (Math.abs(gx - bx) < threshold + gridStep / 3) { for (const t of moved) t.x += gx - bx; bx = gx; lines.x = gx; }
            const gy = Math.round(by / gridStep) * gridStep;
            if (Math.abs(gy - by) < threshold + gridStep / 3) { for (const t of moved) t.y += gy - by; by = gy; lines.y = gy; }
          }
          for (const target of xTargets) for (const edge of [0, bw / 2, bw]) {
            if (Math.abs(bx + edge - target) < threshold) {
              for (const t of moved) t.x += target - edge - bx;
              bx = target - edge; lines.x = target;
            }
          }
          for (const target of yTargets) for (const edge of [0, bh / 2, bh]) {
            if (Math.abs(by + edge - target) < threshold) {
              for (const t of moved) t.y += target - edge - by;
              by = target - edge; lines.y = target;
            }
          }
          setSmartLines(lines);
          lastTransformRef.current = { dx: Math.round(bx - Math.min(...(d.group ?? []).map((g) => g.x))), dy: Math.round(by - Math.min(...(d.group ?? []).map((g) => g.y))), drot: 0 };
        }
      }
    }
    if (d.mode === 'resize') {
      let w = Math.max(24, Math.round(d.layer.w + dx));
      let h = Math.max(24, Math.round(d.layer.h + dy));
      if (shiftKey && d.layer.w > 0 && d.layer.h > 0) {
        // Shift 锁定宽高比：以拖动幅度较大的一边为准
        const ratio = d.layer.w / d.layer.h;
        if (Math.abs(dx) >= Math.abs(dy)) h = Math.max(24, Math.round(w / ratio));
        else w = Math.max(24, Math.round(h * ratio));
      }
      l.w = w; l.h = h;
    }
    if (d.mode === 'rotate') {
      const ang = Math.atan2(clientY - d.centerClient.y, clientX - d.centerClient.x) * 180 / Math.PI;
      let rot = d.layer.rotation + (ang - d.startAngle);
      if (shiftKey) rot = Math.round(rot / 15) * 15;
      l.rotation = Math.round(rot * 10) / 10;
    }
    apply(next, { history: false });
  };
  /** pointermove 入口：只记录最新位置，rAF 每帧处理一次（不丢最终位置）。 */
  const onPointerMove = (e: React.PointerEvent) => {
    pendingMoveRef.current = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey };
    if (moveRafRef.current !== null) return;
    moveRafRef.current = requestAnimationFrame(() => {
      moveRafRef.current = null;
      const p = pendingMoveRef.current;
      pendingMoveRef.current = null;
      if (p) handlePointerMove(p.clientX, p.clientY, p.shiftKey);
    });
  };
  /** pointerup 前同步处理最后一帧位置，避免松手位置差一帧。 */
  const flushPointerMove = () => {
    if (moveRafRef.current !== null) { cancelAnimationFrame(moveRafRef.current); moveRafRef.current = null; }
    const p = pendingMoveRef.current;
    pendingMoveRef.current = null;
    if (p) handlePointerMove(p.clientX, p.clientY, p.shiftKey);
  };

  const onPointerUp = () => {
    flushPointerMove();
    if (guideDragRef.current) {
      dirtyRef.current = true;
      pastRef.current.push(guideDragRef.current.snapshot);
      futureRef.current = [];
      setHist({ past: pastRef.current.length, future: futureRef.current.length });
      guideDragRef.current = null;
      return;
    }
    if (panRef.current) { panRef.current = null; return; }
    if (shapeDragRef.current) {
      const { x0, y0 } = shapeDragRef.current;
      shapeDragRef.current = null;
      const d = shapeDraft;
      setShapeDraft(null);
      const label = SHAPES.find((x) => x.type === shapeType)?.label ?? '形状';
      const w = d && d.w >= 16 ? Math.round(d.w) : 280;
      const h = d && d.h >= 16 ? Math.round(d.h) : 280;
      const x = d && d.w >= 16 ? Math.round(d.x) : Math.round(x0 - w / 2);
      const y = d && d.h >= 16 ? Math.round(d.y) : Math.round(y0 - h / 2);
      addLayer(makeLayer(shapeType, { name: label, x, y, w, h }), { keepPosition: true });
      setTool('select');
      flash(`${label}已创建`);
      return;
    }
    if (penDragRef.current) { penDragRef.current = false; return; }
    if (anchorDragRef.current) {
      dirtyRef.current = true;
      pastRef.current.push(anchorDragRef.current.snapshot);
      futureRef.current = [];
      setHist({ past: pastRef.current.length, future: futureRef.current.length });
      anchorDragRef.current = null;
      return;
    }
    if (marqueeRef.current) {
      const mq = marqueeRef.current;
      marqueeRef.current = null;
      const rect = marqueeRectRef.current;
      marqueeRectRef.current = null;
      setMarquee(null);
      if (!mq.moved || !rect) {
        if (!mq.shift) { setSelectedIds([]); setSelectedAnchor(null); }
        return;
      }
      const [x0, x1] = [Math.min(rect.x0, rect.x1), Math.max(rect.x0, rect.x1)];
      const [y0, y1] = [Math.min(rect.y0, rect.y1), Math.max(rect.y0, rect.y1)];
      const hits = projectRef.current.layers
        .filter((l) => l.visible && l.x < x1 && l.x + l.w > x0 && l.y < y1 && l.y + l.h > y0)
        .map((l) => l.id);
      setSelectedIds((ids) => (mq.shift ? [...new Set([...ids, ...hits])] : hits));
      flash(`框选 ${hits.length} 个图层`);
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    dirtyRef.current = true;
    setSmartLines({});
    pastRef.current.push(d.snapshot);
    futureRef.current = [];
    setHist({ past: pastRef.current.length, future: futureRef.current.length });
  };

  /** 画板坐标 -> 图层归一化局部坐标（逆旋转/flip）。 */
  const boardToLocalNorm = (layer: Layer, pt: Pt): Pt => {
    const cx = layer.x + layer.w / 2, cy = layer.y + layer.h / 2;
    let dx = pt[0] - cx, dy = pt[1] - cy;
    const rad = (-layer.rotation * Math.PI) / 180;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
    dx = layer.flipX ? -rx : rx; dy = layer.flipY ? -ry : ry;
    return [((dx + layer.w / 2) / layer.w) * 100, ((dy + layer.h / 2) / layer.h) * 100];
  };
  const localNormToBoard = (layer: Layer, nx: number, ny: number): Pt => {
    const cx = layer.x + layer.w / 2, cy = layer.y + layer.h / 2;
    let dx = (nx / 100) * layer.w - layer.w / 2;
    let dy = (ny / 100) * layer.h - layer.h / 2;
    if (layer.flipX) dx = -dx;
    if (layer.flipY) dy = -dy;
    const rad = (layer.rotation * Math.PI) / 180;
    return [cx + dx * Math.cos(rad) - dy * Math.sin(rad), cy + dx * Math.sin(rad) + dy * Math.cos(rad)];
  };


  const toggleAnchorSmooth = (layer: Layer, index: number) => {
    if (!layer.pathAnchors) return;
    const anchors = layer.pathAnchors.map((a, i) => {
      if (i !== index) return a;
      if (a.hIn || a.hOut) return { ...a, hIn: null, hOut: null };
      const prev = layer.pathAnchors![(i - 1 + layer.pathAnchors!.length) % layer.pathAnchors!.length];
      const next = layer.pathAnchors![(i + 1) % layer.pathAnchors!.length];
      const vx = (next.x - prev.x) / 6, vy = (next.y - prev.y) / 6;
      return { ...a, hOut: [vx, vy] as [number, number], hIn: [-vx, -vy] as [number, number] };
    });
    patchLayer(layer.id, { pathAnchors: anchors, pathPolygons: undefined });
    setSelectedAnchor(index);
    flash('锚点已切换平滑/尖角（Alt+点击）');
  };
  const insertAnchorAt = (layer: Layer, boardPt: Pt) => {
    if (!layer.pathAnchors?.length) return;
    const local = boardToLocalNorm(layer, boardPt);
    const anchors = layer.pathAnchors;
    const count = layer.pathClosed ? anchors.length : anchors.length - 1;
    let bestSeg = 0, bestD = Infinity;
    for (let i = 0; i < count; i++) {
      const a = anchors[i], b = anchors[(i + 1) % anchors.length];
      for (let t = 0; t <= 20; t++) {
        const u = t / 20;
        // 三次贝塞尔采样找最近段
        const c1: Pt = a.hOut ? [a.x + a.hOut[0], a.y + a.hOut[1]] : [a.x, a.y];
        const c2: Pt = b.hIn ? [b.x + b.hIn[0], b.y + b.hIn[1]] : [b.x, b.y];
        const mt = 1 - u;
        const px = mt ** 3 * a.x + 3 * mt * mt * u * c1[0] + 3 * mt * u * u * c2[0] + u ** 3 * b.x;
        const py = mt ** 3 * a.y + 3 * mt * mt * u * c1[1] + 3 * mt * u * u * c2[1] + u ** 3 * b.y;
        const d = Math.hypot(px - local[0], py - local[1]);
        if (d < bestD) { bestD = d; bestSeg = i; }
      }
    }
    const next = [...anchors];
    next.splice(bestSeg + 1, 0, { x: local[0], y: local[1], hIn: null, hOut: null });
    patchLayer(layer.id, { pathAnchors: next, pathPolygons: undefined });
    setSelectedAnchor(bestSeg + 1);
    flash('已在路径段上插入锚点');
  };

  /* ---------- 绘制操作：布尔 / 偏移 / 描边转轮廓 / 对齐分布镜像 ---------- */
  const selectedLayers = project.layers.filter((l) => selectedIds.includes(l.id));
  const resultLayer = (mp: MultiPolygon, name: string, inherit: Layer): Layer => {
    const geo = multiToLayerGeometry(mp);
    return makeLayer('path', {
      name, ...geo, pathClosed: true, fillNone: false,
      fillType: inherit.fillType, c1: inherit.c1, c2: inherit.c2, angle: inherit.angle,
      strokeColor: inherit.strokeColor, strokeWidth: 0,
      shadowBlur: inherit.shadowBlur, shadowY: inherit.shadowY,
      shadowOpacity: inherit.shadowOpacity, shadowColor: inherit.shadowColor,
      gloss: inherit.gloss, opacity: inherit.opacity,
    });
  };
  const replaceWithResult = (mp: MultiPolygon, name: string, inherit: Layer, removeIds: string[]) => {
    const layer = resultLayer(mp, name, inherit);
    mutate((p) => {
      const topIdx = Math.max(...removeIds.map((id) => p.layers.findIndex((l) => l.id === id)));
      p.layers = p.layers.filter((l) => !removeIds.includes(l.id));
      p.layers.splice(Math.min(topIdx, p.layers.length), 0, layer);
    });
    setSelectedId(layer.id);
    setSelectedAnchor(null);
    return layer;
  };
  const runBoolean = async (op: BooleanOp) => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id) && !l.locked);
    if (layers.length < 2) { flash('布尔运算需要 Shift 点选或框选至少 2 个图层'); return; }
    try {
      const { booleanLayers } = await import('./geometry.ts');
      const mp = booleanLayers(layers, op);
      replaceWithResult(mp, `布尔${BOOLEAN_LABELS[op]}`, layers[layers.length - 1], layers.map((l) => l.id));
      flash(`布尔${BOOLEAN_LABELS[op]}完成（${layers.length} 个图层合并为路径，可撤销）`);
    } catch (err) {
      flash(outlineErrMsg(err, '布尔运算失败'));
    }
  };
  /* 形状构建器：重叠形状切成原子区域，点选区域合并或删除（Illustrator Shape Builder 式） */
  const startShapeBuilder = async () => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id) && !l.locked);
    if (layers.length < 2) { flash('形状构建器需要选中至少 2 个重叠形状'); return; }
    if (layers.length > 8) { flash('形状构建器最多 8 个图层，请减少选择'); return; }
    try {
      const { shapeBuilderRegions } = await import('./geometry.ts');
      const regions = shapeBuilderRegions(layers);
      if (regions.length < 2) { flash('所选形状没有可切分的重叠区域'); return; }
      setBuilder({ regions, picked: [], sourceIds: layers.map((l) => l.id) });
      flash(`形状构建器：已切分 ${regions.length} 个区域，点画布区域或下方列表选择，再合并/删除`);
    } catch (err) { flash(outlineErrMsg(err, '形状构建器切分失败')); }
  };
  const finishShapeBuilder = async (mode: 'merge' | 'delete') => {
    if (!builder || !builder.picked.length) { flash('先点选至少一个区域'); return; }
    try {
      const { mergeShapeBuilderRegions } = await import('./geometry.ts');
      const keepIds = mode === 'merge' ? builder.picked
        : builder.regions.map((r) => r.id).filter((id) => !builder.picked.includes(id));
      if (!keepIds.length) { flash('删除全部区域将清空形状，已取消'); return; }
      const mp = mergeShapeBuilderRegions(builder.regions, keepIds);
      const src = projectRef.current.layers.filter((l) => builder.sourceIds.includes(l.id));
      replaceWithResult(mp, mode === 'merge' ? '形状构建器合并' : '形状构建器删除后',
        src[src.length - 1], builder.sourceIds);
      setBuilder(null);
      flash(mode === 'merge' ? '已合并所选区域为新形状（可撤销）' : '已删除所选区域（可撤销）');
    } catch (err) { flash(outlineErrMsg(err, '形状构建器失败')); }
  };
  const toggleBuilderRegion = (id: string) => setBuilder((b) => b && ({
    ...b, picked: b.picked.includes(id) ? b.picked.filter((x) => x !== id) : [...b.picked, id],
  }));
  const runOffset = async (d: number) => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id) && !l.locked);
    if (!layers.length) { flash('先选中要偏移的图层'); return; }
    try {
      const { offsetLayer } = await import('./geometry.ts');
      const results = layers.map((l) => resultLayer(offsetLayer(l, d), `${l.name} 偏移${d > 0 ? '+' : ''}${d}`, l));
      mutate((p) => {
        p.layers = p.layers.flatMap((l) => {
          const idx = layers.findIndex((x) => x.id === l.id);
          return idx >= 0 ? [results[idx]] : [l];
        });
      });
      setSelectedIds(results.map((r) => r.id));
      flash(`路径偏移 ${d > 0 ? '外扩' : '内缩'} ${Math.abs(d)}px 完成`);
    } catch (err) {
      flash(outlineErrMsg(err, '路径偏移失败'));
    }
  };
  const runStrokeOutline = async () => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id) && !l.locked);
    if (!layers.length) { flash('先选中带描边的图层'); return; }
    try {
      const { strokeToOutline } = await import('./geometry.ts');
      const results = layers.map((l) => {
        const r = resultLayer(strokeToOutline(l), `${l.name} 描边轮廓`, l);
        r.fillType = 'solid'; r.c1 = l.type === 'glyph' && l.strokeWidth > 0 ? l.c1 : l.strokeColor;
        return r;
      });
      mutate((p) => {
        p.layers = p.layers.flatMap((l) => {
          const idx = layers.findIndex((x) => x.id === l.id);
          return idx >= 0 ? [results[idx]] : [l];
        });
      });
      setSelectedIds(results.map((r) => r.id));
      flash('描边已转轮廓（线条变面）');
    } catch (err) {
      flash(outlineErrMsg(err, '描边转轮廓失败'));
    }
  };
  const applyPatches = (patches: Map<string, { x?: number; y?: number }>, label: string) => {
    const locked = projectRef.current.layers.filter((l) => patches.has(l.id) && l.locked).length;
    if (!patches.size || locked === patches.size) { flash('选中图层已锁定，未移动'); return; }
    if (locked) label = `${label}（${locked} 个锁定图层未移动）`;
    mutate((p) => {
      for (const l of p.layers) {
        const patch = patches.get(l.id);
        if (patch && !l.locked) Object.assign(l, patch);
      }
    });
    flash(label);
  };
  const runAlign = (mode: Parameters<typeof alignLayers>[1], label: string) => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id));
    applyPatches(alignLayers(layers, mode, dims),
      layers.length > 1 ? `已${label}对齐（相对选区）` : `已${label}对齐（相对画板）`);
  };
  const runDistribute = (axis: 'x' | 'y') => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id));
    if (layers.length < 3) { flash('分布需要至少 3 个图层'); return; }
    applyPatches(distributeLayers(layers, axis), axis === 'x' ? '已水平等距分布' : '已垂直等距分布');
  };
  const runMirrorCopy = (axis: 'vertical' | 'horizontal') => {
    const layers = projectRef.current.layers.filter((l) => selectedIds.includes(l.id));
    if (!layers.length) { flash('先选中要镜像复制的图层'); return; }
    const center = layers.length > 1
      ? (axis === 'vertical'
        ? (Math.min(...layers.map((l) => l.x)) + Math.max(...layers.map((l) => l.x + l.w))) / 2
        : (Math.min(...layers.map((l) => l.y)) + Math.max(...layers.map((l) => l.y + l.h))) / 2)
      : (axis === 'vertical' ? dims.w / 2 : dims.h / 2);
    const copies = layers.map((src) => ({
      ...JSON.parse(JSON.stringify(src)) as Layer,
      id: makeLayer(src.type).id, name: `${src.name} 镜像`, locked: false,
      ...mirrorGeometry(src, axis, center),
    }));
    mutate((p) => { p.layers.push(...copies); });
    setSelectedIds(copies.map((c) => c.id));
    flash(axis === 'vertical' ? '已沿竖轴镜像复制' : '已沿横轴镜像复制');
  };
  const runRadiusUnify = (scope: 'selected' | 'all') => {
    let count = 0;
    mutate((p) => {
      for (const l of p.layers) {
        const inScope = scope === 'all' || selectedIds.includes(l.id);
        if (inScope && (l.type === 'rect' || l.type === 'pill')) {
          l.radius = Math.min(radiusVal, Math.min(l.w, l.h) / 2);
          count++;
        }
      }
    });
    flash(count ? `已统一 ${count} 个图层圆角为 r${radiusVal}` : '没有可统一圆角的矩形/胶囊图层');
  };

  /* ---------- 草图描摹 ---------- */
  const loadTraceImage = async (file: File) => {
    try {
      const bmp = await createImageBitmap(file);
      const cap = 512;
      const ratio = Math.min(1, cap / Math.max(bmp.width, bmp.height));
      const w = Math.max(2, Math.round(bmp.width * ratio));
      const h = Math.max(2, Math.round(bmp.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bmp, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      const lum = new Uint8ClampedArray(w * h);
      for (let i = 0; i < w * h; i++) {
        lum[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
      }
      setTraceImg({ url: URL.createObjectURL(file), w, h, lum, name: file.name });
      setLeftTab('components');
      flash('草图已载入，调阈值后点「生成矢量」');
    } catch { flash('图片读取失败'); }
  };
  // 描摹走 dynamic import('./geometry.ts')；滑杆调整时防抖 100ms 再算。
  // 结果按图片身份派生，换图时不闪旧轮廓。
  const [traceState, setTraceState] = useState<{ img: NonNullable<typeof traceImg>; mp: MultiPolygon | null } | null>(null);
  const traceResult = traceState && traceState.img === traceImg ? traceState.mp : null;
  useEffect(() => {
    if (!traceImg) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void import('./geometry.ts').then(({ traceBitmap }) => {
        if (cancelled) return;
        try {
          setTraceState({ img: traceImg, mp: traceBitmap(traceImg.w, traceImg.h, traceImg.lum, {
            threshold: traceThreshold, invert: traceInvert, simplify: traceSimplify,
          }) });
        } catch { setTraceState({ img: traceImg, mp: null }); }
      }).catch(() => { if (!cancelled) setTraceState({ img: traceImg, mp: null }); });
    }, 100);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [traceImg, traceThreshold, traceInvert, traceSimplify]);
  const applyTrace = () => {
    if (!traceImg || !traceResult?.length) { flash('描摹结果为空，调低阈值或勾选反相试试'); return; }
    const fit = 760 / Math.max(traceImg.w, traceImg.h);
    const scaled: MultiPolygon = traceResult.map((poly) => poly.map((ring) =>
      ring.map(([x, y]) => [x * fit + (dims.w - traceImg.w * fit) / 2, y * fit + (dims.h - traceImg.h * fit) / 2] as Pt)));
    try {
      const geo = multiToLayerGeometry(scaled);
      const layer = makeLayer('path', {
        name: `描摹 ${traceImg.name.replace(/\.[^.]+$/, '')}`,
        ...geo, pathClosed: true, pathSmooth: traceSmooth, fillNone: false,
        fillType: 'solid', c1: traceColor, strokeWidth: 0,
      });
      mutate((p) => { p.layers.push(layer); });
      setSelectedId(layer.id);
      flash(`描摹完成：${traceResult.length} 个轮廓组，已生成矢量路径图层`);
    } catch (err) {
      flash(outlineErrMsg(err, '描摹失败'));
    }
  };


  /* ---------- 构造图：辅助层 / 解构 / 图纸 ---------- */
  const patchGuideDisplay = (patch: Partial<typeof guideDisplay>) =>
    mutate((p) => { p.guideDisplay = { ...(p.guideDisplay ?? DEFAULT_GUIDE_DISPLAY), ...patch }; }, 'guide-display');
  const toggleGuidesVisible = () => {
    const nextVisible = !guideDisplay.visible;
    patchGuideDisplay({ visible: nextVisible });
    flash(nextVisible ? '构造辅助层已显示（G 切换）' : '构造辅助层已隐藏（G 切换，图纸导出仍包含）');
  };
  const addGuides = (list: Guide[], label: string) => {
    mutate((p) => { p.guides = [...(p.guides ?? []), ...list]; });
    if (list[0]) setSelectedGuideId(list[0].id);
    flash(label);
  };
  /** 从标尺拖出构造线：按下创建、拖动跟随、松开定格（一次撤销步）。 */
  const startRulerDrag = (e: React.PointerEvent, axis: 'x' | 'y') => {
    e.preventDefault(); e.stopPropagation();
    const snapshot = cloneProject(projectRef.current);
    const pt0 = boardPoint(e.clientX, e.clientY);
    const guide = axis === 'x'
      ? makeGuide('line', { name: '标尺横线', ...lineFromPoints(0, Math.max(0, pt0[1]), 0) })
      : makeGuide('line', { name: '标尺竖线', ...lineFromPoints(Math.max(0, pt0[0]), 0, 90) });
    const withGuide = cloneProject(projectRef.current);
    withGuide.guides = [...(withGuide.guides ?? []), guide];
    apply(withGuide, { history: false });
    setSelectedGuideId(guide.id);
    let pending: { clientX: number; clientY: number } | null = null;
    let raf: number | null = null;
    const processMove = () => {
      raf = null;
      if (!pending) return;
      const pt = boardPoint(pending.clientX, pending.clientY);
      pending = null;
      const next = cloneProject(projectRef.current);
      next.guides = (next.guides ?? []).map((g) => g.id === guide.id
        ? { ...g, ...(axis === 'x' ? lineFromPoints(0, Math.max(0, pt[1]), 0) : lineFromPoints(Math.max(0, pt[0]), 0, 90)) }
        : g);
      apply(next, { history: false });
    };
    const onMove = (ev: PointerEvent) => {
      pending = { clientX: ev.clientX, clientY: ev.clientY };
      if (raf === null) raf = requestAnimationFrame(processMove);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (raf !== null) cancelAnimationFrame(raf);
      processMove();
      dirtyRef.current = true;
      pastRef.current.push(snapshot);
      futureRef.current = [];
      setHist({ past: pastRef.current.length, future: futureRef.current.length });
      flash(axis === 'x' ? '已从标尺拖出横构造线（可拖动）' : '已从标尺拖出竖构造线（可拖动）');
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };
  const patchGuide = (id: string, patch: Partial<Guide>) =>
    mutate((p) => { p.guides = (p.guides ?? []).map((g) => (g.id === id ? { ...g, ...patch } : g)); }, `guide-${id}`);
  const deleteGuide = (g: Guide) => {
    mutate((p) => {
      p.guides = (p.guides ?? []).filter((x) => (g.groupId ? x.groupId !== g.groupId : x.id !== g.id));
    });
    flash(g.groupId ? `已删除整组「${g.groupName}」` : `已删除「${g.name}」`);
  };
  const patchSheet = (patch: Partial<typeof sheet>) =>
    mutate((p) => { p.construction = { ...(p.construction ?? defaultSheet(p)), ...patch }; }, 'sheet-fields');
  /** 导出图纸时现算 SVG（预览关闭时 sheetSvg 为空，不依赖它）。 */
  const currentSheetSvg = () => {
    const p = projectRef.current;
    return buildConstructionSheetSvg(p, p.guides ?? [], p.construction ?? defaultSheet(p));
  };
  const exportSheetSvg = () => {
    download(`${fileBase()}-构造图纸.svg`, new Blob([currentSheetSvg()], { type: 'image/svg+xml' }));
    flash('构造图纸 SVG 已导出（辅助层始终包含）');
  };
  const exportSheetPng = async () => {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve(); img.onerror = () => reject(new Error('图纸渲染失败'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(currentSheetSvg());
    });
    const canvas = document.createElement('canvas');
    canvas.width = 2048; canvas.height = Math.round(2048 * SHEET_H / SHEET_W);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((b) => { if (b) download(`${fileBase()}-构造图纸-2048.png`, b); }, 'image/png');
    flash('构造图纸 PNG 2048 已导出');
  };
  const onGuidePointerDown = (e: React.PointerEvent, g: Guide, mode: 'move' | 'resize') => {
    if (tool !== 'select' || guideDisplay.locked) return; // 锁定：不拦截，图层可正常拖动
    e.stopPropagation();
    setSelectedGuideId(g.id);
    guideDragRef.current = {
      id: g.id, mode, startPt: boardPoint(e.clientX, e.clientY),
      snapshot: cloneProject(projectRef.current),
      orig: JSON.parse(JSON.stringify(projectRef.current.guides ?? [])) as Guide[],
    };
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const selectedGuide = guides.find((g) => g.id === selectedGuideId) ?? null;

  /* ---------- v0.3.2 必备：编组/样式/转轮廓/导入/色板/快照/交付 ---------- */
  const groupSelected = () => {
    if (selectedIds.length < 2) { flash('编组需要多选至少 2 个图层'); return; }
    const gid = `grp-${nowMs().toString(36)}`;
    mutate((p) => { for (const l of p.layers) if (selectedIds.includes(l.id)) l.groupId = gid; });
    flash(`已编组 ${selectedIds.length} 个图层（点任一成员整组选中）`);
  };
  const ungroupSelected = () => {
    const grouped = projectRef.current.layers.filter((l) => selectedIds.includes(l.id) && l.groupId);
    if (!grouped.length) { flash('选中图层未编组，无需解组'); return; }
    mutate((p) => { for (const l of p.layers) if (selectedIds.includes(l.id)) l.groupId = undefined; });
    flash(`已解组 ${grouped.length} 个图层`);
  };
  const copyStyle = () => {
    if (!selected) { flash('先选中源图层'); return; }
    const { fillType, c1, c2, angle, gradientStops, gradientType, strokeColor, strokeWidth,
      radius, shadowBlur, shadowY, shadowOpacity, shadowColor, gloss, stickerWidth, stickerColor, opacity } = selected;
    styleClipboardRef.current = { fillType, c1, c2, angle, gradientStops, gradientType, strokeColor,
      strokeWidth, radius, shadowBlur, shadowY, shadowOpacity, shadowColor, gloss, stickerWidth, stickerColor, opacity };
    flash(`已复制「${selected.name}」样式（Ctrl+Alt+V 粘贴到选中）`);
  };
  const pasteStyle = () => {
    if (!styleClipboardRef.current || !selectedIds.length) { flash('先复制样式并选中目标图层'); return; }
    const style = styleClipboardRef.current;
    mutate((p) => { for (const l of p.layers) if (selectedIds.includes(l.id)) Object.assign(l, style); });
    flash('样式已粘贴');
  };
  const repeatTransform = () => {
    const srcs = projectRef.current.layers.filter((l) => selectedIds.includes(l.id));
    if (!srcs.length) { flash('先选中图层'); return; }
    const { dx, dy, drot } = lastTransformRef.current;
    const copies = srcs.map((src) => ({
      ...JSON.parse(JSON.stringify(src)) as Layer,
      id: makeLayer(src.type).id, name: `${src.name} 副本`, locked: false, groupId: undefined,
      x: src.x + dx, y: src.y + dy, rotation: src.rotation + drot,
    }));
    mutate((p) => { p.layers.push(...copies); });
    setSelectedIds(copies.map((c) => c.id));
    flash(`已重复变换复制（偏移 ${dx},${dy}${drot ? ` 旋转 ${drot}°` : ''}）`);
  };
  const textToOutlineLayer = async () => {
    const layer = selected;
    if (!layer || layer.type !== 'text') { flash('先选中文字图层'); return; }
    try {
      const [{ textToOutline }, fontMod] = await Promise.all([
        import('./textOutline.ts'),
        import('@fontsource/inter/files/inter-latin-700-normal.woff?inline'),
      ]);
      const buf = await (await fetch(fontMod.default)).arrayBuffer();
      const result = textToOutline(buf, (layer.text ?? '').replace(/\n/g, ' '), layer.fontSize ?? 320, layer.letterSpacing ?? 0);
      if (result.missing.length) {
        flash(`内置 Inter 字体缺字「${result.missing.join('')}」（中文不在拉丁字体内）：可用下方「描摹近似转轮廓」`);
        return;
      }
      const outline = makeLayer('svg', {
        name: `${layer.name} 轮廓`, x: layer.x, y: layer.y, w: layer.w, h: layer.h,
        rotation: layer.rotation, fillType: 'solid', c1: layer.c1,
        svgInner: `<g transform="translate(${512 - result.width / 2} ${512 + result.height / 2})"><path d="${result.d}" fill="${layer.c1}" fill-rule="evenodd"/></g>`,
      });
      mutate((p) => { p.layers.push(outline); });
      setSelectedId(outline.id);
      flash('文字已转轮廓（Inter Bold 矢量路径，可布尔/缩放不失真）');
    } catch { flash('文字转轮廓失败（字体加载问题）'); }
  };
  const textTraceOutline = async () => {
    const layer = selected;
    if (!layer || layer.type !== 'text') { flash('先选中文字图层'); return; }
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = (layer.text ?? '').split('\n');
    const fs = Math.min(360, 760 / Math.max(...lines.map((l) => l.length), 1));
    ctx.font = `${layer.fontWeight ?? 800} ${fs}px ${typePresets.find((t) => t.id === layer.fontFamily)?.family ?? 'sans-serif'}`;
    lines.forEach((line, i) => ctx.fillText(line, size / 2, size / 2 + (i - (lines.length - 1) / 2) * fs * 1.15));
    const data = ctx.getImageData(0, 0, size, size).data;
    const lum = new Uint8ClampedArray(size * size);
    for (let i = 0; i < size * size; i++) lum[i] = data[i * 4];
    const { traceBitmap } = await import('./geometry.ts');
    const traced = traceBitmap(size, size, lum, { threshold: 160, invert: false, simplify: 1.5 });
    if (!traced.length) { flash('描摹近似失败'); return; }
    const fit = Math.max(layer.w, layer.h) / size;
    const scaled: MultiPolygon = traced.map((poly) => poly.map((ring) =>
      ring.map(([x, y]) => [layer.x + x * fit, layer.y + y * fit] as Pt)));
    const geo = multiToLayerGeometry(scaled);
    const outline = makeLayer('path', {
      name: `${layer.name} 描摹轮廓（近似）`, ...geo, pathClosed: true, pathSmooth: true,
      fillType: 'solid', c1: layer.c1, strokeWidth: 0,
    });
    mutate((p) => { p.layers.push(outline); });
    setSelectedId(outline.id);
    flash('已描摹近似转轮廓（中文兜底，精度低于字体轮廓）');
  };
  const importSvgText = (text: string, source: string) => {
    const layers = parseSvgToLayers(text);
    if (!layers.length) { flash('SVG 里没解析到可编辑图层（path/rect/circle/text）'); return; }
    mutate((p) => { p.layers.push(...layers); });
    setSelectedIds(layers.map((l) => l.id));
    goManual();
    flash(`已从${source}导入 ${layers.length} 个可编辑图层`);
  };
  const placeImageFile = (file: File) => {
    if (file.size > 4 * 1024 * 1024) { flash('图片超过 4MB，未置入（自动保存容量保护；可先压缩或用描摹）'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const layer = makeLayer('image', {
        name: file.name.replace(/\.[^.]+$/, ''), x: 262, y: 262, w: 500, h: 500,
        imageDataUrl: String(reader.result),
      });
      mutate((p) => { p.layers.push(layer); });
      setSelectedId(layer.id);
      flash('图片图层已置入（可描摹转矢量）');
    };
    reader.readAsDataURL(file);
  };
  const extractPaletteFromFile = async (file: File) => {
    try {
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(256, bmp.width); canvas.height = Math.min(256, bmp.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const colors = extractPalette(ctx.getImageData(0, 0, canvas.width, canvas.height).data, 6);
      mutate((p) => {
        p.swatches = [...(p.swatches ?? []), ...colors.map((c, i) => newSwatch(c, `提取${i + 1}`))];
      });
      flash(`已从图片提取 ${colors.length} 色加入全局色板`);
    } catch { flash('图片取色失败'); }
  };
  const applySwatch = (swatchId: string) => {
    const sw = (project.swatches ?? []).find((x) => x.id === swatchId);
    if (!sw || !selectedIds.length) { flash('先选中图层再点色板'); return; }
    mutate((p) => {
      for (const l of p.layers) if (selectedIds.includes(l.id)) { l.c1 = sw.color; l.swatchId = sw.id; l.fillType = 'solid'; }
    });
    flash(`已应用全局色「${sw.name} ${sw.color}」（改色板会传播）`);
  };
  const editSwatch = (swatchId: string, color: string) => {
    mutate((p) => {
      p.swatches = (p.swatches ?? []).map((x) => (x.id === swatchId ? { ...x, color } : x));
      for (const l of p.layers) if (l.swatchId === swatchId) l.c1 = color;
    }, `swatch-${swatchId}`);
  };
  const persistSnapshots = (next: typeof snapshots) => {
    setSnapshots(next);
    try { localStorage.setItem('logostudio-snapshots', JSON.stringify(next)); return true; }
    catch { return false; }
  };
  const saveSnapshot = () => {
    const name = `${project.name} · ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;
    const dropped = snapshots.length >= 12;
    const next = [{ id: `snap-${nowMs()}`, name, at: nowMs(), project: cloneProject(project) }, ...snapshots].slice(0, 12);
    if (!persistSnapshots(next)) {
      flash('快照已保存到当前会话，但本地存储已满，刷新后可能丢失');
      return;
    }
    flash(dropped ? `版本快照已保存：${name}（已达上限 12，最旧快照被移除）` : `版本快照已保存：${name}`);
  };
  const renameSnapshot = (id: string) => {
    const snap = snapshots.find((x) => x.id === id);
    if (!snap) return;
    const name = window.prompt('快照名称', snap.name)?.trim();
    if (!name || name === snap.name) return;
    persistSnapshots(snapshots.map((x) => (x.id === id ? { ...x, name } : x)));
    flash(`快照已重命名为「${name}」`);
  };
  const deleteSnapshot = (id: string) => {
    const snap = snapshots.find((x) => x.id === id);
    if (snap && !window.confirm(`删除快照「${snap.name}」？本地数据删除后不可恢复。`)) return;
    persistSnapshots(snapshots.filter((x) => x.id !== id));
    if (snap) flash(`快照「${snap.name}」已删除`);
  };
  const restoreSnapshot = (id: string) => {
    const snap = snapshots.find((x) => x.id === id);
    if (!snap) return;
    const clean = validateProject(snap.project);
    if (!clean) { flash('快照数据损坏，无法恢复'); return; }
    if (!confirmOverwrite(`恢复快照「${snap.name}」`)) return;
    apply(clean);
    dirtyRef.current = false;
    setSelectedIds([]);
    flash(`已恢复快照「${snap.name}」（可撤销）`);
  };
  const exportPdf = async () => {
    // buildVectorPdf 在 pdf.ts（依赖 geometry），按需加载
    const { buildVectorPdf } = await import('./pdf.ts');
    download(`${fileBase()}.pdf`, new Blob([buildVectorPdf(projectRef.current) as BlobPart], { type: 'application/pdf' }));
    flash('矢量 PDF 已导出（形状为路径，中文文字请先转轮廓）');
  };
  const exportGuidelines = () => {
    download(`${fileBase()}-品牌规范.html`, new Blob([buildBrandGuidelinesHtml(project)], { type: 'text/html' }));
    flash('品牌规范 HTML 已导出（可打印为 PDF）');
  };
  /** 验收一键修复：把可见图层整体缩放+居中到安全区（与 checks.ts 安全区口径一致）。 */
  const fitToSafeZone = () => {
    const p = projectRef.current;
    const { w, h } = artboardOf(p);
    const inset = p.mode === 'icon' ? (1 - 66 / 108) / 2 : 0.1;
    const safeW = w * (1 - inset * 2), safeH = h * (1 - inset * 2);
    const targets = p.layers.filter((l) => l.visible && !l.locked);
    const lockedCount = p.layers.filter((l) => l.visible && l.locked).length;
    if (!targets.length) { flash('没有可移动的可见图层（可能都被锁定）'); return; }
    const minX = Math.min(...targets.map((l) => l.x)), maxX = Math.max(...targets.map((l) => l.x + l.w));
    const minY = Math.min(...targets.map((l) => l.y)), maxY = Math.max(...targets.map((l) => l.y + l.h));
    const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
    const s = Math.min(1, safeW / bw, safeH / bh);
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    mutate((next) => {
      for (const l of next.layers) {
        if (!l.visible || l.locked) continue;
        l.x = Math.round(w / 2 + (l.x - cx) * s);
        l.y = Math.round(h / 2 + (l.y - cy) * s);
        l.w = Math.max(8, Math.round(l.w * s));
        l.h = Math.max(8, Math.round(l.h * s));
        if (l.type === 'text' && l.fontSize) l.fontSize = Math.round(l.fontSize * s);
        if (l.strokeWidth > 0) l.strokeWidth = Math.round(l.strokeWidth * s * 10) / 10;
        if (l.radius > 0) l.radius = Math.round(l.radius * s);
      }
    });
    flash(`已缩放居中到安全区（缩放 ${Math.round(s * 100)}%，可撤销）${lockedCount ? `；${lockedCount} 个锁定图层未移动` : ''}`);
  };
  const exportMonoReversed = async (kind: 'mono' | 'reversed') => {
    const variant = generateLogoVariants(project).find((v) => v.id === kind)!;
    download(`${fileBase()}-${kind}.svg`, new Blob([serializeProject(variant.project)], { type: 'image/svg+xml' }));
    download(`${fileBase()}-${kind}-1024.png`, await svgToPng(serializeProject(variant.project, 1024), 1024));
    flash(kind === 'mono' ? '单色黑版 SVG+PNG 已导出' : '反白版 SVG+PNG 已导出');
  };
  const exportScales = async () => {
    for (const [label, size] of [['@1x', 512], ['@2x', 1024], ['@3x', 1536]] as [string, number][]) {
      download(`${fileBase()}${label}.png`, await svgToPng(serializeProject(displayProject, size), size));
    }
    flash('@1x/@2x/@3x PNG 已导出（512/1024/1536）');
  };
  const pickColorAt = async (pt: Pt) => {
    try {
      const blob = await svgToPng(serializeProject(displayProject, 1024), 1024);
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = 1024; canvas.height = Math.round(1024 * dims.h / dims.w);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const px = Math.round(pt[0] / dims.w * canvas.width), py = Math.round(pt[1] / dims.h * canvas.height);
      const [r, g, b, a] = ctx.getImageData(Math.min(px, 1023), Math.min(py, canvas.height - 1), 1, 1).data;
      if (a < 10) { flash('该处透明，未取色'); return; }
      const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      if (selected) patchLayer(selected.id, { c1: hex, fillType: 'solid', swatchId: undefined });
      mutate((p) => { p.swatches = [...(p.swatches ?? []), newSwatch(hex, '吸管取色')]; });
      flash(selected ? `吸管取色 ${colorReadout(hex)}，已应用到选中图层并加入色板` : `吸管取色 ${colorReadout(hex)}，已加入色板（未选中图层）`);
      setTool('select');
    } catch { flash('取色失败'); }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const file = [...(e.clipboardData?.files ?? [])][0];
      if (file && file.type.startsWith('image/')) { placeImageFile(file); return; }
      const text = e.clipboardData?.getData('text') ?? '';
      if (text.includes('<svg')) importSvgText(text, '剪贴板');
    };
    if (moduleId !== 'manual') return;
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === 'Escape' && !typing) {
        if (helpOpen || guidelinesPreview || sheetPreview || exportOpen || viewOpen) {
          setHelpOpen(false); setGuidelinesPreview(false); setSheetPreview(false); setExportOpen(false); setViewOpen(false);
          return;
        }
      }
      if (typing) return; // 输入框内保留原生文本撤销/编辑快捷键
      if (helpOpen || guidelinesPreview || sheetPreview) return; // 模态打开时后台快捷键不生效
      if (moduleId !== 'manual') { // AI/灵感模块不吃手工快捷键（工具/删图层/构造层等）
        if (e.key === '?' && !mod) setHelpOpen(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveRef.current?.(); return; }
      if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); fileRef.current?.click(); return; }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(projectRef.current.layers.filter((l) => l.visible).map((l) => l.id));
        return;
      }
      if (mod && !e.altKey && e.key.toLowerCase() === 'c' && selectedIds.length) {
        e.preventDefault();
        layerClipboardRef.current = projectRef.current.layers
          .filter((l) => selectedIds.includes(l.id))
          .map((l) => JSON.parse(JSON.stringify(l)) as Layer);
        flash(`已复制 ${layerClipboardRef.current.length} 个图层（Ctrl+V 粘贴）`);
        return;
      }
      if (mod && !e.altKey && e.key.toLowerCase() === 'v' && layerClipboardRef.current.length) {
        e.preventDefault();
        const copies = layerClipboardRef.current.map((l) => ({
          ...JSON.parse(JSON.stringify(l)) as Layer,
          id: makeLayer(l.type).id, name: `${l.name} 副本`, x: l.x + 36, y: l.y + 36, locked: false,
        }));
        mutate((p) => { p.layers.push(...copies); });
        setSelectedIds(copies.map((l) => l.id));
        flash(`已粘贴 ${copies.length} 个图层`);
        return;
      }
      if ((tool === 'shape' || tool === 'text') && e.key === 'Escape') {
        shapeDragRef.current = null; setShapeDraft(null); setShapeFlyout(false); setTool('select'); return;
      }
      if (tool === 'pen') {
        if (e.key === 'Escape') { setPenDraft([]); setTool('select'); return; }
        if (e.key === 'Enter') { e.preventDefault(); finishPen(penDraft.length >= 3); return; }
      }
      if (e.key.toLowerCase() === 'p' && !mod && !e.shiftKey) { setTool('pen'); flash('钢笔：点击落锚点，拖动拉手柄，点首锚点或 Enter 闭合，Esc 取消'); return; }
      if (e.key.toLowerCase() === 'v' && !mod && !e.shiftKey) { setTool('select'); setPenDraft([]); return; }
      if (e.key.toLowerCase() === 'h' && !mod && !e.shiftKey) { setTool('hand'); setPenDraft([]); return; }
      if ((e.key.toLowerCase() === 'g' && !mod && !e.shiftKey) || (mod && e.key === ';')) {
        e.preventDefault();
        mutate((p) => {
          const gd = p.guideDisplay ?? DEFAULT_GUIDE_DISPLAY;
          p.guideDisplay = { ...gd, visible: !gd.visible };
        });
        flash('构造辅助层显示已切换（G）');
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (e.shiftKey) repeatTransform(); else duplicateSelected();
        return;
      }
      if (mod && e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); copyStyle(); return; }
      if (mod && e.altKey && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteStyle(); return; }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected(); else groupSelected();
        return;
      }
      if (mod && (e.key === ']' || e.key === '[') && selectedId) {
        e.preventDefault();
        moveLayerOrder(selectedId, e.key === ']' ? 1 : -1);
        return;
      }
      if (e.key.toLowerCase() === 'i' && !mod && !e.shiftKey) { setTool('eyedropper'); flash('吸管：点击画布取色，应用到选中图层并加入色板'); return; }
      if (e.key.toLowerCase() === 'r' && !mod && !e.shiftKey) { setTool('shape'); flash('形状：在画布上拖拽绘制，Esc 取消'); return; }
      if (e.key.toLowerCase() === 't' && !mod && !e.shiftKey) { setTool('text'); flash('文字：点击画布放置文字图层，Esc 取消'); return; }
      if (e.key === '?' && !mod) { setHelpOpen(true); return; }
      if (!selectedIds.length) return;
      if (e.key === 'Delete') {
        e.preventDefault();
        // 选中锚点时优先删锚点
        const layer = projectRef.current.layers.find((l) => l.id === selectedId);
        if (layer?.type === 'path' && layer.pathAnchors && selectedAnchor !== null && layer.pathAnchors.length > 2) {
          patchLayer(layer.id, {
            pathAnchors: layer.pathAnchors.filter((_, i) => i !== selectedAnchor),
            pathPolygons: undefined,
          });
          setSelectedAnchor(null);
          flash('锚点已删除');
          return;
        }
        deleteSelected();
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
      };
      const m = moves[e.key];
      if (m) {
        e.preventDefault();
        mutate((p) => {
          for (const l of p.layers) if (selectedIds.includes(l.id) && !l.locked) { l.x += m[0]; l.y += m[1]; }
        }, 'nudge-group');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, selectedAnchor, tool, penDraft, helpOpen, guidelinesPreview, sheetPreview, exportOpen, viewOpen, moduleId]);

  /* 演示场景（?demo=...，截图与验收用） */
  const demoDoneRef = useRef(false);
  useEffect(() => {
    if (demoDoneRef.current) return;
    demoDoneRef.current = true;
    queueMicrotask(() => { void runDemo(); });
    async function runDemo() {
    const demo = new URLSearchParams(window.location.search).get('demo');
    if (!demo) return;
    if (demo === 'pen') {
      const layer = makeLayer('path', {
        name: '钢笔路径', x: 212, y: 212, w: 600, h: 600, pathClosed: true,
        fillType: 'gradient', c1: '#7DD3FC', c2: '#2563EB', strokeWidth: 0,
        pathAnchors: [
          { x: 50, y: 6, hIn: [-22, 2], hOut: [22, 2] },
          { x: 92, y: 42, hIn: [-2, -22], hOut: [2, 24] },
          { x: 64, y: 92, hIn: [20, -4], hOut: [-24, 4] },
          { x: 14, y: 76, hIn: [6, 20], hOut: [-8, -26] },
          { x: 16, y: 30, hIn: [-6, 22], hOut: [10, -20] },
        ],
      });
      const p = cloneProject(projectRef.current);
      p.name = '钢笔演示'; p.mode = 'icon';
      p.bg = { fillType: 'gradient', c1: '#F2F2F2', c2: '#E2E2E2', angle: 135, radius: 228 };
      p.layers = [layer];
      apply(p, { history: false });
      setSelectedId(layer.id);
      setSelectedAnchor(1);
      setLeftTab('layers');
    } else if (demo === 'boolean') {
      const base = makeLayer('rect', { name: '底板', x: 162, y: 162, w: 700, h: 700, radius: 180 });
      const hole = makeLayer('circle', { name: '挖洞圆', x: 362, y: 362, w: 300, h: 300 });
      let result: Layer | null = null;
      try {
        const { booleanLayers } = await import('./geometry.ts');
        result = resultLayer(booleanLayers([hole, base], 'subtract'), '布尔差集（负形）', base);
        result.fillType = 'gradient'; result.c1 = '#FDBA74'; result.c2 = '#EA580C';
      } catch { /* ignore */ }
      const other = makeLayer('circle', { name: '待布尔圆', x: 612, y: 612, w: 260, h: 260, fillType: 'solid', c1: '#2563EB' });
      const p = cloneProject(projectRef.current);
      p.name = '布尔演示'; p.mode = 'icon';
      p.bg = { fillType: 'gradient', c1: '#F2F2F2', c2: '#E2E2E2', angle: 135, radius: 228 };
      p.layers = result ? [result, other] : [base, hole, other];
      apply(p, { history: false });
      setSelectedIds(p.layers.map((l) => l.id));
      setLeftTab('layers');
    } else if (demo === 'construction' || demo === 'sheet') {
      const mark = makeLayer('path', {
        name: '示例标记', x: 162, y: 262, w: 700, h: 500, pathClosed: true,
        fillType: 'gradient', c1: '#FDBA74', c2: '#D92D20', strokeWidth: 0,
        pathAnchors: [
          { x: 8, y: 78, hIn: null, hOut: [6, -34] },
          { x: 30, y: 18, hIn: [-14, 16], hOut: [4, 26] },
          { x: 34, y: 62, hIn: [-16, -8], hOut: [30, -14] },
          { x: 98, y: 6, hIn: [-34, 22], hOut: null },
          { x: 44, y: 84, hIn: [26, -16], hOut: [-18, 10] },
          { x: 12, y: 94, hIn: [10, 4], hOut: [-6, -8] },
        ],
      });
      const p = cloneProject(projectRef.current);
      p.name = '示例品牌'; p.mode = 'logo';
      p.bg = { transparent: true, fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 0, radius: 0 };
      p.layers = [mark];
      const preset = GUIDE_PRESETS[0].build(1024, 1024);
      p.guides = [...preset, makeGuide('frame', { name: '标记包围框', x: 162, y: 262, w: 700, h: 500 })];
      p.guideDisplay = { visible: true, opacity: 0.95, color: '#1A1A1A', locked: false };
      p.construction = {
        designer: 'LogoStudio', brand: '示例品牌', date: '2026',
        reference: '标志以一道上扬弧线表达速度与动势：左下圆弧收束重心，长尾指向右上。构造圆标示弧线曲率，包围框限定占位比例，黄金圆组给出半径层级。构造图为比例说明，贴合程度取决于手动对齐。',
        finalMono: true,
      };
      apply(p, { history: false });
      setSelectedId(mark.id);
      setSelectedGuideId(preset[5].id);
      setDeconstruct(true);
      setLeftTab('layers');
      if (demo === 'sheet') setSheetPreview(true);
      setTimeout(() => document.getElementById('construction-panel')?.scrollIntoView({ block: 'start' }), 350);
    } else if (demo === 'essentials' || demo === 'typography' || demo === 'color' || demo === 'variants' || demo === 'guidelines') {
      const mark = makeLayer('star', {
        name: '星形标记', x: 142, y: 212, w: 420, h: 420, sides: 5, innerRatio: 0.48,
        fillType: 'gradient', c1: '#FDBA74', c2: '#D92D20', angle: 135,
        gradientStops: [{ offset: 0, color: '#FDE68A' }, { offset: 0.55, color: '#F97316' }, { offset: 1, color: '#D92D20' }],
      });
      const ring = makeLayer('ring', { name: '轨道环', x: 102, y: 172, w: 500, h: 500, radius: 26, fillType: 'solid', c1: '#23201B' });
      const word = makeLayer('text', {
        name: '字标', text: 'Lumo\nStudio', x: 620, y: 300, w: 340, h: 260,
        fontSize: 118, fontWeight: 800, fontFamily: 'inter', letterSpacing: -2, lineHeight: 1.05,
        textAlign: 'left', fillType: 'solid', c1: '#23201B',
      });
      const p = cloneProject(projectRef.current);
      p.name = 'Lumo'; p.mode = 'logo';
      p.bg = { transparent: true, fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 0, radius: 0 };
      p.layers = [ring, mark, word];
      p.swatches = [newSwatch('#D92D20', '品牌红'), newSwatch('#F97316', '活力橙'), newSwatch('#23201B', '墨黑'), newSwatch('#2563EB', '科技蓝')];
      mark.swatchId = p.swatches[0].id;
      apply(p, { history: false });
      setSelectedId(demo === 'typography' ? word.id : mark.id);
      setLeftTab('layers');
      if (demo === 'color') setRightTab('system');
      if (demo === 'variants') setRightTab('variants');
      if (demo === 'guidelines') setGuidelinesPreview(true);
    } else if (demo === 'trace') {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#1A1A1A'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(150, 160, 95, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(300, 80, 150, 150);
      ctx.beginPath(); ctx.moveTo(120, 430); ctx.lineTo(230, 300); ctx.lineTo(340, 430); ctx.closePath(); ctx.stroke();
      ctx.beginPath();
      for (let x = 330; x <= 470; x += 4) {
        const y = 380 + Math.sin((x - 330) / 22) * 34;
        if (x === 330) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const data = ctx.getImageData(0, 0, size, size).data;
      const lum = new Uint8ClampedArray(size * size);
      for (let i = 0; i < size * size; i++) {
        lum[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
      }
      setTraceImg({ url: canvas.toDataURL('image/png'), w: size, h: size, lum, name: 'sample-sketch.png' });
      setLeftTab('components');
      setTimeout(() => document.getElementById('trace-panel')?.scrollIntoView({ block: 'start' }), 350);
    }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fitZoom = () => {
    const el = centerRef.current;
    if (!el) { setZoom(0.92); return; }
    const z = Math.min((el.clientWidth - 90) / (BASE * (dims.w > dims.h ? 1.35 : 1)), (el.clientHeight - 200) / BASE);
    setZoom(Math.max(0.35, Math.min(1.6, z)));
  };

  useEffect(() => {
    fitZoom();
    const onResize = () => { if (!manualZoomRef.current) fitZoom(); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.mode]);
  // 标尺贴画布井边缘：测量画板相对画布井的偏移，刻度映射画板坐标（随 pan/zoom 移动）
  useEffect(() => {
    const measure = () => {
      const center = centerRef.current; const board = boardRef.current;
      if (!center || !board) return;
      const cr = center.getBoundingClientRect(); const br = board.getBoundingClientRect();
      const dock = center.querySelector('.preview-strip')?.getBoundingClientRect().height ?? 0;
      const next = { x: br.left - cr.left, y: br.top - cr.top, wellW: cr.width, wellH: cr.height - dock };
      setBoardOffset((prev) => (Math.abs(prev.x - next.x) > 0.5 || Math.abs(prev.y - next.y) > 0.5
        || Math.abs(prev.wellW - next.wellW) > 0.5 || Math.abs(prev.wellH - next.wellH) > 0.5) ? next : prev);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' && centerRef.current
      ? new ResizeObserver(measure) : null;
    if (centerRef.current) ro?.observe(centerRef.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [zoom, pan, project.mode, moduleId, showRulers]);
  useEffect(() => { viewRef.current = { zoom, pan, scale, dims }; });
  useEffect(() => {
    const a = wheelAnchorRef.current;
    if (!a) return;
    wheelAnchorRef.current = null;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = (a.clientX - a.ptX * a.nextScale) - rect.left;
    const dy = (a.clientY - a.ptY * a.nextScale) - rect.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
  }, [zoom]);
  // 画布滚轮缩放：朝光标缩放（光标下画板点保持不动），Ctrl/捏合加速，
  // Shift+滚轮横移；只捕获画布井，面板滚动不受影响。
  useEffect(() => {
    if (moduleId !== 'manual') return;
    const el = centerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.preview-strip')) return;
      e.preventDefault();
      const v = viewRef.current;
      const unit = e.deltaMode === 1 ? 16 : 1;
      const dy = e.deltaY * unit; const dx = e.deltaX * unit;
      if (e.shiftKey && !e.ctrlKey && !e.metaKey) {
        manualZoomRef.current = true;
        setPan((p) => ({ x: p.x - (dy || dx), y: p.y }));
        return;
      }
      if (!e.ctrlKey && !e.metaKey && Math.abs(dx) > Math.abs(dy)) {
        setPan((p) => ({ x: p.x - dx, y: p.y - dy }));
        return;
      }
      const board = boardRef.current;
      if (!board) return;
      const rect = board.getBoundingClientRect();
      const ptX = (e.clientX - rect.left) / v.scale;
      const ptY = (e.clientY - rect.top) / v.scale;
      const factor = Math.exp(-dy * (e.ctrlKey || e.metaKey ? 0.01 : 0.0015));
      const nextZoom = Math.max(0.1, Math.min(8, v.zoom * factor));
      if (nextZoom === v.zoom) return;
      const nextScale = v.scale * (nextZoom / v.zoom);
      manualZoomRef.current = true;
      // 两段式锚点：先缩放，渲染后实测画板位置再补偿 pan
      // （居中 margin 在画板超出画布井时塌陷，公式预测不可靠）
      wheelAnchorRef.current = { clientX: e.clientX, clientY: e.clientY, ptX, ptY, nextScale };
      setZoom(nextZoom);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [moduleId]);
  useEffect(() => {
    if (!exportOpen && !viewOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.export-wrap')) { setExportOpen(false); setViewOpen(false); }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [exportOpen, viewOpen]);

  const switchMode = (mode: Project['mode']) => mutate((p) => {
    p.mode = mode;
    if (mode === 'icon') p.bg.transparent = false;
    else if (p.bg.transparent === undefined) p.bg.transparent = true;
  });

  /* ---------- 导出 ---------- */
  const fileBase = () => (project.name.trim() || 'icon').replace(/[\\/:*?"<>|]/g, '-');
  const warnChecks = () => {
    const failed = checks.filter((c) => c.status === 'warn' && c.id !== 'principles');
    if (!failed.length) return true;
    return window.confirm(`验收有 ${failed.length} 项警告（${failed.map((c) => c.name).join('、')}）。\n仍要继续导出吗？`);
  };
  const appearanceNote = () => appearance !== 'default'
    ? `（注意：当前 ${appearance} 外观只影响 SVG/PNG，此包为 Default 外观）` : '';
  const pngOf = async (p: Project, size: number) => svgToPng(serializeProject(p, size), size);
  const exportSvg = () => { if (!warnChecks()) return; download(`${fileBase()}.svg`, new Blob([svg], { type: 'image/svg+xml' })); flash('SVG 已导出'); };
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
    if (!warnChecks()) return;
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
    if (!warnChecks()) return;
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
    flash(`Web favicon 包已导出${appearanceNote()}`);
  };
  const exportIosPack = async () => {
    if (!warnChecks()) return;
    const p = iosFullBleed(project);
    const seen = new Set<number>();
    const files: { name: string; data: Uint8Array }[] = [];
    for (const s of IOS_ICON_SIZES) {
      if (seen.has(s.px)) continue;
      seen.add(s.px);
      files.push(await pngEntry(`AppIcon.appiconset/icon-${s.px}.png`, p, s.px));
    }
    files.push({ name: 'AppIcon.appiconset/Contents.json', data: enc(iosContentsJson()) });
    for (const kind of ['dark', 'tinted'] as Appearance[]) {
      files.push(await pngEntry(`appearances/${kind}-1024.png`,
        iosFullBleed(transformAppearance(project, kind)), 1024));
    }
    files.push({ name: 'choices.md', data: enc(choicesMd(project, checks)) });
    zipDownload(`${fileBase()}-ios-appicon.zip`, files);
    flash('iOS AppIcon 包已导出（含 appearances/dark、tinted 1024）');
  };
  const exportAndroidPack = async () => {
    if (!warnChecks()) return;
    const files = [
      await pngEntry('adaptive-foreground-432.png', androidForeground(project), 432),
      await pngEntry('adaptive-background-432.png', androidBackground(project), 432),
      await pngEntry('legacy-icon-192.png', iosFullBleed(project), 192),
      { name: 'README.txt', data: enc('Android Adaptive Icon：108dp 画布、72dp 可见、66dp 安全区。前景层已缩进安全区，背景层为纯背景；圆形/圆角方/水滴遮罩由系统裁切。') },
      { name: 'choices.md', data: enc(choicesMd(project, checks)) },
    ];
    zipDownload(`${fileBase()}-android-adaptive.zip`, files);
    flash(`Android Adaptive 包已导出${appearanceNote()}`);
  };
  const exportMacosPack = async () => {
    if (!warnChecks()) return;
    const p = macosInset(project);
    const files: { name: string; data: Uint8Array }[] = [];
    for (const e of MACOS_ICONSET) files.push(await pngEntry(`AppIcon.iconset/${e.filename}`, p, e.px));
    files.push({ name: 'README.txt', data: enc('在 macOS 上运行：iconutil -c icns AppIcon.iconset 生成 AppIcon.icns。图标为内收 Squircle + 透明边距。') });
    files.push({ name: 'choices.md', data: enc(choicesMd(project, checks)) });
    zipDownload(`${fileBase()}-macos-iconset.zip`, files);
    flash(`macOS iconset 包已导出（内收 Squircle）${appearanceNote()}`);
  };
  const exportTauriSet = async () => {
    if (!warnChecks()) return;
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
  const exportAppearancePack = async () => {
    if (!warnChecks()) return;
    const files: { name: string; data: Uint8Array }[] = [];
    for (const kind of ['default', 'dark', 'clear', 'tinted'] as Appearance[]) {
      const p = iosFullBleed(transformAppearance(project, kind));
      files.push(await pngEntry(`appearance/${kind}-1024.png`, p, 1024));
      files.push(await pngEntry(`appearance/${kind}-512.png`, p, 512));
      files.push({ name: `appearance/${kind}.svg`, data: enc(serializeProject(p)) });
    }
    files.push({ name: 'README.txt', data: enc('外观变体包：Default/Dark/Clear/Tinted 各 1024/512 PNG + SVG（满幅母版）。iOS 18 深色/染色图标在 Xcode 中将 dark-1024/tinted-1024 指派到 AppIcon 的 Dark/Tinted 槽位。') });
    files.push({ name: 'choices.md', data: enc(choicesMd(project, checks)) });
    zipDownload(`${fileBase()}-appearances.zip`, files);
    flash('外观变体包已导出（Default/Dark/Clear/Tinted）');
  };
  const saveProjectFile = () => {
    download(`${fileBase()}.icon.json`, new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }));
    pushRecent(project);
    dirtyRef.current = false;
    flash('工程 JSON 已保存');
  };
  useEffect(() => { saveRef.current = saveProjectFile; });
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
  const filteredTemplates = templates.filter((t) =>
    (tplCat === '全部' || t.category === tplCat)
    && (!tplQuery.trim() || `${t.name} ${t.category}`.toLowerCase().includes(tplQuery.trim().toLowerCase())));
  const layerQueryNorm = layerQuery.trim().toLowerCase();
  const visibleLayerRows = [...project.layers].reverse().filter((l) =>
    !layerQueryNorm || l.name.toLowerCase().includes(layerQueryNorm) || l.type.toLowerCase().includes(layerQueryNorm));
  const tinySelected = selected && Math.min(selected.w, selected.h) < 64;
  const gridSize = gridMode === '8x8' ? (dims.w / 8) * scale : gridStep * scale;

  return (
    <div className={`app ui-${uiMode}`}>
      <header className="toolbar">
        <div className="toolbar-row titlebar" data-tauri-drag-region>
        <div className="titlebar-left">
        <div className="brand" data-tauri-drag-region>
          <img className="brand-mark" src="brand-mark.svg" alt="" aria-hidden />
          <div><strong>解构坊 LogoStudio</strong><small>v0.7.1</small></div>
        </div>
        {moduleId === 'manual' && dirtyTick && <span className="dirty-dot" title="有未导出保存的修改（自动保存已生效）" aria-label="未保存修改" />}
        {moduleId === 'manual' && (
          <input className="project-name" value={project.name} aria-label="工程名"
            onChange={(e) => mutate((p) => { p.name = e.target.value; }, 'rename-project')} />
        )}
        </div>
        <div className="module-seg" role="tablist" aria-label="三大模块">
            {MODULES.map((m) => (
              <button key={m.id} role="tab" aria-selected={moduleId === m.id} title={m.hint}
                className={moduleId === m.id ? 'on' : ''} onClick={() => switchModule(m.id)}>{m.label}</button>
            ))}
          </div>
        <div className="titlebar-right" data-tauri-drag-region>
        {moduleId === 'manual' && (<>
        <button className="btn" title="新建空白工程（App 图标画板）" onClick={() => {
          if (!confirmOverwrite('新建空白工程')) return;
          const blank = cloneProject(templates[0].project);
          blank.name = '未命名'; blank.layers = []; blank.guides = []; blank.swatches = [];
          blank.mode = 'icon'; blank.bg = { fillType: 'gradient', c1: '#F2F2F2', c2: '#E2E2E2', angle: 135, radius: 228 };
          apply(blank); dirtyRef.current = false; setSelectedIds([]); goManual();
          flash('已新建空白工程，去组件库添加形状开始');
        }}>新建</button>
        <button className="btn" title="打开工程 JSON 文件（Ctrl+O）" onClick={() => fileRef.current?.click()}>打开</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void openProjectFile(f); e.target.value = ''; }} />
        <button className="btn" title="导出工程 JSON 文件（Ctrl+S；另有自动保存）" onClick={saveProjectFile}>保存</button>
        <div className="export-wrap">
          <button className="btn primary" aria-haspopup="menu" aria-expanded={exportOpen} title="导出菜单：SVG / PNG / 平台资产包 / 交付文件" onClick={() => { setExportOpen((v) => !v); setViewOpen(false); }}>导出 ▾</button>
          {exportOpen && (
            <div className="export-menu" role="menu">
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
              <span className="export-head">交付</span>
              <button onClick={() => { void exportPdf(); setExportOpen(false); }}>矢量 PDF</button>
              <button onClick={() => { void exportMonoReversed('mono'); setExportOpen(false); }}>单色黑版 SVG+PNG</button>
              <button onClick={() => { void exportMonoReversed('reversed'); setExportOpen(false); }}>反白版 SVG+PNG</button>
              <button onClick={() => { void exportScales(); setExportOpen(false); }}>PNG @1x/@2x/@3x</button>
              <button onClick={() => { setGuidelinesPreview(true); setExportOpen(false); }}>品牌规范预览</button>
              <button onClick={() => { exportGuidelines(); setExportOpen(false); }}>品牌规范 HTML（可打印）</button>
              <span className="export-head">构造图纸（辅助层始终包含）</span>
              <button onClick={() => { exportSheetSvg(); setExportOpen(false); }}>构造图纸 SVG</button>
              <button onClick={() => { void exportSheetPng(); setExportOpen(false); }}>构造图纸 PNG 2048</button>
              <button onClick={() => { setSheetPreview(true); setExportOpen(false); }}>构造图纸预览</button>
              <button onClick={() => { saveProjectFile(); setExportOpen(false); }}>工程 JSON</button>
            </div>
          )}
        </div>
        </>)}
        <div className="seg ui-mode-seg" role="tablist" aria-label="界面模式" title="简洁模式只显示核心功能；专业模式展开全部">
          <button role="tab" aria-selected={simple} className={simple ? 'on' : ''} onClick={() => switchUiMode('simple')}>简洁</button>
          <button role="tab" aria-selected={!simple} className={!simple ? 'on' : ''} onClick={() => switchUiMode('pro')}>专业</button>
        </div>
        <WindowControls getDirty={() => dirtyRef.current} onSave={saveProjectFile} />
        </div>
        </div>
        {moduleId === 'manual' && (
        <div className="toolbar-row">
        <div className="seg compact" title="画板模式">
          {(Object.keys(ARTBOARDS) as Project['mode'][]).map((m) => (
            <button key={m} className={project.mode === m ? 'on' : ''} onClick={() => switchMode(m)}>{ARTBOARDS[m].label}</button>
          ))}
        </div>
        <div className="tool-group">
          <button className="btn icon" title="撤销 Ctrl+Z" aria-label="撤销" disabled={hist.past === 0} onClick={undo}>↩</button>
          <button className="btn icon" title="重做 Ctrl+Shift+Z" aria-label="重做" disabled={hist.future === 0} onClick={redo}>↪</button>
        </div>
        <span className="size-label">{dims.w}×{dims.h}pt</span>
        <div className="tool-group">
          <button className="btn icon" title="缩小" aria-label="缩小" onClick={() => { manualZoomRef.current = true; setZoom((z) => Math.max(0.1, z / 1.15)); }}>−</button>
          <span className="zoom-label" title="画布滚轮缩放（朝光标），Shift+滚轮横移">{Math.round(zoom * 100)}%</span>
          <button className="btn icon" title="放大" aria-label="放大" onClick={() => { manualZoomRef.current = true; setZoom((z) => Math.min(8, z * 1.15)); }}>+</button>
          <button className="btn" title="适配窗口" onClick={fitZoom}>适配</button>
          <button className="btn zoom-extra" title="100% 显示" onClick={() => { manualZoomRef.current = true; setZoom(1); }}>100%</button>
          <button className="btn zoom-extra" title="缩放到选中图层并居中" disabled={!selected} onClick={() => {
            if (!selected) return;
            const z = Math.max(0.3, Math.min(2.2, (BASE * 0.8) / Math.max(selected.w, selected.h)));
            const sc = (BASE * z * (dims.w > dims.h ? 1.35 : 1)) / Math.max(dims.w, dims.h);
            setZoom(z);
            setPan({
              x: (dims.w / 2 - (selected.x + selected.w / 2)) * sc,
              y: (dims.h / 2 - (selected.y + selected.h / 2)) * sc,
            });
          }}>选区</button>
        </div>
        {!simple && <div className="export-wrap">
          <button className="btn" aria-haspopup="menu" aria-expanded={viewOpen} title="视图：网格/安全区/构造层/解构/线框/标尺/吸附/对称"
            onClick={() => { setViewOpen((v) => !v); setExportOpen(false); }}>视图 ▾</button>
          {viewOpen && (
            <div className="export-menu view-menu" role="menu">
              <button role="menuitemcheckbox" aria-checked={gridMode === 'fine'} onClick={() => setGridMode(gridMode === 'fine' ? 'off' : 'fine')}>{gridMode === 'fine' ? '✓ ' : ''}细网格 {gridStep}px</button>
              <button role="menuitemcheckbox" aria-checked={gridMode === '8x8'} onClick={() => setGridMode(gridMode === '8x8' ? 'off' : '8x8')}>{gridMode === '8x8' ? '✓ ' : ''}8×8 构造网格</button>
              <button role="menuitemcheckbox" aria-checked={showSafe} onClick={() => setShowSafe((v) => !v)}>{showSafe ? '✓ ' : ''}安全区</button>
              <button role="menuitemcheckbox" aria-checked={guidesShown} title="快捷键 G；普通导出永不包含辅助层" onClick={toggleGuidesVisible}>{guidesShown ? '✓ ' : ''}构造辅助层{guides.length ? `（${guides.length}）` : ''} G</button>
              <button role="menuitemcheckbox" aria-checked={deconstruct} title="灰填充 + 黑构造线" onClick={() => setDeconstruct((v) => !v)}>{deconstruct ? '✓ ' : ''}解构视图</button>
              <button role="menuitemcheckbox" aria-checked={wireframe} onClick={() => setWireframe((v) => !v)}>{wireframe ? '✓ ' : ''}线框视图</button>
              <button role="menuitemcheckbox" aria-checked={showRulers} title="从标尺拖出构造线" onClick={() => setShowRulers((v) => !v)}>{showRulers ? '✓ ' : ''}标尺</button>
              <button role="menuitemcheckbox" aria-checked={snapGrid} onClick={() => setSnapGrid((v) => !v)}>{snapGrid ? '✓ ' : ''}吸附网格 {gridStep}px</button>
              <span className="export-head">网格步长 / 安全区内缩</span>
              <div className="view-sym-row">
                {[32, 64, 128].map((v) => (
                  <button key={v} className={gridStep === v ? 'chip on' : 'chip'} onClick={() => setGridStep(v)}>{v}px</button>
                ))}
                {[0.06, 0.1, 0.16].map((v) => (
                  <button key={v} className={safeInset === v ? 'chip on' : 'chip'} onClick={() => setSafeInset(v)}>安全 {Math.round(v * 100)}%</button>
                ))}
              </div>
              <span className="export-head">对称绘制（新增形状/钢笔自动镜像）</span>
              <div className="view-sym-row">
                {([['off', '关'], ['vertical', '竖轴'], ['horizontal', '横轴']] as const).map(([id, label]) => (
                  <button key={id} className={symmetry === id ? 'chip on' : 'chip'}
                    onClick={() => setSymmetry(id)}>{label}</button>
                ))}
              </div>
            </div>
          )}
        </div>}
        {!simple && <button className="btn" title="快捷键表（?）" onClick={() => setHelpOpen(true)}>快捷键</button>}
        {simple && (
          <button className="btn checks-badge" title="验收检查摘要，点击切专业模式看详情"
            onClick={() => { switchUiMode('pro'); setRightTab('checks'); }}>
            {checks.some((c) => c.status === 'warn') ? `验收 ⚠ ${checks.filter((c) => c.status === 'warn').length}` : '验收 ✓'}
          </button>
        )}
        </div>
        )}
      </header>

      {simple && !guideDismissed && (
        <div className="beginner-guide" role="note">
          <span><b>新手三步</b>：1） 在灵感库选模板，或去 AI 生成 12 个候选　2） 回手工设计改文字和颜色　3） 点右上「导出」下载 PNG/SVG。更多功能切右上「专业」。</span>
          <button className="mini" aria-label="关闭新手引导" onClick={() => {
            setGuideDismissed(true);
            try { localStorage.setItem('logostudio-guide-dismissed', '1'); } catch { /* ignore */ }
          }}>知道了</button>
        </div>
      )}
      <div className={`workspace module-${moduleId}${moduleId === 'manual' ? ' with-rail' : ''}`}>
        {moduleId === 'manual' && (<>
        {(
          <nav className="tool-rail" aria-label="工具轨">
            <button className={tool === 'select' ? 'rail-btn on' : 'rail-btn'} title="选择 V：点选/Shift 多选/拖框"
              onClick={() => { setTool('select'); setPenDraft([]); }}>选择<span>V</span></button>
            {!simple && <button className={tool === 'pen' ? 'rail-btn on' : 'rail-btn'} title="钢笔 P：落锚点拖手柄，Enter 闭合"
              onClick={() => { setTool('pen'); flash('钢笔：点击落锚点，拖动拉手柄，点首锚点或 Enter 闭合，Esc 取消'); }}>钢笔<span>P</span></button>}
            <button className={tool === 'shape' ? 'rail-btn on' : 'rail-btn'} aria-haspopup="menu" aria-expanded={shapeFlyout}
              title="形状 R：点选形状后在画布拖拽绘制"
              onClick={() => { setTool('shape'); setShapeFlyout((v) => !v); }}>形状<span>R</span></button>
            <button className={tool === 'text' ? 'rail-btn on' : 'rail-btn'} title="文字 T：点击画布放置文字图层"
              onClick={() => { setTool('text'); setShapeFlyout(false); flash('文字：点击画布放置文字图层，Esc 取消'); }}>文字<span>T</span></button>
            <button className={tool === 'hand' ? 'rail-btn on' : 'rail-btn'} title="抓手 H：拖动画布平移"
              onClick={() => setTool('hand')}>抓手<span>H</span></button>
            <button className={tool === 'eyedropper' ? 'rail-btn on' : 'rail-btn'} title="吸管 I：点击画布取色，应用到选中图层并加入色板"
              onClick={() => { setTool('eyedropper'); flash('吸管：点击画布取色'); }}>吸管<span>I</span></button>
            <button className="rail-btn" title="复位视图：平移归零并适配窗口" onClick={() => {
              const alreadyFit = pan.x === 0 && pan.y === 0 && !manualZoomRef.current;
              setPan({ x: 0, y: 0 }); manualZoomRef.current = false; fitZoom();
              flash(alreadyFit ? '已是适配视图' : '视图已复位（适配窗口）');
            }}>复位</button>
          </nav>
        )}
        {moduleId === 'manual' && shapeFlyout && (
          <div className="shape-flyout" role="menu" aria-label="选择形状">
            {SHAPES.filter((x) => x.type !== 'text' && x.type !== 'mascot').map((x) => (
              <button key={x.type} role="menuitem" className={shapeType === x.type ? 'on' : ''}
                onClick={() => { setShapeType(x.type); setTool('shape'); setShapeFlyout(false); flash(`${x.label}：在画布上拖拽绘制，Esc 取消`); }}>{x.label}</button>
            ))}
            <button className="flyout-lib" onClick={() => { setShapeFlyout(false); goTab('components'); }}>打开组件库…</button>
          </div>
        )}
        <aside className="panel left">
          <nav className="tabs">
            {tabsOfModule(moduleId).map(({ id, label }) => (
              <button key={id} className={leftTab === id ? 'tab on' : 'tab'} title={label} onClick={() => goTab(id)}>{label}</button>
            ))}
          </nav>
          <div className="panel-body">
            {leftTab === 'components' && (
              <>
                <label className="check-row">
                  <input type="checkbox" checked={swapMode} onChange={(e) => setSwapMode(e.target.checked)} />
                  点击元素时替换选中符号（保留位置与颜色；关 = 新增图层）
                </label>
                <h3>形状与组件</h3>
                <div className="shape-grid">
                  {SHAPES.map((s) => (
                    <button key={s.type} className="shape-btn" title={`添加${s.label}图层`}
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
                <input className="search" aria-label="搜索基础元素" placeholder="搜索元素：轨道 / orbit / 徽章…" value={elementQuery}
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
                {filteredElements.length === 0 && <p className="hint">没有匹配的元素，换个关键词或分类。</p>}
                <h3>基础图标库（{glyphs.length}）</h3>
                <input className="search" aria-label="搜索基础图标" placeholder="搜索：相机 / camera / AI…" value={glyphQuery}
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
            {leftTab === 'components' && (
              <section className="import-panel">
                <h3>导入</h3>
                <p className="hint">SVG 解析为可编辑图层；图片置入为图片图层；也可直接 Ctrl+V 粘贴 SVG/图片。</p>
                <div className="draw-row">
                  <label className="btn small">导入 SVG
                    <input type="file" accept=".svg,image/svg+xml" hidden
                      onChange={async (e) => { const f = e.target.files?.[0]; if (f) importSvgText(await f.text(), '文件'); e.target.value = ''; }} />
                  </label>
                  <label className="btn small">置入图片
                    <input type="file" accept="image/*" hidden
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) placeImageFile(f); e.target.value = ''; }} />
                  </label>
                  <label className="btn small">图片提取色板
                    <input type="file" accept="image/*" hidden
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) void extractPaletteFromFile(f); e.target.value = ''; }} />
                  </label>
                </div>
              </section>
            )}
            {leftTab === 'components' && (
              <section className="trace-panel" id="trace-panel">
                <h3>草图描摹</h3>
                <p className="hint">导入手绘草图 PNG/JPG（或直接拖到画布上），阈值二值化后提取轮廓成矢量路径。</p>
                <label className="btn wide trace-import">
                  导入草图图片
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadTraceImage(f); e.target.value = ''; }} />
                </label>
                {traceImg && <>
                  <div className="trace-preview">
                    <img src={traceImg.url} alt={traceImg.name} />
                    {traceResult && traceResult.length > 0 && (
                      <svg viewBox={`0 0 ${traceImg.w} ${traceImg.h}`} preserveAspectRatio="xMidYMid meet">
                        <path d={polygonsToD(traceResult, traceSmooth)} fill={traceColor} fillRule="evenodd" fillOpacity={0.55} />
                      </svg>
                    )}
                  </div>
                  <p className="hint">{traceImg.name} · {traceImg.w}×{traceImg.h} · 轮廓组 {traceResult?.length ?? 0}</p>
                  <SliderField label="阈值" value={traceThreshold} min={20} max={245}
                    onChange={setTraceThreshold} />
                  <SliderField label="简化" value={traceSimplify} min={0.5} max={8} step={0.5}
                    onChange={setTraceSimplify} format={(v) => v.toFixed(1)} />
                  <label className="check-row">
                    <input type="checkbox" checked={traceInvert} onChange={(e) => setTraceInvert(e.target.checked)} />
                    反相（浅色线条/深色底）
                  </label>
                  <label className="check-row">
                    <input type="checkbox" checked={traceSmooth} onChange={(e) => setTraceSmooth(e.target.checked)} />
                    平滑成贝塞尔曲线
                  </label>
                  <ColorField label="填充色" value={traceColor} onChange={setTraceColor} />
                  <button className="btn primary wide" onClick={applyTrace}>生成矢量路径</button>
                </>}
              </section>
            )}
            {leftTab === 'layers' && (
              <>
                <p className="hint">列表上方是顶层。Shift 点选多选，画布拖框也可多选；悬停图层行显示排序/复制/删除。</p>
                <div className="layer-search">
                  <input className="search" placeholder="搜索图层：名称 / 类型（text、path…）" value={layerQuery}
                    aria-label="搜索图层" onChange={(e) => setLayerQuery(e.target.value)} />
                  {layerQuery && (
                    <button className="mini" title="清除搜索" onClick={() => setLayerQuery('')}>清除</button>
                  )}
                </div>
                {layerQueryNorm && (
                  <p className="hint">显示 {visibleLayerRows.length} / 共 {project.layers.length} 个图层</p>
                )}
                <div className="layer-list">
                  {visibleLayerRows.map((l) => (
                    <div key={l.id} className={`layer-row${selectedIds.includes(l.id) ? ' on' : ''}${l.visible ? '' : ' hidden-layer'}`}
                      tabIndex={0} role="button" aria-pressed={selectedIds.includes(l.id)} aria-label={`图层 ${l.name}`}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(l.id); setSelectedAnchor(null); }
                      }}
                      onClick={(e) => {
                        if (e.shiftKey) setSelectedIds((ids) => (ids.includes(l.id) ? ids.filter((i) => i !== l.id) : [...ids, l.id]));
                        else setSelectedId(l.id);
                        setSelectedAnchor(null);
                      }}>
                      <span className="layer-type">{LAYER_TYPE_LABEL[l.type] ?? l.type}</span>
                      <input className="layer-name" value={l.name} aria-label="图层名"
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => patchLayer(l.id, { name: e.target.value }, `rename-${l.id}`)} />
                      <button className="mini layer-act" title="上移一层" aria-label="上移一层" onClick={(e) => { e.stopPropagation(); moveLayerOrder(l.id, 1); }}>↑</button>
                      <button className="mini layer-act" title="下移一层" aria-label="下移一层" onClick={(e) => { e.stopPropagation(); moveLayerOrder(l.id, -1); }}>↓</button>
                      <button className="mini" title={l.visible ? '隐藏图层' : '显示图层'} aria-label={l.visible ? '隐藏图层' : '显示图层'}
                        onClick={(e) => { e.stopPropagation(); patchLayer(l.id, { visible: !l.visible }); }}>{l.visible ? '隐' : '显'}</button>
                      <button className="mini" title={l.locked ? '解锁图层' : '锁定图层'} aria-label={l.locked ? '解锁图层' : '锁定图层'}
                        onClick={(e) => { e.stopPropagation(); patchLayer(l.id, { locked: !l.locked }); }}>{l.locked ? '解' : '锁'}</button>
                      <button className="mini layer-act" title="复制 Ctrl+D" aria-label="复制图层" onClick={(e) => { e.stopPropagation(); duplicateLayer(l.id); }}>复</button>
                      <button className="mini danger layer-act" title="删除图层（可撤销）" aria-label="删除图层" onClick={(e) => { e.stopPropagation(); deleteLayer(l.id); }}>删</button>
                    </div>
                  ))}
                  {project.layers.length === 0 && (
                    <p className="hint">暂无图层。去「模板」载入一个，或在「组件」里添加形状/符号开始设计。</p>
                  )}
                  {project.layers.length > 0 && visibleLayerRows.length === 0 && (
                    <p className="hint">没有匹配「{layerQuery.trim()}」的图层，换个关键词或点「清除」。</p>
                  )}
                </div>
                <div className="layer-row bg-row" onClick={() => setSelectedId(null)}>
                  <span className="layer-type">背景</span>
                  <span className="layer-name-static">背景（点选编辑）{project.bg.transparent ? ' · 透明' : ''}</span>
                  <span className="swatch" style={{ background: project.bg.transparent ? 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/10px 10px' : `linear-gradient(135deg, ${project.bg.c1}, ${project.bg.c2})` }} />
                </div>
                <section className="construction-panel" id="construction-panel">
                  <h3>构造图 · 构造辅助层</h3>
                  <p className="hint">构造圆/线/框叠在作品上标示比例与曲率，拖动图层时自动吸附。辅助层只在编辑与构造图纸中出现，普通 PNG/SVG/资产包导出永不包含。</p>
                  <div className="draw-row">
                    <button className={`btn small toggle${guideDisplay.visible ? ' on' : ''}`} onClick={toggleGuidesVisible}
                      title="总开关（快捷键 G 或 Ctrl+;）">
                      {guideDisplay.visible ? '隐藏构造辅助层' : '显示构造辅助层'} G
                    </button>
                    <button className={`btn small toggle${deconstruct ? ' on' : ''}`}
                      title="灰填充 + 黑构造线，强制显示辅助层"
                      onClick={() => setDeconstruct((v) => !v)}>解构视图</button>
                    <button className={`btn small toggle${guideDisplay.locked ? ' on' : ''}`}
                      title="锁定后画布上拖不动辅助层，避免误拖"
                      onClick={() => patchGuideDisplay({ locked: !guideDisplay.locked })}>
                      {guideDisplay.locked ? '已锁定辅助层' : '锁定辅助层'}
                    </button>
                  </div>
                  <SliderField label="辅助层不透明度" value={Math.round(guideDisplay.opacity * 100)} min={10} max={100}
                    onChange={(v) => patchGuideDisplay({ opacity: v / 100 })} format={(v) => `${Math.round(v)}%`} />
                  <div className="draw-row" title="辅助层颜色">
                    <span className="hint">颜色</span>
                    {([['#1A1A1A', '黑'], ['#8A8A8A', '灰'], ['#D92D20', '绯红'], ['#0A84FF', '蓝']] as [string, string][]).map(([c, label]) => (
                      <button key={c} className={`chip${guideDisplay.color === c ? ' on' : ''}`}
                        title={`辅助层颜色：${label}`}
                        onClick={() => patchGuideDisplay({ color: c })}>
                        <span className="guide-color-dot" style={{ background: c }} />{label}
                      </button>
                    ))}
                  </div>
                  <h4>添加构造辅助层</h4>
                  <div className="draw-grid">
                    <button className="btn small" onClick={() => addGuides([makeGuide('circle', { cx: dims.w / 2, cy: dims.h / 2, r: Math.min(dims.w, dims.h) / 4 })], '已添加构造圆（拖圆心移动、拖右点改半径）')}>+ 构造圆</button>
                    <button className="btn small" onClick={() => addGuides([makeGuide('line', lineFromPoints(dims.w / 2, 0, 90))], '已添加构造线（拖线移动）')}>+ 构造线</button>
                    <button className="btn small" onClick={() => addGuides([makeGuide('frame', { x: dims.w * 0.15, y: dims.h * 0.15, w: dims.w * 0.7, h: dims.h * 0.7 })], '已添加构造框（拖框移动、拖右下角缩放）')}>+ 构造框</button>
                    <button className="btn small" disabled={!selected}
                      title="包围框 + 内切/外接圆 + 中心十字 + 圆角圆/锚点曲率圆"
                      onClick={() => selected && addGuides(guidesFromLayer(selected), `已从「${selected.name}」生成构造组`)}>从选中形状生成</button>
                  </div>
                  <h4>构造预设</h4>
                  <div className="draw-grid">
                    {GUIDE_PRESETS.map((preset) => (
                      <button key={preset.id} className="btn small" title={preset.hint}
                        onClick={() => addGuides(preset.build(dims.w, dims.h), `已添加「${preset.label}」（整组可拖动）`)}>{preset.label}</button>
                    ))}
                  </div>
                  <p className="hint">黄金比例构造多为后人反推，网格构造才是常用规范；构造图为比例说明，圆与曲线贴合程度取决于手动对齐。</p>
                  {guides.length === 0 && (
                    <p className="hint">暂无构造辅助层：点上方按钮添加，或从画布标尺拖出构造线。拖构造线移动，Shift+拖动旋转并吸附 15°。</p>
                  )}
                  {guides.length > 0 && <>
                    <h4>辅助层列表（{guides.length}）</h4>
                    <div className="layer-list guide-list">
                      {guides.map((g) => (
                        <div key={g.id} className={`layer-row${g.id === selectedGuideId ? ' on' : ''}${g.visible ? '' : ' hidden-layer'}`}
                          onClick={() => setSelectedGuideId(g.id)}>
                          <span className="layer-type">{g.kind === 'circle' ? '圆' : g.kind === 'line' ? '线' : '框'}</span>
                          <span className="layer-name-static">{g.name}{g.groupName ? ` · ${g.groupName}` : ''}</span>
                          <button className="mini" title={g.visible ? '隐藏这一条' : '显示这一条'}
                            onClick={(e) => { e.stopPropagation(); patchGuide(g.id, { visible: !g.visible }); }}>{g.visible ? '隐' : '显'}</button>
                          <button className="mini" title="虚线/实线"
                            onClick={(e) => { e.stopPropagation(); patchGuide(g.id, { dashed: !g.dashed }); }}>{g.dashed ? '实' : '虚'}</button>
                          <button className="mini danger" title={g.groupId ? '删除整组' : '删除'}
                            onClick={(e) => { e.stopPropagation(); deleteGuide(g); }}>删</button>
                        </div>
                      ))}
                    </div>
                    <button className="btn small" onClick={() => { mutate((p) => { p.guides = []; }); setSelectedGuideId(null); flash('构造辅助层已清空'); }}>清空全部辅助层</button>
                  </>}
                  {selectedGuide && (
                    <div className="guide-props">
                      <h4>{selectedGuide.name} 参数</h4>
                      {selectedGuide.kind === 'circle' && <>
                        <SliderField label="圆心 X" value={Math.round(selectedGuide.cx ?? 0)} min={-200} max={dims.w + 200}
                          onChange={(v) => patchGuide(selectedGuide.id, { cx: v })} />
                        <SliderField label="圆心 Y" value={Math.round(selectedGuide.cy ?? 0)} min={-200} max={dims.h + 200}
                          onChange={(v) => patchGuide(selectedGuide.id, { cy: v })} />
                        <SliderField label="半径 r" value={Math.round(selectedGuide.r ?? 0)} min={8} max={Math.max(dims.w, dims.h)}
                          onChange={(v) => patchGuide(selectedGuide.id, { r: v })} />
                      </>}
                      {selectedGuide.kind === 'line' && <>
                        <SliderField label="方向角" value={Math.round(selectedGuide.angle ?? 0)} min={0} max={180}
                          onChange={(v) => patchGuide(selectedGuide.id, { angle: v })} format={(v) => `${Math.round(v)}°`} />
                        <SliderField label="偏移 offset" value={Math.round(selectedGuide.offset ?? 0)} min={-Math.max(dims.w, dims.h)} max={Math.max(dims.w, dims.h)}
                          onChange={(v) => patchGuide(selectedGuide.id, { offset: v })} />
                        <p className="hint">画布上拖线移动；Shift+拖动绕抓取点旋转，方向角吸附 15°。</p>
                        <div className="chips">
                          {([[0, '水平'], [90, '垂直'], [45, '45°'], [137.5, '黄金角 137.5°']] as [number, string][]).map(([ang, label]) => (
                            <button key={label} className="chip"
                              onClick={() => patchGuide(selectedGuide.id, { angle: ang })}>{label}</button>
                          ))}
                        </div>
                      </>}
                      {selectedGuide.kind === 'frame' && <>
                        <SliderField label="框 X" value={Math.round(selectedGuide.x ?? 0)} min={-200} max={dims.w}
                          onChange={(v) => patchGuide(selectedGuide.id, { x: v })} />
                        <SliderField label="框 Y" value={Math.round(selectedGuide.y ?? 0)} min={-200} max={dims.h}
                          onChange={(v) => patchGuide(selectedGuide.id, { y: v })} />
                        <SliderField label="框宽" value={Math.round(selectedGuide.w ?? 0)} min={24} max={dims.w * 1.5}
                          onChange={(v) => patchGuide(selectedGuide.id, { w: v })} />
                        <SliderField label="框高" value={Math.round(selectedGuide.h ?? 0)} min={24} max={dims.h * 1.5}
                          onChange={(v) => patchGuide(selectedGuide.id, { h: v })} />
                      </>}
                    </div>
                  )}
                  <h4>构造图纸导出</h4>
                  <label className="stack-field"><span>设计师 Designer</span>
                    <input value={sheet.designer} onChange={(e) => patchSheet({ designer: e.target.value })} /></label>
                  <label className="stack-field"><span>品牌 Brand</span>
                    <input value={sheet.brand} onChange={(e) => patchSheet({ brand: e.target.value })} /></label>
                  <label className="stack-field"><span>日期 Date</span>
                    <input value={sheet.date} onChange={(e) => patchSheet({ date: e.target.value })} /></label>
                  <label className="stack-field"><span>REFERENCE 说明</span>
                    <textarea className="prompt-box" rows={4} value={sheet.reference}
                      onChange={(e) => patchSheet({ reference: e.target.value })} /></label>
                  <label className="check-row">
                    <input type="checkbox" checked={sheet.finalMono}
                      onChange={(e) => patchSheet({ finalMono: e.target.checked })} />
                    右下成稿用单色黑（关 = 原色）
                  </label>
                  <div className="draw-row">
                    <button className="btn small" onClick={() => setSheetPreview(true)}>图纸预览</button>
                    <button className="btn small" onClick={exportSheetSvg}>导出图纸 SVG</button>
                    <button className="btn small" onClick={() => void exportSheetPng()}>导出图纸 PNG 2048</button>
                  </div>
                </section>
              </>
            )}
          </div>
        </aside>
        <main className="center" ref={centerRef}>
          {showRulers && (() => {
            const step = [16, 32, 64, 128, 256, 512].find((v) => v * scale >= 56) ?? 512;
            const ticks = (offset: number, span: number) => {
              const start = Math.floor((-offset / scale) / step) * step;
              const end = start + Math.ceil(span / scale / step + 1) * step;
              return Array.from({ length: Math.max(0, Math.floor((end - start) / step) + 1) }, (_, i) => start + i * step);
            };
            return (<>
              <div className="ruler-corner" title="标尺（视图菜单可隐藏）" />
              <div className="ruler ruler-x" title="从标尺向下拖出横构造线"
                style={{ backgroundSize: `${(step / 4) * scale}px 100%`, backgroundPosition: `${boardOffset.x}px 0` }}
                onPointerDown={(e) => startRulerDrag(e, 'x')}>
                {ticks(boardOffset.x, boardOffset.wellW).map((v) => (
                  <span key={v} style={{ left: boardOffset.x + v * scale }}>{v}</span>
                ))}
              </div>
              <div className="ruler ruler-y" title="从标尺向右拖出竖构造线"
                style={{ bottom: `calc(100% - ${boardOffset.wellH}px)`,
                  backgroundSize: `100% ${(step / 4) * scale}px`, backgroundPosition: `0 ${boardOffset.y}px` }}
                onPointerDown={(e) => startRulerDrag(e, 'y')}>
                {ticks(boardOffset.y, boardOffset.wellH).map((v) => (
                  <span key={v} style={{ top: boardOffset.y + v * scale }}>{v}</span>
                ))}
              </div>
            </>);
          })()}
          <div className={`canvas-scroll${showRulers ? ' with-rulers' : ''}`}>
            <div className={`board${!deconstruct && project.bg.transparent && appearance !== 'dark' && appearance !== 'tinted' ? ' checker' : ''}${tool === 'pen' ? ' pen-mode' : ''}${tool === 'hand' ? ' hand-mode' : ''}`}
              ref={boardRef}
              style={{ width: dims.w * scale, height: dims.h * scale, transform: `translate(${pan.x}px, ${pan.y}px)` }}
              onPointerDown={onBoardPointerDown}
              onPointerMove={onPointerMove} onPointerUp={onPointerUp}
              onDoubleClick={() => { if (tool === 'pen' && penDraft.length >= 2) finishPen(penDraft.length >= 3); }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f && f.type.startsWith('image/')) placeImageFile(f);
              }}>
              <div className="board-svg" style={{ borderRadius: (deconstruct ? 0 : project.mode === 'icon' ? project.bg.radius : 0) * scale }}
                dangerouslySetInnerHTML={{ __html: canvasSvg }} />
              {builder && (
                <svg className="edit-overlay builder-overlay" viewBox={`0 0 ${dims.w} ${dims.h}`}>
                  {builder.regions.map((r) => (
                    <path key={r.id} fillRule="evenodd"
                      d={r.mp.map((poly) => poly.map((ring) =>
                        ring.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + ' Z').join(' ')).join(' ')}
                      fill={builder.picked.includes(r.id) ? 'rgba(217,45,32,0.45)' : 'rgba(10,132,255,0.18)'}
                      stroke={builder.picked.includes(r.id) ? '#D92D20' : '#0A84FF'}
                      strokeWidth={2 / scale}
                      style={{ pointerEvents: 'all', cursor: 'pointer' }}
                      onPointerDown={(e) => { e.stopPropagation(); toggleBuilderRegion(r.id); }} />
                  ))}
                </svg>
              )}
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
                  className={`hit${selectedIds.includes(l.id) ? ' selected' : ''}${l.locked ? ' locked' : ''}`}
                  style={{
                    left: l.x * scale, top: l.y * scale, width: l.w * scale, height: l.h * scale,
                    transform: `rotate(${l.rotation}deg)`,
                    pointerEvents: tool !== 'select' ? 'none' : undefined,
                  }}
                  onPointerDown={(e) => onLayerPointerDown(e, l, 'move')}>
                  {l.id === selectedId && !l.locked && <>
                    <span className="handle rotate" title="拖动旋转（Shift 吸附 15°）"
                      onPointerDown={(e) => onLayerPointerDown(e, l, 'rotate')} />
                    <span className="handle resize" title="拖动缩放（Shift 锁定宽高比）"
                      onPointerDown={(e) => onLayerPointerDown(e, l, 'resize')} />
                  </>}
                </div>
              ))}

              {guidesShown && guides.length > 0 && (
                <svg className="edit-overlay guide-overlay" viewBox={`0 0 ${dims.w} ${dims.h}`}
                  style={{ opacity: deconstruct ? 1 : guideDisplay.opacity }}>
                  {guides.filter((g) => g.visible).map((g) => {
                    const color = deconstruct ? '#1A1A1A' : guideDisplay.color;
                    const sel = g.id === selectedGuideId;
                    const common = {
                      fill: 'none', stroke: sel ? '#0A84FF' : color,
                      strokeWidth: (sel ? 2.4 : 1.6) / scale,
                      strokeDasharray: g.dashed ? `${8 / scale} ${6 / scale}` : undefined,
                      style: { pointerEvents: 'stroke' as const, cursor: guideDisplay.locked ? 'default' : 'move' },
                      onPointerDown: (e: React.PointerEvent) => onGuidePointerDown(e, g, 'move'),
                    };
                    if (g.kind === 'circle') return (
                      <g key={g.id}>
                        <circle cx={g.cx} cy={g.cy} r={g.r} {...common} />
                        <circle cx={g.cx} cy={g.cy} r={4 / scale} fill={color} stroke="none"
                          style={{ pointerEvents: 'all', cursor: guideDisplay.locked ? 'default' : 'move' }}
                          onPointerDown={(e) => onGuidePointerDown(e, g, 'move')} />
                        {!guideDisplay.locked && (
                          <circle cx={(g.cx ?? 0) + (g.r ?? 0)} cy={g.cy} r={6 / scale} className="handle-dot"
                            onPointerDown={(e) => onGuidePointerDown(e, g, 'resize')} />
                        )}
                      </g>
                    );
                    if (g.kind === 'frame') return (
                      <g key={g.id}>
                        <rect x={g.x} y={g.y} width={g.w} height={g.h} {...common} />
                        {!guideDisplay.locked && (
                          <rect x={(g.x ?? 0) + (g.w ?? 0) - 6 / scale} y={(g.y ?? 0) + (g.h ?? 0) - 6 / scale}
                            width={12 / scale} height={12 / scale} className="anchor-dot"
                            onPointerDown={(e) => onGuidePointerDown(e, g, 'resize')} />
                        )}
                      </g>
                    );
                    const [[x1, y1], [x2, y2]] = lineEndpoints(g, dims.w, dims.h);
                    return <line key={g.id} x1={x1} y1={y1} x2={x2} y2={y2} {...common} />;
                  })}
                </svg>
              )}
              {smartLines.x !== undefined && <div className="smart-line vertical" style={{ left: smartLines.x * scale }} />}
              {smartLines.y !== undefined && <div className="smart-line horizontal" style={{ top: smartLines.y * scale }} />}
              {shapeDraft && shapeDraft.w > 2 && (
                <div className="shape-draft" style={{
                  left: shapeDraft.x * scale, top: shapeDraft.y * scale,
                  width: shapeDraft.w * scale, height: shapeDraft.h * scale,
                }} />
              )}
              {marquee && (
                <div className="marquee" style={{
                  left: Math.min(marquee.x0, marquee.x1) * scale,
                  top: Math.min(marquee.y0, marquee.y1) * scale,
                  width: Math.abs(marquee.x1 - marquee.x0) * scale,
                  height: Math.abs(marquee.y1 - marquee.y0) * scale,
                }} />
              )}
              {(tool === 'pen' && penDraft.length > 0) && (
                <svg className="edit-overlay" viewBox={`0 0 ${dims.w} ${dims.h}`}>
                  <path d={anchorsToD(penDraft.map((a) => ({
                    x: (a.x / dims.w) * 100, y: (a.y / dims.h) * 100,
                    hIn: a.hIn ? [(a.hIn[0] / dims.w) * 100, (a.hIn[1] / dims.h) * 100] as [number, number] : null,
                    hOut: a.hOut ? [(a.hOut[0] / dims.w) * 100, (a.hOut[1] / dims.h) * 100] as [number, number] : null,
                  })), false)}
                    transform={`scale(${dims.w / 100} ${dims.h / 100})`}
                    fill="none" stroke="#0A84FF" strokeWidth={2 / scale} vectorEffect="non-scaling-stroke" />
                  {penDraft.map((a, i) => (
                    <g key={i}>
                      {a.hOut && <line x1={a.x} y1={a.y} x2={a.x + a.hOut[0]} y2={a.y + a.hOut[1]} stroke="#0A84FF" strokeWidth={1 / scale} />}
                      {a.hOut && <circle cx={a.x + a.hOut[0]} cy={a.y + a.hOut[1]} r={4 / scale} fill="#FFFFFF" stroke="#0A84FF" strokeWidth={1.5 / scale} />}
                      {a.hIn && <circle cx={a.x + a.hIn[0]} cy={a.y + a.hIn[1]} r={4 / scale} fill="#FFFFFF" stroke="#0A84FF" strokeWidth={1.5 / scale} />}
                      <rect x={a.x - 5 / scale} y={a.y - 5 / scale} width={10 / scale} height={10 / scale}
                        fill={i === 0 ? '#0A84FF' : '#FFFFFF'} stroke="#0A84FF" strokeWidth={1.5 / scale} />
                    </g>
                  ))}
                </svg>
              )}
              {tool === 'select' && selected?.type === 'path' && selected.pathAnchors && (
                <svg className="edit-overlay anchor-overlay" viewBox={`0 0 ${dims.w} ${dims.h}`}>
                  <path d={anchorsToD(selected.pathAnchors, !!selected.pathClosed)}
                    transform={`translate(${selected.x + selected.w / 2} ${selected.y + selected.h / 2}) rotate(${selected.rotation}) scale(${selected.flipX ? -1 : 1} 1) translate(${-selected.w / 2} ${-selected.h / 2}) scale(${selected.w / 100} ${selected.h / 100})`}
                    fill="none" stroke="#0A84FF" strokeWidth={6} strokeOpacity={0.25}
                    style={{ pointerEvents: 'stroke', cursor: 'copy' }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      insertAnchorAt(selected, boardPoint(e.clientX, e.clientY));
                    }} />
                  {selected.pathAnchors.map((a, i) => {
                    const pt = localNormToBoard(selected, a.x, a.y);
                    const hInPt = a.hIn ? localNormToBoard(selected, a.x + a.hIn[0], a.y + a.hIn[1]) : null;
                    const hOutPt = a.hOut ? localNormToBoard(selected, a.x + a.hOut[0], a.y + a.hOut[1]) : null;
                    const anchorDown = (kind: 'anchor' | 'hIn' | 'hOut') => (e: React.PointerEvent) => {
                      e.stopPropagation();
                      if (kind === 'anchor' && e.altKey) { toggleAnchorSmooth(selected, i); return; }
                      setSelectedAnchor(i);
                      anchorDragRef.current = { kind, index: i, snapshot: cloneProject(projectRef.current) };
                      (e.target as Element).setPointerCapture(e.pointerId);
                    };
                    return (
                      <g key={i}>
                        {hInPt && <line x1={pt[0]} y1={pt[1]} x2={hInPt[0]} y2={hInPt[1]} stroke="#0A84FF" strokeWidth={1 / scale} />}
                        {hOutPt && <line x1={pt[0]} y1={pt[1]} x2={hOutPt[0]} y2={hOutPt[1]} stroke="#0A84FF" strokeWidth={1 / scale} />}
                        {hInPt && <circle cx={hInPt[0]} cy={hInPt[1]} r={5 / scale} className="handle-dot"
                          onPointerDown={anchorDown('hIn')} onPointerMove={onPointerMove} onPointerUp={onPointerUp} />}
                        {hOutPt && <circle cx={hOutPt[0]} cy={hOutPt[1]} r={5 / scale} className="handle-dot"
                          onPointerDown={anchorDown('hOut')} onPointerMove={onPointerMove} onPointerUp={onPointerUp} />}
                        <rect x={pt[0] - 6 / scale} y={pt[1] - 6 / scale} width={12 / scale} height={12 / scale}
                          className={`anchor-dot${selectedAnchor === i ? ' on' : ''}`}
                          onPointerDown={anchorDown('anchor')} onPointerMove={onPointerMove} onPointerUp={onPointerUp} />
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
          </div>
          <div className="preview-strip">
            <div className="platform-badges">
              <span className="platform-badge">{ARTBOARDS[project.mode].label}</span>
              <span className="platform-badge">{dims.w}×{dims.h}{project.bg.transparent ? ' · 透明' : ''}</span>
            </div>
            <span className="preview-label">小尺寸检查</span>
            {([[180, 44], [120, 40], [64, 32], [32, 16]] as const).map(([s, shown]) => (
              <figure key={s} className="preview-item" title={`${s}px 导出尺寸的缩小预览（显示 ${shown}px）`}>
                <span className="preview-chip light">
                  <span className="masked" style={{ width: shown, height: shown }}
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
            {(([['props', '属性'], ['system', '设计系统'], ['variants', '变体快照'], ['checks', '验收']] as [RightTab, string][])
              .filter(([id]) => !simple || id === 'props')).map(([id, label]) => (
              <button key={id} className={rightTab === id ? 'tab on' : 'tab'} title={label} onClick={() => setRightTab(id)}>
                {label}{id === 'checks' && checks.some((c) => c.status === 'warn') ? ` (${checks.filter((c) => c.status === 'warn').length})` : ''}
              </button>
            ))}
          </nav>
          <div className="panel-body">
            {rightTab === 'props' && (
              <details className="draw-panel" open={drawOpen ?? selectedIds.length >= 2} onToggle={(e) => setDrawOpen((e.target as HTMLDetailsElement).open)}>
                <summary className="draw-summary">绘制操作{selectedIds.length > 1 ? ` · 已选 ${selectedIds.length} 个图层` : selected ? ` · ${selected.name}` : '（布尔/对齐/镜像…）'}</summary>
                <p className="hint">Shift 点选/拖框多选；钢笔 P 落锚点拖手柄；锚点 Alt+点击切换平滑/尖角，双击路径段加锚点，Delete 删锚点。</p>
                <div className="draw-grid" title="布尔运算（差集=顶层主体减其余；挖负形时把挖洞形放主体下层）">
                  {(Object.keys(BOOLEAN_LABELS) as BooleanOp[]).map((op) => (
                    <button key={op} className="btn small" disabled={selectedIds.length < 2} title={selectedIds.length < 2 ? '先 Shift 点选或拖框选中至少 2 个图层' : BOOLEAN_LABELS[op]}
                      onClick={() => void runBoolean(op)}>{BOOLEAN_LABELS[op]}</button>
                  ))}
                </div>
                {!builder ? (
                  <div className="draw-row">
                    <button className="btn small" disabled={selectedIds.length < 2}
                      title="把重叠形状切成原子区域，点选合并或删除（最多 8 层）"
                      onClick={() => void startShapeBuilder()}>形状构建器</button>
                    <span className="hint">切分重叠区，点选合并/删除</span>
                  </div>
                ) : (
                  <div className="builder-box">
                    <p className="hint">形状构建器：{builder.regions.length} 个区域，已选 {builder.picked.length}。点画布区域或列表切换选择。</p>
                    <div className="layer-list">
                      {builder.regions.map((r, i) => (
                        <button key={r.id} className={`layer-row${builder.picked.includes(r.id) ? ' on' : ''}`}
                          onClick={() => toggleBuilderRegion(r.id)}>
                          <span className="layer-name-static">区域 {i + 1}</span>
                          <span className="layer-type">面积 {Math.round(r.area)}</span>
                        </button>
                      ))}
                    </div>
                    <div className="draw-grid">
                      <button className="btn small" disabled={!builder.picked.length}
                        onClick={() => void finishShapeBuilder('merge')}>合并所选区域</button>
                      <button className="btn small" disabled={!builder.picked.length}
                        onClick={() => void finishShapeBuilder('delete')}>删除所选区域</button>
                      <button className="btn small" onClick={() => setBuilder(null)}>取消构建器</button>
                    </div>
                  </div>
                )}
                <div className="draw-row">
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => void runStrokeOutline()}>描边转轮廓</button>
                  <label className="offset-input">偏移
                    <input type="number" value={offsetVal} step={4}
                      onChange={(e) => setOffsetVal(Number(e.target.value) || 0)} />px
                  </label>
                  <button className="btn small" disabled={!selectedIds.length || offsetVal === 0}
                    onClick={() => void runOffset(offsetVal)}>应用偏移</button>
                </div>
                <p className="hint">偏移正数外扩、负数内缩（圆角连接）。</p>
                <div className="draw-grid" title="对齐（多选相对选区，单选相对画板）">
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runAlign('left', '左')}>左对齐</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runAlign('centerX', '水平居中')}>水平居中</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runAlign('right', '右')}>右对齐</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runAlign('top', '顶')}>顶对齐</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runAlign('middleY', '垂直居中')}>垂直居中</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runAlign('bottom', '底')}>底对齐</button>
                </div>
                <div className="draw-grid">
                  <button className="btn small" disabled={selectedIds.length < 3} title={selectedIds.length < 3 ? '分布需要至少 3 个图层' : '水平等距分布'} onClick={() => runDistribute('x')}>水平分布</button>
                  <button className="btn small" disabled={selectedIds.length < 3} title={selectedIds.length < 3 ? '分布需要至少 3 个图层' : '垂直等距分布'} onClick={() => runDistribute('y')}>垂直分布</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runMirrorCopy('vertical')}>竖轴镜像复制</button>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runMirrorCopy('horizontal')}>横轴镜像复制</button>
                </div>
                <div className="draw-row">
                  <label className="offset-input">圆角 r
                    <input type="number" value={radiusVal} min={0} max={480} step={8}
                      onChange={(e) => setRadiusVal(Number(e.target.value) || 0)} />
                  </label>
                  <button className="btn small" disabled={!selectedIds.length} onClick={() => runRadiusUnify('selected')}>统一选中</button>
                  <button className="btn small" onClick={() => runRadiusUnify('all')}>统一全部</button>
                </div>
                <div className="draw-grid">
                  <button className="btn small" disabled={selectedIds.length < 2} title="Ctrl+G" onClick={groupSelected}>编组</button>
                  <button className="btn small" disabled={!selectedIds.length} title="Ctrl+Shift+G" onClick={ungroupSelected}>解组</button>
                  <button className="btn small" disabled={!selected} title="Ctrl+Alt+C" onClick={copyStyle}>复制样式</button>
                  <button className="btn small" disabled={!selectedIds.length} title="Ctrl+Alt+V" onClick={pasteStyle}>粘贴样式</button>
                  <button className="btn small" disabled={!selectedIds.length} title="Ctrl+Shift+D：按上次偏移复制" onClick={repeatTransform}>重复变换</button>
                  <button className="btn small" disabled={!selected || selected.type !== 'text'}
                    title="Inter Bold 拉丁字形转矢量轮廓" onClick={() => void textToOutlineLayer()}>文字转轮廓</button>
                  <button className="btn small" disabled={!selected || selected.type !== 'text'}
                    title="中文兜底：渲染后描摹，精度近似" onClick={() => void textTraceOutline()}>描摹近似轮廓</button>
                  <button className="btn small" title="版本快照（本地保存，可恢复）" onClick={saveSnapshot}>存快照</button>
                </div>
                <h4 className="sub-h">字标组合预设</h4>
                <div className="draw-grid">
                  {([['horizontal', '横版组合'], ['vertical', '竖版组合'], ['wordmark', '纯字标'], ['mark', '纯图形']] as const).map(([kind, label]) => (
                    <button key={kind} className="btn small" onClick={() => {
                      apply(wordmarkLockup(projectRef.current, kind));
                      setSelectedIds([]);
                      flash(`已应用字标组合：${label}（可撤销）`);
                    }}>{label}</button>
                  ))}
                </div>
                {selectedIds.length > 1 && (
                  <div className="draw-row">
                    <button className="btn small" onClick={duplicateSelected}>复制所选</button>
                    <button className="btn small danger" onClick={deleteSelected}>删除所选</button>
                  </div>
                )}
              </details>
            )}
            {rightTab === 'props' && (selectedIds.length > 1 ? (
              <section>
                <h3>多选 {selectedIds.length} 个图层</h3>
                <p className="hint">拖动画布上任一选中图层可整组移动；方向键微调、Ctrl+D 复制、Delete 删除均作用于整组。布尔/对齐/分布/镜像在上方绘制操作里。</p>
                <div className="layer-list">
                  {selectedLayers.map((l) => (
                    <div key={l.id} className="layer-row on">
                      <span className="layer-type">{LAYER_TYPE_LABEL[l.type] ?? l.type}</span>
                      <span className="layer-name-static">{l.name}</span>
                    </div>
                  ))}
                </div>
              </section>
            ) : selected ? (
              <LayerProps layer={selected} artboard={dims}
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
                  <SliderField label="背景圆角" value={project.bg.radius} min={0} max={480}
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
                <h3>全局色板</h3>
                <p className="hint">点色块应用到选中图层并建立引用；改色板颜色会传播到所有引用图层。CMYK 为近似换算；Pantone 为专有数据不提供色号。</p>
                <div className="swatch-list">
                  {(project.swatches ?? []).map((sw) => (
                    <div key={sw.id} className="swatch-row">
                      <button className="swatch-main" title={`${colorReadout(sw.color)}，点击应用到选中`}
                        onClick={() => applySwatch(sw.id)}>
                        <span className="swatch big" style={{ background: sw.color }} />
                        <span className="palette-meta"><b>{sw.name}</b><small>{colorReadout(sw.color)}</small></span>
                      </button>
                      <input type="color" value={sw.color} title="编辑色板（传播到引用图层）"
                        onChange={(e) => editSwatch(sw.id, e.target.value.toUpperCase())} />
                      <button className="mini danger" title="删除此全局色" onClick={() => mutate((p) => {
                        p.swatches = (p.swatches ?? []).filter((x) => x.id !== sw.id);
                        for (const l of p.layers) if (l.swatchId === sw.id) l.swatchId = undefined;
                      })}>删</button>
                    </div>
                  ))}
                  {(project.swatches ?? []).length === 0 && <p className="hint">暂无全局色：用吸管取色、图片提取，或从选中图层添加。</p>}
                </div>
                <div className="draw-row">
                  <button className="btn small" disabled={!selected} onClick={() => selected && mutate((p) => {
                    p.swatches = [...(p.swatches ?? []), newSwatch(selected.c1, selected.name)];
                  })}>选中色加入色板</button>
                  <button className="btn small" disabled={!(project.swatches?.length)} onClick={() => {
                    download(`${fileBase()}-palette.gpl`, new Blob([swatchesToGpl(project.swatches ?? [], project.name)], { type: 'text/plain' }));
                    flash('GPL 色板已导出');
                  }}>导出 GPL</button>
                  <button className="btn small" disabled={!(project.swatches?.length)} onClick={() => {
                    download(`${fileBase()}-palette.json`, new Blob([swatchesToJson(project.swatches ?? [])], { type: 'application/json' }));
                    flash('JSON 色板已导出');
                  }}>导出 JSON</button>
                  <button className="btn small" disabled={!(project.swatches?.length)} onClick={() => {
                    download(`${fileBase()}-palette.ase`, new Blob([swatchesToAse(project.swatches ?? []) as BlobPart], { type: 'application/octet-stream' }));
                    flash('ASE 色板已导出（Adobe）');
                  }}>导出 ASE</button>
                </div>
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
                  <button key={r} className="chip" disabled={!selected || (selected.type !== 'rect' && selected.type !== 'ring')}
                    title={selected && selected.type !== 'rect' && selected.type !== 'ring' ? '圆角只对矩形/圆环生效' : `圆角 r${r}`}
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
                <h3>标志变体</h3>
                <p className="hint">主标志/横版/竖版/图标/单色/反白，点选载入编辑（可撤销）。</p>
                <div className="variant-grid">
                  {generateLogoVariants(project).map((v) => (
                    <button key={v.id} className="tpl-card" title={`载入${v.label}`}
                      onClick={() => {
                        if (!confirmOverwrite(`载入${v.label}变体`)) return;
                        apply(cloneProject(v.project)); dirtyRef.current = false;
                        setSelectedIds([]); flash(`已载入${v.label}变体`);
                      }}>
                      <span className={`tpl-thumb${v.project.bg.transparent ? ' checker' : ''}`}
                        dangerouslySetInnerHTML={{ __html: serializeProject(v.project, 160) }} />
                      <span className="tpl-name">{v.label}</span>
                    </button>
                  ))}
                </div>
                <h3>版本快照（{snapshots.length}/12）</h3>
                <p className="hint">本地自动保存工程（刷新/崩溃后恢复上次状态）；快照为命名版本，最多保留 12 个，超限移除最旧。</p>
                <button className="btn wide" onClick={saveSnapshot}>保存当前快照</button>
                <div className="layer-list">
                  {snapshots.map((snap) => (
                    <div key={snap.id} className="layer-row">
                      <span className="layer-name-static" title={snap.name}>{snap.name}</span>
                      <button className="mini" title="恢复此快照（可撤销）" onClick={() => restoreSnapshot(snap.id)}>恢复</button>
                      <button className="mini" title="重命名快照" onClick={() => renameSnapshot(snap.id)}>改名</button>
                      <button className="mini danger" title="删除快照" onClick={() => deleteSnapshot(snap.id)}>删</button>
                    </div>
                  ))}
                  {snapshots.length === 0 && <p className="hint">暂无快照。重要节点点「保存当前快照」留一版。</p>}
                </div>
                <h3>概念变体</h3>
                <p className="hint">从当前设计一键生成 6 个变体（配色 + 效果 + 背景），点选应用，可撤销。</p>
                <button className="btn primary wide" onClick={() => setVariants(generateVariants(projectRef.current))}>生成 6 个变体</button>
                <div className="variant-grid">
                  {variants.map((v) => (
                    <button key={v.id} className="tpl-card" title={`应用变体：${v.label}`}
                      onClick={() => {
                        if (!confirmOverwrite(`应用变体「${v.label}」`)) return;
                        apply(cloneProject(v.project)); dirtyRef.current = false;
                        flash(`已应用变体「${v.label}」`);
                      }}>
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
                    {c.status === 'warn' && (c.id === 'safezone' || c.id === 'bleed') && (
                      <div className="check-fix">
                        <button className="btn small" title="把可见图层整体缩放并居中到安全区内（可撤销）"
                          onClick={fitToSafeZone}>缩放居中到安全区</button>
                      </div>
                    )}
                    {c.status === 'warn' && c.id === 'shell' && (
                      <div className="check-fix">
                        <button className="btn small" title="背景圆角改为 0，iOS 母版满幅直角（可撤销）"
                          onClick={() => { mutate((p) => { p.bg.radius = 0; }); flash('背景已改为直角满幅（可撤销）'); }}>
                          改为直角满幅
                        </button>
                      </div>
                    )}
                    {c.id === 'mono-test' && (
                      <div className="check-fix">
                        <button className="btn small" title="导出单色黑版 SVG+PNG，确认单色下轮廓成立"
                          onClick={() => void exportMonoReversed('mono')}>生成单色版</button>
                      </div>
                    )}
                  </article>
                ))}
                <h3>交付导出</h3>
                <div className="draw-grid">
                  <button className="btn small" onClick={() => void exportPdf()}>矢量 PDF</button>
                  <button className="btn small" onClick={() => void exportMonoReversed('mono')}>单色黑版</button>
                  <button className="btn small" onClick={() => void exportMonoReversed('reversed')}>反白版</button>
                  <button className="btn small" onClick={() => void exportScales()}>@1x/@2x/@3x</button>
                  <button className="btn small" onClick={() => setGuidelinesPreview(true)}>品牌规范预览</button>
                  <button className="btn small" onClick={exportGuidelines}>品牌规范 HTML</button>
                </div>
                <p className="hint">EPS 不导出（专有生态格式），请用 SVG/PDF；Pantone 色号为专有数据，不提供近似冒充。</p>
                <h3>外观变体导出</h3>
                <p className="hint">核心形状不变。外观包一次导出 Default/Dark/Clear/Tinted 四套 PNG+SVG；iOS 包内含 dark/tinted 1024。</p>
                <div className="draw-grid">
                  <button className="btn small" onClick={() => void exportAppearancePack()}>导出外观变体包</button>
                  <button className="btn small" onClick={() => { setAppearance('dark'); flash('已切换 Dark 外观预览'); }}>Dark 预览</button>
                  <button className="btn small" onClick={() => { setAppearance('clear'); flash('已切换 Clear 玻璃外观预览'); }}>Clear 预览</button>
                  <button className="btn small" onClick={() => { setAppearance('tinted'); flash('已切换 Tinted 外观预览'); }}>Tinted 预览</button>
                </div>
              </section>
            )}
          </div>
        </aside>
        </>)}
        <div className="ai-keepalive" hidden={moduleId !== 'ai'}>
          {!simple && visitedTabsAll.includes('recipes') && (
            <div className="ai-module" hidden={leftTab !== 'recipes'}>
              <Suspense fallback={<p className="hint">面板加载中…</p>}>
                <RecipePanel key={recipeOpenId ?? 'default'} flash={flash} hint={recipeHint} initialOpenId={recipeOpenId}
                  header={(<nav className="tabs ai-tabs" aria-label="AI 生成页签">
              {tabsOfModule('ai').map(({ id, label }) => (
                <button key={id} className={leftTab === id ? 'tab on' : 'tab'} title={label} onClick={() => goTab(id)}>{label}</button>
              ))}
            </nav>)} onUseLocal={() => goTab('auto')} />
              </Suspense>
            </div>
          )}
          {(simple || visitedTabsAll.includes('auto')) && (
            <div className="ai-module" hidden={!simple && leftTab !== 'auto'}>
              <Suspense fallback={<p className="hint">面板加载中…</p>}>
                <AutoPanel header={(<nav className="tabs ai-tabs" aria-label="AI 生成页签">
              {tabsOfModule('ai').map(({ id, label }) => (
                <button key={id} className={leftTab === id ? 'tab on' : 'tab'} title={label} onClick={() => goTab(id)}>{label}</button>
              ))}
            </nav>)} onLoad={loadProject} flash={flash}
                  onMarkSelected={(id) => mutate((p) => { p.selectedOption = id; })} />
              </Suspense>
            </div>
          )}
        </div>
        <main className="insp-workspace" aria-label="灵感库" hidden={moduleId !== 'inspiration'}>
          <div className="insp-head">
            <nav className="tabs insp-tabs" aria-label="灵感库页签">
              {tabsOfModule('inspiration').map(({ id, label }) => (
                <button key={id} className={leftTab === id ? 'tab on' : 'tab'} title={label} onClick={() => goTab(id)}>{label}</button>
              ))}
            </nav>
            {leftTab === 'templates' && (
              <input className="search insp-search" aria-label="搜索模板" placeholder={`搜索 ${templates.length} 个原创模板…`}
                value={tplQuery} onChange={(e) => setTplQuery(e.target.value)} />
            )}
          </div>
          <div className="insp-scroll">
            {leftTab === 'templates' && (<div className="tpl-wall">
              <>
                {recent.length > 0 && <>
                  <div className="wall-head"><h3>最近工程</h3><span className="hint">{recent.length} 个本地工程</span></div>
                  <div className="tpl-grid">{recent.map((r, i) => (
                    <button key={i} className="tpl-card" title={`打开最近工程「${r.name}」`}
                      onClick={() => loadProject(r)}>
                      <span className={`tpl-thumb${r.bg.transparent ? ' checker' : ''}`}
                        dangerouslySetInnerHTML={{ __html: serializeProject(r, 160) }} />
                      <span className="tpl-name">{r.name}</span>
                      <span className="tpl-cat">{ARTBOARDS[r.mode].label} · {r.layers.length} 图层</span>
                    </button>
                  ))}</div>
                </>}
                <div className="chips">{templateCategories.map((c) => (
                  <button key={c} className={tplCat === c ? 'chip on' : 'chip'} onClick={() => setTplCat(c)}>{c}</button>
                ))}</div>
                <div className="wall-head"><h3>原创矢量模板</h3><span className="hint">{filteredTemplates.length} / {templates.length} 个原创模板，点选查看详情，载入为可编辑图层二次设计。</span></div>
                <div className="tpl-grid">
                  {filteredTemplates.map((t) => (
                    <button key={t.id} className="tpl-card" title={`${t.name} · ${t.category}`}
                      onClick={() => setTplDetailId(t.id)}>
                      <span className={`tpl-thumb${t.project.bg.transparent ? ' checker' : ''}`}
                        dangerouslySetInnerHTML={{ __html: serializeProject(t.project, 160) }} />
                      <span className="tpl-name">{t.name}</span>
                      <span className="tpl-cat">{t.category} · {ARTBOARDS[t.project.mode].label} · {t.project.layers.length} 图层</span><span className="tpl-use">使用模板</span>
                    </button>
                  ))}
                </div>
              </>
            </div>)}
            {visitedTabsAll.includes('inspiration') && (
              <div hidden={leftTab !== 'inspiration'}><Suspense fallback={<p className="hint">面板加载中…</p>}><InspirationPanel
                onApplyPalette={(c1, c2) => { applyPaletteColors(c1, c2); goManual(); }}
                onApplyStyle={(effectId, paletteIndex) => {
                  applyEffect(effectId, 'all');
                  if (paletteIndex !== undefined) applyPalette(paletteIndex, 'all');
                  goManual();
                }}
                onGenerate={(title, recipeId) => { setRecipeHint(title); setRecipeOpenId(recipeId); setModuleId('ai'); goTab('recipes'); }}
                flash={flash} /></Suspense></div>
            )}
            {visitedTabsAll.includes('specs') && <div hidden={leftTab !== 'specs'}><Suspense fallback={<p className="hint">面板加载中…</p>}><SpecPanel onApplyPreset={(seed) => { applySpecPreset(seed); goManual(); }} flash={flash} /></Suspense></div>}
            {visitedTabsAll.includes('showcase') && <div hidden={leftTab !== 'showcase'}><Suspense fallback={<p className="hint">面板加载中…</p>}><ShowcasePanel project={project} flash={flash}
              onSheetPreview={() => setSheetPreview(true)} onSheetSvg={exportSheetSvg}
              onSheetPng={() => void exportSheetPng()} /></Suspense></div>}
          </div>
        </main>
      </div>
      {tplDetailId && (() => {
        const t = templates.find((x) => x.id === tplDetailId);
        if (!t) return null;
        return (
          <div className="sheet-preview-backdrop" role="dialog" aria-modal="true" aria-label={`模板详情 ${t.name}`}
            onClick={() => setTplDetailId(null)}>
            <div className="sheet-preview insp-detail" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-preview-head"><b>{t.name}</b>
                <span className="hint">{t.category} · {ARTBOARDS[t.project.mode].label} · {t.project.layers.length} 图层</span>
                <button className="btn small" onClick={() => setTplDetailId(null)}>关闭</button></div>
              <div className="insp-detail-body">
                <span className={`insp-detail-thumb${t.project.bg.transparent ? ' checker' : ''}`}
                  dangerouslySetInnerHTML={{ __html: serializeProject(t.project, 360) }} />
                <p className="hint">载入为可编辑图层，改名/换色/换符号即可二次设计。</p>
                <div className="concept-actions">
                  <button className="btn primary small" onClick={() => { setTplDetailId(null); loadProject(t.project); }}>使用模板</button>
                  <button className="btn small" onClick={() => {
                    setTplDetailId(null); setRecipeHint(t.name); setRecipeOpenId(undefined);
                    setModuleId('ai'); goTab('recipes');
                  }}>以此生成</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {msg && <div className="toast-fixed" role="status" aria-live="polite">{msg}</div>}
      {helpOpen && (
        <div className="sheet-preview-backdrop" onClick={() => setHelpOpen(false)}>
          <div className="sheet-preview help-modal" role="dialog" aria-modal="true" aria-label="键盘快捷键" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-preview-head"><b>键盘快捷键</b>
              <span className="hint">撤销历史 {hist.past} 步可撤销 / {hist.future} 步可重做；命名版本见「变体」页快照</span>
              <button className="btn small" onClick={() => setHelpOpen(false)}>关闭</button></div>
            <div className="help-body">
              {([
                ['V / P / H / I', '选择 / 钢笔 / 抓手 / 吸管取色'],
                ['G 或 Ctrl+;', '显示/隐藏构造辅助层'],
                ['Ctrl+Z / Ctrl+Shift+Z', '撤销 / 重做'],
                ['Ctrl+D / Ctrl+Shift+D', '复制 / 重复变换复制'],
                ['Ctrl+G / Ctrl+Shift+G', '编组 / 解组'],
                ['Ctrl+Alt+C / Ctrl+Alt+V', '复制样式 / 粘贴样式'],
                ['Ctrl+] / Ctrl+[', '上移一层 / 下移一层'],
                ['Shift+点选 / 拖框', '多选'],
                ['Shift+拖缩放柄', '锁定宽高比缩放'],
                ['Shift+拖构造线', '旋转构造线（吸附 15°）'],
                ['方向键（Shift ×10）', '微调位置'],
                ['Delete', '删除图层（选中锚点时删锚点）'],
                ['Alt+点击锚点', '平滑/尖角切换'],
                ['双击路径段', '插入锚点'],
                ['Enter / Esc（钢笔）', '闭合路径 / 取消'],
                ['Ctrl+S / Ctrl+O', '保存工程 JSON / 打开工程'],
                ['Ctrl+A', '全选可见图层'],
                ['Ctrl+C / Ctrl+V', '复制 / 粘贴图层（无复制时粘贴剪贴板 SVG/图片）'],
                ['?', '打开本表'],
              ] as [string, string][]).map(([key, desc]) => (
                <div key={key} className="help-row"><kbd>{key}</kbd><span>{desc}</span></div>
              ))}
            </div>
          </div>
        </div>
      )}
      {guidelinesPreview && (
        <div className="sheet-preview-backdrop" onClick={() => setGuidelinesPreview(false)}>
          <div className="sheet-preview guidelines-modal" role="dialog" aria-modal="true" aria-label="品牌规范预览" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-preview-head"><b>品牌规范预览</b>
              <span className="hint">主标志/变体/安全区/品牌色/字体/构造图/错误用法</span>
              <button className="btn small" onClick={exportGuidelines}>导出 HTML</button>
              <button className="btn small" onClick={() => setGuidelinesPreview(false)}>关闭</button></div>
            <iframe className="guidelines-frame" title="品牌规范"
              srcDoc={buildBrandGuidelinesHtml(project)} />
          </div>
        </div>
      )}
      {sheetPreview && (
        <div className="sheet-preview-backdrop" onClick={() => setSheetPreview(false)}>
          <div className="sheet-preview" role="dialog" aria-modal="true" aria-label="构造图纸预览" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-preview-head">
              <b>构造图纸预览</b>
              <span className="hint">辅助层始终包含在图纸中；普通 PNG/SVG 导出永不包含</span>
              <button className="btn small" onClick={exportSheetSvg}>导出 SVG</button>
              <button className="btn small" onClick={() => void exportSheetPng()}>导出 PNG 2048</button>
              <button className="btn small" onClick={() => setSheetPreview(false)}>关闭</button>
            </div>
            <div className="sheet-preview-body" dangerouslySetInnerHTML={{ __html: sheetSvg }} />
          </div>
        </div>
      )}
    </div>
  );
}
