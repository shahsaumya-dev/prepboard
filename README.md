# Prepboard

A placement preparation planner for students balancing coding practice, project work and interview revision. Build a study plan and see how much time is left as you check off tasks.

![Prepboard showing a sample study plan, progress and focus timer](preview.png)

## Features

- Add, edit, complete or remove tasks across six placement categories.
- Choose a study area, filter by completion status and compare progress by category.
- Switch between light and dark themes.
- Press the play icon beside a pending task to focus on it. Start, pause or reset a 25-minute focus session or a 5-minute break. Changing modes or reloading resets the timer. The timer does not mark tasks complete.

## Run locally

Download or clone this repository. Keep index.html, style.css and script.js together and open index.html in a browser. No packages or API keys required.

## Try it

1. Choose **Try a sample plan** on an empty board.
2. The board should show 33% complete and 45 minutes left.
3. Check off the 20-minute project task. Expect 67% and 25 minutes left.
4. Select Pending. Only SQL revision should remain visible.

5. Edit a task and refresh to check that the change persists when storage is available.
6. Start the focus timer, pause it and choose Break. The clock should reset to 05:00.

## How it works

HTML defines the form, CSS adapts the layout to narrow screens, and JavaScript updates the list and progress ring. Completion is based on task count in the selected study area. Status tabs only change which tasks are visible. Remaining time sums the minutes for unfinished tasks.

The plan is stored in browser localStorage when available. Local file storage behavior varies by browser. Switching to a hosted URL starts a separate plan. Clearing site data removes saved tasks. There is no login or device sync.

Built as an AI-assisted learning project.
