export type CatalogGroup = "int" | "tr";

export interface LocalizedName {
  en: string;
  tr: string;
}

export interface Specialty {
  id: string;
  parentId?: string;
  name: LocalizedName;
}

export interface PubMedDiscovery {
  /** PubMed query for the organization; a date limit is appended at run time. */
  term: string;
  /**
   * Case-insensitive regex (source text) that a title must match, after a
   * leading "Correction to:" is removed, to count as this organization's
   * guideline. Non-matching results are kept as "related".
   */
  titlePattern: string;
  /**
   * The title pattern does not name the organization (NICE titles carry no
   * organization words): it must not be used to guess the organization of
   * a tracked item, and a record counts as a guideline only if PubMed tags
   * it as one.
   */
  anonymousTitles?: boolean;
  /**
   * Regex (source, case-insensitive) the record's journal or book publisher
   * must match; other records stay "related".
   */
  publisherPattern?: string;
}

/**
 * Discovery from an organization's own public listing page. Only links on
 * pages allowed by robots.txt are read; PDFs are downloaded only if
 * robots.txt allows their path too.
 */
export interface SiteDiscovery {
  /** Public https listing pages. */
  listUrls: string[];
  /** Regex (source, case-insensitive) an absolute link URL must match. */
  linkPattern: string;
  /**
   * Optional regex for detail pages linked from a listing page; each is
   * fetched once (depth 1, at most 25) and searched with linkPattern.
   */
  followPattern?: string;
  /** Documents whose title matches this regex are dropped. */
  excludeTitle?: string;
  /** Titles matching this regex are guidelines; others stay "related". */
  guidelinePattern: string;
  /** Document language for the Zotero item. */
  language?: "tr" | "en";
}

export type OrganizationStatus =
  /** Discovery configured and checked against live results. */
  | "configured"
  /** Listed in the catalog; discovery not implemented yet. */
  | "planned";

export interface Organization {
  id: string;
  group: CatalogGroup;
  shortName: string;
  name: string;
  specialties: string[];
  status: OrganizationStatus;
  /** Planned discovery method for unconfigured organizations. */
  method: "pubmed" | "site" | "link";
  pubmed?: PubMedDiscovery;
  site?: SiteDiscovery;
  /** Only URLs already verified in AGENTS.md; others are added per adapter. */
  officialUrl?: string;
  note?: string;
}

export interface Catalog {
  version: number;
  specialties: Specialty[];
  organizations: Organization[];
}
