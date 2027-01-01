# Prepboard • Project aur interview guide

Placement preparation ke liye ek browser-based study planner. Is guide ko pehli baar demo ke saath padho. Interview se pehle sections 1, 7 aur 8 revise karo.

## 1. Project ko kaise introduce karun?

**30-second pitch**

> I built Prepboard to help students decide what to practise next and how much work is left. It’s a responsive planner built with HTML, CSS and vanilla JavaScript. Students can prioritise tasks, filter by subject and start a focus timer directly from a task. The plan stays in browser storage, so students can use it without signing in. I also integrated optional Google sign-in with Supabase and deployed the site through GitHub Pages.

**Apne words mein**

Mujhe placement prep mein DSA, aptitude aur project revision ek saath manage karna tha. Ek list se pata chal jaata tha kya karna hai, lekin kitna time lagega aur kis subject mein kaam baaki hai, ye clear nahi hota tha. Isliye maine task ke saath subject aur estimated minutes rakhe. Ab ek hi screen se main important task choose kar sakta hoon, focus session start kar sakta hoon aur progress dekh sakta hoon.

**Sabse important distinction**  Login optional hai. Google user ki identity Supabase handle karta hai. Task list browser ke localStorage mein rehti hai. Same browser profile mein logout karne se tasks clear ya private nahi hote. Abhi cloud sync aur email reminders implemented nahi hain.

![Sample study plan with progress, priority and focus timer](preview.png)

## 2. Do minute ka live demo

Personal tasks ko demo ke liye delete mat karna. Empty board ke liye ek alag browser profile use karo. Private window mein data temporary ho sakta hai.

| Kya karna hai | Kya explain karna hai |
| --- | --- |
| Try a sample plan click karo | 3 tasks hain. Ek complete hai. 33% aur 45 minutes left dikhte hain. |
| Priority first choose karo, SQL search karo | High priority task upar aata hai. Search sirf matching rows dikhata hai. Summary wahi rehti hai. |
| Search clear karo, Projects ka 20-minute task tick karo | 2/3 complete hone par 67% aur sirf 25 minutes pending hain. |
| SQL edit karke kal se pehle ki date rakho | Pending task par Overdue dikhega. Date optional hai. Ye visual reminder hai. |
| SQL ke play button par click karo | Task title timer ke saath link hota hai. Pause, resume aur reset dikhao. |
| Task remove karke 8 seconds ke andar Undo karo | Original task details aur position restore hote hain. Sirf latest removal recover hota hai. |
| Last task complete karo | 100% par completion feedback dikhta hai. |
| Dark mode lagao aur refresh karo | Theme aur plan restore hote hain. Running timer reset hota hai. |
| Agar login demo karna hai | Live site par apna account use karo. Naam aur Logout dikhao. Logout ke baad bhi local plan rehta hai. |

### Dashboard ka practical demo

- Header mein Search hai. Slash (/) dabao aur SQL likho. Task title, subject aur task ke notes search hote hain. Typing shuru karne par pehle ke filters reset hote hain. Quick notes alag scratchpad hai.
- Practice sets mein kisi ek set par click karne se 10, 25 aur 10 minutes ke teen tasks add hote hain. Same title aur subject ka pending task repeat nahi hota. Existing tasks safe rehte hain.
- Due today aur Overdue pending work dikhate hain. Priority star marked tasks dikhata hai. Clear filters se full board wapas milta hai.
- Next up mein sabse paas ki due date pehle aati hai. Same date par priority ko preference milti hai. Focus now se 25-minute timer start hota hai. Goal ke segments sirf poori focus session ke baad bharte hain.
- Quick notes automatically prepboard-pad key mein save hote hain. Task-specific notes task object mein rehte hain. Daily goal ki key prepboard-goal hai. Download plan se Blob aur temporary object URL use karke saare tasks aur notes ki text file milti hai. Ye file readable copy hai, automatic import nahi hai.
- Interview mein example do. “I separated the saved task order from the filtered view, kept notes searchable, and used the next due date to suggest a focus session.”

## 3. Architecture ko whiteboard par kaise samjhaun?

~~~text
Student → HTML form → JavaScript task objects → tasks array
                                              ├─ save → localStorage
                                              └─ render → list, progress, stats
Page reload → read localStorage → restore array → render
Google button → Supabase Auth → Google → Supabase callback
              → Prepboard → session listener → header update
Git push → GitHub repository → Pages deployment → live site
~~~

| File | Isme kya hai | Code padhne ki starting point |
| --- | --- | --- |
| index.html | Header, subjects, task list, native dialog, timer | form, list, timer aur googleLogin IDs |
| style.css | Layout, dark mode, progress, responsive controls | :root, .dark, main, .dial aur media queries |
| script.js | Data, events, rendering, timer, optional sign-in | saveAndShow(), render(), tick(), setupAuth() |
| README.md | Quick start aur project scope | Try it |
| preview.png | Sample board ka screenshot | README preview |

