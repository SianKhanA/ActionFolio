# ActionFolio

ActionFolio is a form-based workflow builder for the Glitch the Forkship five-hour hackathon. Give a workflow a name and description, select a trigger, and add, configure, or reorder actions. Save workflows in the browser and test them with sample fields or JSON. Expand a test result to see the data that step received and returned.

[Open the live app](https://actionfolio.vercel.app/)

## Run locally

From the repository root, serve the static app with Python 3.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory public
```

Open [ActionFolio on localhost](http://localhost:3000/). The app uses browser JavaScript and has no dependencies to install. The `public/` directory is also the runnable build for any HTTPS static host.

Run the workflow engine tests with Node.js 22 or later.

```sh
node --test
```

## Deploy on Vercel

Import this repository from GitHub in Vercel. Use the repository root and `main` as the production branch. The checked-in `vercel.json` serves `public/` as a static site. It skips dependency installation and builds and requires no environment variables.

## One-minute demo

1. Open ActionFolio or select **Load draft**. The **Note to task** workflow has a manual trigger and three actions, **Format text**, **Create task**, and **Show notification**.
2. Save the workflow and select **Test run**. Expand **Format text** to compare the original note with the formatted note. Expand **Create task** to see the note it received and the task it produced.
3. Clear the sample **Title** and test again. **Format text** opens with the missing `title` error and the input it received. The remaining actions are marked skipped. Select **Reset sample** to restore the demo payload. Use **JSON** to edit the raw input or test a different payload shape.
4. Refresh the page to reopen the saved workflow.

**New workflow** opens a blank workflow alongside the starter draft. Use the arrows beside an action's step number to change its order. When you try to leave a workflow with unsaved edits, ActionFolio marks it and asks whether to save, discard, or keep editing. To remove a saved workflow, choose **Delete workflow** beside **Save workflow** and confirm the name.

## Prototype scope

Both triggers start when you click **Test run**. **Manual run** passes the sample note straight to the actions. **New sample record** simulates a record arriving from another app and passes the note from the input's `record` object to the actions.

**Format text** updates the note passed to the next step. Task creation and notifications report simulated results and forward the current note unchanged. Workflow definitions persist in this browser, and the test input and latest run stay in memory while the page is open. The runner uses built-in actions exclusively and needs no accounts, credentials, or network calls.

The node canvas, conditional branches, and JSON import and export are optional stretch goals for later iterations.

## Design references

- Numbered, connected steps make the order of execution visible. [Apple Shortcuts action connections](https://support.apple.com/en-sg/guide/shortcuts-mac/apda850ab0e1/mac)
- **Starts with** gives the first step a plain-language role. [IFTTT Applets](https://help.ifttt.com/hc/en-us/articles/115010361348-What-is-an-Applet)
- Each result carries its own status and expands to show both payloads. [Zapier run details](https://help.zapier.com/hc/en-us/articles/20512774106125-View-specific-Zap-run-details)
- **Test run** lets users iterate with sample data while editing. [n8n manual executions](https://docs.n8n.io/build/understand-workflows/understand-executions/types-of-executions.md)
