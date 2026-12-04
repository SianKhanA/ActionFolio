export const triggers = {
  manual: {
    label: "Manual run",
    hint: "Enter a JSON object with a title and an optional description.",
  },
  sampleRecord: {
    label: "New sample record",
    hint: "Place the title and optional description inside a record object.",
  },
};

const textTransforms = {
  titleCase: {
    label: "Title case",
    apply: (text) => text.trim().toLowerCase().replace(/\s+/gu, " ")
      .replace(/(^| )\p{L}/gu, (letter) => letter.toUpperCase()),
  },
  uppercase: { label: "Uppercase", apply: (text) => text.toUpperCase() },
  lowercase: { label: "Lowercase", apply: (text) => text.toLowerCase() },
  trim: { label: "Trim whitespace", apply: (text) => text.trim() },
};

const priorities = { low: "Low", normal: "Normal", high: "High" };

export const actions = {
  formatText: {
    label: "Format text",
    icon: "Aa",
    fields: {
      field: { label: "Field", options: { title: "Title", description: "Description" }, initial: "title" },
      transform: {
        label: "Format",
        options: Object.fromEntries(Object.entries(textTransforms).map(([key, format]) => [key, format.label])),
        initial: "titleCase",
      },
    },
    execute(data, config) {
      const { field, transform } = config;
      const value = requireText(data, field);
      const formatted = textTransforms[transform].apply(value);
      const output = { ...data, [field]: formatted };
      return { message: `Updated the ${field} to “${formatted}”.`, output, nextData: output };
    },
  },
  createTask: {
    label: "Create task",
    icon: "✓",
    fields: {
      priority: { label: "Priority", options: priorities, initial: "normal" },
    },
    execute(data, config) {
      const title = requireText(data, "title").trim();
      if (data.description !== undefined && typeof data.description !== "string") {
        throw new Error('Use text for the optional "description" field.');
      }
      const task = {
        title,
        description: data.description ?? "",
        priority: config.priority,
      };
      return { message: `Created “${title}” with ${task.priority} priority.`, output: { task } };
    },
  },
  notify: {
    label: "Show notification",
    icon: "◆",
    fields: {
      message: { label: "Message", initial: "Workflow completed." },
    },
    execute(_data, config) {
      const message = config.message.trim();
      return { message, output: { notification: message } };
    },
  },
};

export function createStep(actionType) {
  return {
    id: crypto.randomUUID(),
    actionType,
    config: Object.fromEntries(Object.entries(actions[actionType].fields).map(([key, field]) => [key, field.initial])),
  };
}

export function exampleInput(triggerType) {
  const note = {
    title: "  plan the hackathon demo  ",
    description: "Draft a short walkthrough of the prototype.",
  };
  return JSON.stringify(triggerType === "sampleRecord" ? { record: note } : note, null, 2);
}

export function actionError(step) {
  if (!Object.hasOwn(actions, step.actionType)) {
    return "Choose a supported action.";
  }
  for (const [key, field] of Object.entries(actions[step.actionType].fields)) {
    const value = step.config?.[key];
    if (typeof value !== "string" || !value.trim() || (field.options && !Object.hasOwn(field.options, value))) {
      return field.options ? `Choose a valid ${field.label.toLowerCase()}.` : `Enter a ${field.label.toLowerCase()}.`;
    }
  }
  return "";
}

const workflowFileVersion = 1;

function actionDefinition({ actionType, config }) {
  return {
    actionType,
    config: Object.fromEntries(Object.keys(actions[actionType].fields).map((key) => [key, config[key]])),
  };
}

export function exportWorkflowJson({ name, description, triggerType, steps }) {
  return JSON.stringify({
    version: workflowFileVersion,
    name,
    description,
    triggerType,
    steps: steps.map(actionDefinition),
  }, null, 2);
}

export function importWorkflowJson(source) {
  let definition;
  try {
    definition = JSON.parse(source);
  } catch {
    throw new Error("The workflow file does not contain valid JSON.");
  }

  if (definition?.version !== workflowFileVersion) {
    throw new Error("Use an ActionFolio workflow file with version 1.");
  }

  const { name, description = "", triggerType, steps } = definition;
  if (typeof name !== "string" || !name.trim()) throw new Error("The workflow file needs a name.");
  if (typeof description !== "string") throw new Error("Use text for the workflow description.");
  if (typeof triggerType !== "string" || !Object.hasOwn(triggers, triggerType)) {
    throw new Error("The workflow file needs a supported trigger.");
  }
  if (!Array.isArray(steps) || steps.length === 0) {
    throw new Error("The workflow file needs at least one action.");
  }

  const importedSteps = steps.map((step, index) => {
    const error = typeof step?.actionType === "string" ? actionError(step) : "Choose a supported action.";
    if (error) throw new Error(`Check action ${index + 1}. ${error}`);
    return { id: crypto.randomUUID(), ...actionDefinition(step) };
  });
  return { id: crypto.randomUUID(), name: name.trim(), description, triggerType, steps: importedSteps };
}

function requireText(data, field) {
  if (typeof data[field] !== "string" || !data[field].trim()) {
    throw new Error(`Provide a non-empty text value for "${field}" in the sample input.`);
  }
  return data[field];
}

function parseInput(source, triggerType) {
  let payload;
  try {
    payload = JSON.parse(source);
  } catch {
    throw new Error("Sample input must be valid JSON. Check quotes, commas, and braces.");
  }

  const data = triggerType === "sampleRecord" ? payload?.record : payload;
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(triggerType === "sampleRecord"
      ? 'Sample input needs a "record" object.'
      : "Sample input must be a JSON object.");
  }
  return data;
}

export function runWorkflow(workflow, source) {
  const trigger = Object.hasOwn(triggers, workflow.triggerType) ? triggers[workflow.triggerType] : null;
  let data;
  const stages = [
    {
      label: trigger?.label ?? "Trigger",
      input: () => source,
      execute() {
        if (!trigger) throw new Error("Choose a supported trigger.");
        if (workflow.steps.length === 0) throw new Error("Add at least one action before running.");
        const input = parseInput(source, workflow.triggerType);
        data = input;
        return {
          message: workflow.triggerType === "sampleRecord" ? "Received the sample record." : "Received the sample input.",
          output: input,
        };
      },
    },
    ...workflow.steps.map((step) => ({
      label: Object.hasOwn(actions, step.actionType) ? actions[step.actionType].label : "Action",
      input: () => data,
      execute() {
        const error = actionError(step);
        if (error) throw new Error(error);
        return actions[step.actionType].execute(data, step.config);
      },
    })),
  ];

  let failed = false;
  const logs = stages.map(({ label, input, execute }) => {
    if (failed) return { label, status: "skipped", message: "An earlier step failed." };

    const received = input();
    try {
      const { nextData, ...result } = execute();
      data = nextData ?? data;
      return { label, status: "succeeded", input: received, ...result };
    } catch (error) {
      failed = true;
      return { label, status: "failed", input: received, message: error.message };
    }
  });
  return { status: failed ? "failed" : "succeeded", logs };
}
