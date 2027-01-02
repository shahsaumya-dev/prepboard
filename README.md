# Prepboard

[Open Prepboard](https://shahsaumya-dev.github.io/prepboard/)

Prepboard is a placement study planner for students balancing coding practice, interview preparation and project work. Choose a task, start a focus session and see how much study time remains. No account is required.

![Prepboard dashboard with a sample study plan, priority filters and focus timer](preview.png)

Click the **Prepboard** logo to toggle dark mode. Click again to return to your last light theme. Choose a theme at the top of **Menu**.

## Try a study session

1. On an empty board, choose **Try a sample plan** or pick a 45-minute practice set.
2. Press **/** to search for a topic. Use **Due today**, **Overdue** or **Priority** to narrow the list.
3. Select **Focus now** to start the suggested task, or use the play button next to another task. **Adjust timer** changes the default 25-minute focus and 5-minute break.
4. Check off the task when you finish. Select the streak and due-today summary to see your weekly activity and study streak.

Choose a test date to see the number of days left. The timer keeps counting down across reloads in the same tab. On a phone, use **Timer ↓** to jump to the timer.

## Features

- **Company practice** — Try independent 45-minute sets for TCS, Infosys and Amazon. These are original exercises, not official assessments.

- **Personal planning** — Create categories, rank priorities, add notes and break tasks into subtasks.
- **Recurring practice** — Schedule daily, weekly or monthly tasks. Completing a recurring task creates its next occurrence.
- **Progress tracking** — Review subject totals, focus sessions, a 12-week activity map and achievements.
- **Workspace** — Choose from four themes, keep quick notes and download your full plan as a text file.

## Storage and privacy

Use the hosted site on both devices and sign in with the same Google account. Wait for **Tasks synced** before switching devices. Signed-in plans use Supabase with owner-only row policies. Tasks (including notes and subtasks), category and priority lists and the test date sync. A visible tab checks for updates every 15 seconds and on focus. Concurrent edits to an older version are blocked. Use **Review changes** to save a backup before loading the newer plan.

Guest tasks stay in the current browser. To copy them after signing in, choose **Menu → Copy guest tasks to my account**. For a separate local file, choose **Save task backup** there and **Import task backup** on the signed-in site. Copies do not remove the originals. Backups contain task notes, so keep them private.

Quick notes, activity, timers and preferences stay on the device. Use a separate browser profile on shared computers and sign out when done. Use **Download plan** before clearing site data to keep a readable copy.

## Run locally

Clone the repository and open `index.html` in a browser, or serve the folder with a local static server. The planner uses HTML, CSS and vanilla JavaScript with no build step. Google sign-in is only enabled on the hosted Prepboard URL. A local copy has separate browser storage from the live site.
