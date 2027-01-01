const supabaseUrl = "https://mdeicelmoydtkyktzxhe.supabase.co";

const supabaseKey = "sb_publishable_PyTRG9Z2pcdLoY3DODXl0Q_yESPipxx";

const find = id => document.getElementById(id);
const storageKey = "prepboard-v1";
let tasks = [];

// Restore the last saved plan when the page opens.
try {
  tasks = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (!Array.isArray(tasks)) tasks = [];
} catch {
  find("status").textContent = "Could not load your previous plan.";
}

function saveAndShow() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  } catch {
    find("status").textContent = "Storage unavailable. Changes may disappear after refresh.";
  }
  render();
}

let area = "Study plan";
let filter = "All tasks";
let selected = null;
let quick = "";
const areas = [area, ...Array.from(find("category").options, option => option.value)];
const colors = ["#796be8","#f1a03e","#459fb4","#c66da5","#3aa77f","#598beb"];
const colorFor = category => colors[areas.indexOf(category)-1] || "#908ca8";
find("date").textContent = new Date().toLocaleDateString("en-GB", {weekday:"long",day:"numeric",month:"long"});
for (const button of find("tabs").children) {
  button.onclick = () => { filter = button.textContent; quick = ""; render(); };
}
// Use local calendar dates so the day changes at local midnight.
function dayKey() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2,"0")).join("-");
}
let today = dayKey();
function dueLabel(value) {
  if (value === today) return "Due today";
  const date = new Date(value + "T12:00:00");
  return (value < today ? "Overdue · " : "Due ") + date.toLocaleDateString("en-GB", {day:"numeric", month:"short", year:"numeric"});
}
let removed = null;
let hideMessage;
function feedback(text, undoItem = null) {
  clearTimeout(hideMessage);
  removed = undoItem;
  find("message").textContent = text;
  find("undo").hidden = !removed;
  find("feedback").hidden = false;
  hideMessage = setTimeout(() => { find("feedback").hidden = true; removed = null; }, 8000);
}
find("undo").onclick = () => {
  if (!removed) return;
  tasks.splice(removed.index, 0, removed.task);
  feedback("Task restored");
  saveAndShow();
};
find("search").oninput = () => {
  area = areas[0];
  filter = "All tasks";
  quick = "";
  render();
};
find("sort").onchange = render;
function render() {
  find("heading").textContent = area;
  find("areas").replaceChildren();
  for (const name of areas) {
    const button = document.createElement("button");
    const count = document.createElement("span");
    count.textContent = tasks.filter(task => name === areas[0] || task.category === name).length;
    button.append(name, count);
    button.className = "dot";
    button.style.setProperty("--dot", colorFor(name));
    button.setAttribute("aria-pressed", String(name === area));
    button.onclick = () => { area = name; filter = "All tasks"; quick = ""; render(); };
    find("areas").append(button);
  }
  for (const button of find("tabs").children) {
    button.setAttribute("aria-pressed", String(button.textContent === filter));
  }
  const plan = tasks.filter(task => area === areas[0] || task.category === area);
  if (selected && (!tasks.includes(selected) || selected.done)) {
    selected = null;
    resetTimer();
  }
  find("current").textContent = sessionLength === 300 ? "Take a breather" : selected ? selected.title : "Open focus session";
  // Status filters hide rows without changing the selected area totals.
  const done = plan.filter(task => task.done).length;
  const percent = plan.length ? Math.round(done / plan.length * 100) : 0;
  const remaining = plan.reduce((sum, task) => sum + (task.done ? 0 : task.minutes), 0);
  find("headline").textContent = done + " of " + plan.length + " complete";
  find("minutes").textContent = remaining + " minutes left";
  find("percent").textContent = percent + "%";
  find("ring").style.setProperty("--progress", percent + "%");

  updateDashboard(plan);
  const list = find("list");
  list.replaceChildren();

  const query = find("search").value.trim().toLowerCase();
  // Sort a copy. Keep original indexes for remove and undo.
  const rows = tasks.map((task, index) => ({task, index}));
  if (find("sort").value === "priority") rows.sort((a,b) => Number(!!b.task.important) - Number(!!a.task.important));
  if (find("sort").value === "due") rows.sort((a,b) => (a.task.due || "99999").localeCompare(b.task.due || "99999"));
  rows.forEach(({task, index}) => {
    if (!containsTerm(task, query)) return;
    if (quick && !matchesQuick(task, quick)) return;
    if (area !== areas[0] && task.category !== area) return;
    if (filter === "Pending" && task.done) return;
    if (filter === "Completed" && !task.done) return;

    const row = document.createElement("li");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.id = "task-" + index;
    check.checked = task.done;
    check.onchange = () => {
      task.done = check.checked;
      saveAndShow();
      if (task.done && plan.every(item => item.done)) {
        feedback(area === areas[0] ? "★ Plan complete! Enjoy a break." : "★ " + area + " complete!");
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          find("percent").animate([{transform:"scale(1)"},{transform:"scale(1.3)"},{transform:"scale(1)"}], 520);
        }
      }
      (find(check.id) || find("tabs").querySelector("[aria-pressed=true]")).focus({preventScroll:true});
    };
    const title = document.createElement("label");
    title.htmlFor = check.id;
    title.textContent = task.title;
    const details = document.createElement("span");
    details.textContent = task.category + " · " + task.minutes + " min";
    details.className = "dot";
    details.style.setProperty("--dot", colorFor(task.category));
    if (task.important || (task.due && !task.done)) {
      const badge = document.createElement("em");
      badge.textContent = [task.important && "★ High", !task.done && task.due && dueLabel(task.due)].filter(Boolean).join(" · ");
      if (!task.done && task.due && task.due < today) badge.className = "late";
      details.append(badge);
    }
    if (task.note) {
      const note = document.createElement("div");
      note.className = "taskNote";
      note.textContent = task.note;
      details.append(note);
    }
    const play = document.createElement("button");
    play.className = "play";
    play.textContent = "▷";
    play.hidden = task.done;
    play.title = "Focus on " + task.title;
    play.setAttribute("aria-label", play.title);
    play.onclick = () => startTask(task);
    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", "Edit " + task.title);
    edit.onclick = () => {
      editing = task;
      find("note").value = task.note || "";
      find("due").value = task.due || "";
      find("important").checked = !!task.important;
      find("task").value = task.title;
      find("category").value = task.category;
      find("duration").value = task.minutes;
      find("formTitle").textContent = "Edit task";
      find("submitTask").textContent = "Save changes";
      find("editor").showModal();
      find("task").focus();
    };
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + task.title);
    remove.onclick = () => {
      if (editing === task) resetForm();
      tasks.splice(index, 1);
      feedback("Task removed", {task, index});
      saveAndShow();
    };
    row.append(check, title, details, play, edit, remove);
    list.append(row);
  });
  find("empty").textContent = list.children.length ? "" : tasks.length ? "No tasks match this filter." : "What will you practise first?";
  if (!list.children.length && (query || quick)) find("empty").textContent = "No matching tasks";
  showCategories();
  find("emptyBox").hidden = list.children.length > 0;
  find("emptyBox").hidden = !!list.children.length || (!tasks.length && !query && !quick);
}

