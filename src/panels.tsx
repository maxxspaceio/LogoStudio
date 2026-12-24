/**
 * 静态小组件：NumField / SliderField / ColorField / LayerProps。
 * 重型左面板（自动生成/配方/灵感/规范/展示）已拆到 panelsLazy.tsx，
 * 由 App 用 React.lazy 按需加载，避免进主包。
 */
import { useState } from 'react';
import { typePresets, type Layer } from './model.ts';
import { colorReadout } from './essentials.ts';

/* ---------- 通用小组件 ---------- */
export function NumField({ label, value, onChange, min, max, suffix }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="num-field"><span>{label}</span>
      <input type="number" aria-label={label} value={draft ?? Math.round(value * 100) / 100} min={min} max={max}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value.trim() !== '' && !Number.isNaN(v)) onChange(v);
        }}
        onBlur={() => setDraft(null)} />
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
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <b>{format ? format(value) : Math.round(value)}</b>
    </div>
  );
}
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000';
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="color-field"><span>{label}</span>
      <input type="color" aria-label={`${label}取色`} value={hex} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <input type="text" aria-label={`${label} HEX`} value={draft ?? value} spellCheck={false}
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
            <button className="mini danger" title={arr.length <= 2 ? '至少保留 2 个色标' : '删除色标'} aria-label="删除色标" disabled={arr.length <= 2}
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
      <label className="check-row" title="描边使用与填充相同的渐变（颜色1→颜色2/色标）">
        <input type="checkbox" checked={!!layer.strokeGradient}
          onChange={(e) => onPatch({ strokeGradient: e.target.checked || undefined })} />
        渐变描边
      </label>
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
      <div className="adv-block"><h3>阴影、高光与贴纸描边</h3>
      <SliderField label="阴影模糊" value={layer.shadowBlur} min={0} max={120} onChange={(v) => onPatch({ shadowBlur: v }, `sb-${layer.id}`)} />
      <SliderField label="阴影偏移 Y" value={layer.shadowY} min={-60} max={80} onChange={(v) => onPatch({ shadowY: v }, `sy-${layer.id}`)} />
      <SliderField label="阴影不透明" value={layer.shadowOpacity} min={0} max={1} step={0.01} onChange={(v) => onPatch({ shadowOpacity: v }, `so-${layer.id}`)} format={(v) => v.toFixed(2)} />
      <ColorField label="阴影色" value={layer.shadowColor} onChange={(v) => onPatch({ shadowColor: v }, `shc-${layer.id}`)} />
      <SliderField label="顶部高光" value={layer.gloss} min={0} max={1} step={0.01} onChange={(v) => onPatch({ gloss: v }, `gloss-${layer.id}`)} format={(v) => v.toFixed(2)} />
      <SliderField label="贴纸描边宽" value={layer.stickerWidth} min={0} max={60} onChange={(v) => onPatch({ stickerWidth: v }, `sticker-${layer.id}`)} />
      {layer.stickerWidth > 0 && <ColorField label="贴纸描边色" value={layer.stickerColor} onChange={(v) => onPatch({ stickerColor: v }, `stc-${layer.id}`)} />}
      </div>
      {layer.type === 'text' && <>
        <h3>文字</h3>
        <textarea id="text-content-input" className="prompt-box" rows={2} value={layer.text ?? ''} aria-label="文字内容" onChange={(e) => onPatch({ text: e.target.value }, `text-${layer.id}`)} />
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
        <div className="adv-block"><h4 className="sub-h">路径文字</h4>
        <div className="seg">
          {([['none', '直排'], ['arc-up', '上弧'], ['arc-down', '下弧'], ['circle', '环形']] as const).map(([id, label]) => (
            <button key={id} className={(layer.textPath ?? 'none') === id ? 'on' : ''}
              title={id === 'circle' ? '文字沿整圆排布（徽章字）' : id === 'none' ? '普通直排' : '文字沿弧线排布'}
              onClick={() => onPatch({ textPath: id === 'none' ? undefined : id })}>{label}</button>
          ))}
        </div>
        {(layer.textPath && layer.textPath !== 'none') && (
          <SliderField label="路径半径" value={layer.textPathRadius ?? 50} min={10} max={200}
            onChange={(v) => onPatch({ textPathRadius: v }, `tpr-${layer.id}`)}
            format={(v) => `${Math.round(v)}%`} />
        )}
        <p className="hint">多行文字直接回车换行（路径文字合并为单行）。文字转轮廓在绘制操作面板。</p>
        </div>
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
