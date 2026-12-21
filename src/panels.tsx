import { useEffect, useMemo, useRef, useState } from 'react';
import {
  palettes, serializeProject, typePresets, type Layer, type Project,
} from './model.ts';
import { colorReadout } from './essentials.ts';
import { templates } from './templates.ts';
import {
  CORE_CONCEPTS, INDUSTRY_CHIPS, STYLE_CHIPS, buildImagePrompt, combineConcepts,
  generateConcepts, replaceConcept, type Concept, type GenInput,
} from './generator.ts';
import {
  filterInspiration, inspirationSeeds, type UserInspiration,
} from './inspiration.ts';
import { designSystems, specCategories, type DesignSystemSeed } from './designSystems.ts';
import {
  IP_BACKGROUNDS, IP_SPECIES, buildIpPrompt, generateIpConcepts, ipDirections,
  type IpDirection, type IpInput,
} from './ipMascot.ts';
import { buildShowcaseHtml, recommendShowcase, showcaseBgs } from './showcase.ts';
import { RECIPES, recipeForSeed } from './recipes.ts';
import { download, svgToPng } from './icon.ts';
import {
  generateAiConcepts, loadAiSettings, saveAiSettings,
  type AiConcept, type AiSettings,
} from './ai.ts';

/* ---------- 通用小组件 ---------- */
export function NumField({ label, value, onChange, min, max, suffix }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string;
}) {
  return (
    <label className="num-field"><span>{label}</span>
      <input type="number" value={Math.round(value * 100) / 100} min={min} max={max}
        onChange={(e) => { const v = Number(e.target.value); if (!Number.isNaN(v)) onChange(v); }} />
      {suffix && <em>{suffix}</em>}
    </label>
  );
}
export function SliderField({ label, value, min, max, step = 1, onChange, format }: {
  label: string; value: number; min: number; max: number; step?: number;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <div className="slider-field"><span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <b>{format ? format(value) : Math.round(value)}</b>
    </div>
  );
}
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000';
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="color-field"><span>{label}</span>
      <input type="color" value={hex} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <input type="text" value={draft ?? value} spellCheck={false}
        onChange={(e) => {
          const v = e.target.value.toUpperCase();
          if (!/^#[0-9A-F]{0,6}$/.test(v)) return;
          setDraft(v);
          // 只在完整合法 HEX 时提交，避免中间态写入图层
          if (/^#[0-9A-F]{6}$/.test(v)) onChange(v);
          else if (/^#[0-9A-F]{3}$/.test(v)) onChange('#' + v.slice(1).split('').map((c) => c + c).join(''));
        }}
        onBlur={() => setDraft(null)} />
      <small className="color-readout">{colorReadout(hex)}</small>
    </label>
  );
}

/* ---------- 图层属性 ---------- */
export function LayerProps({ layer, onPatch, onDuplicate, onDelete, artboard = { w: 1024, h: 1024 } }: {
  layer: Layer;
  artboard?: { w: number; h: number };
  onPatch: (patch: Partial<Layer>, coalesce?: string) => void;
  onDuplicate: () => void; onDelete: () => void;
}) {
  const eyes: [string, string][] = [['round', '圆眼'], ['happy', '笑眼'], ['wink', '眨眼'], ['sleepy', '困眼'], ['star', '星星眼'], ['pill', '胶囊眼'], ['dot', '点点眼'], ['halflid', '半耷眼'], ['brows', '决心眉']];
  const mouths: [string, string][] = [['smile', '微笑'], ['open', '张嘴'], ['cat', '猫嘴'], ['flat', '平嘴'], ['o', 'O 嘴']];
  return (
    <section>
      <h3>{layer.name} <small className="type-tag">{layer.type}</small></h3>
      <div className="num-grid">
        <NumField label="X" value={layer.x} onChange={(v) => onPatch({ x: v })} />
        <NumField label="Y" value={layer.y} onChange={(v) => onPatch({ y: v })} />
        <NumField label="宽" value={layer.w} min={8} onChange={(v) => onPatch({ w: Math.max(8, v) })} />
        <NumField label="高" value={layer.h} min={8} onChange={(v) => onPatch({ h: Math.max(8, v) })} />
        <NumField label="旋转" value={layer.rotation} suffix="°" onChange={(v) => onPatch({ rotation: v })} />
        <NumField label="不透明" value={Math.round(layer.opacity * 100)} min={0} max={100} suffix="%"
          onChange={(v) => onPatch({ opacity: Math.max(0, Math.min(100, v)) / 100 })} />
      </div>
      <div className="align-row">
        <button className="btn small" onClick={() => onPatch({ x: 0 })}>左</button>
        <button className="btn small" onClick={() => onPatch({ x: (artboard.w - layer.w) / 2 })}>水平居中</button>
        <button className="btn small" onClick={() => onPatch({ x: artboard.w - layer.w })}>右</button>
        <button className="btn small" onClick={() => onPatch({ y: 0 })}>上</button>
        <button className="btn small" onClick={() => onPatch({ y: (artboard.h - layer.h) / 2 })}>垂直居中</button>
        <button className="btn small" onClick={() => onPatch({ y: artboard.h - layer.h })}>下</button>
        <button className="btn small" onClick={() => onPatch({ flipX: !layer.flipX })}>水平翻转</button>
        <button className="btn small" onClick={() => onPatch({ flipY: !layer.flipY })}>垂直翻转</button>
        <button className="btn small" onClick={() => onPatch({ rotation: (layer.rotation + 90) % 360 })}>旋转 90°</button>
      </div>
      <h3>填充</h3>
      {layer.type === 'path' && <>
        <p className="hint">{layer.pathAnchors
          ? `钢笔路径 · ${layer.pathAnchors.length} 个锚点 · ${layer.pathClosed ? '闭合' : '开放'}。画布上拖锚点/手柄，Alt+点击切换平滑/尖角，双击路径段加锚点，选中锚点后 Delete 删除。`
          : `多边形路径（布尔/偏移/描摹结果）· ${layer.pathPolygons?.length ?? 0} 个轮廓组。`}</p>
        <label className="check-row">
          <input type="checkbox" checked={!!layer.fillNone}
            onChange={(e) => onPatch({ fillNone: e.target.checked })} />
          无填充（只描边）
        </label>
        {layer.pathPolygons && (
          <label className="check-row">
            <input type="checkbox" checked={!!layer.pathSmooth}
              onChange={(e) => onPatch({ pathSmooth: e.target.checked })} />
            平滑曲线渲染
          </label>
        )}
      </>}
      {(layer.type === 'image' || layer.type === 'svg') && (
        <p className="hint">{layer.type === 'image' ? '图片图层' : 'SVG 图层'}内容自带颜色，填充/渐变不生效；可用阴影、贴纸描边与不透明度。</p>
      )}
      {layer.type !== 'image' && layer.type !== 'svg' && <>
      <div className="seg">
        <button className={layer.fillType === 'solid' ? 'on' : ''} onClick={() => onPatch({ fillType: 'solid' })}>纯色</button>
        <button className={layer.fillType === 'gradient' ? 'on' : ''} onClick={() => onPatch({ fillType: 'gradient' })}>渐变</button>
      </div>
      <ColorField label="颜色 1" value={layer.c1} onChange={(v) => onPatch({
        c1: v,
        gradientStops: layer.gradientStops?.length
          ? layer.gradientStops.map((s, i) => (i === 0 ? { ...s, color: v } : s)) : layer.gradientStops,
      }, `c1-${layer.id}`)} />
      {layer.fillType === 'gradient' && <>
        <ColorField label="颜色 2" value={layer.c2} onChange={(v) => onPatch({
          c2: v,
          gradientStops: layer.gradientStops?.length
            ? layer.gradientStops.map((s, i, a) => (i === a.length - 1 ? { ...s, color: v } : s)) : layer.gradientStops,
        }, `c2-${layer.id}`)} />
        <div className="seg">
          <button className={(layer.gradientType ?? 'linear') === 'linear' ? 'on' : ''}
            onClick={() => onPatch({ gradientType: 'linear' })}>线性渐变</button>
          <button className={layer.gradientType === 'radial' ? 'on' : ''}
            onClick={() => onPatch({ gradientType: 'radial' })}>径向渐变</button>
        </div>
        {(layer.gradientType ?? 'linear') === 'linear' && (
          <SliderField label="渐变角度" value={layer.angle} min={0} max={360} onChange={(v) => onPatch({ angle: v }, `angle-${layer.id}`)} format={(v) => `${Math.round(v)}°`} />
        )}
        <h4 className="sub-h">渐变色标</h4>
        {(layer.gradientStops ?? [{ offset: 0, color: layer.c1 }, { offset: 1, color: layer.c2 }]).map((stop, i, arr) => (
          <div key={i} className="gradient-stop-row">
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(stop.color) ? stop.color : '#000000'}
              onChange={(e) => onPatch({ gradientStops: arr.map((x, j) => (j === i ? { ...x, color: e.target.value.toUpperCase() } : x)) })} />
            <input type="range" min={0} max={100} value={Math.round(stop.offset * 100)}
              onChange={(e) => onPatch({ gradientStops: arr.map((x, j) => (j === i ? { ...x, offset: Number(e.target.value) / 100 } : x)) })} />
            <b>{Math.round(stop.offset * 100)}%</b>
            <button className="mini danger" disabled={arr.length <= 2}
              onClick={() => onPatch({ gradientStops: arr.filter((_, j) => j !== i) })}>删</button>
          </div>
        ))}
        <button className="btn small" onClick={() => {
          const arr = layer.gradientStops ?? [{ offset: 0, color: layer.c1 }, { offset: 1, color: layer.c2 }];
          onPatch({ gradientStops: [...arr, { offset: 0.5, color: layer.c2 }] });
        }}>+ 添加色标</button>
      </>}
      </>}
      <h3>描边与圆角</h3>
      <ColorField label="描边色" value={layer.strokeColor} onChange={(v) => onPatch({ strokeColor: v }, `sc-${layer.id}`)} />
      <SliderField label="描边宽" value={layer.strokeWidth} min={0} max={90} onChange={(v) => onPatch({ strokeWidth: v }, `sw-${layer.id}`)} />
      {(layer.type === 'rect' || layer.type === 'ring') && (
        <SliderField label={layer.type === 'ring' ? '环厚度' : '圆角'} value={layer.radius} min={0} max={480} onChange={(v) => onPatch({ radius: v, cornerRadii: undefined }, `radius-${layer.id}`)} />
      )}
      {layer.type === 'rect' && <>
        <h4 className="sub-h">四角半径（左上/右上/右下/左下）</h4>
        <div className="num-grid">
          {(['左上', '右上', '右下', '左下'] as const).map((label, i) => (
            <NumField key={label} label={label} min={0} max={480}
              value={(layer.cornerRadii ?? [layer.radius, layer.radius, layer.radius, layer.radius])[i]}
              onChange={(v) => {
                const next = [...(layer.cornerRadii ?? [layer.radius, layer.radius, layer.radius, layer.radius])] as [number, number, number, number];
                next[i] = Math.max(0, v);
                onPatch({ cornerRadii: next });
              }} />
          ))}
        </div>
      </>}
      {(layer.type === 'polygon' || layer.type === 'star') && <>
        <SliderField label={layer.type === 'star' ? '星角数' : '边数'} value={layer.sides ?? (layer.type === 'star' ? 5 : 6)}
          min={3} max={16} onChange={(v) => onPatch({ sides: Math.round(v) }, `sides-${layer.id}`)} />
        {layer.type === 'star' && (
          <SliderField label="内半径比" value={Math.round((layer.innerRatio ?? 0.45) * 100)} min={10} max={90}
            onChange={(v) => onPatch({ innerRatio: v / 100 }, `inner-${layer.id}`)} format={(v) => `${Math.round(v)}%`} />
        )}
      </>}
      <h3>阴影、高光与贴纸描边</h3>
      <SliderField label="阴影模糊" value={layer.shadowBlur} min={0} max={120} onChange={(v) => onPatch({ shadowBlur: v }, `sb-${layer.id}`)} />
      <SliderField label="阴影偏移 Y" value={layer.shadowY} min={-60} max={80} onChange={(v) => onPatch({ shadowY: v }, `sy-${layer.id}`)} />
      <SliderField label="阴影不透明" value={layer.shadowOpacity} min={0} max={1} step={0.01} onChange={(v) => onPatch({ shadowOpacity: v }, `so-${layer.id}`)} format={(v) => v.toFixed(2)} />
      <ColorField label="阴影色" value={layer.shadowColor} onChange={(v) => onPatch({ shadowColor: v }, `shc-${layer.id}`)} />
      <SliderField label="顶部高光" value={layer.gloss} min={0} max={1} step={0.01} onChange={(v) => onPatch({ gloss: v }, `gloss-${layer.id}`)} format={(v) => v.toFixed(2)} />
      <SliderField label="贴纸描边宽" value={layer.stickerWidth} min={0} max={60} onChange={(v) => onPatch({ stickerWidth: v }, `sticker-${layer.id}`)} />
      {layer.stickerWidth > 0 && <ColorField label="贴纸描边色" value={layer.stickerColor} onChange={(v) => onPatch({ stickerColor: v }, `stc-${layer.id}`)} />}
      {layer.type === 'text' && <>
        <h3>文字</h3>
        <textarea className="prompt-box" rows={2} value={layer.text ?? ''} aria-label="文字内容" onChange={(e) => onPatch({ text: e.target.value }, `text-${layer.id}`)} />
        <div className="align-row">
          <button className="btn small" onClick={() => onPatch({ text: (layer.text ?? '').toUpperCase() })}>大写</button>
          <button className="btn small" onClick={() => onPatch({ text: (layer.text ?? '').toLowerCase() })}>小写</button>
          <button className="btn small" onClick={() => onPatch({ text: (layer.text ?? '').replace(/\b\w/g, (c) => c.toUpperCase()) })}>首字母大写</button>
        </div>
        <h4 className="sub-h">字体</h4>
        <div className="chips">{typePresets.map((t) => (
          <button key={t.id} className={layer.fontFamily === t.id ? 'chip on' : 'chip'}
            style={{ fontFamily: t.family }}
            onClick={() => onPatch({ fontFamily: t.id, fontWeight: t.weight, letterSpacing: t.spacing })}>{t.name}</button>
        ))}</div>
        <SliderField label="字号" value={layer.fontSize ?? 320} min={40} max={900} onChange={(v) => onPatch({ fontSize: v }, `fs-${layer.id}`)} />
        <SliderField label="字重" value={layer.fontWeight ?? 800} min={300} max={900} step={100} onChange={(v) => onPatch({ fontWeight: v }, `fw-${layer.id}`)} />
        <SliderField label="字距" value={layer.letterSpacing ?? 0} min={-20} max={80} onChange={(v) => onPatch({ letterSpacing: v }, `ls-${layer.id}`)} />
        <SliderField label="行高" value={Math.round((layer.lineHeight ?? 1.15) * 100)} min={80} max={200}
          onChange={(v) => onPatch({ lineHeight: v / 100 }, `lh-${layer.id}`)} format={(v) => (v / 100).toFixed(2)} />
        <div className="seg">
          {([['left', '左对齐'], ['center', '居中'], ['right', '右对齐']] as const).map(([id, label]) => (
            <button key={id} className={(layer.textAlign ?? 'center') === id ? 'on' : ''}
              onClick={() => onPatch({ textAlign: id })}>{label}</button>
          ))}
        </div>
        <p className="hint">多行文字直接回车换行。文字转轮廓在绘制操作面板。</p>
      </>}
      {layer.type === 'mascot' && <>
        <h3>吉祥物脸</h3>
        <p className="hint">眼睛/嘴巴颜色取「描边色」，腮红取「颜色 1」。</p>
        <div className="chips">{eyes.map(([id, label]) => (
          <button key={id} className={layer.eyes === id ? 'chip on' : 'chip'} onClick={() => onPatch({ eyes: id as Layer['eyes'] })}>{label}</button>
        ))}</div>
        <div className="chips">{mouths.map(([id, label]) => (
          <button key={id} className={layer.mouth === id ? 'chip on' : 'chip'} onClick={() => onPatch({ mouth: id as Layer['mouth'] })}>{label}</button>
        ))}
          <button className={layer.cheeks ? 'chip on' : 'chip'} onClick={() => onPatch({ cheeks: !layer.cheeks })}>腮红</button>
        </div>
      </>}
      <div className="align-row">
        <button className="btn" onClick={onDuplicate}>复制图层</button>
        <button className="btn danger" onClick={onDelete}>删除图层</button>
      </div>
    </section>
  );
}

