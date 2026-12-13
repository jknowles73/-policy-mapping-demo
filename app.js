const STORAGE_KEY = "ku-policy-control-workbench-review-v1";

const ui = {
  list: document.querySelector("#requirement-list"),
  detail: document.querySelector("#detail-panel"),
  search: document.querySelector("#search"),
  filter: document.querySelector("#filter"),
  count: document.querySelector("#requirement-count"),
  reviewer: document.querySelector("#reviewer"),
  status: document.querySelector("#save-status"),
  export: document.querySelector("#export-button")
};

let requirements = [];
let mappings = [];
let selectedRequirementId = "";
let stored = loadStored();

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      if (row.some(value => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell.length || row.length) {
    row.push(cell.replace(/\r$/, ""));
    if (row.some(value => value !== "")) rows.push(row);
  }
  const headers = rows.shift() || [];
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

function loadStored() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      reviewer: typeof value.reviewer === "string" ? value.reviewer : "",
      entries: value.entries && typeof value.entries === "object" ? value.entries : {}
    };
  } catch {
    return { reviewer: "", entries: {} };
  }
}

function persist(message) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    ui.status.textContent = message || "Saved in this browser";
  } catch {
    ui.status.textContent = "Browser storage is unavailable; export decisions to keep them";
  }
}

function associatedMappings(requirementId) {
  return mappings.filter(mapping => {
    if (mapping.requirement_id === requirementId) return true;
    return (mapping.supporting_requirement_ids || "").split("|").includes(requirementId);
  });
}

function decisionFor(mappingId) {
  return stored.entries[mappingId] || { decision: "pending", note: "" };
}

