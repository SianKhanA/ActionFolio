import { actionError, actions, createStep, exampleInput, exportWorkflowJson, importWorkflowJson, runWorkflow, triggers } from "./workflow.mjs";

const storageKey = "flowstate.workflows.v1";
const starterId = "note-to-task-draft";
const byId = (id) => document.getElementById(id);
const ui = {
  title: byId("workflow-title"),
  summary: byId("workflow-summary"),
  name: byId("workflow-name"),
  description: byId("workflow-description"),
  details: byId("workflow-details"),
  list: byId("workflow-list"),
  importButton: byId("import-workflow"),
  workflowFile: byId("workflow-file"),
  saveStatus: byId("save-status"),
  saveError: byId("save-error"),
  switchDialog: byId("switch-dialog"),
  switchMessage: byId("switch-message"),
  deleteButton: byId("delete-workflow"),
  deleteDialog: byId("delete-dialog"),
  deleteMessage: byId("delete-message"),
  trigger: byId("trigger-type"),
  actionList: byId("action-list"),
  actionMenu: byId("add-action"),
  actionOptions: byId("action-options"),
  actionTemplate: byId("action-template"),
  sample: byId("sample-input"),
  sampleHint: byId("sample-hint"),
  sampleFields: byId("sample-fields"),
  sampleTitle: byId("sample-title"),
  sampleDescription: byId("sample-description"),
  sampleJson: byId("sample-json"),
  sampleFieldsMode: byId("sample-fields-mode"),
  sampleJsonMode: byId("sample-json-mode"),
  sampleFeedback: byId("sample-feedback"),
  logHeading: byId("log-heading"),
  logEmpty: byId("log-empty"),
  runStatus: byId("run-status"),
  runSummary: byId("run-summary"),
  runStale: byId("run-stale"),
  logList: byId("log-list"),
  logTemplate: byId("log-template"),
};

let savedWorkflows = [];
let starterDraft;
let draft;
let initialDraft;
let switchBlocked = false;
const samples = new Map();

function newWorkflow() {
  return {
    id: crypto.randomUUID(),
    name: "",
    description: "",
    triggerType: "manual",
    steps: [],
  };
}

function loadStarterDraft() {
  const saved = savedWorkflows.find((workflow) => workflow.id === starterId);
  if (saved) return saved;

  starterDraft ??= {
    id: starterId,
    name: "Note to task",
    description: "Clean up a note title, turn it into a task, and show a confirmation.",
    triggerType: "manual",
    steps: [createStep("formatText"), createStep("createTask"), createStep("notify")],
  };
  return starterDraft;
}

function readWorkflows() {
  const workflows = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  const valid = Array.isArray(workflows) && workflows.every((workflow) => (
    typeof workflow?.id === "string"
    && typeof workflow.name === "string"
    && typeof workflow.description === "string"
    && Object.hasOwn(triggers, workflow.triggerType)
    && Array.isArray(workflow.steps)
    && workflow.steps.every((step) => typeof step?.id === "string" && !actionError(step))
  ));
  if (!valid) throw new Error("Saved workflows are unreadable.");
  return workflows;
}

function setSaveError(message) {
  ui.saveError.hidden = !message;
  ui.saveError.textContent = message;
}

function hasUnsavedEdits() {
  return JSON.stringify(draft) !== initialDraft;
}

function updateHeader() {
  const name = draft.name.trim() || "Untitled workflow";
  const isSaved = savedWorkflows.some((item) => item.id === draft.id);
  const changed = hasUnsavedEdits();
  if (!changed) switchBlocked = false;
  const label = changed ? "Unsaved changes" : isSaved ? "Saved" : "Draft";

  ui.title.textContent = name;
  ui.summary.textContent = draft.description.trim();
  ui.summary.hidden = !ui.summary.textContent;
  const activeLink = ui.list.querySelector('[aria-current="true"]');
  activeLink.querySelector(".workflow-link-name").textContent = name;
  activeLink.querySelector(".warning-marker").hidden = !switchBlocked;
  if (changed) {
    activeLink.setAttribute("aria-describedby", "save-status");
  } else {
    activeLink.removeAttribute("aria-describedby");
  }
  if (ui.saveStatus.textContent !== label) ui.saveStatus.textContent = label;
  ui.saveStatus.dataset.state = switchBlocked ? "failed" : changed ? "changed" : isSaved ? "success" : "";
  ui.deleteButton.hidden = !isSaved;
}

