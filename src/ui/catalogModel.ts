/**
 * Pure view model for the catalog window: filtering, counting, sorting.
 * No DOM and no Zotero access, so it is unit-tested in Node.
 */
import type { Catalog, CatalogGroup, Organization } from "../catalog/types.ts";
import type { DiscoveredDocument, GuidelineKind } from "../core/models.ts";

export const ALL_SPECIALTIES = "*";

export interface CatalogFilter {
  specialtyId: string;
  group: CatalogGroup;
  organizationId?: string;
  query: string;
  kind: GuidelineKind | "all";
  showRelated: boolean;
  showCorrections: boolean;
}

export const DEFAULT_FILTER: CatalogFilter = {
  specialtyId: ALL_SPECIALTIES,
  group: "int",
  query: "",
  kind: "all",
  showRelated: false,
  showCorrections: false,
};

/** Organizations visible for a specialty (a parent includes its children). */
export function organizationsInScope(
  catalog: Catalog,
  specialtyId: string,
  group: CatalogGroup,
): Organization[] {
  const ids = new Set<string>();
  if (specialtyId === ALL_SPECIALTIES) {
    for (const s of catalog.specialties) ids.add(s.id);
  } else {
    ids.add(specialtyId);
    for (const s of catalog.specialties)
      if (s.parentId === specialtyId) ids.add(s.id);
  }
  return catalog.organizations.filter(
    (o) => o.group === group && o.specialties.some((s) => ids.has(s)),
  );
}

function fold(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");
}

export function matchesQuery(
  doc: DiscoveredDocument,
  query: string,
  orgNames: Map<string, string>,
): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  const hay = fold(
    [
      doc.title,
      doc.journal ?? "",
      doc.doi ?? "",
      doc.pmid ?? "",
      doc.publicationDate ?? "",
      ...doc.organizationIds.map((id) => orgNames.get(id) ?? id),
    ].join(" "),
  );
  return q.split(/\s+/).every((w) => hay.includes(w));
}

/** Documents passing every filter except the organization filter. */
function baseFilter(
  docs: DiscoveredDocument[],
  scopeIds: Set<string>,
  f: CatalogFilter,
  orgNames: Map<string, string>,
): DiscoveredDocument[] {
  return docs.filter(
    (d) =>
      d.organizationIds.some((id) => scopeIds.has(id)) &&
      (f.showRelated || d.relevance === "guideline") &&
      (f.showCorrections || d.kind !== "corrigendum") &&
      (f.kind === "all" || d.kind === f.kind) &&
      matchesQuery(d, f.query, orgNames),
  );
}

export function sortDocuments(
  docs: DiscoveredDocument[],
): DiscoveredDocument[] {
  return [...docs].sort(
    (a, b) =>
      (b.publicationDate ?? "").localeCompare(a.publicationDate ?? "") ||
      a.title.localeCompare(b.title),
  );
}

export interface CatalogView {
  organizations: Array<{ org: Organization; count: number }>;
  documents: DiscoveredDocument[];
}

export function buildView(
  catalog: Catalog,
  docs: DiscoveredDocument[],
  f: CatalogFilter,
): CatalogView {
  const orgs = organizationsInScope(catalog, f.specialtyId, f.group);
  const orgNames = new Map(
    catalog.organizations.map((o) => [o.id, o.shortName]),
  );
  const scopeIds = new Set(orgs.map((o) => o.id));
  const base = baseFilter(docs, scopeIds, f, orgNames);
  const organizations = orgs.map((org) => ({
    org,
    count: base.filter((d) => d.organizationIds.includes(org.id)).length,
  }));
  const selected =
    f.organizationId && scopeIds.has(f.organizationId)
      ? base.filter((d) => d.organizationIds.includes(f.organizationId!))
      : base;
  return { organizations, documents: sortDocuments(selected) };
}

/** Guideline counts per specialty (parent counts include children). */
export function specialtyCounts(
  catalog: Catalog,
  docs: DiscoveredDocument[],
  group: CatalogGroup,
): Map<string, number> {
  const counts = new Map<string, number>();
  const guidelines = docs.filter(
    (d) => d.relevance === "guideline" && d.kind !== "corrigendum",
  );
  const countFor = (specialtyId: string) => {
    const ids = new Set(
      organizationsInScope(catalog, specialtyId, group).map((o) => o.id),
    );
    return guidelines.filter((d) => d.organizationIds.some((id) => ids.has(id)))
      .length;
  };
  counts.set(ALL_SPECIALTIES, countFor(ALL_SPECIALTIES));
  for (const s of catalog.specialties) counts.set(s.id, countFor(s.id));
  return counts;
}

/** Specialties ordered as a tree: each parent followed by its children. */
export function orderedSpecialties(
  catalog: Catalog,
): Array<{ id: string; depth: number }> {
  const out: Array<{ id: string; depth: number }> = [];
  for (const s of catalog.specialties.filter((x) => !x.parentId)) {
    out.push({ id: s.id, depth: 0 });
    for (const c of catalog.specialties.filter((x) => x.parentId === s.id))
      out.push({ id: c.id, depth: 1 });
  }
  return out;
}

export function year(doc: DiscoveredDocument): string {
  return doc.publicationDate?.slice(0, 4) ?? "";
}
