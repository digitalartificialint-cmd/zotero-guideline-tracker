import type { ComparisonRecord } from "../compare/types.ts";
import type {
  DiscoveredDocument,
  GuidelineFamily,
  GuidelineVersion,
  OrganizationCheck,
  SchedulerState,
  StoreData,
  TrackedItem,
  UpdateCandidate,
} from "../core/models.ts";

export const CURRENT_SCHEMA_VERSION = 6;

export function createEmptyStore(): StoreData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    trackedItems: [],
    families: [],
    versions: [],
    candidates: [],
    checkHistory: [],
    discovered: [],
    organizationChecks: [],
    scheduler: { failures: 0 },
    notified: [],
    comparisons: [],
  };
}

export class SchemaError extends Error {
  readonly kind: "invalid" | "future-version";
  constructor(kind: "invalid" | "future-version", message: string) {
    super(message);
    this.name = "SchemaError";
    this.kind = kind;
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function optString(o: Record<string, unknown>, k: string): boolean {
  return o[k] === undefined || typeof o[k] === "string";
}

function validateTrackedItem(v: unknown, i: number): TrackedItem {
  const where = `trackedItems[${i}]`;
  if (!isObject(v))
    throw new SchemaError("invalid", `${where} is not an object`);
  if (!Number.isInteger(v.libraryId) || (v.libraryId as number) <= 0)
    throw new SchemaError("invalid", `${where}.libraryId is invalid`);
  if (typeof v.itemKey !== "string" || !v.itemKey)
    throw new SchemaError("invalid", `${where}.itemKey is invalid`);
  if (typeof v.title !== "string")
    throw new SchemaError("invalid", `${where}.title is invalid`);
  if (typeof v.trackedAt !== "string" || Number.isNaN(Date.parse(v.trackedAt)))
    throw new SchemaError("invalid", `${where}.trackedAt is invalid`);
  if (v.status !== undefined && !TRACKING_STATUS.has(v.status as string))
    throw new SchemaError("invalid", `${where}.status is invalid`);
  for (const k of [
    "doi",
    "pmid",
    "date",
    "url",
    "familyId",
    "lastCheckedAt",
    "lastSuccessfulCheckAt",
  ]) {
    if (!optString(v, k))
      throw new SchemaError("invalid", `${where}.${k} is invalid`);
  }
  return v as unknown as TrackedItem;
}

const RELEVANCE = new Set(["guideline", "related"]);

function validateDiscovered(v: unknown, i: number): DiscoveredDocument {
  const where = `discovered[${i}]`;
  if (!isObject(v))
    throw new SchemaError("invalid", `${where} is not an object`);
  if (typeof v.id !== "string" || !/^(pmid|doi|url):.+/.test(v.id))
    throw new SchemaError("invalid", `${where}.id is invalid`);
  if (typeof v.title !== "string")
    throw new SchemaError("invalid", `${where}.title is invalid`);
  if (
    !Array.isArray(v.organizationIds) ||
    !v.organizationIds.every((x) => typeof x === "string")
  )
    throw new SchemaError("invalid", `${where}.organizationIds is invalid`);
  if (!Array.isArray(v.pubTypes) || !Array.isArray(v.evidence))
    throw new SchemaError("invalid", `${where} arrays are invalid`);
  if (typeof v.relevance !== "string" || !RELEVANCE.has(v.relevance))
    throw new SchemaError("invalid", `${where}.relevance is invalid`);
  for (const k of [
    "pmid",
    "doi",
    "journal",
    "publicationDate",
    "url",
    "pdfUrl",
    "sourcePage",
    "language",
  ])
    if (!optString(v, k))
      throw new SchemaError("invalid", `${where}.${k} is invalid`);
  return v as unknown as DiscoveredDocument;
}

const TRACKING_STATUS = new Set([
  "current",
  "update-available",
  "partial-update",
  "superseded",
  "withdrawn",
  "unknown",
  "review-required",
]);
const CANDIDATE_STATUS = new Set(["pending", "accepted", "rejected"]);

function validateFamily(v: unknown, i: number): GuidelineFamily {
  const where = `families[${i}]`;
  if (
    !isObject(v) ||
    typeof v.id !== "string" ||
    typeof v.organizationId !== "string" ||
    typeof v.topic !== "string" ||
    !Array.isArray(v.aliases) ||
    typeof v.trackingEnabled !== "boolean"
  )
    throw new SchemaError("invalid", `${where} is invalid`);
  return v as unknown as GuidelineFamily;
}

function validateVersion(v: unknown, i: number): GuidelineVersion {
  const where = `versions[${i}]`;
  if (
    !isObject(v) ||
    typeof v.id !== "string" ||
    typeof v.familyId !== "string" ||
    typeof v.title !== "string" ||
    typeof v.kind !== "string" ||
    !Array.isArray(v.evidence) ||
    typeof v.discoveredAt !== "string"
  )
    throw new SchemaError("invalid", `${where} is invalid`);
  return v as unknown as GuidelineVersion;
}

function validateCandidate(v: unknown, i: number): UpdateCandidate {
  const where = `candidates[${i}]`;
  if (
    !isObject(v) ||
    typeof v.id !== "string" ||
    typeof v.familyId !== "string" ||
    typeof v.candidateVersionId !== "string" ||
    typeof v.confidence !== "number" ||
    !Array.isArray(v.reasons) ||
    typeof v.status !== "string" ||
    !CANDIDATE_STATUS.has(v.status) ||
    typeof v.detectedAt !== "string"
  )
    throw new SchemaError("invalid", `${where} is invalid`);
  return v as unknown as UpdateCandidate;
}

function validateOrgCheck(v: unknown, i: number): OrganizationCheck {
  const where = `organizationChecks[${i}]`;
  if (!isObject(v))
    throw new SchemaError("invalid", `${where} is not an object`);
  if (
    typeof v.organizationId !== "string" ||
    typeof v.lastCheckedAt !== "string"
  )
    throw new SchemaError("invalid", `${where} is invalid`);
  if (typeof v.complete !== "boolean" || !Array.isArray(v.warnings))
    throw new SchemaError("invalid", `${where} is invalid`);
  return v as unknown as OrganizationCheck;
}

/**
 * Migrations keyed by the version they upgrade FROM. Each returns data at
 * version+1.
 */
const migrations: Record<
  number,
  (d: Record<string, unknown>) => Record<string, unknown>
> = {
  // v0.2.0: catalog discovery results.
  1: (d) => ({
    ...d,
    schemaVersion: 2,
    discovered: [],
    organizationChecks: [],
  }),
  // v0.4.0: website documents (`url:` ids, url/pdfUrl/sourcePage/language).
  // Additive only; existing records are valid as they are.
  2: (d) => ({ ...d, schemaVersion: 3 }),
  // v0.5.0: update tracking (status on tracked items, families, versions,
  // candidates). Additive only.
  3: (d) => ({ ...d, schemaVersion: 4 }),
  // v0.7.0: scheduler state and notification dedup list.
  4: (d) => ({
    ...d,
    schemaVersion: 5,
    scheduler: { failures: 0 },
    notified: [],
  }),
  // v0.8.0: comparison review state.
  5: (d) => ({ ...d, schemaVersion: 6, comparisons: [] }),
};

const REVIEW = new Set(["not-reviewed", "in-review", "reviewed"]);

function validateComparison(v: unknown, i: number): ComparisonRecord {
  const where = `comparisons[${i}]`;
  if (
    !isObject(v) ||
    typeof v.id !== "string" ||
    !isObject(v.a) ||
    !isObject(v.b) ||
    typeof v.createdAt !== "string" ||
    typeof v.updatedAt !== "string" ||
    !REVIEW.has(v.reviewStatus as string) ||
    !Array.isArray(v.reviewed) ||
    !v.reviewed.every((x) => typeof x === "string") ||
    !optString(v, "note")
  )
    throw new SchemaError("invalid", `${where} is invalid`);
  return v as unknown as ComparisonRecord;
}

function validateScheduler(v: unknown): SchedulerState {
  if (
    !isObject(v) ||
    !Number.isInteger(v.failures) ||
    (v.failures as number) < 0
  )
    throw new SchemaError("invalid", "scheduler is invalid");
  for (const k of [
    "lastRunAt",
    "lastSuccessAt",
    "lastCatalogRunAt",
    "lastError",
  ])
    if (!optString(v, k))
      throw new SchemaError("invalid", `scheduler.${k} is invalid`);
  return v as unknown as SchedulerState;
}

/**
 * Validate parsed JSON and migrate it to the current schema.
 * Throws SchemaError("future-version") for files written by a newer plugin,
 * so callers can refuse to overwrite them.
 */
export function validateAndMigrate(raw: unknown): StoreData {
  if (!isObject(raw)) throw new SchemaError("invalid", "root is not an object");
  let data = raw;
  let version = data.schemaVersion;
  if (!Number.isInteger(version) || (version as number) < 1)
    throw new SchemaError("invalid", "schemaVersion is missing or invalid");
  if ((version as number) > CURRENT_SCHEMA_VERSION)
    throw new SchemaError(
      "future-version",
      `schemaVersion ${version} is newer than supported ${CURRENT_SCHEMA_VERSION}`,
    );
  while ((version as number) < CURRENT_SCHEMA_VERSION) {
    const step = migrations[version as number];
    if (!step)
      throw new SchemaError("invalid", `no migration from schema ${version}`);
    data = step(data);
    version = data.schemaVersion;
  }

  for (const k of [
    "trackedItems",
    "families",
    "versions",
    "candidates",
    "checkHistory",
    "discovered",
    "organizationChecks",
    "notified",
    "comparisons",
  ]) {
    if (!Array.isArray(data[k]))
      throw new SchemaError("invalid", `${k} is not an array`);
  }
  const trackedItems = (data.trackedItems as unknown[]).map(
    validateTrackedItem,
  );
  const seen = new Set<string>();
  for (const t of trackedItems) {
    const key = `${t.libraryId}/${t.itemKey}`;
    if (seen.has(key))
      throw new SchemaError("invalid", `duplicate tracked item ${key}`);
    seen.add(key);
  }
  const discovered = (data.discovered as unknown[]).map(validateDiscovered);
  const docIds = new Set<string>();
  for (const d of discovered) {
    if (docIds.has(d.id))
      throw new SchemaError("invalid", `duplicate discovered document ${d.id}`);
    docIds.add(d.id);
  }
  const organizationChecks = (data.organizationChecks as unknown[]).map(
    validateOrgCheck,
  );
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    trackedItems,
    families: (data.families as unknown[]).map(validateFamily),
    versions: (data.versions as unknown[]).map(validateVersion),
    candidates: (data.candidates as unknown[]).map(validateCandidate),
    checkHistory: data.checkHistory as StoreData["checkHistory"],
    discovered,
    organizationChecks,
    scheduler: validateScheduler(data.scheduler),
    comparisons: (data.comparisons as unknown[]).map(validateComparison),
    notified: (data.notified as unknown[]).filter(
      (x): x is string => typeof x === "string",
    ),
  };
}