function updateDraft() {
  setSaveError("");
  updateHeader();
  markTestStale();
}

function markTestStale() {
  if (!ui.runStatus.hidden) ui.runStale.hidden = false;
}

function requestSwitch(openNext) {
  if (!hasUnsavedEdits()) {
    openNext();
    return;
  }

  switchBlocked = true;
  updateHeader();
  ui.switchMessage.textContent = `Save your edits to “${ui.title.textContent}” before opening another workflow.`;
  ui.switchDialog.returnValue = "";
  ui.switchDialog.addEventListener("close", () => {
    const choice = ui.switchDialog.returnValue;
    if (choice === "discard" || (choice === "save" && saveWorkflow())) openNext();
  }, { once: true });
  ui.switchDialog.showModal();
}

function renderWorkflowList() {
  const items = [...savedWorkflows];
  if (starterDraft && !items.some((workflow) => workflow.id === starterId)) {
    items.push(starterDraft);
  }
  if (!items.some((workflow) => workflow.id === draft.id)) {
    items.unshift(draft);
  }
  ui.list.replaceChildren(...items.map((workflow) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const active = workflow.id === draft.id;
    button.type = "button";
    button.className = "workflow-link";
    if (active) button.setAttribute("aria-current", "true");

    const icon = document.createElement("span");
    icon.className = "workflow-symbol";
    icon.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "workflow-link-name";
    name.textContent = workflow.name.trim() || "Untitled workflow";
    const marker = document.createElement("span");
    marker.className = "warning-marker";
    marker.textContent = "!";
    marker.setAttribute("aria-hidden", "true");
    marker.hidden = true;
    button.append(icon, name, marker);

    button.addEventListener("click", () => {
      if (active) return;
      requestSwitch(() => {
        openWorkflow(workflow);
        ui.list.querySelector('[aria-current="true"]').focus();
      });
    });
    item.append(button);
    return item;
  }));
}

function fillOptions(select, choices) {
  for (const [value, label] of Object.entries(choices)) {
    select.add(new Option(label, value));
  }
}

function actionIcon(action) {
  const icon = document.createElement("span");
  icon.className = "step-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = action.icon;
  return icon;
}

function renderActionField(step, key, field) {
  const container = document.createElement("div");
  container.className = "field";
  const label = document.createElement("label");
  const control = document.createElement(field.options ? "select" : "input");
  control.id = `step-${step.id}-${key}`;
  label.htmlFor = control.id;
  label.textContent = field.label;

  if (field.options) {
    fillOptions(control, field.options);
  } else {
    control.type = "text";
    control.required = true;
  }

  control.value = step.config[key];
  control.addEventListener(field.options ? "change" : "input", () => {
    step.config[key] = control.value;
    updateDraft();
  });
  container.append(label, control);
  return container;
}

function renderActions() {
  ui.actionList.replaceChildren(...draft.steps.map((step, index) => {
    const action = actions[step.actionType];
    const card = ui.actionTemplate.content.firstElementChild.cloneNode(true);
    card.id = `step-${step.id}`;
    const icon = actionIcon(action);
    icon.textContent = index + 2;
    card.querySelector(".step-icon").replaceWith(icon);
    card.querySelector(".step-title").textContent = action.label;

    const up = card.querySelector('[data-action="up"]');
    const down = card.querySelector('[data-action="down"]');
    const remove = card.querySelector('[data-action="remove"]');
    up.disabled = index === 0;
    down.disabled = index === draft.steps.length - 1;
    const stepLabel = `${action.label} at step ${index + 2}`;
    up.setAttribute("aria-label", `Move ${stepLabel} up`);
    down.setAttribute("aria-label", `Move ${stepLabel} down`);
    remove.setAttribute("aria-label", `Remove ${stepLabel}`);
    up.addEventListener("click", () => moveAction(index, -1));
    down.addEventListener("click", () => moveAction(index, 1));
    remove.addEventListener("click", () => {
      draft.steps.splice(index, 1);
      renderActions();
      updateDraft();
      const next = draft.steps[index] ?? draft.steps[index - 1];
      if (next) {
        byId(`step-${next.id}`).querySelector('[data-action="remove"]').focus();
      } else {
        ui.actionMenu.querySelector("summary").focus();
      }
    });

    const fields = Object.entries(action.fields).map(([key, field]) => renderActionField(step, key, field));
    card.querySelector(".action-fields").append(...fields);
    return card;
  }));
}