function isReviewed(requirement) {
  const rows = associatedMappings(requirement.requirement_id);
  return rows.length > 0 && rows.every(row => decisionFor(row.mapping_id).decision !== "pending");
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function badge(text, className) {
  return element("span", "badge" + (className ? " " + className : ""), text);
}

function renderList() {
  const query = ui.search.value.trim().toLowerCase();
  const mode = ui.filter.value;
  const visible = requirements.filter(requirement => {
    const haystack = (requirement.requirement_id + " " + requirement.exact_requirement_text).toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (mode === "needs-review" && isReviewed(requirement)) return false;
    if (mode === "placeholders" && requirement.source_state !== "template_decision_required") return false;
    return true;
  });

  ui.count.textContent = visible.length + " / " + requirements.length;
  ui.list.replaceChildren();
  if (visible.length === 0) {
    ui.list.append(element("p", "empty-state", "No requirements match these filters."));
    return;
  }

  visible.forEach(requirement => {
    const button = element("button", "requirement-item");
    button.type = "button";
    button.setAttribute("aria-current", String(requirement.requirement_id === selectedRequirementId));
    const id = element("span", "requirement-id", requirement.requirement_id);
    const snippet = element("span", "requirement-snippet", requirement.exact_requirement_text);
    const stateLabel = requirement.source_state === "template_decision_required" ? "Template decision needed" : "Template reference";
    const state = element("span", "item-state", isReviewed(requirement) ? "Mapping reviewed" : stateLabel);
    button.append(id, snippet, state);
    button.addEventListener("click", () => {
      selectedRequirementId = requirement.requirement_id;
      renderList();
      renderDetail();
      if (window.matchMedia("(max-width: 780px)").matches) {
        window.requestAnimationFrame(() => ui.detail.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
    });
    ui.list.append(button);
  });
}

function field(label, value) {
  const wrap = element("div", "candidate-field");
  wrap.append(element("dt", "", label), element("dd", "", value || "—"));
  return wrap;
}

function renderCandidate(mapping) {
  const card = element("article", "candidate-card");
  const top = element("div", "candidate-top");
  const headingText = mapping.framework_id && mapping.framework_clause
    ? mapping.mapping_id + " · " + mapping.framework_id + " " + mapping.framework_clause
    : mapping.mapping_id + " · NIST-only candidate";
  top.append(element("h4", "", headingText));

  const stateClass = mapping.framework_mapping_status === "not_supported_by_wording"
    ? "badge-danger"
    : mapping.framework_mapping_status.includes("pending") || mapping.framework_mapping_status === "manual_review_required"
      ? "badge-warning"
      : "";
  top.append(badge(mapping.framework_mapping_status || "candidate", stateClass));
  card.append(top);

  const grid = element("dl", "candidate-fields");
  grid.append(
    field("Requirement mapping", mapping.nist_control_id + (mapping.nist_enhancement_id ? " · " + mapping.nist_enhancement_id : "")),
    field("NIST support", mapping.nist_mapping_status),
    field("Framework clause", mapping.framework_id && mapping.framework_clause ? mapping.framework_id + " · " + mapping.framework_clause : "No framework candidate recorded"),
    field("OSA candidate controls", mapping.osa_candidate_nist_controls)
  );
  card.append(grid);
  card.append(element("h5", "", "Evidence quote"));
  card.append(element("blockquote", "source-quote", mapping.evidence_quote));
  card.append(element("p", "", mapping.rationale_or_gap));
  if (mapping.review_note) card.append(element("p", "review-note", mapping.review_note));

  const review = decisionFor(mapping.mapping_id);
  const controls = element("div", "review-controls");
  const decisionLabel = element("label", "", "Your review decision");
  const select = document.createElement("select");
  [
    ["pending", "Pending review"],
    ["accepted", "Accept candidate"],
    ["edited", "Edit mapping"],
    ["rejected", "Reject candidate"],
    ["deferred", "Defer for source review"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.append(option);
  });
  select.value = review.decision || "pending";
  decisionLabel.append(select);

  const noteLabel = element("label", "", "Reviewer note");
  const textarea = document.createElement("textarea");
  textarea.value = review.note || "";
  textarea.placeholder = "Reason, correction, or follow-up question";
  noteLabel.append(textarea);

  const save = () => {
    stored.entries[mapping.mapping_id] = { decision: select.value, note: textarea.value };
    persist("Saved in this browser");
    renderList();
    updateCounts();
  };
  select.addEventListener("change", save);
  textarea.addEventListener("input", save);
  controls.append(decisionLabel, noteLabel);
  card.append(controls);

  if (mapping.reference_url) {
    const link = element("a", "mapping-link", "Open mapping source");
    link.href = mapping.reference_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(link);
  }
  return card;
}

function renderDetail() {
  const requirement = requirements.find(item => item.requirement_id === selectedRequirementId);
  if (!requirement) {
    ui.detail.replaceChildren(element("p", "empty-state", "Select a requirement to review."));
    return;
  }

  const rows = associatedMappings(requirement.requirement_id);
  const backButton = element("button", "button button-back-to-list", "↑ Back to requirements");
  backButton.type = "button";
  backButton.addEventListener("click", () => {
    const target = ui.list.querySelector('[aria-current="true"]') || ui.list.closest(".requirements-panel");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const header = element("div", "detail-header");
  const title = element("div");
  title.append(element("p", "eyebrow", "Requirement detail"));
  title.append(element("h2", "", requirement.requirement_id));
  const stateClass = requirement.source_state === "template_decision_required" ? "badge-warning" : "";
  const stateRow = element("div", "badge-row");
  stateRow.append(badge(requirement.source_state.replaceAll("_", " "), stateClass));
  stateRow.append(badge(rows.length + " mapping candidate" + (rows.length === 1 ? "" : "s")));
  title.append(stateRow);
  header.append(title);

  const sourceSection = element("section", "detail-section");
  sourceSection.append(element("h3", "", "Source wording"));
  sourceSection.append(element("p", "meta", requirement.source_id + " · " + requirement.source_section));
  sourceSection.append(element("blockquote", "source-quote", requirement.exact_requirement_text));
  sourceSection.append(element("p", "meta", requirement.review_note));
  header.append(element("span", "badge", isReviewed(requirement) ? "Reviewed" : "Review pending"));

  const candidateSection = element("section", "detail-section");
  candidateSection.append(element("h3", "", "Mapping candidates"));
  candidateSection.append(element("p", "meta", "OSA mappings are leads for review. Confirm framework text and organization-specific scope before deciding."));
  const candidateList = element("div", "candidate-list");
  rows.forEach(row => candidateList.append(renderCandidate(row)));
  if (rows.length === 0) candidateList.append(element("p", "empty-state", "No mapping rows are linked to this requirement yet."));
  candidateSection.append(candidateList);

  ui.detail.replaceChildren(backButton, header, sourceSection, candidateSection);
}

function updateCounts() {
  const reviewed = mappings.filter(mapping => decisionFor(mapping.mapping_id).decision !== "pending").length;
  ui.status.textContent = reviewed + " of " + mappings.length + " mapping candidates reviewed · saved in this browser";
}

function csvCell(value) {
  const text = String(value ?? "");
  return '"' + text.replaceAll('"', '""') + '"';
}

function exportCsv() {
  const header = [
    "mapping_id", "requirement_id", "supporting_requirement_ids", "source_id", "source_section",
    "requirement_text", "evidence_quote", "nist_control_id", "nist_enhancement_id",
    "nist_mapping_status", "framework_id", "framework_clause", "framework_mapping_status",
    "rationale_or_gap", "review_note", "review_decision", "reviewer", "reviewer_note",
    "osa_reference_url"
  ];
  const rows = mappings.map(mapping => {
    const requirement = requirements.find(item => item.requirement_id === mapping.requirement_id);
    const decision = decisionFor(mapping.mapping_id);
    return [
      mapping.mapping_id, mapping.requirement_id, mapping.supporting_requirement_ids, mapping.source_id,
      mapping.source_section, requirement ? requirement.exact_requirement_text : "", mapping.evidence_quote,
      mapping.nist_control_id, mapping.nist_enhancement_id, mapping.nist_mapping_status,
      mapping.framework_id, mapping.framework_clause, mapping.framework_mapping_status,
      mapping.rationale_or_gap, mapping.review_note, decision.decision, stored.reviewer,
      decision.note, mapping.reference_url
    ];
  });
  const content = [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ku-policy-mapping-review.csv";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function start() {
  ui.reviewer.value = stored.reviewer;
  ui.reviewer.addEventListener("input", () => {
    stored.reviewer = ui.reviewer.value;
    persist("Reviewer name saved in this browser");
  });
  ui.search.addEventListener("input", renderList);
  ui.filter.addEventListener("change", renderList);
  ui.export.addEventListener("click", exportCsv);

  try {
    requirements = window.KU_PILOT_DATA.requirements;
    mappings = window.KU_PILOT_DATA.mappings;
    if (!Array.isArray(requirements) || !Array.isArray(mappings)) throw new Error("Embedded pilot data is unavailable.");
    selectedRequirementId = requirements[0]?.requirement_id || "";
    ui.export.disabled = false;
    renderList();
    renderDetail();
    updateCounts();
  } catch (error) {
    ui.detail.replaceChildren(element("p", "error-state", "Could not load the pilot data. " + error.message));
    ui.status.textContent = "Pilot data unavailable";
  }
}

start();

