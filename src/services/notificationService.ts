import { openPopup } from "../platform/plugin.ts";
export type NotifyType = "default" | "success" | "fail";

export function notify(text: string, type: NotifyType = "default"): void {
  openPopup({
    closeOnClick: true,
  })
    .createLine({ text, type })
    .show()
    .startCloseTimer(type === "fail" ? 8000 : 4000);
}