find("form").onsubmit = event => {
  event.preventDefault(); // Keep the page open when the form is submitted.
  const title = find("task").value.trim();
  if (!title) {
    find("task").value = "";
    find("task").reportValidity();
    return;
  }
  const fields = {title, category: find("category").value, minutes: Number(find("duration").value),
    note: find("note").value.trim(), due: find("due").value, important: find("important").checked};
  // Keep the original completion status when editing.
  if (editing) Object.assign(editing, fields);
  else tasks.push({...fields, done: false});
  resetForm();
  quick = "";
  find("search").value = "";
  area = areas[0];
  filter = "All tasks";
  saveAndShow();
  find("newTask").focus();
};

function loadSample() {
  quick = "";
  find("search").value = "";
  tasks = [
    {title:"Solve two array problems", category:"DSA", minutes:30, done:true},
    {title:"Test my planner on mobile", category:"Projects", minutes:20, done:false},
    {title:"Revise SQL joins", category:"Core CS", minutes:25, done:false, important:true, due:dayKey()}
  ];
  area = areas[0];
  filter = "All tasks";
  saveAndShow();
};
let editing = null;
function resetForm() {
  editing = null;
  find("form").reset();
  find("formTitle").textContent = "Add to your plan";
  find("submitTask").textContent = "+ Add task";
  find("editor").close();
}
find("cancel").onclick = resetForm;
find("newTask").onclick = () => {
  resetForm();
  if (area !== areas[0]) find("category").value = area;
  find("editor").showModal();
  find("task").focus();
};

