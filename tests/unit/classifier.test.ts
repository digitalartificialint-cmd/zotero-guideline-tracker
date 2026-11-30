import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyDocument,
  stripCorrectionPrefix,
} from "../../src/core/classifier.ts";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import { getOrganization } from "../../src/catalog/catalog.ts";

const pat = (id: string) =>
  new RegExp(getOrganization(CATALOG, id)!.pubmed!.titlePattern, "i");
const PG = ["Journal Article", "Practice Guideline"];

// Titles below are real PubMed titles seen on 2026-11-30.
const cases: Array<
  [string, string, string[], "guideline" | "related", string]
> = [
  // Child and adolescent psychiatry (1.2.0).
  [
    "int.aacap",
    "Practice parameter for the assessment and treatment of children and adolescents with tic disorders.",
    ["Journal Article"],
    "guideline",
    "full-guideline",
  ],
  [
    "int.aacap",
    "Clinical Practice Guideline for the Assessment and Treatment of Children and Adolescents With Anxiety Disorders.",
    PG,
    "guideline",
    "full-guideline",
  ],
  [
    "int.aacap",
    "Underrepresentation of the Cannabis Youth Treatment Trials in the AACAP Clinical Practice Guideline on Adolescent Substance Use Disorders.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.aap",
    "Promoting Optimal Development: Screening for Mental Health, Emotional, and Behavioral Problems: Clinical Report.",
    ["Journal Article"],
    "guideline",
    "full-guideline",
  ],
  [
    "int.aap",
    "ADHD Diagnosis and Treatment Guidelines: A Historical Perspective.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.escap",
    "European clinical guidelines for Tourette syndrome and other tic disorders-version 2.0. Part I: assessment.",
    PG,
    "guideline",
    "full-guideline",
  ],
  [
    "int.escap",
    "Guideline adherence in German routine care of children and adolescents with ADHD: an observational study.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.wfadhd",
    "The World Federation of ADHD International Consensus Statement: 2026 update.",
    ["Journal Article"],
    "guideline",
    "consensus",
  ],
  [
    "int.esc",
    "2024 ESC Guidelines for the management of atrial fibrillation developed in collaboration with EACTS.",
    PG,
    "guideline",
    "full-guideline",
  ],
  [
    "int.esc",
    "Correction to: 2023 ESC Guidelines for the management of acute coronary syndromes.",
    ["Published Erratum"],
    "guideline",
    "corrigendum",
  ],
  [
    "int.esc",
    "The '10 commandments' for the 2023 ESC Guidelines for the management of cardiomyopathies.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.esc",
    "Real-world implementation of ESC guidelines in chronic coronary syndromes: Insights from the EURECA registry.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.esc",
    "[2026 ESC Guidelines for the management of cardiovascular disease and chronic kidney disease].",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.ada",
    "9. Pharmacologic Approaches to Glycemic Treatment: Standards of Care in Diabetes-2026.",
    PG,
    "guideline",
    "full-guideline",
  ],
  [
    "int.ada",
    "Summary of Revisions: Standards of Care in Diabetes-2026.",
    ["Journal Article"],
    "guideline",
    "supplement",
  ],
  [
    "int.ada",
    "Comment on Elsayed et al. 5. Facilitating Positive Health Behaviors: Standards of Care in Diabetes-2023.",
    ["Comment", "Letter"],
    "related",
    "unknown",
  ],
  [
    "int.kdigo",
    "KDIGO 2026 Clinical Practice Guideline for the Management of Anemia in Chronic Kidney Disease (CKD).",
    PG,
    "guideline",
    "full-guideline",
  ],
  [
    "int.kdigo",
    "KDIGO 2026 Clinical Practice Guideline for Anemia in Chronic Kidney Disease (CKD): a commentary from the ERA.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.kdigo",
    "Kidney Disease: Improving Global Outcomes (KDIGO) life cycle of guideline development series: part 6.",
    ["Review"],
    "related",
    "unknown",
  ],
  [
    "int.ash",
    "Systematic Review Supporting the American Society of Hematology Practice Guidelines on the Management of Myelofibrosis.",
    ["Systematic Review"],
    "related",
    "unknown",
  ],
  [
    "int.aga",
    "AGA Living Clinical Practice Guideline on Computer-Aided Detection-Assisted Colonoscopy.",
    ["Journal Article", "Practice Guideline", "Systematic Review"],
    "guideline",
    "full-guideline",
  ],
  [
    "int.acc-aha",
    "2026 ACC Cardiovascular-Kidney-Metabolic Syndrome Guideline-at-a-Glance.",
    ["Review"],
    "related",
    "unknown",
  ],
  [
    "int.erc",
    "European Resuscitation Council Guidelines 2025 Executive Summary.",
    PG,
    "guideline",
    "executive-summary",
  ],
  [
    "int.ssc",
    "Surviving Sepsis Campaign Guidelines 2021: highlights for the practicing clinician.",
    ["Journal Article"],
    "related",
    "unknown",
  ],
  [
    "int.idsa",
    "Infectious Diseases Society of America (IDSA) POSITION STATEMENT: Why IDSA Did Not Endorse the Surviving Sepsis Campaign Guidelines.",
    ["Journal Article"],
    "related",
    "consensus",
  ],
  [
    "int.eular",
    "EULAR recommendations for the management of rheumatoid arthritis with synthetic and biological DMARDs: 2025 update.",
    PG,
    "guideline",
    "full-guideline",
  ],
  [
    "int.eular",
    "Correspondence on 'EULAR recommendations for the management of rheumatoid arthritis'.",
    ["Letter"],
    "related",
    "unknown",
  ],
  [
    "int.acc-aha",
    "2023 ACC/AHA/ACCP/HRS Focused Update of the Guideline for the Management of Atrial Fibrillation.",
    PG,
    "guideline",
    "focused-update",
  ],
];

for (const [org, title, pubTypes, relevance, kind] of cases) {
  test(`${org}: ${title.slice(0, 60)}`, () => {
    const c = classifyDocument(title, pubTypes, pat(org));
    assert.equal(c.relevance, relevance, c.reasons.join("; "));
    assert.equal(c.kind, kind, c.reasons.join("; "));
    assert.ok(c.reasons.length > 0);
  });
}

test("drafts are never final; retracted records are withdrawn", () => {
  const draft = classifyDocument(
    "2026 ESC Guidelines draft for public consultation",
    PG,
    pat("int.esc"),
  );
  assert.equal(draft.kind, "draft");
  assert.equal(draft.publicationStatus, "draft");
  const retracted = classifyDocument(
    "2024 ESC Guidelines for something",
    [...PG, "Retracted Publication"],
    pat("int.esc"),
  );
  assert.equal(retracted.publicationStatus, "withdrawn");
});

test("stripCorrectionPrefix", () => {
  assert.deepEqual(stripCorrectionPrefix('Correction to: "X guideline".'), {
    base: "X guideline",
    isCorrection: true,
  });
  assert.deepEqual(stripCorrectionPrefix("Erratum. Y"), {
    base: "Y",
    isCorrection: true,
  });
  assert.deepEqual(stripCorrectionPrefix("Z"), {
    base: "Z",
    isCorrection: false,
  });
});
