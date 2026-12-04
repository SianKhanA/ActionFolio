# FlowState

FlowState is a form-based workflow builder for the Glitch the Forkship five-hour hackathon. Give a workflow a name and description, select a trigger, and add, configure, or reorder actions. Save workflows in the browser and test them with sample JSON. The execution log shows each step's output and pinpoints failures.

## Run locally

From the repository root, serve the static app with Python 3.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory public
```

Open [FlowState on localhost](http://localhost:3000/). The app uses browser JavaScript and has no dependencies to install. The `public/` directory is also the runnable build for any HTTPS static host.

Run the workflow engine tests with Node.js 22 or later.

```sh
node --test
```

## One-minute demo

1. Open FlowState or select **Load example**. The **Note to task** workflow has a manual trigger and three actions, **Format text**, **Create task**, and **Show notification**.
2. Save the workflow and select **Run workflow**. The log shows the sample note title transformed into `Plan The Hackathon Demo`, the task it produced, and the confirmation. Expand a successful step to inspect its JSON output.
3. Replace the sample input with `{}` and run again. **Format text** reports the missing `title` and the remaining actions are marked skipped. Select **Reset sample** to restore the demo payload.
4. Refresh the page to reopen the saved workflow.

## Prototype scope

The **New sample record** trigger simulates an event with a `record` object in the test input. Task creation and notifications are simulated outputs in the run log. Workflow definitions persist in this browser, and the test input and latest run stay in memory while the page is open. The runner uses built-in actions exclusively and needs no accounts, credentials, or network calls.

The node canvas, conditional branches, and JSON import and export are optional stretch goals for later iterations.