function showCategories() {
  const stats = find("stats");
  stats.replaceChildren();
  if (!tasks.length) stats.textContent = "Choose a practice set to start tracking your progress.";
  for (const category of new Set(tasks.map(task => task.category))) {
    const group = tasks.filter(task => task.category === category);
    const completed = group.filter(task => task.done).length;
    const label = document.createElement("div");
    label.className = "metric";
    const score = document.createElement("strong");
    score.textContent = completed + " / " + group.length;
    label.append(category, score);
    const bar = document.createElement("div");
    bar.className = "track";
    bar.style.setProperty("--dot", colorFor(category));
    bar.style.setProperty("--progress", completed / group.length * 100 + "%");
    bar.setAttribute("aria-label", category);


    stats.append(label, bar);
  }
}

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  find("theme").textContent = dark ? "Light mode" : "Dark mode";
}
try { applyTheme(localStorage.getItem("prepboard-theme") === "dark"); }
catch { applyTheme(false); }
find("theme").onclick = () => {
  const dark = !document.documentElement.classList.contains("dark");
  applyTheme(dark);
  try { localStorage.setItem("prepboard-theme", dark ? "dark" : "light"); }
  catch { find("status").textContent = "Theme applies to this visit only."; }
};

// Use a finish time so slow background tabs do not stretch the session.
let sessionLength = 25 * 60;
let seconds = sessionLength;
let deadline = 0;
function showTime() {
  find("clock").parentElement.style.setProperty("--left", seconds / sessionLength * 100 + "%");
  const pad = number => String(number).padStart(2, "0");
  find("clock").textContent = pad(Math.floor(seconds / 60)) + ":" + pad(seconds % 60);
  find("start").textContent = deadline ? "Pause" : seconds === sessionLength ? "Start" : "Resume";
}
let dailyCount = 0;
function showDaily() {
  showGoal();
  find("daily").textContent = dailyCount + (dailyCount === 1 ? " focus session today" : " focus sessions today");
}
function loadDaily() {
  dailyCount = 0;
  try {
    const record = JSON.parse(localStorage.getItem("prepboard-focus"));
    if (record?.day === today && Number.isInteger(record.count)) dailyCount = record.count;
  } catch { /* Count in memory if storage is unavailable. */ }
  showDaily();
}
setupDashboard();
loadDaily();
function tick() {
  if (today !== dayKey()) {
    today = dayKey();
    find("date").textContent = new Date().toLocaleDateString("en-GB", {weekday:"long",day:"numeric",month:"long"});
    loadDaily();
    render();
  }
  if (!deadline) return;
  seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  if (seconds === 0) {
    if (sessionLength === 1500) {
      dailyCount++;
      showDaily();
      try { localStorage.setItem("prepboard-focus", JSON.stringify({day:today, count:dailyCount})); }
      catch { find("status").textContent = "Focus count applies to this visit only."; }
    }
    deadline = 0;
    seconds = sessionLength;
    find("notice").textContent = sessionLength === 1500 ? "Focus complete! Take a break." : "Break complete! Ready to focus?";
  }
  showTime();
}
function resetTimer() {
  deadline = 0;
  seconds = sessionLength;
  find("notice").textContent = "";
  showTime();
}
function switchMode(focus) {
  const length = focus ? 1500 : 300;
  if (length === sessionLength) return;
  sessionLength = length;
  find("current").textContent = focus ? selected?.title || "Open focus session" : "Take a breather";
  find("focusMode").setAttribute("aria-pressed", String(focus));
  find("breakMode").setAttribute("aria-pressed", String(!focus));
  resetTimer();
}
find("focusMode").onclick = () => switchMode(true);
find("breakMode").onclick = () => switchMode(false);
find("reset").onclick = resetTimer;
find("start").onclick = () => {
  if (deadline) {
    tick();
    deadline = 0;
  } else {
    find("notice").textContent = "";
    deadline = Date.now() + seconds * 1000;
  }
  showTime();
};
setInterval(tick, 250);
render();
function startTask(task) {
  if (selected !== task) resetTimer();
  selected = task;
  switchMode(true);
  if (!deadline) find("start").click();
  find("current").textContent = task.title;
  find("timer").scrollIntoView({block:"nearest"});
}

