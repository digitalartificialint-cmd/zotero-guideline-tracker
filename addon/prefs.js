pref("trackingEnabled", true);
// Automatic checks while Zotero is open (Phase 7). Off until the user
// switches them on: they use the network on a timer.
pref("autoCheckEnabled", false);
pref("checkIntervalHours", 24);
// Notify about new candidates and new catalog guidelines (each only once).
pref("notifyEnabled", true);
// Include drafts (consultation versions) in notifications.
pref("trackDrafts", true);
// After an automatic check, add missing full-text PDFs by permitted means.
pref("autoDownloadPdf", false);
// Optional, sent to NCBI (email) and Crossref (mailto) only if set by the user.
pref("contactEmail", "");
// Optional NCBI API key; sent in POST bodies only, never logged.
pref("ncbiApiKey", "");
// Catalog import: "tree" (Root/Specialty/Organization), "root" or "none".
pref("collectionMode", "tree");
// Empty = localized default ("Kılavuzlar" / "Clinical Guidelines").
pref("collectionRootName", "");
// Download full-text PDFs (organization PDF, PMC Open Access, Zotero's
// "Find Available PDF") when adding or updating guidelines.
pref("downloadPdf", true);
