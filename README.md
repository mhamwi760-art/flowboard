# Flowboard

A simple planner with two parts:

- **Daily tasks** — a board of tall columns: Today, Tomorrow, Later, plus your own categories (add, rename, reorder, delete). Drag cards between them; Today and Tomorrow set the date. A "By day" view shows a week strip with overdue tasks.
- **Campaigns** — a drag-and-drop board (To do, In progress, In review, Done), a list view, and **Items & payments**: item, supplier, quantity, unit price, total, amount paid and payment status, with totals and budget.

Every task can have a description, priority, due date, assignee, tags, checklist, notes, and images or videos. **Excel report** downloads an .xlsx file with a summary, campaign tasks, items and payments, and daily tasks.

Light, dark, or match-your-device theme (switch at the bottom of the sidebar).

Plain HTML, CSS and JavaScript — no build step.

## Where the data lives

Data is saved in the browser's own database (IndexedDB, named `flowboard`), not in this repository. Updating the site's files never touches it.

- Each browser and device has its own copy.
- Use **Backup** in the sidebar regularly. It downloads a `.json` file with everything, including images and videos.
- **Sync** (sidebar) keeps every device in step through a private GitHub repository (`flowboard.json` plus `files/` for images and videos). Each device connects once with a fine-grained token limited to that repository (Contents: read and write). Changes merge record by record, so edits on two devices are both kept.
- **Restore** adds a backup's contents back in. Items in both are replaced by the backup's version; nothing else is removed.
- Clearing the browser's site data deletes the saved copy, so keep backups.

## Changing the site safely

- Never rename the IndexedDB database or its `state` / `files` stores.
- If the saved data's shape changes, raise `DATA_VERSION` in `app.js` and convert older data in `migrate()`.
- Bump the `?v=` number on `styles.css` and `app.js` in `index.html` so visitors get the new files right away.