function containsTerm(task, term) {
  return [task.title, task.category, task.note].join(" ").toLowerCase().includes(term);
}

function matchesQuick(task, key) {
  if (key === "starOnly") return !!task.important;
  if (!task.due || task.done) return false;
  return key === "todayOnly" ? task.due === today : task.due < today;
}

function clearView() {
  quick = "";
  area = areas[0];
  filter = "All tasks";
  find("search").value = "";
}

function updateDashboard(plan) {
  const labels = {todayOnly:"Due today", lateOnly:"Overdue", starOnly:"★ Priority"};
  for (const [key,label] of Object.entries(labels)) {
    const button = find(key);
    button.textContent = label + "  " + plan.filter(task => matchesQuick(task,key)).length;
    button.setAttribute("aria-pressed", String(quick === key));
    button.onclick = () => {
      quick = quick === key ? "" : key;
      filter = "All tasks";
      render();
    };
  }
  const searching = !!find("search").value.trim();
  find("clearFilters").hidden = !(quick || searching || filter !== "All tasks" || area !== areas[0]);
  find("packs").hidden = searching || !!quick || filter !== "All tasks";
  const open = !tasks.length || find("expandSets").dataset.open === "yes";
  find("expandSets").hidden = !tasks.length;
  find("expandSets").textContent = open ? "Hide sets" : "Show sets";
  find("expandSets").setAttribute("aria-expanded", String(open));
  find("setList").hidden = !open;
  // Suggest the nearest deadline, breaking ties with priority. Never change stored order.
  const term = find("search").value.trim().toLowerCase();
  const next = plan.filter(t => !t.done && (!quick || matchesQuick(t,quick)) && containsTerm(t, term)).sort((a,b) =>
    (a.due || "99999").localeCompare(b.due || "99999") || Number(!!b.important)-Number(!!a.important))[0];
  find("heroTag").textContent = next ? "NEXT UP  /  " + next.category : plan.length ? "ALL DONE" : "PLACEMENT PREP";
  find("nextTitle").textContent = next ? next.title : plan.length ? "Plan complete!" : "Ready for a study sprint?";
  find("nextInfo").textContent = next ? next.minutes + " min planned" + (next.due ? "  ·  " + dueLabel(next.due) : "") :
    plan.length ? "Take five before your next challenge." : "Build your own plan or try a ready-made set.";
  const action = find("nextAction");
  action.textContent = next ? "▷  Focus now" : plan.length ? "Start a break" : "Try a sample plan →";
  action.onclick = () => {
    if (next) startTask(next);
    else if (plan.length) {
      switchMode(false);
      if (!deadline) find("start").click();
      find("timer").scrollIntoView({block:"nearest"});
    } else if (!tasks.length) loadSample();
    else find("newTask").click();
  };
  if (!plan.length && tasks.length) action.textContent = "+ Add a task";
  if ((searching || quick) && !next) {
    find("heroTag").textContent = "FILTERED VIEW";
    find("nextTitle").textContent = "No pending matches";
    find("nextInfo").textContent = "Try a different search or return to your full plan.";
    action.textContent = "Show all tasks";
    action.onclick = () => { clearView(); render(); };
  }
}

function showGoal() {
  const target = Number(find("goal").value);
  find("goalDots").replaceChildren();
  for (let index=0; index<target; index++) {
    const segment = document.createElement("span");
    if (index < dailyCount) segment.className = "filled";
    find("goalDots").append(segment);
  }
  find("goalDots").classList.toggle("reached",dailyCount >= target);
}

