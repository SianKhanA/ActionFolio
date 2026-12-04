import assert from "node:assert/strict";
import test from "node:test";
import { createStep, exportWorkflowJson, importWorkflowJson, runWorkflow } from "../public/workflow.mjs";

test("round-trips the trigger, action order, and settings as a new workflow", () => {
  const format = createStep("formatText");
  format.config.transform = "uppercase";
  const task = createStep("createTask");
  task.config.priority = "high";
  const original = {
    id: "saved-workflow",
    name: "Handle new notes",
    description: "Turn each note into a task.",
    triggerType: "sampleRecord",
    steps: [format, task],
    sampleInput: { title: "Private test input" },
  };

  const exported = exportWorkflowJson(original);
  assert.deepEqual(JSON.parse(exported), {
    version: 1,
    name: original.name,
    description: original.description,
    triggerType: original.triggerType,
    steps: original.steps.map(({ actionType, config }) => ({ actionType, config })),
  });

  const imported = importWorkflowJson(exported);
  assert.notEqual(imported.id, original.id);
  assert.notEqual(imported.steps[0].id, format.id);
  assert.notEqual(imported.id, importWorkflowJson(exported).id);
  assert.equal(exportWorkflowJson(imported), exported);

  const result = runWorkflow(imported, '{"record":{"title":"show the demo"}}');
  assert.deepEqual(result.logs[2].output.task, { title: "SHOW THE DEMO", description: "", priority: "high" });
});

test("imports only the supported fields of a workflow definition", () => {
  const definition = {
    version: 1,
    id: "existing-workflow",
    name: "  Send a reminder  ",
    triggerType: "manual",
    steps: [{ id: "existing-step", actionType: "notify", config: { message: "Ready", ignored: "extra" } }],
    logs: [],
  };
  const imported = importWorkflowJson(JSON.stringify(definition));
  assert.notEqual(imported.id, definition.id);
  assert.notEqual(imported.steps[0].id, definition.steps[0].id);
  assert.equal(imported.name, "Send a reminder");
  assert.equal(imported.description, "");
  assert.deepEqual(imported.steps[0].config, { message: "Ready" });
  assert.equal(Object.hasOwn(imported, "logs"), false);
});

test("rejects malformed JSON and invalid workflow definitions", () => {
  const definition = {
    version: 1,
    name: "Send a reminder",
    triggerType: "manual",
    steps: [{ actionType: "notify", config: { message: "Ready" } }],
  };
  const invalidDefinitions = [
    [{ version: 2 }, /version 1/],
    [{ name: " " }, /needs a name/],
    [{ description: 4 }, /workflow description/],
    [{ triggerType: "constructor" }, /supported trigger/],
    [{ steps: [] }, /at least one action/],
    [{ steps: [null] }, /Check action 1.*Choose a supported action/],
    [{ steps: [{ actionType: "constructor", config: {} }] }, /Check action 1.*Choose a supported action/],
    [{ steps: [{ actionType: "createTask", config: { priority: "urgent" } }] }, /Check action 1.*Choose a valid priority/],
    [{ steps: [{ actionType: "notify", config: { message: " " } }] }, /Check action 1.*Enter a message/],
  ];
  assert.throws(() => importWorkflowJson("{"), /valid JSON/);
  assert.throws(() => importWorkflowJson("null"), /version 1/);
  for (const [changes, expected] of invalidDefinitions) {
    assert.throws(() => importWorkflowJson(JSON.stringify({ ...definition, ...changes })), expected);
  }
});