/* ---------- 自动生成 + 候选对比 ---------- */
export function AutoPanel({ onLoad, onMarkSelected, flash }: {
  onLoad: (p: Project, optionId?: string) => void;
  onMarkSelected?: (optionId: string) => void;
  flash: (s: string) => void;
}) {
  const [name, setName] = useState('Lumo');
  const [industry, setIndustry] = useState('科技 AI 工具');
  const [coreConcepts, setCoreConcepts] = useState<string[]>(['连接']);
  const [styles, setStyles] = useState<string[]>(['几何', '渐变']);
  const [primary, setPrimary] = useState('#2563EB');
  const [mode, setMode] = useState<Project['mode']>('logo');
  const [seed, setSeed] = useState(1);
  const [replaceCount, setReplaceCount] = useState(0);
  const [concepts, setConcepts] = useState<Concept[]>(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has('ip')) return generateIpConcepts({ speciesId: 'cat', bgHex: IP_BACKGROUNDS[0].hex, seed: 1 });
    return q.has('generate')
      ? generateConcepts({ name: 'Lumo', industry: '科技 AI 工具', concepts: ['连接'], styles: ['几何', '渐变'], primary: '#2563EB', mode: 'logo', seed: 1 }, 12)
      : [];
  });
  const [pinned, setPinned] = useState<Concept[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [readability, setReadability] = useState(false);
  const [compare, setCompare] = useState(false);
  const [promptPlatform, setPromptPlatform] = useState<'ios' | 'macos' | 'android' | 'web'>('ios');
  const [prompt, setPrompt] = useState('');
  const ipParam = new URLSearchParams(window.location.search).has('ip');
  const [genMode, setGenMode] = useState<'logo' | 'ip'>(ipParam ? 'ip' : 'logo');
  const [ipSpecies, setIpSpecies] = useState('cat');
  const [ipCustom, setIpCustom] = useState('');
  const [ipPromise, setIpPromise] = useState('');
  const [ipBg, setIpBg] = useState(IP_BACKGROUNDS[0].hex);
  const [ipTwoColor, setIpTwoColor] = useState(false);
  const [ipDirs, setIpDirs] = useState<IpDirection[]>(() => ipParam
    ? ipDirections({ speciesId: 'cat', bgHex: IP_BACKGROUNDS[0].hex, seed: 1 }) : []);
  const [ipPicked, setIpPicked] = useState<('A' | 'B' | 'C')[]>(['A', 'B', 'C']);
  const [conceptsAreIp, setConceptsAreIp] = useState(ipParam);
  const ipInput = (): IpInput => ({
    speciesId: ipSpecies, customLabel: ipCustom, promise: ipPromise,
    bgHex: ipBg, twoColor: ipTwoColor, seed,
  });

  const input = (): GenInput => ({ name, industry, concepts: coreConcepts, styles, primary, mode, seed });
  const generate = (nextSeed = seed) => {
    setConcepts(generateConcepts({ ...input(), seed: nextSeed }, 12));
    setConceptsAreIp(false);
    setSelected(null);
  };
  const proposeIpDirections = () => {
    setIpDirs(ipDirections(ipInput()));
    setIpPicked(['A', 'B', 'C']);
  };
  const generateIp = (nextSeed = seed) => {
    const picked = ipPicked.length ? ipPicked : (['A', 'B', 'C'] as const);
    setConcepts(generateIpConcepts({ ...ipInput(), seed: nextSeed }, [...picked]));
    setConceptsAreIp(true);
    setSelected(null);
  };
  const toggleIn = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const downloadConcept = async (c: Concept, kind: 'png' | 'svg') => {
    const svg = serializeProject(c.project);
    if (kind === 'svg') download(`${name}-${c.id}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
    else download(`${name}-${c.id}.png`, await svgToPng(svg, 1024));
    flash(`${c.id} 已下载`);
  };

  const all = [...pinned, ...concepts.filter((c) => !pinned.some((p) => p.id === c.id && p.label === c.label))];
  const comparePair = pinned.slice(0, 2);

  return (
    <section>
      <h3>自动生成（本地规则 · 无需 Key）</h3>
      <div className="seg" role="tablist" aria-label="生成模式">
        <button className={genMode === 'logo' ? 'on' : ''} onClick={() => setGenMode('logo')}>通用 Logo</button>
        <button className={genMode === 'ip' ? 'on' : ''} onClick={() => setGenMode('ip')}>IP 吉祥物</button>
      </div>
      {genMode === 'ip' && <>
        <p className="hint">极简 IP：单一大轮廓（4–7 个大形状）、恰好三色、左下探入占 85–95%。
          先出 3 个方向，勾选后每方向生成 2 个候选（A1/A2/B1/B2/C1/C2），一次交付全部、不筛选。</p>
        <p className="hint">主体（熟悉动物优先，物件需有产品理由）</p>
        <div className="chips">{IP_SPECIES.map((sp) => (
          <button key={sp.id} className={ipSpecies === sp.id ? 'chip on' : 'chip'}
            onClick={() => { setIpSpecies(sp.id); setIpDirs([]); }}>{sp.zh}</button>
        ))}</div>
        {ipSpecies === 'custom' && (
          <label className="stack-field"><span>自定义物件（如：咖啡杯、钱包）</span>
            <input value={ipCustom} onChange={(e) => setIpCustom(e.target.value)} placeholder="物件名称" /></label>
        )}
        <label className="stack-field"><span>产品属性 / 品牌承诺（可选）</span>
          <input value={ipPromise} onChange={(e) => setIpPromise(e.target.value)} placeholder="如：陪伴感、治愈、专注" /></label>
        <p className="hint">纯色背景（饱和度压低）</p>
        <div className="chips">{IP_BACKGROUNDS.map((b) => (
          <button key={b.hex} className={ipBg === b.hex ? 'chip on' : 'chip'} onClick={() => setIpBg(b.hex)}>
            <span className="swatch" style={{ background: b.hex }} />{b.name}
          </button>
        ))}</div>
        <div className="row-2">
          <button className={`btn toggle${ipTwoColor ? ' on' : ''}`} onClick={() => setIpTwoColor((v) => !v)}
            title="只用基色+背景，脸部用背景色负空间">双色模式{ipTwoColor ? ' · 开' : ''}</button>
          <button className="btn primary" onClick={proposeIpDirections}>先出 3 个方向</button>
        </div>
        {ipDirs.length > 0 && <>
          <div className="direction-list">
            {ipDirs.map((d) => {
              const preview = generateIpConcepts(ipInput(), [d.id])[0];
              const on = ipPicked.includes(d.id);
              return (
                <article key={d.id} className={`direction-card${on ? ' selected' : ''}`}>
                  <button className="direction-thumb" title={on ? '点击取消此方向' : '点击选中此方向'}
                    aria-pressed={on}
                    onClick={() => setIpPicked((list) => on ? list.filter((x) => x !== d.id) : [...list, d.id])}>
                    <span className="masked" dangerouslySetInnerHTML={{ __html: serializeProject(preview.project, 160) }} />
                  </button>
                  <div>
                    <b>{d.title}{on ? ' · 已选' : ''}</b>
                    <p className="rationale">{d.rationale}</p>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="row-2">
            <button className="btn primary" disabled={ipPicked.length === 0} onClick={() => generateIp()}>
              生成 {ipPicked.length * 2} 个候选
            </button>
            <button className="btn" onClick={() => { const s2 = seed + 1; setSeed(s2); generateIp(s2); }}>换一批</button>
          </div>
        </>}
      </>}
      {genMode === 'logo' && <>
      <label className="stack-field"><span>品牌名称</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="中文或英文名" /></label>
      <label className="stack-field"><span>行业 / 功能描述</span>
        <input value={industry} onChange={(e) => setIndustry(e.target.value)} /></label>
      <div className="chips">{INDUSTRY_CHIPS.map((c) => (
        <button key={c} className={industry.includes(c) ? 'chip on' : 'chip'} onClick={() => setIndustry(c)}>{c}</button>
      ))}</div>
      <p className="hint">核心概念</p>
      <div className="chips">{CORE_CONCEPTS.map((c) => (
        <button key={c} className={coreConcepts.includes(c) ? 'chip on' : 'chip'} onClick={() => toggleIn(coreConcepts, setCoreConcepts, c)}>{c}</button>
      ))}</div>
      <p className="hint">风格偏好</p>
      <div className="chips">{STYLE_CHIPS.map((c) => (
        <button key={c} className={styles.includes(c) ? 'chip on' : 'chip'} onClick={() => toggleIn(styles, setStyles, c)}>{c}</button>
      ))}</div>
      <div className="row-2">
        <ColorField label="主色" value={primary} onChange={setPrimary} />
        <button className="btn" onClick={() => { const s2 = seed + 1; setSeed(s2); setPrimary(palettes[s2 % palettes.length].c2); }}>随机配色</button>
      </div>
      <div className="seg">
        {([['icon', 'App 图标'], ['logo', '标志'], ['horizontal', '横版'], ['vertical', '竖版']] as const).map(([id, label]) => (
          <button key={id} className={mode === id ? 'on' : ''} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      <div className="row-2">
        <button className="btn primary" onClick={() => generate()}>生成 12 个候选</button>
        <button className="btn" onClick={() => { const s = seed + 1; setSeed(s); generate(s); }}>换一批</button>
      </div>
      <label className="stack-field"><span>随机种子（同种子同输入可复现）</span>
        <input type="number" value={seed} onChange={(e) => setSeed(Math.max(0, Math.floor(Number(e.target.value) || 0)))} /></label>
      </>}
      {all.length > 0 && <>
        <div className="row-2">
          <button className={`btn toggle${readability ? ' on' : ''}`} onClick={() => setReadability((v) => !v)}>64/32 可读性表</button>
          <button className={`btn toggle${compare ? ' on' : ''}`} disabled={pinned.length < 2} title="收藏 2 个后可并排对比"
            onClick={() => setCompare((v) => !v)}>并排对比（收藏 {pinned.length}）</button>
        </div>
        {compare && comparePair.length === 2 && (
          <div className="compare-row">
            {comparePair.map((c) => (
              <figure key={c.id + c.label}>
                <span className="compare-thumb" dangerouslySetInnerHTML={{ __html: serializeProject(c.project, 220) }} />
                <span className="compare-small">
                  <span style={{ width: 64, height: 64 }} dangerouslySetInnerHTML={{ __html: serializeProject(c.project, 64) }} />
                  <span style={{ width: 32, height: 32 }} dangerouslySetInnerHTML={{ __html: serializeProject(c.project, 32) }} />
                </span>
                <figcaption>{c.id} · {c.label}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <div className="concept-grid">
          {all.map((c, idx) => (
            <article key={c.id + c.label} className={`concept-card${selected === c.id ? ' selected' : ''}`}>
              <button className="concept-thumb" title="载入手工设计继续编辑（二次设计）"
                onClick={() => { onLoad(c.project, c.id); setSelected(c.id); }}>
                {readability ? (
                  <span className="readability">
                    <span style={{ width: 64, height: 64 }} dangerouslySetInnerHTML={{ __html: serializeProject(c.project, 64) }} />
                    <span style={{ width: 32, height: 32 }} dangerouslySetInnerHTML={{ __html: serializeProject(c.project, 32) }} />
                  </span>
                ) : (
                  <span className="masked" dangerouslySetInnerHTML={{ __html: serializeProject(c.project, 200) }} />
                )}
              </button>
              <b>{c.id}{selected === c.id ? ' · 已选中' : ''}</b>
              <span className="concept-label">{c.label}</span>
              <p className="rationale">{c.rationale}</p>
              <div className="concept-actions">
                <button className="mini" title="载入手工设计继续编辑（二次设计）" onClick={() => { onLoad(c.project, c.id); setSelected(c.id); }}>载入手工编辑</button>
                <button className="mini" title="只标记选中（写入工程 selectedOption，不覆盖当前画布）"
                  onClick={() => { setSelected(c.id); onMarkSelected?.(c.id); flash(`已标记选中 ${c.id}（未载入画布）`); }}>选中</button>
                <button className="mini" title="收藏/钉住，换一批保留"
                  onClick={() => setPinned((p) => p.some((x) => x.id === c.id && x.label === c.label)
                    ? p.filter((x) => !(x.id === c.id && x.label === c.label)) : [...p, c])}>
                  {pinned.some((x) => x.id === c.id && x.label === c.label) ? '已收藏' : '收藏'}
                </button>
                {!conceptsAreIp && <button className="mini" title="只换这一个"
                  onClick={() => { setReplaceCount((n) => n + 1); setConcepts((list) => list.map((x) => (x.id === c.id ? replaceConcept(input(), idx, seed * 31 + idx * 7 + replaceCount) : x))); }}>
                  换一个
                </button>}
                {!conceptsAreIp && <button className="mini" title="把此候选配色组合到已选候选"
                  onClick={() => {
                    const target = all.find((x) => x.id === selected);
                    if (!target || target.id === c.id) { flash('先选中一个候选，再点另一个的「组合配色」'); return; }
                    const combined = combineConcepts(target, c);
                    setConcepts((list) => list.map((x) => (x.id === target.id ? combined : x)));
                    flash(`已把 ${c.id} 配色组合到 ${target.id}`);
                  }}>组合配色</button>}
                <button className="mini" onClick={() => void downloadConcept(c, 'png')}>PNG</button>
                <button className="mini" onClick={() => void downloadConcept(c, 'svg')}>SVG</button>
              </div>
            </article>
          ))}
        </div>
      </>}
      <h3>AI 提示词生成（给外部图像模型）</h3>
      <p className="hint">{genMode === 'ip'
        ? 'IP 提示词只描述方形角色图片本身（不提标志类词汇）；建议用顶级图像模型，一次生成、全部交付、不反复筛选，结果因模型而异。'
        : '离线生成结构化英文提示词；结果不在应用内生成，除非使用下方自备 Key 的 AI。'}</p>
      {genMode !== 'ip' && (
        <div className="seg">
          {([['ios', 'iOS'], ['macos', 'macOS'], ['android', 'Android'], ['web', 'Web']] as const).map(([id, label]) => (
            <button key={id} className={promptPlatform === id ? 'on' : ''} onClick={() => setPromptPlatform(id)}>{label}</button>
          ))}
        </div>
      )}
      <button className="btn wide" onClick={() => setPrompt(genMode === 'ip'
        ? buildIpPrompt(ipInput(), ipDirs.find((d) => ipPicked.includes(d.id)))
        : buildImagePrompt({
          brand: name, func: industry, style: styles.join(', ') || 'soft clay 3D', platform: promptPlatform, primary,
        }))}>生成提示词</button>
      {prompt && <>
        <textarea className="prompt-box" value={prompt} readOnly rows={10} />
        <button className="btn wide" onClick={() => { void navigator.clipboard?.writeText(prompt); flash('提示词已复制'); }}>复制提示词</button>
      </>}
      <details className="ai-details">
        <summary>高级：AI 生成（需自备 API Key，未实测）</summary>
        <AiPanel onInsert={(inner, title) => {
          onLoad({
            version: 2, name, mode: 'icon',
            bg: { fillType: 'gradient', c1: '#FBF8F1', c2: '#EDE4D3', angle: 135, radius: 228 },
            layers: [{ ...c_layer(), name: title, svgInner: inner }],
          });
          flash('AI 方案已载入画布');
        }} />
      </details>
    </section>
  );
}
function c_layer(): Layer {
  return {
    id: `ai-${Date.now()}`, type: 'svg', name: 'AI 方案', x: 72, y: 72, w: 880, h: 880,
    rotation: 0, opacity: 1, visible: true, locked: false, flipX: false,
    fillType: 'solid', c1: '#FFFFFF', c2: '#FFFFFF', angle: 135,
    strokeColor: '#12233A', strokeWidth: 0, radius: 0,
    shadowBlur: 0, shadowY: 0, shadowOpacity: 0.28, shadowColor: '#000000',
    gloss: 0, stickerWidth: 0, stickerColor: '#FFFFFF',
  };
}

export function AiPanel({ onInsert }: { onInsert: (svgInner: string, title: string) => void }) {
  const [settings, setSettings] = useState<AiSettings>(loadAiSettings);
  const [name, setName] = useState('FlySave');
  const [func, setFunc] = useState('下载图片和视频');
  const [concepts, setConcepts] = useState<AiConcept[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const setField = (patch: Partial<AiSettings>) => {
    const next = { ...settings, ...patch }; setSettings(next); saveAiSettings(next);
  };
  const run = async () => {
    setBusy(true); setErr('');
    try { setConcepts(await generateAiConcepts(name, func, settings)); }
    catch (e) { setErr(e instanceof Error ? e.message : 'AI 请求失败'); }
    finally { setBusy(false); }
  };
  return (
    <section>
      <p className="hint">OpenAI 兼容接口直连；Key 只存本机。返回 SVG 经安全清洗后整层载入。</p>
      <label className="stack-field"><span>App 名称</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="stack-field"><span>功能描述</span><input value={func} onChange={(e) => setFunc(e.target.value)} /></label>
      <label className="stack-field"><span>API 地址</span><input value={settings.baseUrl} spellCheck={false} onChange={(e) => setField({ baseUrl: e.target.value })} /></label>
      <label className="stack-field"><span>模型</span><input value={settings.model} spellCheck={false} onChange={(e) => setField({ model: e.target.value })} /></label>
      <label className="stack-field"><span>API Key</span><input type="password" value={settings.apiKey} spellCheck={false} placeholder="sk-…" onChange={(e) => setField({ apiKey: e.target.value })} /></label>
      <button className="btn primary wide" disabled={busy} onClick={() => void run()}>{busy ? '生成中…' : '生成 3 个 AI 方案'}</button>
      {err && <p className="error">{err}</p>}
      <div className="variant-grid">
        {concepts.map((c, i) => (
          <button key={i} className="tpl-card" title={`${c.title}：${c.rationale}`}
            onClick={() => onInsert(c.svg.replace(/^[\s\S]*?<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, ''), c.title)}>
            <span className="tpl-thumb" dangerouslySetInnerHTML={{ __html: c.svg }} />
            <span className="tpl-name">{c.title}</span><span className="tpl-cat">{c.rationale}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------- 灵感库 ---------- */
const LS_FAV = 'icon-studio-inspiration-fav';
const LS_USER = 'icon-studio-inspiration-user';
const LS_NOTES = 'icon-studio-inspiration-notes';
function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(fallback)) return (Array.isArray(parsed) ? parsed : fallback) as T;
    if (fallback && typeof fallback === 'object') {
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback) as T;
    }
    return parsed as T;
  } catch { return fallback; }
}
const saveJson = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 配额满不崩溃 */ }
};

export function InspirationPanel({ onApplyPalette, onApplyStyle, onGenerate, flash }: {
  onApplyPalette: (c1: string, c2: string) => void;
  onApplyStyle: (effectId: string, paletteIndex?: number) => void;
  onGenerate?: (title: string, recipeId?: string) => void;
  flash: (s: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('全部');
  const [favFirst, setFavFirst] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => loadJson(LS_FAV, []));
  const [userItems, setUserItems] = useState<UserInspiration[]>(() => loadJson(LS_USER, []));
  const [notes, setNotes] = useState<Record<string, string>>(() => loadJson(LS_NOTES, {}));
  const [form, setForm] = useState({ title: '', url: '', tags: '', note: '' });
  const importRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  useEffect(() => { saveJson(LS_FAV, favs); }, [favs]);
  useEffect(() => { try { localStorage.setItem(LS_USER, JSON.stringify(userItems)); } catch { flash('收藏过大，localStorage 写入失败'); } }, [userItems, flash]);
  useEffect(() => { saveJson(LS_NOTES, notes); }, [notes]);

  const kindFilter = (kind: string) =>
    filter === '全部' || (filter === '作者案例' && kind === 'author') ||
    (filter === '案例库' && kind === 'library') || (filter === '风格卡' && kind === 'style');
  const seeds = useMemo(() => {
    let list = inspirationSeeds.filter((s) => kindFilter(s.kind));
    list = filterInspiration(list, query, '全部');
    if (filter === '我的收藏') list = list.filter((s) => favs.includes(s.id));
    if (favFirst) list = [...list].sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filter, favs, favFirst]);
  const myItems = filter === '全部' || filter === '我的收藏'
    ? filterInspiration(userItems, query, '全部') : [];

  const toggleFav = (id: string) => setFavs((f) => f.includes(id) ? f.filter((x) => x !== id) : [...f, id]);

  const addByLink = () => {
    if (!form.title.trim() || !/^https?:\/\//.test(form.url.trim())) { flash('请填标题和 http(s) 链接'); return; }
    setUserItems((u) => [{
      id: `u-${Date.now()}`, title: form.title.trim(), url: form.url.trim(),
      tags: form.tags.split(/[,，\s]+/).filter(Boolean), note: form.note,
      palette: ['#23201B', '#C9B99B'], createdAt: Date.now(),
    }, ...u]);
    setForm({ title: '', url: '', tags: '', note: '' });
    flash('已加入我的收藏');
  };

  const importImage = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) { flash('图片超过 2MB，未导入（localStorage 容量保护）'); return; }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = reject; r.readAsDataURL(file);
    });
    const palette = await extractColors(dataUrl).catch(() => ['#23201B', '#C9B99B']);
    setUserItems((u) => [{
      id: `u-${Date.now()}`, title: file.name.replace(/\.[^.]+$/, ''), url: '',
      tags: ['本地图片'], note: '', palette, imageDataUrl: dataUrl, createdAt: Date.now(),
    }, ...u]);
    flash('图片已收藏并提取主色');
  };

  return (
    <section>
      <h3>灵感库</h3>
      <p className="hint">案例版权归原作者，点击查看原作；预览为我们自己的模板/配色示意，不打包他人作品图。</p>
      <input className="search" placeholder="搜索案例 / 标签…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chips">
        {['全部', '作者案例', '案例库', '风格卡', '我的收藏'].map((c) => (
          <button key={c} className={filter === c ? 'chip on' : 'chip'} onClick={() => setFilter(c)}>{c}</button>
        ))}
        <button className={favFirst ? 'chip on' : 'chip'} onClick={() => setFavFirst((v) => !v)}>收藏优先</button>
      </div>
      <div className="insp-list">
        {seeds.map((s) => {
          const tpl = s.templateId ? templates.find((t) => t.id === s.templateId) : undefined;
          return (
            <article key={s.id} className="insp-card">
              {tpl
                ? <span className="insp-thumb" dangerouslySetInnerHTML={{ __html: serializeProject(tpl.project, 120) }} />
                : <span className="insp-thumb palette-thumb" style={{ background: `linear-gradient(135deg, ${s.palette[0]}, ${s.palette[1] ?? s.palette[0]})` }} />}
              <div className="insp-main">
                <b>{s.title}</b>
                <p>{s.note}</p>
                <span className="tag-row">{s.tags.map((t) => <em key={t}>{t}</em>)}</span>
                <span className="palette-chips">{s.palette.map((c) => (
                  <i key={c} title={c} style={{ background: c }} />
                ))}</span>
                <input className="note-input" placeholder="我的备注…" value={notes[s.id] ?? ''}
                  onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))} />
                <div className="concept-actions">
                  <a className="mini link" href={s.url} target="_blank" rel="noreferrer">打开原作</a>
                  <button className="mini" onClick={() => onApplyPalette(s.palette[0], s.palette[1] ?? s.palette[0])}>应用配色</button>
                  {s.effectId && <button className="mini" onClick={() => onApplyStyle(s.effectId!, s.paletteIndex)}>应用风格</button>}
                  {onGenerate && <button className="mini" title="去 AI 生成模块，按此案例预选配方" onClick={() => onGenerate(s.title, recipeForSeed(s.effectId, s.title, s.tags))}>以此生成</button>}
                  <button className="mini" onClick={() => toggleFav(s.id)}>{favs.includes(s.id) ? '已收藏' : '收藏'}</button>
                </div>
              </div>
            </article>
          );
        })}
        {myItems.map((u) => (
          <article key={u.id} className="insp-card">
            {u.imageDataUrl
              ? <img className="insp-thumb img" src={u.imageDataUrl} alt={u.title} />
              : <span className="insp-thumb palette-thumb" style={{ background: `linear-gradient(135deg, ${u.palette[0]}, ${u.palette[1] ?? u.palette[0]})` }} />}
            <div className="insp-main">
              <b>{u.title}</b>
              {u.note && <p>{u.note}</p>}
              <span className="tag-row">{u.tags.map((t) => <em key={t}>{t}</em>)}</span>
              <span className="palette-chips">{u.palette.map((c) => <i key={c} title={c} style={{ background: c }} />)}</span>
              <div className="concept-actions">
                {u.url && <a className="mini link" href={u.url} target="_blank" rel="noreferrer">打开原作</a>}
                <button className="mini" onClick={() => onApplyPalette(u.palette[0], u.palette[1] ?? u.palette[0])}>应用配色</button>
                <button className="mini danger" onClick={() => { if (confirm(`删除收藏「${u.title}」？`)) setUserItems((list) => list.filter((x) => x.id !== u.id)); }}>删除</button>
              </div>
            </div>
          </article>
        ))}
        {seeds.length === 0 && myItems.length === 0 && <p className="hint">没有匹配的案例。</p>}
      </div>
      <h3>添加收藏</h3>
      <label className="stack-field"><span>标题</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
      <label className="stack-field"><span>链接</span><input value={form.url} placeholder="https://…" onChange={(e) => setForm({ ...form, url: e.target.value })} /></label>
      <label className="stack-field"><span>标签（空格分隔）</span><input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></label>
      <label className="stack-field"><span>备注</span><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
      <div className="row-2">
        <button className="btn" onClick={addByLink}>按链接添加</button>
        <button className="btn" onClick={() => imageRef.current?.click()}>导入本地图片</button>
      </div>
      <input ref={imageRef} type="file" accept="image/*" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void importImage(f); e.target.value = ''; }} />
      <div className="row-2">
        <button className="btn" onClick={() => download('inspiration-collection.json',
          new Blob([JSON.stringify({ favs, userItems, notes }, null, 2)], { type: 'application/json' }))}>导出收藏 JSON</button>
        <button className="btn" onClick={() => importRef.current?.click()}>导入收藏 JSON</button>
      </div>
      <input ref={importRef} type="file" accept=".json,application/json" hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          try {
            const data = JSON.parse(await f.text()) as { favs?: string[]; userItems?: UserInspiration[]; notes?: Record<string, string> };
            if (Array.isArray(data.favs)) setFavs(data.favs);
            if (Array.isArray(data.userItems)) setUserItems(data.userItems);
            if (data.notes) setNotes(data.notes);
            flash('收藏已导入');
          } catch { flash('导入失败：JSON 格式不正确'); }
        }} />
    </section>
  );
}

async function extractColors(dataUrl: string): Promise<string[]> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 48, 48);
  const data = ctx.getImageData(0, 0, 48, 48).data;
  const buckets = new Map<string, number>();
  for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] < 200) continue;
    const key = [data[i], data[i + 1], data[i + 2]].map((v) => Math.round(v / 32) * 32).join(',');
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) =>
    '#' + key.split(',').map((v) => Math.min(255, Number(v)).toString(16).padStart(2, '0')).join('').toUpperCase());
}

/* ---------- 规范库 ---------- */
export function SpecPanel({ onApplyPreset, flash }: {
  onApplyPreset: (seed: DesignSystemSeed) => void;
  flash: (s: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('全部');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [favs, setFavs] = useState<string[]>(() => loadJson('icon-studio-spec-fav', []));
  const [favOnly, setFavOnly] = useState(false);
  useEffect(() => { saveJson('icon-studio-spec-fav', favs); }, [favs]);

  const list = designSystems.filter((s) =>
    (!favOnly || favs.includes(s.id)) &&
    (cat === '全部' || s.category === cat) &&
    (!query.trim() || `${s.name} ${s.owner} ${s.summary} ${s.tags.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())));
  const compare = compareIds.map((id) => designSystems.find((s) => s.id === id)).filter(Boolean) as DesignSystemSeed[];

  const tokenTable = (s: DesignSystemSeed) => (
    <table className="token-table"><tbody>
      {([['栅格', s.tokens.grid], ['间距', s.tokens.spacing], ['圆角', s.tokens.radius],
        ['字阶', s.tokens.typeScale], ['色彩', s.tokens.color], ['阴影', s.tokens.shadow],
        ['图标网格', s.tokens.iconGrid], ['描边', s.tokens.stroke], ['安全区', s.tokens.safeZone]] as const)
        .map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
    </tbody></table>
  );

  return (
    <section>
      <h3>设计系统规范库</h3>
      <input className="search" placeholder="搜索系统 / 出品方 / 标签…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chips">{specCategories.map((c) => (
        <button key={c} className={cat === c ? 'chip on' : 'chip'} onClick={() => setCat(c)}>{c}</button>
      ))}
        <button className={favOnly ? 'chip on' : 'chip'} onClick={() => setFavOnly((v) => !v)}>只看收藏（{favs.length}）</button>
      </div>
      <div className="insp-list">
        {list.map((s) => (
          <article key={s.id} className={`insp-card${detailId === s.id ? ' selected' : ''}`}>
            <div className="insp-main">
              <b>{s.name}</b> <small>{s.owner} · {s.category}</small>
              <p>{s.summary}</p>
              <span className="tag-row">{s.tags.map((t) => <em key={t}>{t}</em>)}</span>
              <div className="concept-actions">
                <button className="mini" onClick={() => setDetailId(detailId === s.id ? null : s.id)}>规范详情</button>
                <a className="mini link" href={s.url} target="_blank" rel="noreferrer">官方链接</a>
                {s.preset && <button className="mini" onClick={() => { onApplyPreset(s); flash(`已应用规范「${s.name}」`); }}>应用此规范</button>}
                <button className="mini" onClick={() => setCompareIds((ids) =>
                  ids.includes(s.id) ? ids.filter((x) => x !== s.id) : [...ids.slice(-1), s.id])}>
                  {compareIds.includes(s.id) ? '已选对比' : '加入对比'}
                </button>
                <button className="mini" onClick={() => setFavs((f) => f.includes(s.id) ? f.filter((x) => x !== s.id) : [...f, s.id])}>
                  {favs.includes(s.id) ? '已收藏' : '收藏'}
                </button>
              </div>
              {detailId === s.id && tokenTable(s)}
            </div>
          </article>
        ))}
        {list.length === 0 && <p className="hint">没有匹配的规范。</p>}
      </div>
      {compare.length === 2 && (
        <>
          <h3>规范对比</h3>
          <div className="compare-spec">
            {compare.map((s) => <div key={s.id}><b>{s.name}</b>{tokenTable(s)}</div>)}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- 展示 Showcase ---------- */
export function ShowcasePanel({ project, flash, onSheetPreview, onSheetSvg, onSheetPng }: {
  project: Project; flash: (s: string) => void;
  onSheetPreview?: () => void; onSheetSvg?: () => void; onSheetPng?: () => void;
}) {
  const [industry, setIndustry] = useState('科技');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [dynMode, setDynMode] = useState<'off' | 'led' | 'fluid' | 'ripple'>('led');
  const svg = useMemo(() => serializeProject(project), [project]);
  const recommended = recommendShowcase(industry);
  const preview = showcaseBgs.find((b) => b.id === previewId);

  const renderShowcase = async (bgId: string, w = 1600, h = 1200): Promise<Blob> => {
    const bg = showcaseBgs.find((b) => b.id === bgId)!;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg.stops[0]); grad.addColorStop(0.55, bg.stops[1]); grad.addColorStop(1, bg.stops[2]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    const logoBlob = await svgToPng(svg, 1024);
    const img = await createImageBitmap(logoBlob);
    const size = Math.min(w, h) * 0.52;
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 28;
    ctx.drawImage(img, (w - size) / 2, h * 0.14, size, size * (img.height / img.width));
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = bg.textColor;
    ctx.font = `700 ${Math.round(h * 0.055)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(project.name, w / 2, h * 0.86);
    return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('导出失败')), 'image/png'));
  };

  const exportOne = async (bgId: string) => {
    download(`${project.name}-showcase-${bgId}.png`, await renderShowcase(bgId));
    flash('展示图已导出（1600×1200）');
  };
  const exportSheet = async () => {
    const cellW = 800, cellH = 600;
    const canvas = document.createElement('canvas');
    canvas.width = cellW * 4; canvas.height = cellH * 3;
    const ctx = canvas.getContext('2d')!;
    for (let i = 0; i < showcaseBgs.length; i++) {
      const blob = await renderShowcase(showcaseBgs[i].id, cellW, cellH);
      const img = await createImageBitmap(blob);
      ctx.drawImage(img, (i % 4) * cellW, Math.floor(i / 4) * cellH);
    }
    canvas.toBlob((b) => { if (b) download(`${project.name}-showcase-contact-sheet.png`, b); }, 'image/png');
    flash('12 背景展示总览已导出');
  };

  return (
    <section>
      <h3>展示 Showcase</h3>
      <label className="stack-field"><span>产品类型（推荐背景）</span>
        <input value={industry} onChange={(e) => setIndustry(e.target.value)} /></label>
      <p className="hint">推荐：{recommended.map((id) => showcaseBgs.find((b) => b.id === id)?.name).join(' / ')}</p>
      {preview && (
        <div className="showcase-preview" style={{ background: preview.css, color: preview.textColor }}>
          {dynMode !== 'off' && <DynamicBg mode={dynMode} />}
          <span className="showcase-logo" dangerouslySetInnerHTML={{ __html: svg }} />
          <b>{project.name}</b>
          <small>{preview.name}</small>
        </div>
      )}
      <div className="seg">
        {([['off', '静态'], ['led', 'LED 矩阵'], ['fluid', '流体'], ['ripple', '涟漪']] as const).map(([id, label]) => (
          <button key={id} className={dynMode === id ? 'on' : ''} onClick={() => setDynMode(id)}>{label}</button>
        ))}
      </div>
      <p className="hint">动态背景为 Canvas 实时渲染，鼠标移动有反应；系统开启「减少动态」时自动静止。导出展示图为静态渐变背景（动态效果请用交互式展示 HTML）。</p>
      <div className="showcase-grid">
        {showcaseBgs.map((bg) => (
          <button key={bg.id} className={`showcase-card${previewId === bg.id ? ' selected' : ''}`}
            style={{ background: bg.css, color: bg.textColor }}
            title={`${bg.name}${recommended.includes(bg.id) ? '（推荐）' : ''}`}
            onClick={() => setPreviewId(bg.id)}>
            <span className="showcase-logo small" dangerouslySetInnerHTML={{ __html: svg }} />
            <span>{bg.name}{recommended.includes(bg.id) ? ' ★' : ''}</span>
          </button>
        ))}
      </div>
      <div className="row-2">
        <button className="btn" disabled={!preview} onClick={() => preview && void exportOne(preview.id)}>导出此展示图</button>
        <button className="btn" onClick={() => void exportSheet()}>导出 12 背景总览</button>
      </div>
      <button className="btn wide" onClick={() => {
        download(`${project.name}-showcase.html`, new Blob([buildShowcaseHtml(svg, project.name)], { type: 'text/html' }));
        flash('交互式展示 HTML 已导出');
      }}>导出交互式展示 HTML</button>
      <h3>构造图纸</h3>
      <p className="hint">蓝图纸：表头（设计师/品牌/日期）+ 灰标记构造视图 + REFERENCE + 右下成稿框。辅助层始终包含在图纸中，普通导出永不包含。</p>
      <div className="row-2">
        <button className="btn" onClick={onSheetPreview}>图纸预览</button>
        <button className="btn" onClick={onSheetSvg}>导出图纸 SVG</button>
      </div>
      <button className="btn wide" onClick={onSheetPng}>导出构造图纸 PNG 2048</button>
    </section>
  );
}

function DynamicBg({ mode }: { mode: 'led' | 'fluid' | 'ripple' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let mx = 0.5, my = 0.5;
    const parent = canvas.parentElement!;
    const resize = () => { canvas.width = parent.clientWidth; canvas.height = parent.clientHeight; };
    resize();
    const onMove = (e: PointerEvent) => {
      const r = parent.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height;
    };
    parent.addEventListener('pointermove', onMove);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(parent);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = (t: number) => {
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      if (mode === 'led') {
        const gap = 26;
        for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) {
          const d = Math.hypot(x / w - mx, y / h - my);
          const r = 1 + 3 * Math.max(0, 1 - d * 2.2) * (0.7 + 0.3 * Math.sin(t / 500 - d * 9));
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
        }
      } else if (mode === 'fluid') {
        for (let i = 0; i < 5; i++) {
          const cx = w * (0.5 + 0.32 * Math.sin(t / 2400 + i * 1.7) + (mx - 0.5) * 0.25);
          const cy = h * (0.5 + 0.3 * Math.cos(t / 3000 + i * 2.3) + (my - 0.5) * 0.25);
          const r = Math.min(w, h) * (0.32 + i * 0.05);
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          const hues = [210, 265, 160, 330, 35];
          g.addColorStop(0, `hsla(${hues[i]},85%,65%,0.4)`);
          g.addColorStop(1, 'hsla(0,0%,100%,0)');
          ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        }
      } else {
        for (let i = 0; i < 7; i++) {
          const phase = ((t / 2600) + i / 7) % 1;
          ctx.beginPath();
          ctx.arc(w * mx, h * my, phase * Math.max(w, h) * 0.75, 0, 7);
          ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - phase)})`;
          ctx.lineWidth = 2; ctx.stroke();
        }
      }
      if (!reduced && !document.hidden) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); parent.removeEventListener('pointermove', onMove); ro?.disconnect(); };
  }, [mode]);
  return <canvas ref={ref} className="dynamic-bg" aria-hidden />;
}

