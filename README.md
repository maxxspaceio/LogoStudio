# LogoStudio v0.2.2

桌面端 Logo / App 图标设计工具（Tauri 2 + React 19 + TypeScript）。
主色绯红 #D92D20；设计系统见根目录 DESIGN.md（Maxx 设计标准 v1.0）。
界面参考 Apple Icon Composer：中性灰面板 + 深灰画布、扁平控件、蓝色选中行，作品是唯一彩色（v0.2.2 按 Maxx 反馈收敛，取代暖纸拟物风）。

## 功能
- **编辑器**：1024 画布，App 图标 / Logo 标志（透明）/ 横版组合 1600×600 / 竖版组合四种画板；
  图层拖拽/缩放/旋转、撤销重做、键盘微调、图层面板（排序/显隐/锁定/改名/复制/删除）、
  网格与 8×8 构造网格、安全区、多尺寸预览（180/120/64/32 + 深色底 + 圆形遮罩）。
- **自动生成（本地规则，无需 Key）**：品牌名 + 行业 + 核心概念 + 风格 + 主色 → 12 个候选
  （option-01…12，带设计理念），候选对比 contact sheet、64/32 可读性表、收藏钉住、
  并排对比、换一个、组合配色、直接下载；种子可复现。另有 AI 提示词生成（给外部图像模型）
  与可选 BYOK AI 生成（需自备 Key，未实测）。
- **IP 吉祥物模式**（自动生成内）：主体（猫/狗/兔/熊/熊猫/狐狸/猫头鹰/企鹅/青蛙/小鸡/幽灵/自定义物件）
  + 品牌承诺 + 命名纯色背景 → 先出 3 个方向，勾选后每方向 2 个候选（A1/A2/B1/B2/C1/C2）；
  单一大轮廓（4–7 个大形状）、恰好三色、左下探入占 85–95%，双色模式脸部用背景负空间；
  IP 提示词只描述方形角色图片；验收含三色/大轮廓/细节克制检查。
- **模板库**：57 个（含 6 个 IP 吉祥物模板）原创可编辑模板（吉祥物/拟物/玻璃/像素/字母标/字标/徽章/行业/物件角色等），
  带可编辑品牌名，改名/换色/换符号即可二次设计。
- **组件库**：92 个基础元素（形状/抽象标记/自然/表情部件/边框徽章/图案纹理/箭头符号）
  + 63 个基础图标，中文/英文搜索，支持替换选中符号保留变换与颜色。
- **设计系统**：16 套配色 token（含粉彩）、渐变预设、9 种效果风格
  （扁平/软3D/液态玻璃/拟物/霓虹/轻拟物/Cute 3D/陶瓷/黏土）、圆角与字体 token、整图一键换色、
  概念变体 6 个、贴纸描边、吉祥物脸多表情。
- **灵感库**：55 条种子（Kubai/歸藏/YouMind/Parakeet 作者案例、案例库链接、风格卡），
  搜索/筛选/收藏/备注，应用配色与风格；可按链接或本地图片添加收藏（提取主色），JSON 导入导出。
  案例版权归原作者，应用内不打包他人作品图。
- **规范库**：23 个设计系统案例（Apple HIG/Material 3/Fluent/Carbon/Ant Design/Lucide 等），
  token 详情表、双系统对比、收藏；11 个可一键应用的规范预设（网格/安全区/圆角/描边/效果）。
- **展示 Showcase**：12 种专业背景、按产品类型推荐、Canvas 动态背景（LED/流体/涟漪，
  鼠标反应、尊重减少动态）、展示图与 12 背景总览导出、交互式展示 HTML 导出。
- **验收检查**：破边、误套圆角壳、安全区溢出、小尺寸可读、对比度、设计原则，真实计算并给出修复建议。
- **外观变体**：Default / Dark / Clear（玻璃）/ Tinted 预览与导出，核心形状不变。
- **导出**：SVG、PNG 多尺寸、ICO 多尺寸；平台资产包 zip：
  Web favicon（ico+多尺寸+webmanifest+head 片段）、iOS AppIcon.appiconset（满幅母版+Contents.json）、
  Android Adaptive（前景/背景分离）、macOS iconset（内收 Squircle）、Tauri 图标集；
  每包附 choices.md（选中候选/配色/验收摘要）。工程 JSON 保存/打开 + localStorage 自动保存与最近工程。

## 运行
```bash
npm install
npm run dev          # 网页预览
npm run build        # 前端构建
npm run lint         # oxlint
npm run check        # 47 项 sanity 检查（计数/序列化/ICO/ZIP/生成确定性/规范预设等）
npm run tauri dev    # 桌面开发（需 Rust 工具链）
npm run tauri build  # 打包安装包（Windows 需 WebView2 + MSVC）
```

## CI
`.github/workflows/windows.yml`：push main / 手动触发 → 前端检查（build+lint+check）
+ windows-latest 构建 NSIS 安装包并上传 artifact `LogoStudio-windows-nsis`。

## 已知限制
- 安装包未签名，Windows SmartScreen/浏览器可能拦截低信誉下载。
- Windows 真机、Xcode/Android Studio 实际导入、ICO 在 Windows 的显示未实测。
- AI 生成需自备 API Key，真实请求未实测；本地自动生成与提示词生成离线可用。
- 产品名 LogoStudio，Logo 为双画板贝塞尔版，主色 #D92D20。