function moveAction(index, offset) {
  const [step] = draft.steps.splice(index, 1);
  draft.steps.splice(index + offset, 0, step);
  renderActions();
  updateDraft();

  const controls = byId(`step-${step.id}`).querySelector(".step-controls");
  const preferred = controls.querySelector(offset < 0 ? '[data-action="up"]' : '[data-action="down"]');
  (preferred.disabled ? controls.querySelector("button:not(:disabled)") : preferred).focus();
}

function readSampleNote() {
  let payload;
  try {
    payload = JSON.parse(ui.sample.value);
  } catch {
    return null;
  }

  const note = draft.triggerType === "sampleRecord" ? payload?.record : payload;
  if (!note || typeof note !== "object" || Array.isArray(note)) return null;
  if (["title", "description"].some((key) => Object.hasOwn(note, key) && typeof note[key] !== "string")) return null;
  return { payload, note };
}

function showSampleMode(mode) {
  const sample = mode === "fields" ? readSampleNote() : null;
  const usingFields = sample !== null;
  ui.sampleFields.hidden = !usingFields;
  ui.sampleJson.hidden = usingFields;
  ui.sampleFieldsMode.setAttribute("aria-pressed", String(usingFields));
  ui.sampleJsonMode.setAttribute("aria-pressed", String(!usingFields));
  ui.sampleFeedback.hidden = mode === "json" || usingFields;
  ui.sampleFeedback.textContent = ui.sampleFeedback.hidden
    ? ""
    : "Use valid JSON with text for the title and optional description to switch back to Fields.";

  if (sample) {
    ui.sampleTitle.value = sample.note.title ?? "";
    ui.sampleDescription.value = sample.note.description ?? "";
  }
}

function showSample(mode = ui.sampleFields.hidden ? "json" : "fields") {
  ui.sampleHint.textContent = triggers[draft.triggerType].hint;
  ui.sample.value = samples.get(draft.triggerType) ?? exampleInput(draft.triggerType);
  showSampleMode(mode);
}

function openWorkflow(workflow) {
  draft = structuredClone(workflow);
  initialDraft = JSON.stringify(draft);
  samples.clear();
  ui.name.value = draft.name;
  ui.name.removeAttribute("aria-invalid");
  ui.description.value = draft.description;
  ui.details.open = !draft.name;
  ui.trigger.value = draft.triggerType;
  ui.actionMenu.open = false;
  renderWorkflowList();
  updateHeader();
  setSaveError("");
  renderActions();
  showSample("fields");
  renderRun(null);
}

function validatedDraft(operation) {
  const name = draft.name.trim();
  if (!name) {
    ui.details.open = true;
    ui.name.setAttribute("aria-invalid", "true");
    setSaveError(`Enter a name before ${operation} the workflow.`);
    ui.name.focus();
    return null;
  }
  if (draft.steps.length === 0) {
    setSaveError(`Add at least one action before ${operation} the workflow.`);
    ui.actionMenu.querySelector("summary").focus();
    return null;
  }
  for (const [index, step] of draft.steps.entries()) {
    const error = actionError(step);
    if (!error) continue;
    setSaveError(`Action ${index + 1}: ${error}`);
    byId(`step-${step.id}`).querySelector(".action-fields :is(input, select)").focus();
    return null;
  }

  return { ...structuredClone(draft), name };
}

