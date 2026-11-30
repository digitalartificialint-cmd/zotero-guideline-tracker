import type { Catalog, CatalogGroup, Organization } from "./types.ts";

/** Returns a list of problems; empty means the catalog is valid. */
export function validateCatalog(c: Catalog): string[] {
  const errors: string[] = [];
  const specIds = new Set<string>();
  for (const s of c.specialties) {
    if (specIds.has(s.id)) errors.push(`duplicate specialty ${s.id}`);
    specIds.add(s.id);
  }
  for (const s of c.specialties) {
    if (s.parentId && !specIds.has(s.parentId))
      errors.push(`specialty ${s.id}: unknown parent ${s.parentId}`);
  }
  const orgIds = new Set<string>();
  for (const o of c.organizations) {
    if (orgIds.has(o.id)) errors.push(`duplicate organization ${o.id}`);
    orgIds.add(o.id);
    if (!o.id.startsWith(`${o.group}.`))
      errors.push(`${o.id}: id must start with group "${o.group}."`);
    if (o.specialties.length === 0) errors.push(`${o.id}: no specialties`);
    for (const s of o.specialties)
      if (!specIds.has(s)) errors.push(`${o.id}: unknown specialty ${s}`);
    if (o.status === "configured" && !o.pubmed && !o.site)
      errors.push(`${o.id}: configured without a discovery source`);
    if (o.pubmed) {
      try {
        new RegExp(o.pubmed.titlePattern, "i");
      } catch (e) {
        errors.push(`${o.id}: invalid titlePattern (${String(e)})`);
      }
      if (!o.pubmed.term.trim()) errors.push(`${o.id}: empty term`);
    }
    if (o.site) {
      if (!o.site.listUrls.length) errors.push(`${o.id}: no listUrls`);
      for (const u of o.site.listUrls)
        if (!/^https:\/\//.test(u))
          errors.push(`${o.id}: listUrl must be https (${u})`);
      for (const k of [
        "linkPattern",
        "followPattern",
        "excludeTitle",
        "guidelinePattern",
      ] as const) {
        const src = o.site[k];
        if (src === undefined) continue;
        try {
          new RegExp(src, "i");
        } catch (e) {
          errors.push(`${o.id}: invalid ${k} (${String(e)})`);
        }
      }
    }
    if (o.officialUrl && !/^https:\/\//.test(o.officialUrl))
      errors.push(`${o.id}: officialUrl must be https`);
  }
  return errors;
}

export function getOrganization(
  c: Catalog,
  id: string,
): Organization | undefined {
  return c.organizations.find((o) => o.id === id);
}

/** Organizations for a specialty (including its sub-specialties if asked). */
export function organizationsFor(
  c: Catalog,
  specialtyId: string,
  opts: { group?: CatalogGroup; includeChildren?: boolean } = {},
): Organization[] {
  const ids = new Set([specialtyId]);
  if (opts.includeChildren)
    for (const s of c.specialties)
      if (s.parentId === specialtyId) ids.add(s.id);
  return c.organizations.filter(
    (o) =>
      (!opts.group || o.group === opts.group) &&
      o.specialties.some((s) => ids.has(s)),
  );
}

export function configuredOrganizations(c: Catalog): Organization[] {
  return c.organizations.filter((o) => o.status === "configured");
}
