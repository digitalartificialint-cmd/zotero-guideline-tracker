import type { Catalog, Organization, SiteDiscovery } from "./types.ts";

/**
 * Catalog scope: docs/CATALOG.md. "configured" entries had their PubMed
 * term and titlePattern checked against live PubMed on 2026-11-30; patterns
 * are heuristics and will need tuning as titles vary.
 */

const S = {
  dah: "dahiliye",
  hem: "hematoloji",
  end: "endokrinoloji",
  gas: "gastroenteroloji",
  nef: "nefroloji",
  rom: "romatoloji",
  onk: "onkoloji",
  all: "allerji-immunoloji",
  ger: "geriatri",
  kar: "kardiyoloji",
  gog: "gogus",
  enf: "enfeksiyon",
  ybu: "yogun-bakim",
  nor: "noroloji",
  cap: "cocuk-ergen-psikiyatri",
} as const;

function pm(
  id: string,
  shortName: string,
  name: string,
  specialties: string[],
  term: string,
  titlePattern: string,
  extra: Partial<Organization> = {},
): Organization {
  return {
    id,
    group: "int",
    shortName,
    name,
    specialties,
    status: "configured",
    method: "pubmed",
    pubmed: { term, titlePattern },
    ...extra,
  };
}

/** Words that mark a Turkish (or English) guideline-type document title. */
const TR_GUIDE =
  "kılavuz|klavuz|kilavuz|rehber|uzlaşı|uzlasi|konsensus|consensus|guideline|öneriler|oneriler|bildirge|tanı ve tedavi|tani ve tedavi";

/**
 * Title pattern for Turkish society journals: a guideline-type word tied to
 * Türkiye or a Turkish society, or an explicit consensus report/statement.
 * Papers that only cite guidelines stay "related".
 */
const TR_JOURNAL_PATTERN = String.raw`(Turkish|Türkiye|Turkey|Türk)\b.*\b(guidelines?|consensus|recommendations?|position|expert|uzlaşı|kılavuz)|\b(guidelines?|consensus|recommendations?|position statement|expert (panel )?opinion)\b.*\b(Turkish|Türkiye|Turkey)\b|consensus (report|statement)|^recommendations? (for|on)\b`;

function siteOrg(
  id: string,
  group: "int" | "tr",
  shortName: string,
  name: string,
  specialties: string[],
  site: SiteDiscovery,
  extra: Partial<Organization> = {},
): Organization {
  return {
    id,
    group,
    shortName,
    name,
    specialties,
    status: "configured",
    method: "site",
    site,
    ...extra,
  };
}

/** Turkish society discovered through its own journal on PubMed. */
function pmTr(
  id: string,
  shortName: string,
  name: string,
  specialties: string[],
  term: string,
  titlePattern: string,
  extra: Partial<Organization> = {},
): Organization {
  return {
    ...pm(id, shortName, name, specialties, term, titlePattern, extra),
    group: "tr",
  };
}

const TR_TI = "(Turkish[ti] OR Turkey[ti] OR Türkiye[ti] OR Turkiye[ti])";
const GL_TI =
  '(consensus[ti] OR recommendation*[ti] OR guideline*[ti] OR "expert opinion"[ti] OR "position statement"[ti] OR "expert panel"[ti])';

/**
 * Turkish consensus papers of one specialty on PubMed, for specialties whose
 * societies publish no list we can read (not a society itself).
 */
function trConsensus(
  id: string,
  label: string,
  specialties: string[],
  topic: string,
): Organization {
  return pmTr(
    id,
    `TR uzlaşı — ${label}`,
    `Türkiye uzlaşı ve öneri yayınları — ${label} (PubMed)`,
    specialties,
    `${TR_TI} AND ${GL_TI} AND ${topic} AND 2005:3000[dp]`,
    TR_JOURNAL_PATTERN,
    {
      note: "Dernek değil: Türkiye'den yayımlanmış uzlaşı/öneri makaleleri (PubMed başlık araması).",
    },
  );
}

/** NICE guidelines in the NCBI Bookshelf, which PubMed indexes as books. */
const NICE_TERM =
  'pubmed books[sb] AND "National Institute for Health and Care Excellence" AND "Practice Guideline"[pt]';
/** Bookshelf also holds manuals and evidence reviews; keep guidelines. */
const NICE_PATTERN = String.raw`^(?!.*\b(evidence reviews?|surveillance|manual|methods guide|process guide|appendix|appendices)\b).+`;

/**
 * NICE guidelines of one specialty: PubMed's Bookshelf records filtered by
 * title words. NICE updates a guideline in place, so a new version usually
 * keeps its PubMed record and only the date changes.
 */
function nice(specialty: string, label: string, topic: string): Organization {
  return pm(
    `int.nice-${specialty}`,
    `NICE — ${label}`,
    `National Institute for Health and Care Excellence — ${label}`,
    [specialty],
    `${NICE_TERM} AND ${topic}`,
    NICE_PATTERN,
    {
      pubmed: {
        term: `${NICE_TERM} AND ${topic}`,
        titlePattern: NICE_PATTERN,
        anonymousTitles: true,
      },
      officialUrl: "https://www.nice.org.uk/guidance",
      note: "NICE kılavuzları NCBI Bookshelf üzerinden (PubMed kitap kaydı); konu başlık kelimeleriyle süzülür.",
    },
  );
}

const WHO_TERM =
  'pubmed books[sb] AND "World Health Organization" AND "Practice Guideline"[pt] AND english[la]';

/**
 * WHO guidelines of one specialty, from PubMed's Bookshelf records. The
 * search also returns a few books of other publishers; the publisher check
 * keeps WHO (and its regional office PAHO).
 */
function who(specialty: string, label: string, topic: string): Organization {
  return pm(
    `int.who-${specialty}`,
    `WHO — ${label}`,
    `World Health Organization — ${label}`,
    [specialty],
    `${WHO_TERM} AND ${topic}`,
    NICE_PATTERN,
    {
      pubmed: {
        term: `${WHO_TERM} AND ${topic}`,
        titlePattern: NICE_PATTERN,
        anonymousTitles: true,
        publisherPattern: String.raw`^(World Health Organization|Pan American Health Organization)`,
      },
      officialUrl: "https://www.who.int/publications/who-guidelines",
      note: "WHO kılavuzları NCBI Bookshelf üzerinden (PubMed kitap kaydı); konu başlık kelimeleriyle süzülür.",
    },
  );
}

