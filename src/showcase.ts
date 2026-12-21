/**
 * 展示 Showcase 背景：13 种专业背景（CSS 渐变实现）+ 产品类型推荐映射。
 * 借鉴 guizang logo-generator-skill 的展示思路，背景为我们自己的 CSS 实现。
 */
export interface ShowcaseBg {
  id: string;
  name: string;
  tone: 'dark' | 'light';
  css: string;
  /** 导出 PNG 时的渐变色标 */
  stops: [string, string, string];
  textColor: string;
}

export const showcaseBgs: ShowcaseBg[] = [
  { id: 'void', name: '绝对虚空', tone: 'dark', css: 'radial-gradient(120% 90% at 50% 30%, #26272f 0%, #0a0a0d 60%, #000 100%)', stops: ['#26272f', '#0a0a0d', '#000000'], textColor: '#F4F4F5' },
  { id: 'frost-dome', name: '磨砂穹顶', tone: 'dark', css: 'radial-gradient(90% 70% at 50% 0%, #4b5563 0%, #1f2430 55%, #11131a 100%)', stops: ['#4b5563', '#1f2430', '#11131a'], textColor: '#F4F4F5' },
  { id: 'fluid-abyss', name: '流体深渊', tone: 'dark', css: 'linear-gradient(150deg, #0f2a4a 0%, #123a6b 40%, #0b1030 100%)', stops: ['#0f2a4a', '#123a6b', '#0b1030'], textColor: '#E0F2FE' },
  { id: 'spotlight', name: '聚光灯', tone: 'dark', css: 'radial-gradient(55% 45% at 50% 42%, #57534e 0%, #1c1917 65%, #0c0a09 100%)', stops: ['#57534e', '#1c1917', '#0c0a09'], textColor: '#FAFAF9' },
  { id: 'physical-fluid', name: '物理流体', tone: 'dark', css: 'linear-gradient(135deg, #134e4a 0%, #0f766e 45%, #042f2e 100%)', stops: ['#134e4a', '#0f766e', '#042f2e'], textColor: '#CCFBF1' },
  { id: 'led-matrix', name: 'LED 矩阵', tone: 'dark', css: 'radial-gradient(circle at 50% 40%, #1e293b 0%, #0f172a 70%)', stops: ['#1e293b', '#0f172a', '#020617'], textColor: '#E2E8F0' },
  { id: 'dark-construction', name: '深色构造展示', tone: 'dark', css: 'repeating-linear-gradient(0deg, rgba(255,255,255,.07) 0 1px, transparent 1px 44px), repeating-linear-gradient(90deg, rgba(255,255,255,.07) 0 1px, transparent 1px 44px), radial-gradient(70% 60% at 50% 42%, #232733 0%, #0c0e13 70%, #05060a 100%)', stops: ['#232733', '#0c0e13', '#05060a'], textColor: '#F4F4F5' },
  { id: 'editorial-paper', name: '编辑纸张', tone: 'light', css: 'linear-gradient(160deg, #faf6ec 0%, #f1e9d8 100%)', stops: ['#faf6ec', '#f4ecd9', '#e9dec6'], textColor: '#23201B' },
  { id: 'iridescent-sand', name: '幻彩透砂', tone: 'light', css: 'linear-gradient(135deg, #fdf4ff 0%, #e0f2fe 50%, #fef9c3 100%)', stops: ['#fdf4ff', '#e0f2fe', '#fef9c3'], textColor: '#312E81' },
  { id: 'morning-mist', name: '晨雾光域', tone: 'light', css: 'radial-gradient(90% 80% at 50% 20%, #ffffff 0%, #e8eef7 60%, #d7e2f2 100%)', stops: ['#ffffff', '#e8eef7', '#d7e2f2'], textColor: '#1E293B' },
  { id: 'clinical-studio', name: '临床工作室', tone: 'light', css: 'linear-gradient(180deg, #ffffff 0%, #eef2f2 100%)', stops: ['#ffffff', '#f2f5f5', '#e2e8e8'], textColor: '#134E4A' },
  { id: 'ui-container', name: 'UI 容器', tone: 'light', css: 'linear-gradient(145deg, #eef2ff 0%, #e0e7ff 100%)', stops: ['#eef2ff', '#e0e7ff', '#c7d2fe'], textColor: '#312E81' },
  { id: 'swiss-flat', name: '瑞士扁平', tone: 'light', css: 'linear-gradient(180deg, #f43f3f 0%, #d92d20 100%)', stops: ['#f43f3f', '#e0342b', '#c22418'], textColor: '#FFFFFF' },
];

