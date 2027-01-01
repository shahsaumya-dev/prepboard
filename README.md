# Prepboard

[Open Prepboard](https://shahsaumya-dev.github.io/prepboard/)

Prepboard is a placement study planner for students balancing coding practice, interview preparation and project work. Choose a task, start a focus session and see how much study time remains. No account is required.

![Prepboard dashboard with a sample study plan, priority filters and focus timer](preview.png)

## Try a study session

1. On an empty board, choose **Try a sample plan** or pick a 45-minute practice set.
2. Press **/** to search for a topic. Use **Due today**, **Overdue** or **Priority** to narrow the list.
3. Select **Focus now** to start the suggested task, or use the play button next to another task. **Adjust timer** changes the default 25-minute focus and 5-minute break.
4. Check off the task when you finish. Open a progress card to see your weekly activity and study streak.

## Features

- **Personal planning** — Create categories, rank priorities, add notes and break tasks into subtasks.
- **Recurring practice** — Schedule daily, weekly or monthly tasks. Completing a recurring task creates its next occurrence.
- **Progress tracking** — Review subject totals, focus sessions, a 12-week activity map and achievements.
- **Workspace** — Choose from four themes, keep quick notes and download your full plan as a text file.

## Storage and privacy

Tasks, notes, settings and activity stay in this browser profile. Anyone using the same profile on this site can see them, even after logout. Optional Google sign-in does not sync or separate plans. Use **Download plan** before clearing site data to keep a readable copy.

## Run locally

Clone the repository and open `index.html` in a browser, or serve the folder with a local static server. The planner uses HTML, CSS and vanilla JavaScript with no build step. A local copy has separate browser storage from the live site.

The hosted version uses GitHub Pages and Supabase Auth. For a separate deployment, configure your own Supabase project URL, publishable key and OAuth redirect in `script.js`, then allow your deployment URL in Supabase. The planner works without sign-in.
