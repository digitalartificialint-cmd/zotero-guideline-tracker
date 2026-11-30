export type NotifyType = "default" | "success" | "fail";

export function notify(text: string, type: NotifyType = "default"): void {
  new ztoolkit.ProgressWindow(addon.data.config.addonName, {
    closeOnClick: true,
  })
    .createLine({ text, type })
    .show()
    .startCloseTimer(type === "fail" ? 8000 : 4000);
}