**Stack kyun choose kiya?** Ek single-page planner mein limited screens aur straightforward state thi. Vanilla JS se events, DOM aur storage directly samajh aaye. Koi build tool required nahi hai. CSS Grid main layout aur task rows ke liye hai. Flexbox header aur controls align karta hai. Media queries narrow screens par columns stack kar deti hain.

## 4. Task ka complete lifecycle

**Task object ka example**

~~~js
{
  title: "Revise SQL joins",
  category: "Core CS",
  minutes: 25,
  done: false,
  due: "2027-01-08",
  note: "Practise LEFT JOIN",
  important: true
}
~~~

1. **Create.** Add New Task se native dialog khulta hai. Submit par preventDefault() page reload rokta hai. trim() blank title reject karta hai. HTML title ko 90 characters aur minutes ko 1–600 tak limit karta hai. Number() se minutes numeric bante hain. Naya task done=false ke saath array mein push hota hai.
2. **Save.** saveAndShow() mein JSON.stringify(tasks) array ko string banata hai. localStorage.setItem usse prepboard-v1 key mein rakhta hai. JSON.parse reload par array wapas deta hai. Storage write fail ho toh warning milti hai aur current tab mein changes phir bhi dikhte hain.
3. **Read.** render() current area ka plan banata hai. List clear karke createElement aur textContent se rows banti hain. User ka title plain text ke roop mein dikhta hai. showCategories() har subject ka completed/planned breakdown banata hai.
4. **Update.** Edit par selected object ka reference editing mein rehta hai. Object.assign sirf form fields change karta hai. Isliye completed task edit karne par done preserve hota hai. Checkbox alag se done update karta hai.
5. **Delete.** splice(index, 1) ek item hataata hai. Undo ke liye object aur original index temporary memory mein rehte hain. splice(index, 0, task) use wapas insert karta hai. Refresh ke baad Undo available nahi hai.

**Old tasks ka kya hua?** Wahi prepboard-v1 key use hoti hai. Purane tasks mein due aur important missing ho sakte hain. Editor unhe blank date aur unchecked priority maanta hai. Koi migration ya reset required nahi hai.

## 5. Important logic aur edge cases

### Filters, sort aur progress

Study plan sab subjects ko include karta hai. DSA, Aptitude, Comm skills, Interview, Projects aur Core CS apna subset dikhate hain. Status tabs aur case-insensitive title, subject aur task notes search rows narrow karte hain. Summary selected subject ke poore plan se banti hai.

~~~js
const done = plan.filter(task => task.done).length;
const percent = plan.length ? Math.round(done / plan.length * 100) : 0;
const remaining = plan.reduce((sum, t) => sum + (t.done ? 0 : t.minutes), 0);
~~~

Task count aur effort alag metrics hain. 30, 20 aur 25 minutes ke tasks mein pehla complete ho toh 1/3 = 33% progress aur 20 + 25 = 45 minutes pending. Ye estimated workload hai. Timer chalne se estimate khud kam nahi hota. Empty array ke liye guard division by zero rokta hai.

**Sort ka tricky case.** Original list A, B, C mein C high priority hai. Sorting ke baad screen par C pehla dikh raha hai. Agar Remove screen index 0 use kare toh A delete ho jaata. Isliye rows ki copy mein task ke saath original index rakha aur copy sort ki. As added se original order wapas aata hai.

**Dates.** Due date YYYY-MM-DD format mein hai. dayKey() local calendar date banata hai. Same format ki strings compare karke Due today aur Overdue decide hote hain. Undated tasks date sort mein last aate hain. Completed tasks par overdue warning hide hoti hai.

### Pomodoro timer

Focus 25 minutes, Break 5 minutes. Play ek pending task ko select karta hai. Pause remaining seconds rakhta hai. Mode change, reset ya selected task complete/remove karne par timer reset hota hai. Focus finish se task automatically complete nahi hota.

~~~js
deadline = Date.now() + seconds * 1000;
seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
~~~

Timer ka deadline millisecond timestamp hai. Task ka due alag calendar date hai. setInterval har 250 milliseconds par tick() call karne ki koshish karta hai. Background tab mein tick late ho toh next update current time ke hisaab se remaining time calculate karta hai. Countdown ko har tick par blindly decrement karne se drift hota.

Poora focus block finish hone par daily count badhta hai. Break aur manual reset count nahi hote. prepboard-focus local date aur count store karta hai. prepboard-theme theme rakhta hai. Reduced motion preference par completion animation skip hoti hai.

## 6. Google login aur database mein kya difference hai?

Google OAuth ka simple flow yaad rakho. User Sign in with Google choose karta hai. Supabase Google par bhejta hai. Google approval ke baad Supabase callback par return karta hai. Supabase session banakar browser ko Prepboard ke /prepboard/ path par bhejta hai. onAuthStateChange session ke hisaab se naam, login aur logout ki visibility update karta hai. signOut with local scope current browser session ke liye hai.