/* ---------- AI 生成配方/技能预设 ---------- */
export function RecipePanel({ flash, onUseLocal, hint, initialOpenId }: {
  flash: (s: string) => void;
  onUseLocal: () => void;
  hint?: string;
  initialOpenId?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(initialOpenId ?? RECIPES[4].id);
  return (
    <section>
      <h3>生成配方 / 技能预设</h3>
      <p className="hint">参考 Maxx 提供的技能整理。本地能跑的直接跑；需外部图像模型的部分给提示词模板，不假装本地生成。候选统一「载入手工编辑」二次设计。</p>
      {hint && <p className="hint recipe-hint">以「{hint}」为参考：挑一张配方卡，按流程生成，或复制提示词去外部模型。</p>}
      {RECIPES.map((r) => (
        <article key={r.id} className={`recipe-card${openId === r.id ? ' open' : ''}`}>
          <button className="recipe-head" onClick={() => setOpenId(openId === r.id ? null : r.id)}>
            <b>{r.name}</b><span>{r.source}</span>
          </button>
          {openId === r.id && (
            <div className="recipe-body">
              <p><em>适用场景</em>{r.scene}</p>
              <ol>{r.steps.map((st, i) => <li key={i}>{st}</li>)}</ol>
              <p className="recipe-local">{r.local}</p>
              <p className="recipe-external">{r.external}</p>
              <textarea className="prompt-box" readOnly rows={4} value={r.prompt} />
              <div className="concept-actions">
                <button className="mini" onClick={() => { void navigator.clipboard?.writeText(r.prompt); flash('提示词模板已复制（替换 {品牌}/{主体}/{主色}）'); }}>复制提示词模板</button>
                <button className="mini" onClick={onUseLocal}>去本地自动生成</button>
              </div>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
