# Prepboard

A placement study planner built with HTML, CSS and vanilla JavaScript. Plan a short practice session without creating an account.

![Prepboard with a sample plan and a 25-minute timer](preview.png)

[Live site](https://shahsaumya-dev.github.io/prepboard/) · [Project walkthrough and interview guide (Roman Hinglish)](PREPBOARD-GUIDE.md)

## Dashboard shortcuts

- Press / or use the search box beside the logo. Search covers task titles, subjects and task notes. Clear filters resets the view.
- Add a 45-minute practice set, or pick Due today, Overdue or Priority. Focus now starts a 25-minute block on the suggested task.
- Set a daily session goal and keep a scratchpad in Quick notes. Download plan saves a readable text copy of all tasks and notes, even if a filter is active.

## Try it

Open index.html with script.js and style.css alongside it. No build step. For local development use a local static server such as VS Code Live Server. Google sign-in is configured to return to the deployed GitHub Pages site.

1. On an empty board choose **Try a sample plan**. One of three tasks is complete, leaving 45 minutes.
2. Choose **Priority first**. Search for SQL. The list narrows, while the area summary stays at 33%.
3. Clear search. Complete the 20-minute project task. The summary becomes 67% with 25 minutes left.
4. Edit a due date, remove the task, then use **Undo** within eight seconds. Refresh to check persistence.
5. Press the play icon on a pending task. Pause, resume or reset a 25-minute focus block. Break mode lasts 5 minutes. Finishing a focus block increments today's counter. It does not complete the task.

## Design and limits

Six study areas, status filters, search, local calendar deadlines, priority sorting and light/dark themes. The timer uses a target timestamp and resets on reload. The daily counter follows the device's local date.

The task list, theme and daily count use browser localStorage. Tasks are shared by users of this browser profile on the same origin. Clearing site data removes them. Sign-in is optional and does not sync or separate tasks. No email reminders. The planner starts independently of the Supabase CDN. The public client uses a publishable key only.

Built as an AI-assisted learning project.
