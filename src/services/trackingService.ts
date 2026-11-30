import { buildTrackedItem, checkEligibility } from "../core/itemMetadata.ts";
import type { IneligibleReason } from "../core/itemMetadata.ts";
import type { TrackingRepository } from "../storage/repository.ts";
import {
  ZGT_TAGS,
  addPluginTag,
  removePluginTag,
} from "../zotero/itemManager.ts";
import { getString } from "../platform/l10n.ts";
import { getPref } from "../platform/prefs.ts";
import { notify } from "./notificationService.ts";
import { log } from "../platform/plugin.ts";

let repository: TrackingRepository | undefined;

export function setRepository(repo: TrackingRepository | undefined) {
  repository = repo;
}

function repo(): TrackingRepository {
  if (!repository?.isReady) throw new Error("Tracking storage is not ready");
  return repository;
}

export function isItemTracked(item: Zotero.Item): boolean {
  if (!repository?.isReady) return false;
  return repository.isTracked(item.libraryID, item.key);
}

export function isTrackingEnabled(): boolean {
  return getPref("trackingEnabled") !== false;
}

const reasonString: Record<IneligibleReason, Parameters<typeof getString>[0]> =
  {
    "no-item": "error-no-item",
    "not-regular": "error-not-regular",
    deleted: "error-deleted",
    "invalid-id": "error-invalid-id",
  };

export async function trackItem(item: Zotero.Item | undefined): Promise<void> {
  try {
    const elig = checkEligibility(item);
    if (!elig.ok) {
      notify(getString(reasonString[elig.reason]), "fail");
      return;
    }
    const zItem = item as Zotero.Item;
    const record = buildTrackedItem(zItem, new Date());
    const result = await repo().addTracked(record);
    if (result === "already-tracked") {
      notify(getString("track-already"), "default");
      return;
    }
    const tag = await addPluginTag(zItem, ZGT_TAGS.tracked);
    if (tag === "not-editable") {
      notify(getString("track-done-no-tag"), "default");
    } else {
      notify(getString("track-done"), "success");
    }
  } catch (e) {
    log("trackItem failed", e);
    notify(
      getString("error-generic", { args: { message: String(e) } }),
      "fail",
    );
  }
}

export async function untrackItem(
  item: Zotero.Item | undefined,
  win: Window,
): Promise<void> {
  try {
    if (!item) return;
    if (!repo().isTracked(item.libraryID, item.key)) {
      notify(getString("untrack-not-tracked"), "default");
      return;
    }
    const ok = Services.prompt.confirm(
      win as unknown as mozIDOMWindowProxy,
      getString("untrack-confirm-title"),
      getString("untrack-confirm-body", {
        args: { title: item.getField("title") || item.key },
      }),
    );
    if (!ok) return;
    await repo().removeTracked(item.libraryID, item.key);
    const tag = await removePluginTag(item, ZGT_TAGS.tracked);
    notify(
      getString(
        tag === "not-editable" ? "untrack-done-no-tag" : "untrack-done",
      ),
      "success",
    );
  } catch (e) {
    log("untrackItem failed", e);
    notify(
      getString("error-generic", { args: { message: String(e) } }),
      "fail",
    );
  }
}
