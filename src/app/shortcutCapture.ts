let capturing = false;

/** True while the Settings shortcut editor is listening for a key combination. */
export function isShortcutCapture(): boolean {
  return capturing;
}

export function setShortcutCapture(active: boolean): void {
  capturing = active;
}
