/** 打开外部链接：Tauri 内用 opener 插件走系统浏览器（target=_blank 在 WebView2 里是死链），
 *  网页/dev 用 window.open；失败时复制链接并 toast，绝不静默无反应。 */
export async function openExternal(url: string, flash: (s: string) => void): Promise<void> {
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  try {
    if (isTauri) {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
    } else {
      const w = window.open(url, '_blank', 'noopener,noreferrer');
      if (!w) throw new Error('popup blocked');
    }
    flash('已在系统浏览器打开原作链接');
  } catch {
    try {
      await navigator.clipboard.writeText(url);
      flash('打开浏览器失败，链接已复制，粘贴到浏览器打开');
    } catch {
      flash(`打开失败，请手动访问：${url}`);
    }
  }
}
