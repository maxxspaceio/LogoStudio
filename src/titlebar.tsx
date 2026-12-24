import { useEffect, useRef, useState } from 'react';

/** 自定义标题栏窗口按钮（无边框窗口 decorations:false）。
 *  仅 Tauri 环境渲染；网页/dev 隐藏（?windowControls=1 仅截图演示）。
 *  关闭流程（v0.7.1 修「点确定无法退出」）：不用原生 confirm（WebView2 下
 *  onCloseRequested + confirm 组合会卡住关闭），改应用内模态；
 *  确认后置 confirmedRef 并 win.destroy() 强制销毁（capability allow-destroy），
 *  不再走 onCloseRequested 回路。 */
const isTauri = () =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function WindowControls({ getDirty, onSave }: {
  getDirty: () => boolean;
  onSave?: () => void;
}) {
  const mock = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).has('windowControls');
  const closeTest = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).has('closeTest');
  const [maximized, setMaximized] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const confirmedRef = useRef(false);

  const destroyWindow = async () => {
    confirmedRef.current = true;
    setCloseModal(false);
    if (!isTauri()) return; // 演示/测试模式：模态关闭即视为退出
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    try {
      await win.destroy();
    } catch {
      await win.close(); // confirmedRef 已置位，onCloseRequested 不再拦截
    }
  };

  useEffect(() => {
    if (!isTauri()) return;
    let unlistenResize: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } =
        await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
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
        if (confirmedRef.current || !getDirty()) return; // 已确认/无修改：放行
        e.preventDefault();
        setCloseModal(true);
      });
    })();
    return () => { cancelled = true; unlistenResize?.(); unlistenClose?.(); };
    // getDirty 读取 ref，挂载时注册一次即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isTauri() && !mock) return null;

  const act = (fn: 'minimize' | 'toggleMaximize' | 'close') => () => {
    if (fn === 'close' && (closeTest || getDirty())) { setCloseModal(true); return; }
    if (!isTauri()) return;
    void (async () => {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      if (fn === 'minimize') await win.minimize();
      else if (fn === 'toggleMaximize') { await win.toggleMaximize(); setMaximized(await win.isMaximized()); }
      else await win.close();
    })();
  };

  return (
    <>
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
      {closeModal && (
        <div className="close-modal-backdrop" role="presentation" onClick={() => setCloseModal(false)}>
          <div className="close-modal" role="alertdialog" aria-modal="true" aria-label="关闭确认"
            onClick={(e) => e.stopPropagation()}>
            <h3>关闭 LogoStudio？</h3>
            <p>有未导出保存的修改（自动保存已生效，下次打开会恢复）。</p>
            <div className="close-modal-actions">
              <button className="btn" onClick={() => setCloseModal(false)}>取消</button>
              <button className="btn" onClick={() => void destroyWindow()}>直接关闭</button>
              <button className="btn primary" autoFocus onClick={() => { onSave?.(); void destroyWindow(); }}>
                保存并关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
