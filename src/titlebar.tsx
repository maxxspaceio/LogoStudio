import { useEffect, useState } from 'react';

/** 自定义标题栏窗口按钮（无边框窗口 decorations:false）。
 *  仅 Tauri 环境渲染；网页/dev 隐藏（?windowControls=1 仅截图演示）。 */
const isTauri = () =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function WindowControls({ getDirty }: { getDirty: () => boolean }) {
  const mock = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).has('windowControls');
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!isTauri()) return;
    let unlistenResize: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } =
        await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      // 启动钳制到显示器工作区（避开 Windows 任务栏）：默认 1440×820 居中，
      // 小屏/高缩放时按工作区收缩并居中，失败则退回配置 center+size。
      try {
        const mon = await currentMonitor();
        if (mon && !(await win.isMaximized())) {
          const scale = mon.scaleFactor || 1;
          const workW = mon.workArea.size.width / scale;
          const workH = mon.workArea.size.height / scale;
          const workX = mon.workArea.position.x / scale;
          const workY = mon.workArea.position.y / scale;
          const w = Math.min(1440, Math.max(1100, workW - 32));
          const h = Math.min(820, Math.max(640, workH - 32));
          await win.setSize(new LogicalSize(Math.round(w), Math.round(h)));
          await win.setPosition(new LogicalPosition(
            Math.round(workX + (workW - w) / 2), Math.round(workY + (workH - h) / 2)));
        }
      } catch { /* 配置 center:true 兜底 */ }
      const sync = () => { void win.isMaximized().then((v) => { if (!cancelled) setMaximized(v); }); };
      sync();
      unlistenResize = await win.onResized(sync);
      unlistenClose = await win.onCloseRequested((e) => {
        if (getDirty() && !window.confirm('有未导出保存的修改（自动保存已生效），确定关闭 LogoStudio 吗？')) {
          e.preventDefault();
        }
      });
    })();
    return () => { cancelled = true; unlistenResize?.(); unlistenClose?.(); };
    // getDirty 读取 ref，挂载时注册一次即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isTauri() && !mock) return null;

  const act = (fn: 'minimize' | 'toggleMaximize' | 'close') => () => {
    if (!isTauri()) return; // 截图演示模式无动作
    void (async () => {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      if (fn === 'minimize') await win.minimize();
      else if (fn === 'toggleMaximize') { await win.toggleMaximize(); setMaximized(await win.isMaximized()); }
      else await win.close(); // onCloseRequested 做 dirty 确认
    })();
  };

  return (
    <div className="window-controls" role="group" aria-label="窗口控制">
      <button className="win-btn" title="最小化" aria-label="最小化" onClick={act('minimize')}>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden><path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" /></svg>
      </button>
      <button className="win-btn" title={maximized ? '还原' : '最大化'} aria-label={maximized ? '还原' : '最大化'}
        onClick={act('toggleMaximize')}>
        {maximized ? (
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.1">
            <rect x="3.5" y="1.5" width="7" height="7" rx="1" /><path d="M8.5 10.5h-7v-7" />
          </svg>
        ) : (
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.1">
            <rect x="1.5" y="1.5" width="9" height="9" rx="1" />
          </svg>
        )}
      </button>
      <button className="win-btn win-close" title="关闭" aria-label="关闭" onClick={act('close')}>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden>
          <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