function setupDashboard() {
  const sets = [
    ["DSA warm-up","DSA",["Trace binary search","Solve a two-pointer problem","Write edge cases"]],
    ["Mock interview","Interview",["Practise your introduction","Explain a project decision","Rehearse a STAR answer"]],
    ["SQL revision","Core CS",["Compare INNER and LEFT JOIN","Write a GROUP BY query","Find duplicate rows"]],
    ["Aptitude drill","Aptitude",["Solve three ratio questions","Practise percentages","Review mistakes"]],
    ["Speak clearly","Comm skills",["Record a short introduction","Summarise a technical article","Review filler words"]],
    ["Project polish","Projects",["Test the mobile layout","Check an empty state","Update the README"]]
  ];
  sets.forEach(([name,category,titles],i) => {
    const button = document.createElement("button");
    const icon = document.createElement("span");
    icon.textContent = ["</>","◎","▤","%","Aa","◇"][i];
    icon.style.setProperty("--tone",colorFor(category));
    const copy = document.createElement("span");
    const sub = document.createElement("small");
    sub.textContent = "3 tasks · 45 min";
    copy.append(name,sub);
    button.append(icon,copy,"＋");
    button.title = titles.join(" · ");
    button.onclick = () => {
      const items = titles.map((title,n) => ({title,category,minutes:[10,25,10][n],done:false}))
        .filter(item => !tasks.some(t => !t.done && t.title === item.title && t.category === category));
      tasks.push(...items);
      clearView();
      find("expandSets").dataset.open = "no";
      saveAndShow();
      feedback(items.length ? name + " added · " + items.length + " new" : "Already in your plan");
    };
    find("setList").append(button);
  });
  find("expandSets").onclick = () => {
    find("expandSets").dataset.open = find("setList").hidden ? "yes" : "no";
    render();
  };
  find("clearFilters").onclick = () => { clearView(); render(); };
  document.addEventListener("keydown", event => {
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !event.target.matches("input,textarea,select") && !find("editor").open) {
      event.preventDefault();
      find("search").focus();
    }
  });
  try {
    find("pad").value = localStorage.getItem("prepboard-pad") || "";
    const goal = localStorage.getItem("prepboard-goal");
    if (["1","2","3","4","6","8"].includes(goal)) find("goal").value = goal;
  } catch { find("padState").textContent = "This tab only"; }
  find("goal").onchange = () => {
    showGoal();
    try { localStorage.setItem("prepboard-goal",find("goal").value); }
    catch { feedback("Goal applies to this visit only"); }
  };
  find("pad").oninput = () => {
    try {
      localStorage.setItem("prepboard-pad",find("pad").value);
      find("padState").textContent = "✓ Saved locally";
    } catch { find("padState").textContent = "Not saved · copy your notes"; }
  };
  find("exportPlan").onclick = () => {
    const lines = tasks.map(t => (t.done ? "[x] " : "[ ] ") + t.title + " · " + t.category + " · " + t.minutes + " min" +
      (t.important ? " · High priority" : "") + (t.due ? " · Due " + t.due : "") + (t.note ? "\n    " + t.note : ""));
    const file = new Blob(["Prepboard · " + dayKey() + "\n\n" + lines.join("\n") + "\n\nQuick notes\n" + find("pad").value],{type:"text/plain;charset=utf-8"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "Prepboard-" + dayKey() + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),10000);
  };
}

// Keep sign-in independent of the planner.
const sdk = document.createElement("script");
sdk.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
sdk.onload = setupAuth;
sdk.onerror = () => { find("status").textContent = "Sign-in unavailable. Your local plan still works."; };
document.head.append(sdk);

function setupAuth() {
  const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);
  find("googleLogin").addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: "https://shahsaumya-dev.github.io/prepboard/"
      }
    });

    if (error) {
      console.error("Login failed:", error.message);
      alert("Login failed. Please try again.");
    }
  });
  // Update UI when authentication state changes
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session) {
      const user = session.user;

      find("googleLogin").hidden = true;
      find("userName").hidden = false;
      find("logout").hidden = false;

      find("userName").textContent =
        user.user_metadata.full_name || user.email;
    } else {
      find("googleLogin").hidden = false;
      find("userName").hidden = true;
      find("logout").hidden = true;
      find("userName").textContent = "";
    }
  });
  // Logout user
  find("logout").addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut({
      scope: "local"
    });

    if (error) {
      console.error("Logout error:", error.message);
      alert("Logout could not be fully completed.");
    }
  });
}