function planned(
  id: string,
  group: "int" | "tr",
  shortName: string,
  name: string,
  specialties: string[],
  method: Organization["method"],
  extra: Partial<Organization> = {},
): Organization {
  return {
    id,
    group,
    shortName,
    name,
    specialties,
    status: "planned",
    method,
    ...extra,
  };
}

/**
 * Title words that place a NICE or WHO guideline (NCBI Bookshelf records,
 * which carry no specialty) in a specialty. A guideline may match several.
 */
const SPECIALTY_TOPICS: Array<[string, string, string]> = [
  [
    S.dah,
    "Dahiliye",
    '(obesity[ti] OR overweight[ti] OR multimorbidity[ti] OR alcohol[ti] OR tobacco[ti] OR smoking[ti] OR "vitamin D"[ti] OR "medicines optimisation"[ti] OR "acutely ill"[ti] OR "medical emergencies"[ti] OR "physical activity"[ti] OR "suspected sepsis"[ti] OR "venous thromboembolism"[ti])',
  ],
  [
    S.hem,
    "Hematoloji",
    '(anaemia[ti] OR anemia[ti] OR haematolog*[ti] OR haemophilia[ti] OR "blood transfusion"[ti] OR "sickle cell"[ti] OR thrombocytopeni*[ti] OR "venous thromboembolic"[ti] OR "venous thromboembolism"[ti] OR myeloma[ti] OR lymphoma[ti] OR leukaemia[ti] OR myelodysplastic[ti])',
  ],
  [
    S.end,
    "Endokrinoloji",
    '(diabetes[ti] OR thyroid[ti] OR adrenal[ti] OR pituitary[ti] OR obesity[ti] OR osteoporosis[ti] OR menopause[ti] OR "fragility fracture"[ti])',
  ],
  [
    S.gas,
    "Gastroenteroloji",
    '(gastro*[ti] OR liver[ti] OR hepat*[ti] OR cirrhosis[ti] OR pancreatitis[ti] OR coeliac[ti] OR crohn*[ti] OR "ulcerative colitis"[ti] OR "inflammatory bowel"[ti] OR dyspepsia[ti] OR "irritable bowel"[ti] OR gallstone*[ti] OR "gastrointestinal bleeding"[ti] OR "gastro-oesophageal"[ti] OR barrett*[ti])',
  ],
  [S.nef, "Nefroloji", "(kidney[ti] OR renal[ti] OR dialysis[ti])"],
  [
    S.rom,
    "Romatoloji",
    '(arthritis[ti] OR spondyloarthritis[ti] OR gout[ti] OR lupus[ti] OR osteoarthritis[ti] OR vasculitis[ti] OR "giant cell"[ti] OR rheumat*[ti])',
  ],
  [
    S.onk,
    "Onkoloji",
    "(cancer[ti] OR cancers[ti] OR neoplasm*[ti] OR carcinoma[ti] OR melanoma[ti] OR tumour*[ti] OR tumor*[ti] OR sarcoma[ti] OR myeloma[ti] OR lymphoma[ti] OR leukaemia[ti])",
  ],
  [
    S.all,
    "Allerji",
    "(allerg*[ti] OR anaphyla*[ti] OR urticaria[ti] OR angioedema[ti] OR rhinitis[ti])",
  ],
  [
    S.ger,
    "Geriatri",
    '(dementia[ti] OR delirium[ti] OR falls[ti] OR "older people"[ti] OR frailty[ti] OR "care homes"[ti] OR "older adults"[ti])',
  ],
  [
    S.kar,
    "Kardiyoloji",
    '(heart[ti] OR cardiac[ti] OR hypertension[ti] OR "atrial fibrillation"[ti] OR "chest pain"[ti] OR "acute coronary"[ti] OR myocardial[ti] OR cardiovascular[ti] OR angina[ti] OR lipid*[ti] OR "transient loss of consciousness"[ti] OR "peripheral arterial"[ti] OR "aortic"[ti])',
  ],
  [
    S.gog,
    "Göğüs",
    '(asthma[ti] OR "chronic obstructive"[ti] OR COPD[ti] OR pneumonia[ti] OR "lung cancer"[ti] OR pulmonary[ti] OR tuberculosis[ti] OR bronchiectasis[ti] OR "sleep apnoea"[ti] OR respiratory[ti] OR "cystic fibrosis"[ti]) NOT (neonatal[ti] OR preterm[ti])',
  ],
  [
    S.enf,
    "Enfeksiyon",
    '(infection[ti] OR infections[ti] OR sepsis[ti] OR antimicrobial[ti] OR antibiotic*[ti] OR tuberculosis[ti] OR HIV[ti] OR "hepatitis B"[ti] OR "hepatitis C"[ti] OR meningitis[ti] OR "Lyme disease"[ti] OR pneumonia[ti] OR cellulitis[ti] OR "surgical site"[ti] OR (COVID-19[ti] AND (managing[ti] OR "long-term"[ti])))',
  ],
  [
    S.ybu,
    "Yoğun bakım",
    '("critically ill"[ti] OR "critical illness"[ti] OR sepsis[ti] OR "intravenous fluid"[ti] OR "intravenous fluids"[ti] OR "acutely ill"[ti] OR "major trauma"[ti] OR "head injury"[ti] OR "acute kidney"[ti] OR delirium[ti] OR "medical emergencies"[ti])',
  ],
  [
    S.nor,
    "Nöroloji",
    '(epilepsy[ti] OR epilepsies[ti] OR stroke[ti] OR "multiple sclerosis"[ti] OR parkinson*[ti] OR headache*[ti] OR migraine[ti] OR dementia[ti] OR "motor neurone"[ti] OR "transient loss of consciousness"[ti] OR spasticity[ti] OR "neuropathic pain"[ti] OR "head injury"[ti] OR neurolog*[ti] OR "transient ischaemic"[ti])',
  ],
  [
    S.cap,
    "Çocuk ve ergen psikiyatrisi",
    '(("attention deficit"[ti] OR autism[ti] OR "eating disorders"[ti] OR "self-harm"[ti] OR "conduct disorders"[ti] OR "attachment difficulties"[ti] OR maltreatment[ti] OR "post-traumatic stress"[ti] OR "obsessive-compulsive"[ti] OR "social anxiety"[ti] OR mhGAP[ti]) OR ((children[ti] OR "young people"[ti] OR "under 19s"[ti] OR adolescen*[ti]) AND (depression[ti] OR psychosis[ti] OR schizophrenia[ti] OR bipolar[ti] OR "mental health"[ti] OR anxiety[ti] OR "antisocial behaviour"[ti])))',
  ],
];

