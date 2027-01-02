# Prepboard

**[Open Prepboard and try a study plan →](https://shahsaumya-dev.github.io/prepboard/)**

Prepboard helps students plan placement prep around classes, tests and interviews. Try it as a guest or sign in with Google to use the same task list on your laptop and phone.

## Start studying

1. Choose **Add New Task**, **Try a sample plan** or a 45-minute practice set. The TCS, Infosys and Amazon sets are independent exercises, not official assessments.
2. Set your **Test date** to see the countdown. Press **/** to search, or filter by **Due today**, **Overdue** or **Priority**.
3. Select **Start timer** or the play button beside a task. On mobile, **Timer ↓** takes you straight to the timer. The countdown survives a refresh in the same tab.
4. Check off finished tasks. Select the **streak** below the study plan progress bar to explore your weekly activity, 12-week activity map and achievements.

## Find your tools

- **Workspace** lists your subjects. Write formulas or questions in **Quick notes** just below the list.
- **Task details** let you add notes, subtasks, priorities and deadlines. Daily, weekly and monthly repeats create the next task when you finish the current one.
- **Prepboard logo** switches between dark mode and your last light theme.
- **Menu** lets you choose a theme, manage categories and priorities, download your plan or save a backup.

## Storage and privacy

Use the hosted site on both devices and sign in with the same Google account. Wait for **Tasks synced** before switching devices. Signed-in plans use Supabase with owner-only row policies. Tasks (including notes and subtasks), category and priority lists and the test date sync. A visible tab checks for updates every 15 seconds and on focus. Concurrent edits to an older version are blocked. Use **Review changes** to save a backup before loading the newer plan.

Guest tasks stay in the current browser. To copy them after signing in, choose **Menu → Copy guest tasks to my account**. For a separate local file, choose **Save task backup** there and **Import task backup** on the signed-in site. Copies do not remove the originals. Backups contain task notes, so keep them private.

Quick notes, activity, timers and preferences stay on the device. Use a separate browser profile on shared computers and sign out when done. Use **Download plan** before clearing site data to keep a readable copy.

## Run locally

Clone the repository and open `index.html` in a browser, or serve the folder with a local static server. The planner uses HTML, CSS and vanilla JavaScript with no build step. Google sign-in is only enabled on the hosted Prepboard URL. A local copy has separate browser storage from the live site.
