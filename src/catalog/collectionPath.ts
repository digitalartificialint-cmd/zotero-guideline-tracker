/**
 * Where an imported guideline goes in the Zotero collection tree.
 * Pure: used by the catalog window and tested in Node.
 */
import type { Catalog, Organization } from "./types.ts";

export type CollectionMode = "tree" | "root" | "none";

export const COLLECTION_MODES: CollectionMode[] = ["tree", "root", "none"];

export function isCollectionMode(v: unknown): v is CollectionMode {
  return typeof v === "string" && (COLLECTION_MODES as string[]).includes(v);
}

/**
 * Pick the specialty folder for an organization: the selected specialty if
 * the organization belongs to it, else one of its sub-specialties that the
 * organization belongs to, else the organization's first specialty.
 */
export function specialtyFor(
  catalog: Catalog,
  org: Organization,
  selectedSpecialtyId?: string,
): string {
  if (selectedSpecialtyId && org.specialties.includes(selectedSpecialtyId))
    return selectedSpecialtyId;
  if (selectedSpecialtyId) {
    const child = org.specialties.find(
      (s) =>
        catalog.specialties.find((x) => x.id === s)?.parentId ===
        selectedSpecialtyId,
    );
    if (child) return child;
  }
  return org.specialties[0];
}

/** Collection names from the root down; undefined means "no collection". */
export function collectionPath(
  catalog: Catalog,
  organizationIds: string[],
  opts: {
    mode: CollectionMode;
    rootName: string;
    lang: "tr" | "en";
    selectedSpecialtyId?: string;
    /** Prefer this organization when the document has several. */
    preferredOrganizationId?: string;
  },
): string[] | undefined {
  if (opts.mode === "none") return undefined;
  const root =
    opts.rootName.trim() ||
    (opts.lang === "tr" ? "Kılavuzlar" : "Clinical Guidelines");
  if (opts.mode === "root") return [root];
  const orgId =
    opts.preferredOrganizationId &&
    organizationIds.includes(opts.preferredOrganizationId)
      ? opts.preferredOrganizationId
      : organizationIds[0];
  const org = catalog.organizations.find((o) => o.id === orgId);
  if (!org) return [root];
  const specId = specialtyFor(catalog, org, opts.selectedSpecialtyId);
  const spec = catalog.specialties.find((s) => s.id === specId);
  const specName = spec ? spec.name[opts.lang] : specId;
  return [root, specName, org.shortName];
}
