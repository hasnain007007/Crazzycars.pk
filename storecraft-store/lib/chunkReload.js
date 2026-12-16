const KEY = "cc-missing-file-reload";
const WAIT_MS = 60_000;

export function isMissingFileError(error) {
  if (!error) return false;
  return (
    error.name === "ChunkLoadError" ||
    /failed to load chunk|loading (?:css )?chunk|dynamically imported module|importing a module script failed/i.test(
      String(error.message || "")
    )
  );
}

/**
 * Reload the page when one of its files failed to arrive. At most once a minute, so a real fault
 * shows the error page instead of reloading for ever. Returns true when a reload was started.
 */
export function reloadOnceForMissingFile(error, win = typeof window === "undefined" ? null : window) {
  if (!win || !isMissingFileError(error)) return false;
  try {
    const last = Number(win.sessionStorage.getItem(KEY)) || 0;
    if (Date.now() - last < WAIT_MS) return false;
    win.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false; // no storage: we could not stop a loop
  }
  win.location.reload();
  return true;
}