function saveWorkflow() {
  const updated = validatedDraft("saving");
  if (!updated) return false;

  try {
    const workflows = [updated, ...readWorkflows().filter((workflow) => workflow.id !== draft.id)];
    localStorage.setItem(storageKey, JSON.stringify(workflows));
    savedWorkflows = workflows;
  } catch {
    setSaveError("Could not save to this browser's storage. Your edits are still open.");
    return false;
  }

  draft.name = updated.name;
  ui.name.value = updated.name;
  initialDraft = JSON.stringify(draft);
  renderWorkflowList();
  setSaveError("");
  updateHeader();
  return true;
}

function downloadWorkflow() {
  const workflow = validatedDraft("exporting");
  if (!workflow) return;

  const file = new Blob([exportWorkflowJson(workflow)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  const filename = workflow.name.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-|-$/g, "");
  link.href = url;
  link.download = `${filename || "workflow"}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setSaveError("");
}

async function openWorkflowFile() {
  const file = ui.workflowFile.files[0];
  ui.workflowFile.value = "";
  if (!file) return;

  ui.importButton.disabled = true;
  let workflow;
  try {
    workflow = importWorkflowJson(await file.text());
  } catch (error) {
    setSaveError(error.message);
    ui.saveError.scrollIntoView({ block: "center" });
    return;
  } finally {
    ui.importButton.disabled = false;
  }

  requestSwitch(() => {
    openWorkflow(workflow);
    ui.details.open = true;
    ui.name.focus();
  });
}

function deleteWorkflow() {
  const saved = savedWorkflows.find((item) => item.id === draft.id);
  if (!saved) return;
  const message = `“${saved.name}” will be removed from this browser.`;
  ui.deleteMessage.textContent = hasUnsavedEdits() ? `${message} Unsaved edits will also be lost.` : message;
  ui.deleteDialog.returnValue = "";
  ui.deleteDialog.showModal();
}

function removeSavedWorkflow() {
  if (ui.deleteDialog.returnValue !== "delete") return;

  try {
    const remaining = readWorkflows().filter((workflow) => workflow.id !== draft.id);
    localStorage.setItem(storageKey, JSON.stringify(remaining));
    savedWorkflows = remaining;
  } catch {
    setSaveError("Could not delete this workflow from browser storage.");
    ui.saveError.scrollIntoView({ block: "center" });
    return;
  }

  if (draft.id === starterId) starterDraft = undefined;
  const next = savedWorkflows[0] ?? starterDraft;
  openWorkflow(next ?? newWorkflow());
  if (next) {
    ui.list.querySelector('[aria-current="true"]').focus();
  } else {
    ui.name.focus();
  }
}

const logStates = {
  succeeded: { label: "Succeeded", icon: "✓" },
  failed: { label: "Failed", icon: "!" },
  skipped: { label: "Skipped", icon: "–" },
};

function renderLog(log, index) {
  const item = ui.logTemplate.content.firstElementChild.cloneNode(true);
  const state = logStates[log.status];
  item.dataset.state = log.status;
  item.querySelector(".log-title").textContent = `${index + 1}. ${log.label}`;
  item.querySelector(".log-icon").textContent = state.icon;
  item.querySelector(".log-state").textContent = state.label;
  item.querySelector(".log-message").textContent = log.message;

  item.querySelector("details").open = log.status === "failed";
  for (const key of ["input", "output"]) {
    const value = log[key];
    const pre = item.querySelector(`[data-payload="${key}"]`);
    pre.hidden = value === undefined;
    item.querySelector(`[data-empty="${key}"]`).hidden = !pre.hidden;
    pre.textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    if (value === "") pre.setAttribute("aria-label", "Empty input");
  }
  return item;
}

function renderRun(run) {
  ui.logEmpty.hidden = Boolean(run);
  ui.runStatus.hidden = !run;
  ui.runStale.hidden = true;
  if (!run) {
    ui.runSummary.textContent = "";
    ui.logList.replaceChildren();
    return;
  }

  const successful = run.logs.filter((log) => log.status === "succeeded").length;
  ui.runStatus.textContent = logStates[run.status].label;
  ui.runStatus.dataset.state = run.status === "succeeded" ? "success" : "failed";
  ui.runSummary.textContent = `${successful} of ${run.logs.length} steps completed.`;
  ui.logList.replaceChildren(...run.logs.map(renderLog));
}

fillOptions(ui.trigger, Object.fromEntries(Object.entries(triggers).map(([value, trigger]) => [value, trigger.label])));
for (const [type, action] of Object.entries(actions)) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-option";
  button.append(actionIcon(action), action.label);
  button.addEventListener("click", () => {
    const step = createStep(type);
    draft.steps.push(step);
    ui.actionMenu.open = false;
    renderActions();
    updateDraft();
    byId(`step-${step.id}`).querySelector(".action-fields :is(input, select)").focus();
  });
  ui.actionOptions.append(button);
}

ui.name.addEventListener("input", () => {
  draft.name = ui.name.value;
  ui.name.removeAttribute("aria-invalid");
  updateDraft();
});
ui.description.addEventListener("input", () => {
  draft.description = ui.description.value;
  updateDraft();
});
ui.trigger.addEventListener("change", () => {
  samples.set(draft.triggerType, ui.sample.value);
  draft.triggerType = ui.trigger.value;
  showSample();
  updateDraft();
});
byId("new-workflow").addEventListener("click", () => {
  requestSwitch(() => {
    openWorkflow(newWorkflow());
    ui.name.focus();
  });
});
byId("load-draft").addEventListener("click", () => {
  if (draft.id === starterId) return;
  requestSwitch(() => {
    openWorkflow(loadStarterDraft());
    ui.details.querySelector("summary").focus();
  });
});
ui.deleteButton.addEventListener("click", deleteWorkflow);
ui.deleteDialog.addEventListener("close", removeSavedWorkflow);
ui.importButton.addEventListener("click", () => ui.workflowFile.click());
ui.workflowFile.addEventListener("change", openWorkflowFile);
byId("export-workflow").addEventListener("click", downloadWorkflow);
ui.sampleFieldsMode.addEventListener("click", () => showSampleMode("fields"));
ui.sampleJsonMode.addEventListener("click", () => showSampleMode("json"));
for (const [field, control] of [["title", ui.sampleTitle], ["description", ui.sampleDescription]]) {
  control.addEventListener("input", () => {
    const sample = readSampleNote();
    if (!sample) return;
    sample.note[field] = control.value;
    ui.sample.value = JSON.stringify(sample.payload, null, 2);
    markTestStale();
  });
}
ui.sample.addEventListener("input", markTestStale);
byId("reset-sample").addEventListener("click", () => {
  if (ui.sample.value !== exampleInput(draft.triggerType)) markTestStale();
  ui.sample.value = exampleInput(draft.triggerType);
  showSampleMode(ui.sampleFields.hidden ? "json" : "fields");
});
byId("save-workflow").addEventListener("click", saveWorkflow);
byId("run-workflow").addEventListener("click", () => {
  renderRun(runWorkflow(draft, ui.sample.value));
  const panel = ui.logHeading.closest(".log-panel");
  const bounds = panel.getBoundingClientRect();
  const headerBottom = document.querySelector(".workspace-header").getBoundingClientRect().bottom;
  if (bounds.top < headerBottom || bounds.bottom > window.innerHeight) {
    panel.scrollIntoView({ block: "start" });
  }
  ui.logHeading.focus({ preventScroll: true });
});

let loadError = "";
let firstVisit = true;
try {
  savedWorkflows = readWorkflows();
  firstVisit = localStorage.getItem(storageKey) === null;
} catch {
  loadError = "Saved workflows could not be loaded from this browser.";
}
openWorkflow(savedWorkflows[0] ?? (firstVisit ? loadStarterDraft() : newWorkflow()));
setSaveError(loadError);
