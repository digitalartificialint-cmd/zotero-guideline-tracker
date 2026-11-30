/** True while a window we opened is still open and usable. */
export function isWindowAlive(win: Window | undefined): win is Window {
  if (!win) return false;
  try {
    return !Components.utils.isDeadWrapper(win) && !win.closed;
  } catch {
    return false;
  }
}
