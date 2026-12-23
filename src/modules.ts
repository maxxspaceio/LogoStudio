/** LogoStudio 三大模块：纯手工设计 / AI 生成 / 灵感库。左面板页签按模块归组，
 * 三模块各自独立界面与菜单（v0.6.0 按 Stitch 稿）：手工=工具轨+画布+检查器+预览坞；
 * AI=左参数+中央候选网格；灵感=全宽墙。状态保留（候选 keep-alive 不卸载）。 */
export type ModuleId = 'manual' | 'ai' | 'inspiration';
export type LeftTab =
  | 'components' | 'layers'               // 手工设计
  | 'recipes' | 'auto'                    // AI 生成
  | 'templates' | 'inspiration' | 'specs' | 'showcase'; // 灵感库

export interface ModuleDef {
  id: ModuleId;
  label: string;
  hint: string;
  tabs: { id: LeftTab; label: string }[];
  defaultTab: LeftTab;
}

export const MODULES: ModuleDef[] = [
  {
    id: 'manual', label: '手工设计',
    hint: 'Figma / Illustrator 式画布：工具轨、钢笔/布尔/偏移/描摹、图层、组件库、属性检查器。',
    tabs: [
      { id: 'components', label: '组件库' },
      { id: 'layers', label: '图层' },
    ],
    defaultTab: 'layers',
  },
  {
    id: 'ai', label: 'AI 生成',
    hint: '生成配方/技能预设 + 本地自动生成 + IP 吉祥物 + 提示词 + BYOK；候选载入手工设计二次编辑。',
    tabs: [
      { id: 'recipes', label: '生成配方' },
      { id: 'auto', label: '自动生成' },
    ],
    defaultTab: 'recipes',
  },
  {
    id: 'inspiration', label: '灵感库',
    hint: '模板、规范库、灵感案例、案例展示；应用到手工设计，或以此去 AI 生成。',
    tabs: [
      { id: 'templates', label: '模板' },
      { id: 'inspiration', label: '灵感案例' },
      { id: 'specs', label: '规范库' },
      { id: 'showcase', label: '展示' },
    ],
    defaultTab: 'templates',
  },
];

export const moduleOfTab = (tab: LeftTab): ModuleId =>
  MODULES.find((m) => m.tabs.some((t) => t.id === tab))?.id ?? 'manual';

export const tabsOfModule = (id: ModuleId) =>
  MODULES.find((m) => m.id === id)?.tabs ?? MODULES[0].tabs;

export const defaultTabOf = (id: ModuleId): LeftTab =>
  MODULES.find((m) => m.id === id)?.defaultTab ?? 'layers';

export const isModuleId = (s: string | null): s is ModuleId =>
  s === 'manual' || s === 'ai' || s === 'inspiration';

/** 每模块可见的 chrome：手工专属件不得出现在 AI/灵感模块。 */
export const MODULE_CHROME: Record<ModuleId, {
  toolRail: boolean; canvas: boolean; inspector: boolean; previewDock: boolean;
  fileActions: boolean; manualToolbarRow: boolean; projectName: boolean;
}> = {
  manual: { toolRail: true, canvas: true, inspector: true, previewDock: true, fileActions: true, manualToolbarRow: true, projectName: true },
  ai: { toolRail: false, canvas: false, inspector: false, previewDock: false, fileActions: false, manualToolbarRow: false, projectName: false },
  inspiration: { toolRail: false, canvas: false, inspector: false, previewDock: false, fileActions: false, manualToolbarRow: false, projectName: false },
};