const configured: Organization[] = [
  pm(
    "int.esc",
    "ESC",
    "European Society of Cardiology",
    [S.kar],
    'ESC[ti] AND guidelines[ti] AND "Eur Heart J"[ta]',
    String.raw`^\d{4} ESC(/[\w-]+)* (guidelines|focused update)`,
    { officialUrl: "https://www.escardio.org/Guidelines" },
  ),
  pm(
    "int.acc-aha",
    "ACC/AHA",
    "American College of Cardiology / American Heart Association",
    [S.kar],
    '(ACC[ti] OR AHA[ti]) AND guideline[ti] AND ("Circulation"[ta] OR "J Am Coll Cardiol"[ta])',
    String.raw`^\d{4} [a-z/ -]*\b(ACC|AHA)\b[a-z/ -]* (guideline|focused update)`,
  ),
  pm(
    "int.ada",
    "ADA",
    "American Diabetes Association — Standards of Care",
    [S.end],
    '"Diabetes Care"[ta] AND standards[ti] AND care[ti] AND diabetes[ti]',
    String.raw`Standards of (Medical )?Care in Diabetes`,
    { officialUrl: "https://professional.diabetes.org/standards-of-care" },
  ),
  pm(
    "int.endocrine-society",
    "Endocrine Society",
    "Endocrine Society",
    [S.end],
    '"Endocrine Society"[ti] AND guideline[ti]',
    String.raw`Endocrine Society( Clinical Practice| Joint Clinical)? Guideline\b(?! Communication)`,
  ),
  pm(
    "int.kdigo",
    "KDIGO",
    "Kidney Disease: Improving Global Outcomes",
    [S.nef],
    "KDIGO[ti] AND guideline[ti]",
    String.raw`^KDIGO( \d{4})? Clinical Practice Guideline`,
    { officialUrl: "https://kdigo.org/guidelines/" },
  ),
  pm(
    "int.ash",
    "ASH",
    "American Society of Hematology",
    [S.hem],
    '"American Society of Hematology"[ti] AND guideline*[ti] AND "Blood Adv"[ta]',
    String.raw`^American Society of Hematology(/[\w ]+?)?( \d{4})?( updated| living)? guidelines?`,
    {
      officialUrl:
        "https://www.hematology.org/education/clinicians/guidelines-and-quality-care",
    },
  ),
  pm(
    "int.eln",
    "ELN",
    "European LeukemiaNet",
    [S.hem],
    '"European LeukemiaNet"[ti] AND recommendations[ti]',
    String.raw`^(\d{4} )?(ELN|European LeukemiaNet) recommendations|(\d{4} |updated )?recommendations (of|from) (an international expert panel,? )?(on behalf of )?the (European LeukemiaNet|ELN)`,
  ),
  pm(
    "int.easl",
    "EASL",
    "European Association for the Study of the Liver",
    [S.gas],
    'EASL[ti] AND guideline*[ti] AND "J Hepatol"[ta]',
    String.raw`^EASL([-–][A-Z]+)*( and [\w ]+)? Clinical Practice Guidelines`,
  ),
  pm(
    "int.aasld",
    "AASLD",
    "American Association for the Study of Liver Diseases",
    [S.gas],
    'AASLD[ti] AND (guidance[ti] OR guideline[ti]) AND "Hepatology"[ta]',
    String.raw`^AASLD( [A-Z]+)* (clinical )?Practice (Guidance|Guideline)`,
  ),
  pm(
    "int.acg",
    "ACG",
    "American College of Gastroenterology",
    [S.gas],
    '"ACG Clinical Guideline"[ti]',
    String.raw`^ACG Clinical Guideline`,
  ),
  pm(
    "int.aga",
    "AGA",
    "American Gastroenterological Association",
    [S.gas],
    '"AGA"[ti] AND guideline[ti] AND "Gastroenterology"[ta]',
    String.raw`^AGA(/[A-Z]+)*( Living)? Clinical Practice Guideline`,
  ),
  pm(
    "int.eular",
    "EULAR",
    "European Alliance of Associations for Rheumatology",
    [S.rom],
    'EULAR[ti] AND recommendations[ti] AND "Ann Rheum Dis"[ta]',
    String.raw`^(\d{4} )?(update(d)? (of the )?)?EULAR(/[\w-]+)*( [\w-]+)? (recommendations|points to consider)`,
  ),
  pm(
    "int.acr",
    "ACR",
    "American College of Rheumatology",
    [S.rom],
    '"American College of Rheumatology"[ti] AND guideline[ti]',
    String.raw`^(\d{4} )?American College of Rheumatology( \(ACR\))?(/[\w ()]+?)?( \d{4})? guideline`,
  ),
  pm(
    "int.esmo",
    "ESMO",
    "European Society for Medical Oncology",
    [S.onk],
    'ESMO[ti] AND "Clinical Practice Guideline"[ti] AND "Ann Oncol"[ta]',
    String.raw`ESMO([-–][A-Z]+)* Clinical Practice Guideline`,
  ),
  pm(
    "int.asco",
    "ASCO",
    "American Society of Clinical Oncology",
    [S.onk],
    'ASCO[ti] AND guideline[ti] AND "J Clin Oncol"[ta]',
    String.raw`\bASCO\b[\w ()-]* (Living )?Guideline`,
  ),
  pm(
    "int.ers",
    "ERS",
    "European Respiratory Society",
    [S.gog],
    '"Eur Respir J"[ta] AND ERS[ti] AND guideline*[ti]',
    String.raw`\b(ERS|European Respiratory Society)(/[A-Z]+)* (clinical practice |international )?guidelines?`,
  ),
  pm(
    "int.ats",
    "ATS",
    "American Thoracic Society",
    [S.gog, S.ybu],
    '"American Thoracic Society"[ti] AND "clinical practice guideline"[ti]',
    String.raw`American Thoracic Society.*Clinical Practice Guideline`,
  ),
  pm(
    "int.idsa",
    "IDSA",
    "Infectious Diseases Society of America",
    [S.enf],
    '"Infectious Diseases Society of America"[ti] AND guideline*[ti] AND "Clin Infect Dis"[ta]',
    String.raw`(Clinical Practice )?Guidelines?( Update)? (by|from) (the )?Infectious Diseases Society of America|Infectious Diseases Society of America( \(IDSA\))?:? (\d{4} )?(Updated )?(Clinical Practice )?(Guidelines?|Guidance)|\bIDSA (\d{4} )?(Clinical Practice )?(Guidelines?|Guidance)`,
  ),
  pm(
    "int.escmid",
    "ESCMID",
    "European Society of Clinical Microbiology and Infectious Diseases",
    [S.enf],
    "ESCMID[ti] AND guideline*[ti]",
    String.raw`(^|/)(ESCMID|European Society of Clinical Microbiology and Infectious Diseases)( \(ESCMID\))?(/[A-Z]+)*([\w -]+)? guidelines?`,
  ),
  pm(
    "int.ssc",
    "SSC",
    "Surviving Sepsis Campaign (SCCM/ESICM)",
    [S.enf, S.ybu],
    '"Surviving Sepsis Campaign"[ti] AND guidelines[ti]',
    String.raw`^Surviving Sepsis Campaign[\w :]*guidelines`,
  ),
  pm(
    "int.esicm",
    "ESICM",
    "European Society of Intensive Care Medicine",
    [S.ybu],
    "ESICM[ti] AND guidelines[ti]",
    String.raw`(^|/)ESICM(/[A-Z]+)*( clinical practice)? guidelines|ESICM clinical practice guidelines`,
  ),
  pm(
    "int.erc",
    "ERC",
    "European Resuscitation Council",
    [S.ybu],
    '"European Resuscitation Council Guidelines"[ti]',
    String.raw`^European Resuscitation Council Guidelines`,
  ),
  pm(
    "int.aha-asa",
    "AHA/ASA",
    "American Heart Association / American Stroke Association",
    [S.nor],
    '"Stroke"[ta] AND guideline[ti] AND "American Stroke Association"[ti]',
    String.raw`^\d{4} (AHA/ASA )?Guideline for|Guidelines? (for Healthcare Professionals )?From the American Heart Association/American Stroke Association`,
  ),
  pm(
    "int.eso",
    "ESO",
    "European Stroke Organisation",
    [S.nor],
    '"European Stroke Organisation"[ti] AND guideline*[ti]',
    String.raw`^(\d{4} update to )?European Stroke Organi[sz]ation( \(ESO\))?[\w ,()/-]* guidelines?`,
  ),
  pm(
    "int.ean",
    "EAN",
    "European Academy of Neurology",
    [S.nor],
    '"European Academy of Neurology"[ti] AND guideline*[ti]',
    String.raw`European Academy of Neurology( \(EAN\))?.*guidelines?|guidelines? (from|of) the European Academy of Neurology|^EAN guideline`,
  ),
  pm(
    "int.aan",
    "AAN",
    "American Academy of Neurology",
    [S.nor],
    '"Neurology"[ta] AND guideline[ti] AND ("American Academy of Neurology"[ti] OR AAN[ti])',
    String.raw`Report of the (Guideline|Guidelines)[\w ,]* (Subcommittee|Committee) of the American Academy of Neurology|Report of the AAN Guidelines? Subcommittee`,
  ),
  pm(
    "int.acp",
    "ACP",
    "American College of Physicians",
    [S.dah],
    '"American College of Physicians"[ti] AND guideline[ti] AND "Ann Intern Med"[ta]',
    String.raw`(A|An)( Living)?( Clinical)?( Practice)? Guideline( Update)? From the American College of Physicians`,
  ),
  pm(
    "int.aacap",
    "AACAP",
    "American Academy of Child and Adolescent Psychiatry",
    [S.cap],
    '"J Am Acad Child Adolesc Psychiatry"[ta] AND ("practice parameter"[ti] OR "practice parameters"[ti] OR "clinical practice guideline"[ti])',
    String.raw`^(Summary of the )?(Practice Parameters?|Clinical Practice Guideline)\b|^AACAP Official Action`,
    {
      note: "Practice Parameter ve Clinical Practice Guideline yayınları (J Am Acad Child Adolesc Psychiatry).",
    },
  ),
  pm(
    "int.aap",
    "AAP",
    "American Academy of Pediatrics",
    [S.cap],
    '"Pediatrics"[ta] AND ("Practice Guideline"[pt] OR guideline*[ti] OR "clinical report"[ti] OR recommendation*[ti] OR "practice pathway"[ti]) AND (ADHD[ti] OR attention-deficit*[ti] OR autism[ti] OR autistic[ti] OR depress*[ti] OR anxiety[ti] OR suicid*[ti] OR "mental health"[ti] OR behavio*[ti] OR psychiatr*[ti] OR "substance use"[ti] OR "eating disorder*"[ti])',
    String.raw`Clinical Practice Guideline|Guidelines for Adolescent Depression in Primary Care|: Clinical Report\.?$|^Clinical report\s*-|Recommendations for Practice and Research|Practice Pathway|^Guidelines for early identification`,
    {
      note: "Yalnızca ruh sağlığıyla ilgili kılavuz ve klinik raporlar (Pediatrics). AAP'nin diğer pediatri kılavuzları kapsam dışı.",
    },
  ),
  pm(
    "int.escap",
    "ESCAP",
    "European Society for Child and Adolescent Psychiatry",
    [S.cap],
    '"Eur Child Adolesc Psychiatry"[ta] AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "practice guidance"[ti])',
    String.raw`^European (clinical )?guidelines?\b|^European guidelines on|ESCAP practice guidance|European ADHD Guidelines Group|updated guidelines by the European society for the study of Tourette|European treatment guideline`,
    {
      note: "Derginin (Eur Child Adolesc Psychiatry) yayımladığı Avrupa kılavuzları: ESSTS (Tourette), EAGG (DEHB), ESCAP (otizm).",
    },
  ),
  pm(
    "int.wfadhd",
    "WFADHD",
    "World Federation of ADHD",
    [S.cap],
    "World[ti] AND Federation[ti] AND ADHD[ti] AND consensus[ti]",
    String.raw`World Federation of ADHD International Consensus Statement`,
  ),
  pm(
    "int.apa",
    "APA",
    "American Psychiatric Association",
    [S.cap],
    '"Am J Psychiatry"[ta] AND "Practice Guideline"[ti] AND "American Psychiatric Association"[ti]',
    String.raw`American Psychiatric Association Practice Guideline`,
    {
      note: "Kılavuzların çoğu erişkinler için; ergenleri de kapsayanlar (ör. yeme bozuklukları) için listelendi.",
    },
  ),
  ...SPECIALTY_TOPICS.map(([s, label, topic]) => nice(s, label, topic)),
  ...SPECIALTY_TOPICS.map(([s, label, topic]) => who(s, label, topic)),
];