**Authentication** ka sawaal hai user kaun hai. **Authorization** ka sawaal hai is user ko kaunse records access karne chahiye. Supabase mein tasks table, authenticated role ki CRUD permissions aur auth.uid() = user_id wali RLS policies configure ki thi. Console se database access test kiya tha. Current UI ke Add, Edit aur Remove handlers browser storage use karte hain. RLS localStorage ko protect nahi karti.

**Failure handling.** Main planner render hone ke baad SDK load hoti hai. Agar CDN block ho, local task controls kaam karte hain. SDK available hone par setupAuth() client banata hai. Supabase client ab us function ke scope mein hai, isliye Console mein purana global variable test useful nahi hai.

**Project settings ka map**

- Google Cloud mein Web OAuth client ka JavaScript origin https://shahsaumya-dev.github.io hai. Origin mein path nahi hota.
- Google ka authorized redirect URI Supabase provider panel ka callback URL hai. Ye Google se Supabase wala step hai.
- Supabase Site URL, allowed redirect URL aur JavaScript redirectTo mein https://shahsaumya-dev.github.io/prepboard/ hai. Ye Supabase se app wala step hai.
- Browser mein publishable key use hui. Google Client Secret, service-role key, passwords aur session tokens ko GitHub aur interview screenshots se door rakho.

## 7. Interview mein common questions

**Why did you keep login optional?** Students can start a task immediately. I kept identity separate from the local planner because requiring an account for a quick study session added friction.

**Is it a full-stack task manager?** It is a frontend planner with a managed authentication integration. I configured a separate PostgreSQL schema and access policies while learning Supabase. The released task workflow is local.

**Why localStorage instead of an array alone?** An array lives in the current JavaScript runtime. Refresh starts a new runtime. I serialise the plan to browser storage and restore it on the next load. Device sync is a trade-off.

**Can another user see my tasks?** Yes, if they use the same browser profile on this origin. A shared computer needs separate profiles or an account-scoped database implementation. I would avoid storing sensitive notes here.

**Why does search leave the percentage unchanged?** I calculate progress before applying display filters. Otherwise choosing Completed would misleadingly show 100% every time.

**How did you handle a blank form or missing data?** I used native constraints, trimmed the title and handled storage exceptions. Older tasks have safe defaults for optional fields. A future improvement would be validating every restored object.

**What is the complexity?** For a fixed six categories, filtering and summaries scan the tasks in roughly O(n). Sorted views typically cost O(n log n). Rebuilding visible rows is simple for small lists. For larger datasets I would use stable IDs, incremental updates and pagination.

**What was a difficult bug?** I saw an undefined client on a GitHub Pages 404 tab. I checked the full pathname because the root and app share the same origin. I configured the exact return path and verified the user and signed-in header on the app. I did not establish why the extra tab opened.

**How did you test it?** I used a sample plan with known totals, checked add/edit/remove and undo after sorting, verified refresh persistence, tried mobile widths and tested the planner with the authentication library blocked. The local UI test simulated auth events. A real Google round trip needs a live smoke test after deployment.

**How would you add private sync later?** I would assign stable task IDs, fetch the signed-in user's tasks, enforce ownership in database policies and explicitly ask before importing a local plan. I would clear the account-specific view on logout and handle failed writes before claiming sync.

**How did you use AI?** I used AI for implementation suggestions, debugging and tests. I worked through the code, set up authentication, tried the flows and managed commits and deployment. Apne actual contribution ke hisaab se hi ye answer use karna.

## 8. Practical revision aur release

**Agar interviewer code kholne bole** toh pehle form submit handler dikhao. Phir saveAndShow → render → showCategories follow karo. Uske baad timer ka tick aur auth ka setupAuth dikhao. Har function ke liye input, state change aur UI result explain karo.

**Five-minute practice.** Ek 40-minute task aur ek 20-minute task add karo. Sirf 20-minute task complete karo. Answer 50% aur 40 minutes hona chahiye. Priority change karke sort karo, ek task remove karke Undo karo aur refresh ke baad verify karo. Ye exercise bina guide dekhe explain kar pao toh core logic clear hai.

**Publish checklist** Original placement-planner repository mein git status aur git diff dekho. Sirf expected project files stage karo. Commit aur push ke baad GitHub Actions mein usi commit ka successful Pages run check karo. Live site par refresh karke search, priority, login, refresh aur logout test karo. Test real personal tasks ko overwrite kiye bina karo.

**Resume line**

Built and deployed a responsive placement planner using vanilla JavaScript, localStorage and optional Supabase Google OAuth, with priority sorting, deadline indicators, subject-level progress and a task-linked focus timer.

**What I would improve next** Export/import backup, better handling of simultaneous edits across tabs, and account-specific sync only if actual users need it. Real usage numbers ya performance claims bina measurement ke mat dena.
