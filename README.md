# ActionFolio

When the same kind of note arrives every week, cleaning up its title and copying it into a task gets repetitive. ActionFolio lets you set up that routine once, then test it with a sample note and see what happened at each step.

The project started at Glitch the Forkship, a five-hour hackathon. The app runs in the browser and focuses on short workflows that you can build, reorder, and test in the same editor.

[Try ActionFolio](https://actionfolio.vercel.app/)

## Try the starter workflow

1. Select **Load draft** to open **Note to task**. It starts with a manual trigger and runs **Format text**, **Create task**, and **Show notification** in that order.
2. Leave the starter sample in place and click **Test run**. With the original settings, **Format text** changes `  plan the hackathon demo  ` to `Plan The Hackathon Demo`.
3. Open **Format text** in **Test results** to compare the input and output. Then open **Create task** to see how the formatted note became a task with a title, description, and priority.
4. Clear the sample **Title** and run it again. The failed **Format text** step opens with an explanation and the input it received. The remaining actions are marked **Skipped**. Click **Reset sample** and run again to get back to a successful result.

## Build your own workflow

Choose **New workflow** and give it a name. You can add a description under **Workflow details** so you'll remember what it does when you come back to it.

Pick a trigger in **Starts with**, then use **Add action** to assemble the steps. Use the arrows beside a step number to move an action up or down. Order matters. If **Create task** comes before **Format text**, the task uses the original title. Place the formatter first if you want it to use the cleaned-up title.

Click **Save workflow** to keep it in the sidebar. If you try to switch workflows with unsaved edits, ActionFolio gives you the choice to save, discard, or keep editing. To remove a saved workflow, use **Delete workflow** beside **Save workflow** and confirm the name.

Saved workflows belong to the browser and site address where you created them. Sample input and the latest test results stay in memory while the page is open.

## Work with sample data

Both triggers start when you click **Test run**. Use **Fields** to enter a title and optional description. Switch to **JSON** to see or edit the full payload.

| Trigger | What the steps receive |
| --- | --- |
| **Manual run** | The note itself. A payload such as `{"title":"Plan the demo"}` passes that object to the first action. |
| **New sample record** | The note inside a simulated incoming record. With `{"record":{"title":"Plan the demo"}}`, the trigger extracts the object under `record` and passes it along. |

**Fields** builds the appropriate JSON shape for the selected trigger. In **JSON** mode, the trigger checks that the payload is valid JSON and contains an object in the expected place. Individual actions then check the fields they need.

| Action | What it does |
| --- | --- |
| **Format text** | Formats the title or description. Choose title case, uppercase, lowercase, or trim whitespace. Later actions receive the updated note. |
| **Create task** | Uses the current title and optional description to produce a simulated task with Low, Normal, or High priority. |
| **Show notification** | Produces a simulated notification with the message you entered. |

Task creation and notifications appear in the test log and leave the current note available to later steps. If a step fails, the log shows the error and skips the rest of the chain.

## Export and import a workflow

To share a workflow or move it to a different browser, open it and select **Export JSON** beside **Workflow steps**. Give the workflow a name and configure at least one action before exporting. The download contains the workflow definition, including its trigger and action settings in order. Sample input and test results stay on the page.

To bring it back, click **Import JSON** in the sidebar and pick the file. ActionFolio checks the version, trigger, and action settings, then opens a separate draft. Review the settings and select **Save workflow** to keep it. You can import a file with the same name as an existing workflow and save the two copies separately.

Here is a complete workflow file you can try. Save it as `uppercase-note.json`, import it, and run it with a sample title.

```json
{
  "version": 1,
  "name": "Uppercase a note title",
  "description": "Use a consistent title format before creating a task.",
  "triggerType": "manual",
  "steps": [
    {
      "actionType": "formatText",
      "config": { "field": "title", "transform": "uppercase" }
    },
    {
      "actionType": "createTask",
      "config": { "priority": "normal" }
    }
  ]
}
```

## Run it on your computer

Use Python 3 to serve the static files from the repository root.

```sh
git clone https://github.com/SianKhanA/ActionFolio.git
cd ActionFolio
python3 -m http.server 3000 --bind 127.0.0.1 --directory public
```

Leave the server running and [open ActionFolio on localhost](http://localhost:3000/). The app uses plain HTML, CSS, and browser JavaScript, so the static files are ready to serve.

Use Node.js 22 or newer to run the tests.

```sh
node --test
```

The tests cover step order, both trigger types, and what happens after a step fails. They also check that exporting and importing preserves the workflow settings and that invalid files are rejected.

## How the code is organized

- [`public/index.html`](public/index.html) and [`public/styles.css`](public/styles.css) define the editor and test panels.
- [`public/app.mjs`](public/app.mjs) handles editing, browser storage, sample fields, and the file picker and download.
- [`public/workflow.mjs`](public/workflow.mjs) defines the built-in actions, runs them in order, and converts workflow definitions to and from JSON.
- [`test/`](test/) contains tests for the workflow engine and JSON file format.

## Deploy on Vercel

Import the [GitHub repository](https://github.com/SianKhanA/ActionFolio) into Vercel and use the repository root with `main` as the production branch. [`vercel.json`](vercel.json) tells Vercel to serve `public/` directly. The app runs with the committed settings and uses browser storage.

## Design references

The numbered chain takes cues from Apple Shortcuts and IFTTT's trigger-and-action model. [Shortcuts action connections](https://support.apple.com/en-sg/guide/shortcuts-mac/apda850ab0e1/mac) · [IFTTT Applets](https://help.ifttt.com/hc/en-us/articles/115010361348-What-is-an-Applet)

The test panel follows the idea of inspecting inputs and outputs on each step, with a manual run you can repeat while editing. [Zapier run details](https://help.zapier.com/hc/en-us/articles/20512774106125-View-specific-Zap-run-details) · [n8n manual executions](https://docs.n8n.io/build/understand-workflows/understand-executions/types-of-executions.md)