const plannedInt: Organization[] = [
  pm(
    "int.uspstf",
    "USPSTF",
    "U.S. Preventive Services Task Force",
    [S.dah],
    '"US Preventive Services Task Force"[ti] AND "Recommendation Statement"[ti]',
    String.raw`Recommendation Statement`,
  ),
  pm(
    "int.eha",
    "EHA",
    "European Hematology Association",
    [S.hem],
    '(EHA[ti] OR "European Hematology Association"[ti]) AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position paper"[ti] OR "position statement"[ti])',
    String.raw`\bEHA\b|European Hematology Association`,
  ),
  pm(
    "int.bsh",
    "BSH",
    "British Society for Haematology",
    [S.hem],
    '("British Society for Haematology"[ti] OR "BSH guideline"[ti]) AND guideline*[ti]',
    String.raw`British Society for Haematology|\bBSH\b`,
  ),
  pm(
    "int.isth",
    "ISTH",
    "International Society on Thrombosis and Haemostasis",
    [S.hem],
    "ISTH[ti] AND (guideline*[ti] OR guidance[ti] OR consensus[ti])",
    String.raw`\bISTH\b`,
  ),
  planned(
    "int.nccn",
    "int",
    "NCCN",
    "National Comprehensive Cancer Network",
    [S.hem, S.onk],
    "link",
    {
      note: "Login required; link only, no download.",
    },
  ),
  pm(
    "int.easd",
    "EASD",
    "European Association for the Study of Diabetes",
    [S.end],
    'EASD[ti] AND (consensus[ti] OR guideline*[ti] OR statement[ti] OR report[ti]) AND (Diabetologia[ta] OR "Diabetes Care"[ta])',
    String.raw`\bEASD\b`,
  ),
  pm(
    "int.ata",
    "ATA",
    "American Thyroid Association",
    [S.end],
    '"American Thyroid Association"[ti] AND (guideline*[ti] OR statement[ti])',
    String.raw`American Thyroid Association`,
    {
      officialUrl:
        "https://www.thyroid.org/professionals/ata-professional-guidelines/",
    },
  ),
  pm(
    "int.eta",
    "ETA",
    "European Thyroid Association",
    [S.end],
    '"European Thyroid Association"[ti] AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position paper"[ti] OR "position statement"[ti])',
    String.raw`European Thyroid Association`,
  ),
  pm(
    "int.aace",
    "AACE",
    "American Association of Clinical Endocrinology",
    [S.end],
    '(AACE[ti] OR "American Association of Clinical Endocrinology"[ti] OR "American Association of Clinical Endocrinologists"[ti]) AND (guideline*[ti] OR "consensus statement"[ti] OR algorithm[ti])',
    String.raw`\bAACE\b|American Association of Clinical Endocrinolog`,
  ),
  pm(
    "int.esge",
    "ESGE",
    "European Society of Gastrointestinal Endoscopy",
    [S.gas],
    '"European Society of Gastrointestinal Endoscopy"[ti] AND Endoscopy[ta]',
    String.raw`European Society of Gastrointestinal Endoscopy|\bESGE\b`,
  ),
  pm(
    "int.ecco",
    "ECCO",
    "European Crohn's and Colitis Organisation",
    [S.gas],
    'ECCO[ti] AND (guideline*[ti] OR consensus[ti] OR "topical review"[ti]) AND "J Crohns Colitis"[ta]',
    String.raw`\bECCO\b`,
  ),
  pm(
    "int.espen",
    "ESPEN",
    "European Society for Clinical Nutrition and Metabolism",
    [S.gas, S.ybu],
    'ESPEN[ti] AND guideline*[ti] AND "Clin Nutr"[ta]',
    String.raw`\bESPEN\b`,
  ),
  planned(
    "int.era",
    "int",
    "ERA",
    "European Renal Association",
    [S.nef],
    "pubmed",
  ),
  pm(
    "int.eaaci",
    "EAACI",
    "European Academy of Allergy and Clinical Immunology",
    [S.all],
    'EAACI[ti] AND (guideline*[ti] OR "position paper"[ti]) AND Allergy[ta]',
    String.raw`\bEAACI\b`,
  ),
  pm(
    "int.wao",
    "WAO",
    "World Allergy Organization",
    [S.all],
    '"World Allergy Organization"[ti] AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position paper"[ti] OR "position statement"[ti])',
    String.raw`World Allergy Organization|\bWAO\b`,
  ),
  pm(
    "int.ags",
    "AGS",
    "American Geriatrics Society",
    [S.ger],
    '"American Geriatrics Society"[ti] AND (Beers[ti] OR guideline*[ti] OR "position statement"[ti])',
    String.raw`American Geriatrics Society`,
  ),
  pm(
    "int.eugms",
    "EuGMS",
    "European Geriatric Medicine Society",
    [S.ger],
    '(EuGMS[ti] OR "European Geriatric Medicine Society"[ti]) AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position paper"[ti] OR "position statement"[ti])',
    String.raw`\bEuGMS\b|European Geriatric Medicine Society`,
  ),
  pm(
    "int.esh",
    "ESH",
    "European Society of Hypertension",
    [S.kar, S.nef],
    '"European Society of Hypertension"[ti] AND (guideline*[ti] OR "position paper"[ti] OR consensus[ti] OR statement[ti])',
    String.raw`\bESH\b|European Society of Hypertension`,
  ),
  pm(
    "int.hrs",
    "HRS",
    "Heart Rhythm Society",
    [S.kar],
    '("Heart Rhythm Society"[ti] OR HRS[ti]) AND ("expert consensus"[ti] OR guideline*[ti]) AND "Heart Rhythm"[ta]',
    String.raw`\bHRS\b|Heart Rhythm Society`,
  ),
  siteOrg(
    "int.gold",
    "int",
    "GOLD",
    "Global Initiative for Chronic Obstructive Lung Disease",
    [S.gog],
    {
      listUrls: [
        "https://goldcopd.org/",
        "https://goldcopd.org/archived-reports/",
      ],
      followPattern: String.raw`goldcopd\.org/\d{4}-gold-report[\w-]*/?$`,
      linkPattern: String.raw`goldcopd\.org/wp-content/uploads/.+\.pdf$`,
      excludeTitle: String.raw`\b(spanish|french|german|italian|portuguese|mandarin|chinese|japanese|korean|vietnamese|russian|arabic|greek|polish|romanian|czech|hungarian|thai|indonesian|persian|ukrainian|dutch|bulgarian|serbian|croatian|slovak|slovenian|hebrew|hindi|urdu|bengali|swedish|danish|norwegian|finnish|catalan|albanian|georgian|mongolian|malay|filipino|kazakh|uzbek)\b|purchase|order form|slide|teaching|patient guide|wall chart`,
      guidelinePattern: String.raw`GOLD|global strategy|pocket guide|summary of changes|COPD report`,
      language: "en",
    },
    { officialUrl: "https://goldcopd.org/" },
  ),
  siteOrg(
    "int.gina",
    "int",
    "GINA",
    "Global Initiative for Asthma",
    [S.gog],
    {
      listUrls: [
        "https://ginasthma.org/reports/",
        "https://ginasthma.org/archived-reports/",
      ],
      followPattern: String.raw`ginasthma\.org/\d{4}-gina-(strategy-report|report)[\w-]*/?$`,
      linkPattern: String.raw`ginasthma\.org/wp-content/uploads/.+\.pdf$`,
      excludeTitle: String.raw`\b(spanish|french|german|italian|portuguese|mandarin|chinese|japanese|korean|vietnamese|russian|arabic|greek|polish|romanian|czech|hungarian|thai|indonesian|persian|ukrainian|dutch|bulgarian|serbian|croatian|slovak|slovenian|hebrew|hindi|urdu|bengali|swedish|danish|norwegian|finnish|catalan|albanian|georgian|mongolian|malay|filipino|kazakh|uzbek)\b|purchase|order form|slide|teaching|patient guide|wall chart`,
      guidelinePattern: String.raw`GINA|global strategy|pocket guide|severe asthma|difficult-to-treat`,
      language: "en",
    },
    { officialUrl: "https://ginasthma.org/" },
  ),
  pm(
    "int.bts",
    "BTS",
    "British Thoracic Society",
    [S.gog],
    '"British Thoracic Society"[ti] AND (guideline*[ti] OR "clinical statement"[ti] OR "quality standards"[ti])',
    String.raw`British Thoracic Society|\bBTS\b`,
  ),
  pm(
    "int.chest",
    "CHEST",
    "American College of Chest Physicians",
    [S.gog, S.ybu],
    '"CHEST Guideline"[ti] OR "CHEST Expert Panel"[ti] OR ("Expert Panel Report"[ti] AND Chest[ta])',
    String.raw`CHEST (Guideline|Expert Panel)|Expert Panel Report`,
  ),
  planned(
    "int.cdc",
    "int",
    "CDC",
    "Centers for Disease Control and Prevention",
    [S.enf],
    "site",
  ),
  pm(
    "int.sccm",
    "SCCM",
    "Society of Critical Care Medicine",
    [S.ybu],
    '"Society of Critical Care Medicine"[ti] AND guideline*[ti]',
    String.raw`(?<!Indian )Society of Critical Care Medicine|\bSCCM\b`,
  ),
  pm(
    "int.aha-ecc",
    "AHA ECC",
    "American Heart Association — Resuscitation (ECC)",
    [S.ybu],
    '"American Heart Association"[ti] AND ("Cardiopulmonary Resuscitation and Emergency Cardiovascular Care"[ti] OR "Resuscitation"[ti]) AND (guideline*[ti] OR "focused update"[ti]) AND Circulation[ta]',
    String.raw`Cardiopulmonary Resuscitation and Emergency Cardiovascular Care|American Heart Association.*(Resuscitation|Focused Update)`,
  ),
  pm(
    "int.ilae",
    "ILAE",
    "International League Against Epilepsy",
    [S.nor],
    'ILAE[ti] AND (guideline*[ti] OR "position paper"[ti] OR "position statement"[ti] OR classification[ti] OR definition*[ti] OR recommendation*[ti]) AND (Epilepsia[ta] OR "Epileptic Disord"[ta] OR "Epilepsia Open"[ta])',
    String.raw`\bILAE\b`,
  ),
  pm(
    "int.ihs",
    "IHS",
    "International Headache Society",
    [S.nor],
    '"International Headache Society"[ti] AND (guideline*[ti] OR recommendation*[ti] OR classification[ti])',
    String.raw`International Headache Society|\bIHS\b`,
  ),
  pm(
    "int.mds",
    "MDS",
    "International Parkinson and Movement Disorder Society",
    [S.nor],
    '("Movement Disorder Society"[ti] OR MDS[ti]) AND (guideline*[ti] OR "evidence-based review"[ti] OR criteria[ti] OR consensus[ti]) AND "Mov Disord"[ta]',
    String.raw`\bMDS\b|Movement Disorder Society`,
  ),
];

