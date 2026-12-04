import assert from "node:assert/strict";
import test from "node:test";
import { createStep, exampleInput, runWorkflow } from "../public/workflow.mjs";

test("runs three actions in order and preserves the original input log", () => {
  const steps = [createStep("formatText"), createStep("createTask"), createStep("notify")];
  steps[1].config.priority = "high";
  const source = exampleInput("manual");
  const result = runWorkflow({ triggerType: "manual", steps }, source);

  assert.equal(result.status, "succeeded");
  assert.deepEqual(result.logs.map(({ label }) => label), ["Manual run", "Format text", "Create task", "Show notification"]);
  assert.equal(result.logs[0].output.title, "  plan the hackathon demo  ");
  assert.equal(result.logs[0].input, source);
  assert.deepEqual(result.logs[1].input, result.logs[0].output);
  assert.deepEqual(result.logs[2].input, result.logs[1].output);
  assert.equal(result.logs[1].output.description, result.logs[1].input.description);
  assert.deepEqual(result.logs[2].output.task, {
    title: "Plan The Hackathon Demo",
    description: "Draft a short walkthrough of the prototype.",
    priority: "high",
  });
  assert.equal(result.logs[3].output.notification, "Workflow completed.");
});

test("passes the sample record to actions and accepts a missing optional description", () => {
  const result = runWorkflow(
    { triggerType: "sampleRecord", steps: [createStep("createTask")] },
    '{"record":{"title":"Write the README"}}',
  );

  assert.equal(result.status, "succeeded");
  assert.deepEqual(result.logs[1].output.task, { title: "Write the README", description: "", priority: "normal" });
});

test("reports malformed JSON and input with the wrong trigger shape", () => {
  const steps = [createStep("notify")];
  const cases = [
    { trigger: "manual", source: "{", expected: /valid JSON/ },
    { trigger: "manual", source: "[]", expected: /JSON object/ },
    { trigger: "sampleRecord", source: '{"record":null}', expected: /record.*object/ },
  ];

  for (const { trigger, source, expected } of cases) {
    const result = runWorkflow({ triggerType: trigger, steps }, source);
    assert.equal(result.status, "failed");
    assert.match(result.logs[0].message, expected);
    assert.equal(result.logs[0].input, source);
    assert.equal(result.logs[0].output, undefined);
    assert.equal(result.logs[1].status, "skipped");
    assert.equal(result.logs[1].input, undefined);
  }
});

test("halts on missing input or invalid action configuration and can run again", () => {
  const format = createStep("formatText");
  const task = createStep("createTask");
  const workflow = { triggerType: "manual", steps: [format, task, createStep("notify")] };

  const missing = runWorkflow(workflow, "{}");
  assert.deepEqual(missing.logs.map(({ status }) => status), ["succeeded", "failed", "skipped", "skipped"]);
  assert.match(missing.logs[1].message, /title/);
  assert.deepEqual(missing.logs[1].input, {});
  assert.equal(missing.logs[1].output, undefined);

  task.config.priority = "urgent";
  const invalid = runWorkflow(workflow, '{"title":"a note"}');
  assert.equal(invalid.logs[1].output.title, "A Note");
  assert.match(invalid.logs[2].message, /valid priority/);
  assert.equal(invalid.logs[3].status, "skipped");

  task.config.priority = "low";
  assert.equal(runWorkflow(workflow, '{"title":"another note"}').logs[2].output.task.title, "Another Note");
});

test("rejects empty workflows and action types outside the built-in set", () => {
  const empty = runWorkflow({ triggerType: "manual", steps: [] }, "{}");
  assert.equal(empty.status, "failed");
  assert.match(empty.logs[0].message, /at least one action/);

  const unknown = runWorkflow({ triggerType: "manual", steps: [{ actionType: "constructor" }] }, "{}");
  assert.equal(unknown.status, "failed");
  assert.match(unknown.logs[1].message, /supported action/);
});