/** 按产品/行业推荐 4 种展示背景。 */
export function recommendShowcase(industry: string): string[] {
  const t = industry.toLowerCase();
  if (/科技|ai|软件|tech|code|数据/.test(t)) return ['void', 'led-matrix', 'fluid-abyss', 'ui-container'];
  if (/餐饮|咖啡|美食|food/.test(t)) return ['editorial-paper', 'spotlight', 'morning-mist', 'swiss-flat'];
  if (/美妆|beauty|护肤/.test(t)) return ['iridescent-sand', 'morning-mist', 'clinical-studio', 'editorial-paper'];
  if (/金融|finance|银行/.test(t)) return ['frost-dome', 'clinical-studio', 'void', 'editorial-paper'];
  if (/音乐|music|游戏|game/.test(t)) return ['physical-fluid', 'void', 'led-matrix', 'spotlight'];
  if (/自然|健康|health/.test(t)) return ['morning-mist', 'clinical-studio', 'physical-fluid', 'editorial-paper'];
  return ['editorial-paper', 'void', 'morning-mist', 'iridescent-sand'];
}

/** 交互式展示 HTML（单文件）：内嵌 SVG logo + 13 背景切换 + canvas 动态背景。 */
const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function buildShowcaseHtml(logoSvg: string, name: string): string {
  name = escHtml(name);
  const bgs = showcaseBgs.map((b) => ({ id: b.id, name: b.name, css: b.css, text: b.textColor }));
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} · Logo 展示</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
#stage{position:relative;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;transition:background .5s;overflow:hidden}
#dyn{position:absolute;inset:0;width:100%;height:100%;opacity:.55;pointer-events:none}
.logo{width:min(46vmin,420px);height:auto;position:relative;filter:drop-shadow(0 24px 48px rgba(0,0,0,.28));transition:transform .35s}
.logo:hover{transform:scale(1.04) rotate(-1deg)}
h1{position:relative;margin:0;font-size:clamp(28px,5vw,54px);letter-spacing:.02em}
.bar{position:relative;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:0 16px 28px}
button{border:1px solid rgba(128,128,128,.4);background:rgba(255,255,255,.14);backdrop-filter:blur(8px);color:inherit;border-radius:999px;padding:7px 14px;cursor:pointer;font-size:13px}
button.on{outline:2px solid currentColor}
</style></head><body>
<main id="stage"><canvas id="dyn"></canvas>
<div class="logo">${logoSvg}</div><h1 id="title">${name}</h1>
<nav class="bar" id="bar"></nav></main>
<script>
const BGS=${JSON.stringify(bgs)};
const stage=document.getElementById('stage'),bar=document.getElementById('bar'),title=document.getElementById('title');
BGS.forEach((b,i)=>{const btn=document.createElement('button');btn.textContent=b.name;
btn.onclick=()=>{stage.style.background=b.css;stage.style.color=b.text;
[...bar.children].forEach(x=>x.classList.remove('on'));btn.classList.add('on')};
bar.appendChild(btn);if(i===0)btn.click()});
// 动态背景：LED 点阵呼吸（尊重 prefers-reduced-motion）
const cv=document.getElementById('dyn'),ctx=cv.getContext('2d');
let mx=.5,my=.5;addEventListener('pointermove',e=>{mx=e.clientX/innerWidth;my=e.clientY/innerHeight});
function resize(){cv.width=innerWidth;cv.height=innerHeight}resize();addEventListener('resize',resize);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(t){ctx.clearRect(0,0,cv.width,cv.height);const gap=34;
for(let y=gap/2;y<cv.height;y+=gap)for(let x=gap/2;x<cv.width;x+=gap){
const dx=x/cv.width-mx,dy=y/cv.height-my,d=Math.hypot(dx,dy);
const r=1.2+2.6*Math.max(0,1-d*2.2)*(0.7+0.3*Math.sin(t/600-d*9));
ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle='rgba(255,255,255,.5)';ctx.fill()}
if(!reduced)requestAnimationFrame(frame)}
requestAnimationFrame(frame);
</script></body></html>`;
}