const plannedTr: Organization[] = [
  planned(
    "tr.tihud",
    "tr",
    "TİHUD",
    "Türkiye İç Hastalıkları Uzmanlık Derneği",
    [S.dah],
    "site",
  ),
  planned(
    "tr.saglik-bakanligi",
    "tr",
    "Sağlık Bakanlığı",
    "T.C. Sağlık Bakanlığı rehberleri",
    [S.dah, S.enf],
    "site",
  ),
  pmTr(
    "tr.thd",
    "THD",
    "Türk Hematoloji Derneği",
    [S.hem],
    '"Turk J Haematol"[ta] AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position statement"[ti] OR "expert opinion"[ti] OR "Practice Guideline"[pt])',
    TR_JOURNAL_PATTERN,
    { note: "Turk J Haematol (PubMed)" },
  ),
  siteOrg(
    "tr.temd",
    "tr",
    "TEMD",
    "Türkiye Endokrinoloji ve Metabolizma Derneği",
    [S.end],
    {
      // Current guidelines, books and the archive of earlier editions.
      listUrls: ["https://temd.org.tr/yayinlar/kilavuzlar-ve-kitaplar"],
      linkPattern: String.raw`file\.temd\.org\.tr/Uploads/publications/guides/documents/.+\.pdf`,
      // Everything on this page is a guideline edition (titles of older
      // editions often omit the word).
      guidelinePattern: String.raw`${TR_GUIDE}|kulavuz|bariyatrik|tanı|tedavi|guideline|hastalıklar`,
      language: "tr",
    },
  ),
  pmTr(
    "tr.tgd",
    "TGD",
    "Türk Gastroenteroloji Derneği",
    [S.gas],
    '"Turk J Gastroenterol"[ta] AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position statement"[ti] OR "expert opinion"[ti] OR "Practice Guideline"[pt])',
    TR_JOURNAL_PATTERN,
    { note: "Turk J Gastroenterol (PubMed)" },
  ),
  siteOrg(
    "tr.tkad",
    "tr",
    "TKAD",
    "Türk Karaciğer Araştırmaları Derneği",
    [S.gas],
    {
      listUrls: ["https://www.tkad.org.tr/tkad-kilavuzlar/"],
      followPattern: String.raw`tkad\.org\.tr/[^?#]*(kilavuz|klavuz|kontrol-programi)[^?#]*/?$`,
      linkPattern: String.raw`tkad\.org\.tr/wp-content/uploads/.+\.pdf$`,
      guidelinePattern: TR_GUIDE,
      language: "tr",
    },
  ),
  siteOrg(
    "tr.nefroloji",
    "tr",
    "Türk Nefroloji D.",
    "Türk Nefroloji Derneği",
    [S.nef],
    {
      listUrls: ["https://nefroloji.org.tr/tr/kilavuz-ve-kitaplar"],
      linkPattern: String.raw`nefroloji\.org\.tr/uploads/.+\.pdf$|nefroloji\.org\.tr/tr/buffer\?gid=\d+`,
      excludeTitle: String.raw`hasta eğitim|önceki başkanlar|sunum$|nefrolo[fj]i ve internet`,
      guidelinePattern: String.raw`${TR_GUIDE}|uzman görüş|rapor|ilkeleri|önerile|yönetimi`,
      language: "tr",
    },
    {
      note: "Kılavuz ve Kitaplar sayfası. robots.txt /uploads/ klasörünü kapattığı için PDF'ler otomatik indirilmez; kayıt bağlantıyla eklenir.",
    },
  ),
  siteOrg(
    "tr.hipertansiyon-bobrek",
    "tr",
    "THBH D.",
    "Türk Hipertansiyon ve Böbrek Hastalıkları Derneği",
    [S.nef, S.kar],
    {
      // Consensus reports; each has a detail page with the PDF.
      listUrls: ["https://turkhipertansiyon.org/tr/icerik/uzlasi-rapor-12"],
      followPattern: String.raw`turkhipertansiyon\.org/tr/icerik/uzlasi-raporlari-12/[^?#]+$`,
      linkPattern: String.raw`turkhipertansiyon\.org/uploads/.+\.pdf$`,
      guidelinePattern: TR_GUIDE,
      language: "tr",
    },
    {
      note: "Uzlaşı raporları. Sitedeki “Kılavuzlar” sayfası yabancı kılavuzlara bağlantı verir; o sayfa alınmaz.",
    },
  ),
  pmTr(
    "tr.trd",
    "TRD",
    "Türkiye Romatoloji Derneği",
    [S.rom],
    '(Turkish[ti] AND Society[ti] AND Rheumatology[ti]) OR ("Turkish Society for Rheumatology"[ad] AND (recommendation*[ti] OR consensus[ti] OR guideline*[ti]))',
    String.raw`Turkish Society for Rheumatology|Turkish Takayasu|${TR_JOURNAL_PATTERN}`,
    {
      note: "Derneğin önerileri PubMed'den (Clin Exp Rheumatol, Arch Rheumatol); sitede kılavuz listesi yok.",
    },
  ),
  pmTr(
    "tr.tlar",
    "TLAR",
    "Türkiye Romatizma Araştırma ve Savaş Derneği",
    [S.rom],
    '"Turkish League Against Rheumatism"[ti] OR TLAR[ti]',
    String.raw`(Turkish League Against Rheumatism|\bTLAR\b).*\b(recommendations?|consensus|guidelines?)\b|\b(recommendations?|consensus)\b.*(Turkish League Against Rheumatism|\bTLAR\b)`,
    { note: "Önerileri PubMed'den (Arch Rheumatol, Rheumatol Int)." },
  ),
  trConsensus(
    "tr.uzlasi-onkoloji",
    "Onkoloji",
    [S.onk],
    "(cancer[ti] OR carcinoma[ti] OR oncolog*[ti] OR tumor*[ti] OR tumour*[ti] OR lymphoma[ti] OR myeloma[ti] OR sarcoma[ti])",
  ),
  trConsensus(
    "tr.uzlasi-allerji",
    "Allerji",
    [S.all],
    "(allerg*[ti] OR urticaria[ti] OR anaphyla*[ti] OR immunodeficien*[ti] OR angioedema[ti] OR rhinitis[ti] OR asthma[ti])",
  ),
  trConsensus(
    "tr.uzlasi-geriatri",
    "Geriatri",
    [S.ger],
    '(geriatric*[ti] OR older[ti] OR elderly[ti] OR sarcopenia[ti] OR frailty[ti] OR dementia[ti] OR "inappropriate medication"[ti])',
  ),
  trConsensus(
    "tr.uzlasi-noroloji",
    "Nöroloji",
    [S.nor],
    '(neurolog*[ti] OR epilep*[ti] OR stroke[ti] OR "multiple sclerosis"[ti] OR migraine[ti] OR headache[ti] OR parkinson*[ti] OR myasthenia[ti] OR dementia[ti] OR alzheimer*[ti] OR neuropath*[ti])',
  ),
  planned(
    "tr.ttod",
    "tr",
    "TTOD",
    "Türk Tıbbi Onkoloji Derneği",
    [S.onk],
    "site",
  ),
  planned(
    "tr.aid",
    "tr",
    "AID",
    "Türk Ulusal Allerji ve Klinik İmmünoloji Derneği",
    [S.all],
    "site",
  ),
  planned(
    "tr.akademik-geriatri",
    "tr",
    "Akademik Geriatri D.",
    "Akademik Geriatri Derneği",
    [S.ger],
    "site",
  ),
  planned(
    "tr.turk-geriatri",
    "tr",
    "Türk Geriatri D.",
    "Türk Geriatri Derneği",
    [S.ger],
    "site",
  ),
  siteOrg(
    "tr.tkd",
    "tr",
    "TKD",
    "Türk Kardiyoloji Derneği",
    [S.kar],
    {
      listUrls: ["https://www.tkd.org.tr/menu/44/ulusal-kilavuzlar"],
      linkPattern: String.raw`file\.tkd\.org\.tr/kilavuzlar/.+\.pdf|archivestsc\.com/(tr/)?jvi\.aspx\?`,
      guidelinePattern: String.raw`${TR_GUIDE}|görüş|rapor|strateji|risk belirleme`,
      language: "tr",
    },
    {
      pubmed: {
        term: '("Turk Kardiyol Dern Ars"[ta] OR "Anatol J Cardiol"[ta]) AND (Turkish Society of Cardiology[ti] OR consensus[ti] OR "position statement"[ti] OR "expert opinion"[ti] OR guideline*[ti])',
        titlePattern: String.raw`Turkish Society of Cardiology|Türk Kardiyoloji Derneği|(Turkish|Türkiye|Turkey)\b.*\b(consensus|position|expert opinion|recommendations?)|(consensus|position statement|expert opinion|proposal)\b.*\b(Turkish|Türkiye|Turkey)|uzlaşı|görüşü`,
      },
      note: "Ulusal kılavuz sayfası + Türk Kardiyoloji Derneği Arşivi / Anatol J Cardiol (PubMed)",
    },
  ),
  pmTr(
    "tr.ttd",
    "TTD",
    "Türk Toraks Derneği",
    [S.gog],
    '("Turk Thorac J"[ta] OR "Thorac Res Pract"[ta]) AND (guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR "position statement"[ti] OR "expert opinion"[ti] OR "Practice Guideline"[pt])',
    TR_JOURNAL_PATTERN,
    { note: "Turk Thorac J / Thorac Res Pract (PubMed)" },
  ),
  planned(
    "tr.tusad",
    "tr",
    "TÜSAD",
    "Türkiye Solunum Araştırmaları Derneği",
    [S.gog],
    "site",
  ),
  planned(
    "tr.klimik",
    "tr",
    "KLİMİK",
    "Türk Klinik Mikrobiyoloji ve İnfeksiyon Hastalıkları Derneği",
    [S.enf],
    "site",
  ),
  siteOrg(
    "tr.ekmud",
    "tr",
    "EKMUD",
    "Enfeksiyon Hastalıkları ve Klinik Mikrobiyoloji Uzmanlık Derneği",
    [S.enf],
    {
      listUrls: [
        "https://www.ekmud.org.tr/index.php/rehberler/ekmud-rehberleri",
      ],
      linkPattern: String.raw`ekmud\.org\.tr/files/.+\.pdf$`,
      guidelinePattern: String.raw`${TR_GUIDE}|yonetimi|yönetimi`,
      language: "tr",
    },
  ),
  siteOrg(
    "tr.hider",
    "tr",
    "HİDER",
    "Hastane İnfeksiyonları Derneği",
    [S.enf],
    {
      listUrls: ["https://www.hider.org.tr/yayinlar-kilavuzlar-ulusal.asp"],
      linkPattern: String.raw`hider\.org\.tr/kilavuzlar-pdf/.+\.pdf$`,
      guidelinePattern: String.raw`${TR_GUIDE}|algoritma|önlem|yönerge`,
      language: "tr",
    },
    {
      note: "HİDER'in ulusal kılavuz listesi; belgelerin çoğu Sağlık Bakanlığı yayınıdır.",
    },
  ),
  siteOrg(
    "tr.yogun-bakim",
    "tr",
    "Türk Yoğun Bakım D.",
    "Türk Yoğun Bakım Derneği",
    [S.ybu],
    {
      listUrls: ["https://yogunbakim.org.tr/kaynak/kilavuzlar/"],
      linkPattern: String.raw`yogunbakim\.org\.tr/data/pdf/.+\.pdf$`,
      excludeTitle: String.raw`onam formu|müfredat`,
      guidelinePattern: String.raw`${TR_GUIDE}|protokol|yönerge|kampanya`,
      language: "tr",
    },
  ),
  planned(
    "tr.tard",
    "tr",
    "TARD",
    "Türk Anesteziyoloji ve Reanimasyon Derneği",
    [S.ybu],
    "site",
  ),
  trConsensus(
    "tr.uzlasi-cocuk-psikiyatri",
    "Çocuk ve ergen psikiyatrisi",
    [S.cap],
    '(child*[ti] OR adolescen*[ti] OR pediatric*[ti] OR paediatric*[ti] OR youth[ti]) AND (psychiatr*[ti] OR ADHD[ti] OR attention*[ti] OR autism*[ti] OR autistic[ti] OR mental[ti] OR depress*[ti] OR anxiety[ti] OR tic[ti] OR tourette*[ti] OR "eating disorder*"[ti] OR suicid*[ti])',
  ),
  planned(
    "tr.noroloji",
    "tr",
    "Türk Nöroloji D.",
    "Türk Nöroloji Derneği",
    [S.nor],
    "site",
  ),
];

