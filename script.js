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

function render() {
  // Progress always includes the full plan, even when the list is filtered.
  const done = tasks.filter(task => task.done).length;
  const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  const remaining = tasks.reduce((sum, task) => sum + (task.done ? 0 : task.minutes), 0);
  find("headline").textContent = tasks.length ? done + " of " + tasks.length + " tasks complete" : "Plan your next session";
  find("minutes").textContent = remaining + " minutes left";
  find("percent").textContent = percent + "%";
  find("ring").style.setProperty("--progress", percent + "%");

  const list = find("list");
  list.replaceChildren();
  const filter = find("filter").value;
  tasks.forEach((task, index) => {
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
    };
    const title = document.createElement("label");
    title.htmlFor = check.id;
    title.textContent = task.title;
    const details = document.createElement("span");
    details.textContent = task.category + " · " + task.minutes + " min";
    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", "Edit " + task.title);
    edit.onclick = () => {
      editing = task;
      find("task").value = task.title;
      find("category").value = task.category;
      find("duration").value = task.minutes;
      find("formTitle").textContent = "Edit task";
      find("submitTask").textContent = "Save changes";
      find("cancel").hidden = false;
      find("task").focus();
    };
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + task.title);
    remove.onclick = () => {
      if (editing === task) resetForm();
      tasks.splice(index, 1);
      saveAndShow();
    };
    row.append(check, title, details, edit, remove);
    list.append(row);
  });
  find("empty").textContent = list.children.length ? "" : tasks.length ? "No tasks match this filter." : "Add your first task or try a sample plan.";
  showCategories();
  find("emptyBox").hidden = list.children.length > 0;
  find("sample").hidden = tasks.length > 0;
}

find("form").onsubmit = event => {
  event.preventDefault(); // Keep the page open when the form is submitted.
  const title = find("task").value.trim();
  if (!title) {
    find("task").value = "";
    find("task").reportValidity();
    return;
  }
  const fields = {title, category: find("category").value, minutes: Number(find("duration").value)};
  // Keep the original completion status when editing.
  if (editing) Object.assign(editing, fields);
  else tasks.push({...fields, done: false});
  resetForm();
  find("task").value = "";
  find("filter").value = "All tasks";
  saveAndShow();
  find("task").focus();
};

find("sample").onclick = () => {
  tasks = [
    {title:"Solve two array problems", category:"DSA", minutes:30, done:true},
    {title:"Test my planner on mobile", category:"Projects", minutes:20, done:false},
    {title:"Revise SQL joins", category:"Core CS", minutes:25, done:false}
  ];
  find("filter").value = "All tasks";
  saveAndShow();
};
let editing = null;
function resetForm() {
  editing = null;
  find("form").reset();
  find("formTitle").textContent = "Add to your plan";
  find("submitTask").textContent = "+ Add task";
  find("cancel").hidden = true;
}
find("cancel").onclick = resetForm;
find("filter").onchange = render;

function showCategories() {
  const stats = find("stats");
  stats.replaceChildren();
  if (!tasks.length) stats.textContent = "Add tasks to see your breakdown.";
  for (const category of new Set(tasks.map(task => task.category))) {
    const group = tasks.filter(task => task.category === category);
    const completed = group.filter(task => task.done).length;
    const label = document.createElement("div");
    label.className = "metric";
    const score = document.createElement("strong");
    score.textContent = completed + " / " + group.length;
    label.append(category, score);
    const bar = document.createElement("progress");
    bar.setAttribute("aria-label", category);
    bar.max = group.length;
    bar.value = completed;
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
  const pad = number => String(number).padStart(2, "0");
  find("clock").textContent = pad(Math.floor(seconds / 60)) + ":" + pad(seconds % 60);
  find("start").textContent = deadline ? "Pause" : seconds === sessionLength ? "Start" : "Resume";
}
function tick() {
  if (!deadline) return;
  seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  if (seconds === 0) {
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