export const CATALOG: Catalog = {
  version: 1,
  specialties: [
    { id: S.dah, name: { en: "Internal Medicine", tr: "Dahiliye" } },
    {
      id: S.hem,
      parentId: S.dah,
      name: { en: "Hematology", tr: "Hematoloji" },
    },
    {
      id: S.end,
      parentId: S.dah,
      name: {
        en: "Endocrinology and Metabolism",
        tr: "Endokrinoloji ve Metabolizma",
      },
    },
    {
      id: S.gas,
      parentId: S.dah,
      name: {
        en: "Gastroenterology and Hepatology",
        tr: "Gastroenteroloji ve Hepatoloji",
      },
    },
    { id: S.nef, parentId: S.dah, name: { en: "Nephrology", tr: "Nefroloji" } },
    {
      id: S.rom,
      parentId: S.dah,
      name: { en: "Rheumatology", tr: "Romatoloji" },
    },
    {
      id: S.onk,
      parentId: S.dah,
      name: { en: "Medical Oncology", tr: "Tıbbi Onkoloji" },
    },
    {
      id: S.all,
      parentId: S.dah,
      name: { en: "Allergy and Immunology", tr: "Allerji ve İmmünoloji" },
    },
    { id: S.ger, parentId: S.dah, name: { en: "Geriatrics", tr: "Geriatri" } },
    { id: S.kar, name: { en: "Cardiology", tr: "Kardiyoloji" } },
    { id: S.gog, name: { en: "Pulmonology", tr: "Göğüs Hastalıkları" } },
    {
      id: S.enf,
      name: { en: "Infectious Diseases", tr: "Enfeksiyon Hastalıkları" },
    },
    { id: S.ybu, name: { en: "Intensive Care", tr: "Yoğun Bakım" } },
    { id: S.nor, name: { en: "Neurology", tr: "Nöroloji" } },
    {
      id: S.cap,
      name: {
        en: "Child and Adolescent Psychiatry",
        tr: "Çocuk ve Ergen Psikiyatrisi",
      },
    },
  ],
  organizations: [...configured, ...plannedInt, ...plannedTr],
};
