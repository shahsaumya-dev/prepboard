const supabaseUrl = "https://mdeicelmoydtkyktzxhe.supabase.co";

const supabaseKey = "sb_publishable_PyTRG9Z2pcdLoY3DODXl0Q_yESPipxx";
const ui = id => document.getElementById(id);
const site = "https://shahsaumya-dev.github.io/prepboard/";
const hosted = location.origin + location.pathname === site || location.origin + location.pathname === site+"index.html";
const sessionKey = id => "prepboard-draft:"+id;
const statusText = message => {
  const state = ui("syncState");
  state.textContent = message;
  state.parentElement.classList.toggle("guestStatus", message === "Guest");
};
const account = ui("account");

function loadLibrary() {
  return new Promise((resolve,reject)=>{
    const tag = document.createElement("script");
    tag.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0";
    tag.crossOrigin = "anonymous";
    tag.integrity = "sha384-xPlYsSCG/gQjLwknZeAPdZpraBh7KIZ+GVbdBo3yzz8sCINvO7Kj215CUGYANena";
    const timeout = setTimeout(reject,9000);
    tag.onload = ()=>{clearTimeout(timeout); resolve();};
    tag.onerror = reject;
    document.head.append(tag);
  });
}

async function readPlan(client,id) {
  const {data,error} = await client.from("prepboard_plans").select("revision,plan")
    .eq("user_id",id).maybeSingle();
  if (error) throw error;
  return data || {revision:0,plan:{tasks:[]}};
}

ui("openGuide").onclick = () => {
  ui("guide").showModal();
  ui("guide").scrollTop = 0;
};

async function boot() {
  let client, user, initial;
  ui("menuButton").onclick = ()=>ui("menu").showModal();
  ui("closeMenu").onclick = ()=>ui("menu").close();
  ui("reload").onclick = ()=>location.reload();
  if (hosted) {
    try {
      await loadLibrary();
      client = window.supabase.createClient(supabaseUrl,supabaseKey,{
        auth:{flowType:"pkce",detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}
      });
      const {data,error} = await client.auth.getSession();
      if (error) throw error;
      user = data.session?.user;
      if (new URLSearchParams(location.search).has("error") || (!user && new URLSearchParams(location.search).has("code"))) {
        history.replaceState(null,"",site);
        statusText("Sign-in did not finish. Try again in this browser.");
      }
    } catch {
      statusText("Sync unavailable. Showing guest tasks only.");
      ui("reload").hidden = false;
      client = null;
    }
  }
  if (client) {
    if (user) statusText("Loading tasks…");
    client.auth.onAuthStateChange((event,session)=>{
      if ((session?.user.id || null) !== (user?.id || null)) {
        document.body.inert = true;
        document.body.style.visibility = "hidden";
        location.reload();
      }
    });
    if (user) {
      account.textContent = user.email || "Signed in";
      ui("logout").hidden = false;
      ui("logout").onclick = async ()=>{
        if (sessionStorage.getItem(sessionKey(user.id)) && !confirm("Changes are still pending in this tab. Sign out anyway?")) return;
        const {error} = await client.auth.signOut({scope:"local"});
        if (error) account.textContent="Could not sign out. Please retry.";
      };
      try {
        initial = await readPlan(client,user.id);
      } catch {
        statusText("Cannot open your cloud plan. Retry before editing.");
        ui("reload").hidden = false;
        return;
      }
    } else {
      ui("googleLogin").hidden = false;
      ui("googleLogin").onclick = async ()=>{
        try {
          const result = await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:site}});
          if (result.error) throw result.error;
        } catch { account.textContent = "Sign-in failed. Try again."; }
      };
    }
  }
  startPlanner(client,user,initial);
  ui("workspace").inert = false;
  ui("settings").hidden = false;
}

function startPlanner(client,user,initial) {
const prefix = user ? "prepboard:"+user.id+":" : "";
const timerKey = prefix+"prepboard-countdown";
let pending = null, revision = initial?.revision || 0;
if (user) {
  try { pending = JSON.parse(sessionStorage.getItem(sessionKey(user.id))); } catch {}
}
const source = pending?.plan || initial?.plan;
if (pending) revision = pending.revision;
const device = {
  getItem(key) { return localStorage.getItem(prefix+key); },
  setItem(key,value) { localStorage.setItem(prefix+key,value); }
};
let busy = false, conflict = false;
function syncedPlan() {
  return {tasks,lists:{categories,priorities,templates:templateMap},exam:find("examDate").value};
}
function cachePending() {
  try {
    if (pending) sessionStorage.setItem(sessionKey(user.id),JSON.stringify(pending));
    else sessionStorage.removeItem(sessionKey(user.id));
  } catch { statusText("Keep this tab open until saved."); }
}
function savePlan() {
  if (!user) {
    device.setItem(storageKey,JSON.stringify(tasks));
    return;
  }
  pending = {revision,plan:structuredClone(syncedPlan())};
  cachePending();
  if (!conflict) statusText("Saving…");
  sync();
}

function applyPlan(plan) {
  const activeId = selected?.id;
  tasks = plan.tasks;
  categories.splice(0,categories.length,...(plan.lists?.categories || defaults));
  priorities.splice(0,priorities.length,...(plan.lists?.priorities || ["High","Medium","Low"]));
  for (const name of defaults) templateMap[name] = plan.lists?.templates?.[name] || name;
  for (const task of tasks) {
    if (!categories.includes(task.category)) categories.push(task.category);
    if (task.priority && !priorities.includes(task.priority)) priorities.push(task.priority);
  }
  areas.splice(1,areas.length-1,...categories);
  if (!areas.includes(area)) area = areas[0];
  if (activeId) selected = tasks.find(t=>t.id===activeId) || selected;
  find("examDate").value = plan.exam || "";
  updateCountdown();
  setupLists();
  render();
}

async function sync() {
  if (!user || busy || conflict) return;
  busy = true;
  try {
    if (!pending) {
      const row = await readPlan(client,user.id);
      if (!pending && row.revision !== revision && !document.querySelector("dialog[open]") &&
          document.activeElement !== find("examDate") && !removed) {
        applyPlan(row.plan);
        revision = row.revision;
      }
    }
    while (pending) {
      const writing = pending;
      const values = {plan:writing.plan,revision:revision+1};
      const table = client.from("prepboard_plans");
      const query = revision ? table.update(values).eq("user_id",user.id).eq("revision",revision)
        : table.insert({...values,user_id:user.id});
      const {data,error} = await query.select("revision").maybeSingle();
      if (error && !["23505","PGRST116"].includes(error.code)) throw error;
      if (!data) {
        conflict = true;
        statusText("Another device edited this plan. Review changes.");
        find("resolve").hidden = false;
        return;
      }
      revision = data.revision;
      if (writing === pending) pending = null;
      else pending.revision = revision;
      cachePending();
    }
    statusText("Tasks synced");
  } catch { statusText(pending ? "Not synced yet. Retrying…" : "Sync paused. Retrying…"); }
  finally { busy = false; }
}

function connectPlan() {
  const guest = readGuest();
  find("account").textContent = user ? (user.email || "Signed in") :
    hosted ? "Guest · Tasks stay in this browser" : "Guest · Open the live site to sign in.";
  find("liveSite").hidden = hosted;
  find("backup").onclick = ()=>{
    const file = new Blob([JSON.stringify(syncedPlan())],{type:"application/json"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "Prepboard-tasks.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };
  if (!user) return;
  find("cloudTools").hidden = false;
  find("importGuest").hidden = !guest.length;
  find("importGuest").onclick = ()=>importTasks(guest);
  find("importFile").onchange = async event=>{
    try {
      const file = event.target.files[0];
      if (!file || file.size>2000000) throw Error();
      importTasks(JSON.parse(await file.text()).tasks);
    } catch { alert("Choose a Prepboard task backup under 2 MB."); }
    event.target.value="";
  };
  find("resolve").onclick = ()=>{
    if (!confirm("Download your unsynced plan and open the newer cloud version? You can import missing tasks from the backup.")) return;
    find("backup").click();
    pending = null;
    cachePending();
    location.reload();
  };
  window.addEventListener("beforeunload",event=>{
    if (pending) { event.preventDefault(); event.returnValue = ""; }
  });
  window.addEventListener("online",sync);
  window.addEventListener("focus",sync);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden) sync();});
  setInterval(()=>{if (!document.hidden) sync();},15000);
  if (pending) {
    statusText("Saving pending changes…");
    sync();
  }
  else statusText("Tasks synced");
}

function readGuest() {
  try { return JSON.parse(localStorage.getItem("prepboard-v1")) || []; } catch { return []; }
}
function importTasks(rows) {
  if (!Array.isArray(rows) || rows.some(t=>!t || typeof t.title!=="string" || !t.title.trim() ||
    typeof t.category!=="string" || !t.category.trim() || !Number.isInteger(t.minutes) ||
    t.minutes<1 || t.minutes>600 || typeof t.done!=="boolean" ||
    (t.steps!=null && (!Array.isArray(t.steps)||t.steps.some(step=>typeof step?.title!=="string"))) ||
    ["due","note","priority","repeat","reviewOn","practiceId"].some(key=>t[key]!=null && typeof t[key]!=="string"))) {
    alert("Invalid task backup."); return;
  }
  const signature = t=>JSON.stringify([t.title,t.category,t.minutes,t.due||"",t.note||"",t.priority||"",t.repeat||"",t.steps||[],t.done,t.reviewOn||"",t.practiceId||""]);
  const known = new Set(tasks.map(signature));
  const fresh = rows.filter(t=>!known.has(signature(t)));
  if (!fresh.length) return alert("No new tasks to import.");
  if (!confirm("Copy "+fresh.length+" tasks, including their notes, to "+account.textContent+"? The originals will stay on this device.")) return;
  for (const task of fresh) tasks.push({...task,id:crypto.randomUUID()});
  applyPlan(structuredClone(syncedPlan()));
  savePlan();
  find("menu").close();
  feedback("Tasks imported");
}



const find = id => document.getElementById(id);
const storageKey = "prepboard-v1";
let tasks = [];

// Restore the last saved plan when the page opens.
try {
  tasks = user ? source.tasks : JSON.parse(device.getItem(storageKey) || "[]");
  if (!Array.isArray(tasks)) tasks = [];
} catch {
  find("status").textContent = "Could not load your previous plan.";
}

function saveAndShow() {
  if (user) for (const task of tasks) task.id ||= crypto.randomUUID();
  try {
    savePlan();
  } catch {
    find("status").textContent = "Storage unavailable. Changes may disappear after refresh.";
  }
  render();
  if (selected) showTime();
}

let area = "Study plan";
let filter = "All tasks";
let selected = null;
let quick = "";
// Lists use readable names so existing browser plans stay compatible.
const listKey = "prepboard-lists";
const defaults = ["DSA","Aptitude","Comm skills","Interview","Projects","Core CS"];
let settings = {};
try { settings = user ? source.lists || {} : JSON.parse(device.getItem(listKey)) || {}; }
catch { find("status").textContent = "Using default categories and priorities."; }
const categories = Array.isArray(settings.categories) && settings.categories.length ? settings.categories : [...defaults];
const priorities = Array.isArray(settings.priorities) ? settings.priorities : ["High","Medium","Low"];
const templateMap = {...Object.fromEntries(defaults.map(name => [name,name])), ...settings.templates};
for (const task of tasks) {
  task.priority ??= task.important ? "High" : "";
  delete task.important;
  if (!categories.includes(task.category)) categories.push(task.category);
  if (task.priority && !priorities.includes(task.priority)) priorities.push(task.priority);
}
const areas = [area, ...categories];
function templateCategory(name) {
  return categories.includes(templateMap[name]) ? templateMap[name] : categories[0];
}
function rank(task) {
  const index = priorities.indexOf(task.priority);
  return index < 0 ? priorities.length : index;
}

function setupLists() {
  const manager = find("manager");
  const modal = find("changeLabel");
  let key = "category";
  let operation = "";
  let oldName = "";
  const isCategory = () => key === "category";
  const current = () => isCategory() ? categories : priorities;
  const count = name => tasks.filter(task => task[key] === name).length;
  const noun = () => isCategory() ? "category" : "priority";
  const option = name => new Option(name || "No priority",name);
  function populate() {
    for (const field of ["category","priority"]) {
      const select = find(field);
      const before = select.value;
      const names = field === "category" ? categories : ["",...priorities];
      select.replaceChildren(...names.map(option));
      if (names.includes(before)) select.value = before;
    }
  }
  function persist() {
    areas.splice(1,areas.length-1,...categories);
    populate();
    try {
      if (!user) device.setItem(listKey,JSON.stringify({categories,priorities,templates:templateMap}));
    } catch { find("status").textContent = "Your list settings could not be saved."; }
    saveAndShow();
    if (manager.open) draw();
  }
  function change(action,name = "") {
    operation = action;
    oldName = name;
    const deleting = action === "Remove";
    const remaining = current().filter(item => item !== name);
    const affected = count(name);
    const needsMove = deleting && (affected > 0 || removed?.task[key] === name);
    find("changeTitle").textContent = action + " " + noun();
    find("changeHint").textContent = deleting
      ? "Remove “" + name + "”? " + affected + " linked tasks. No tasks will be deleted."
      : action === "Rename" ? "This updates the name on all linked tasks."
      : "This " + noun() + " will be available for all your tasks.";
    find("nameField").hidden = deleting;
    find("labelName").disabled = deleting;
    find("labelName").value = name;
    find("labelName").placeholder = isCategory() ? "e.g. Web development" : "e.g. Urgent";
    find("moveField").hidden = !needsMove;
    const replacements = isCategory() ? remaining : ["",...remaining];
    find("replacement").replaceChildren(...replacements.map(option));
    if (needsMove && isCategory()) {
      find("replacement").prepend(new Option("Choose a category",""));
      find("replacement").value = "";
    }
    find("replacement").required = needsMove && isCategory();
    find("saveLabel").textContent = deleting ? (needsMove ? "Move & remove" : "Remove") : "Save " + noun();
    find("labelError").textContent = "";
    modal.showModal();
    if (!deleting) find("labelName").select();
  }
  function draw() {
    find("categoriesTab").setAttribute("aria-pressed",String(isCategory()));
    find("prioritiesTab").setAttribute("aria-pressed",String(!isCategory()));
    find("managerHelp").textContent = isCategory()
      ? "Rename or remove any category. Keep at least one for your tasks."
      : "Highest first. Use the arrows to change how Priority first sorts your tasks.";
    find("newLabel").textContent = "+ New " + noun();
    const list = find("labels");
    list.replaceChildren();
    current().forEach((name,index) => {
      const row = document.createElement("div");
      const title = document.createElement("span");
      title.textContent = (isCategory() ? "" : (index+1) + ". ") + name;
      const total = document.createElement("small");
      total.textContent = count(name) + (count(name) === 1 ? " task" : " tasks");
      title.append(total);
      row.append(title);
      function action(label,desc,disabled,fn) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.setAttribute("aria-label",desc + " " + name);
        button.disabled = disabled;
        button.onclick = fn;
        row.append(button);
      }
      if (!isCategory()) {
        for (const direction of [-1,1]) {
          const to = index + direction;
          action(direction < 0 ? "↑" : "↓",direction < 0 ? "Raise" : "Lower",to < 0 || to >= priorities.length,() => {
            priorities.splice(to,0,priorities.splice(index,1)[0]);
            persist();
          });
        }
      }
      action("Rename","Rename",false,() => change("Rename",name));
      action("Remove","Remove",isCategory() && categories.length === 1,() => change("Remove",name));
      list.append(row);
    });
  }
  find("labelForm").onsubmit = event => {
    event.preventDefault();
    const items = current();
    const deleting = operation === "Remove";
    const value = deleting ? find("replacement").value : find("labelName").value.trim().replace(/\s+/g," ");
    if (!deleting) {
      const reserved = isCategory() ? areas[0] : "No priority";
      const duplicate = [...items.filter(item => item !== oldName),reserved].some(item => item.toLowerCase() === value.toLowerCase());
      if (!value || duplicate) {
        find("labelError").textContent = value ? "That name is already in use." : "Enter a name.";
        find("labelName").focus();
        return;
      }
    }
    if (operation === "Add") items.push(value);
    else {
      const pos = items.indexOf(oldName);
      if (deleting) items.splice(pos,1);
      else items[pos] = value;
      for (const task of tasks) if (task[key] === oldName) task[key] = value;
      if (removed?.task[key] === oldName) removed.task[key] = value;
      if (isCategory()) {
        if (area === oldName) area = value;
        for (const original of defaults) if (templateMap[original] === oldName) templateMap[original] = value;
      }
    }
    modal.close();
    persist();
    if (find("editor").open) {
      find(key).value = value;
      find(key).focus();
    }
  };
  find("cancelLabel").onclick = () => modal.close();
  find("addCategory").onclick = () => { key = "category"; change("Add"); };
  find("addPriority").onclick = () => { key = "priority"; change("Add"); };
  find("manageLists").onclick = () => { find("menu").close(); key = "category"; draw(); manager.showModal(); };
  find("categoriesTab").onclick = () => { key = "category"; draw(); };
  find("prioritiesTab").onclick = () => { key = "priority"; draw(); };
  find("newLabel").onclick = () => change("Add");
  find("closeManager").onclick = () => manager.close();
  populate();
}
const colors = ["#796be8","#f1a03e","#459fb4","#c66da5","#3aa77f","#598beb"];
const colorFor = category => colors[(areas.indexOf(category)-1) % colors.length] || "#908ca8";
find("date").textContent = new Date().toLocaleDateString("en-GB", {weekday:"long",day:"numeric",month:"long"});
for (const button of find("tabs").children) {
  button.onclick = () => { filter = button.textContent; quick = ""; render(); };
}
// Use local calendar dates so the day changes at local midnight.
function dayKey(now = new Date()) {
  return [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2,"0")).join("-");
}
let today = dayKey();
// Activity is recorded only for real completions, never for sample data.
const historyDays = readSetting("prepboard-activity", {});
const unlocked = new Set(readSetting("prepboard-awards", []));
let toastTimer;
function readSetting(key, fallback) {
  try { return JSON.parse(device.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function remember(key, data) {
  try { device.setItem(key, JSON.stringify(data)); }
  catch { find("status").textContent = "Storage unavailable. Changes may disappear after refresh."; }
}
function shifted(key, days) {
  const date = new Date(key + "T12:00:00");
  date.setDate(date.getDate() + days);
  return dayKey(date);
}
function dateText(key, options = {day:"numeric",month:"short"}) {
  return new Date(key + "T12:00:00").toLocaleDateString("en-GB",options);
}
function countOn(key,metric) {
  const record = historyDays[key];
  return metric ? record?.[metric] || 0 : (record?.tasks || 0) + (record?.focus || 0);
}
function logActivity(key,metric,amount) {
  if (!key) return;
  const record = historyDays[key] ||= {tasks:0,focus:0};
  record[metric] = Math.max(0,record[metric]+amount);
  remember("prepboard-activity",historyDays);
  refreshInsights(true);
}
function celebrate(message) {
  clearTimeout(toastTimer);
  const toast = find("rewardToast");
  toast.hidden = false;
  toast.textContent = message;
  toastTimer = setTimeout(() => toast.hidden = true,3500);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i=0;i<34;i++) {
    const dot = document.createElement("i");
    dot.className = "confetti";
    dot.style.left = Math.random()*98 + "%";
    dot.style.background = ["#ffd065","#9f8aff","#56dbba","#ff8167"][i%4];
    document.body.append(dot);
    const effect = dot.animate([{transform:"translateY(-20px)"},{transform:"translateY(105vh) rotate(660deg)"}],
      {duration:1100+Math.random()*950,delay:Math.random()*250});
    effect.onfinish = () => dot.remove();
  }
}
function refreshInsights(announce=false) {
  const week = Array.from({length:7},(_,i)=>shifted(today,i-6));
  const days = Array.from({length:84},(_,i)=>shifted(today,i-83));
  let streak = 0;
  let cursor = countOn(today) ? today : shifted(today,-1);
  while (countOn(cursor)) { streak++; cursor=shifted(cursor,-1); }
  const total = Object.values(historyDays).reduce((n,d)=>n+d.tasks,0);
  const blocks = Object.values(historyDays).reduce((n,d)=>n+d.focus,0);
  const active = days.filter(day=>countOn(day)).length;
  const recent = week.reduce((n,day)=>n+countOn(day,"tasks"),0);
  const awards = [
    ["First step","Finish 1 task",total >= 1],
    ["Deep focus","Finish 1 focus block",blocks >= 1],
    ["Hat trick","Study 3 days in a row",streak >= 3],
    ["Perfect week","Study 7 days in a row",streak >= 7],
    ["Ten down","Finish 10 tasks",total >= 10],
    ["Half century","Finish 50 tasks",total >= 50]
  ];
  const newWins = awards.filter(([name,,won])=>won && !unlocked.has(name));
  if (newWins.length) {
    newWins.forEach(([name])=>unlocked.add(name));
    remember("prepboard-awards",[...unlocked]);
    if (announce) celebrate("★ Unlocked · " + newWins.map(([name])=>name).join(" + "));
  }
  find("streakNum").textContent = streak + "-day";
  find("studyWeek").replaceChildren(...week.map(day=>{
    const mark = document.createElement("span");
    const activeDay = countOn(day)>0;
    mark.textContent = dateText(day,{weekday:"short"});
    mark.title = dateText(day) + (activeDay ? " · Studied" : " · No activity");
    mark.classList.toggle("studied",activeDay);
    mark.classList.toggle("today",day===today);
    return mark;
  }));
  find("weekNum").textContent = recent + (recent===1 ? " task" : " tasks");
  find("activeNum").textContent = active + " / 84";
  find("awardNum").textContent = unlocked.size + " / " + awards.length;
  find("insightSummary").textContent = "Current streak · " + find("streakNum").textContent + "   /   " + total + " tasks finished   /   " + blocks + " focus blocks";
  const metric = find("chartMode").value;
  const maximum = Math.max(1,...week.map(d=>countOn(d,metric)));
  find("bars").replaceChildren();

  function inspect(day) {
    find("dayInfo").textContent = dateText(day,{weekday:"short",month:"short",day:"numeric",year:"numeric"}) + "  ·  Tasks: " + countOn(day,"tasks") + "  ·  Focus blocks: " + countOn(day,"focus");
  }
  week.forEach(day=>{
    const count = countOn(day,metric);
    const column = document.createElement("button");
    const bar = document.createElement("i");
    bar.style.height = Math.max(3,68*count/maximum) + "px";
    column.append(String(count),bar,dateText(day,{weekday:"short"}));
    column.onclick = () => inspect(day);
    find("bars").append(column);

  });
  find("period").textContent = dateText(days[0])+" – "+dateText(today);
  find("heat").replaceChildren();
  days.forEach(day=>{
    const cell = document.createElement("button");
    const n = countOn(day);
    cell.dataset.level = Math.min(3,n);
    cell.title = dateText(day) + " · " + n + " completions";
    cell.setAttribute("aria-label",cell.title);
    cell.onclick = cell.onfocus = cell.onmouseenter = () => inspect(day);
    find("heat").append(cell);
  });
  inspect(today);
  find("badges").replaceChildren();
  awards.forEach(([name,goal])=>{
    const item = document.createElement("div");
    const hint = document.createElement("small");
    hint.textContent = goal;
    const earned = unlocked.has(name);
    item.classList.toggle("earned",earned);
    item.append((earned ? "★ " : "☆ ")+name,hint);
    find("badges").append(item);
  });
}
find("progressLine").onclick = () => {
  refreshInsights();
  find("insights").showModal();
  find("insights").scrollTop = 0;
};
find("closeInsights").onclick = () => find("insights").close();
find("chartMode").onchange = () => refreshInsights();

// Schedule one next occurrence. Skip missed periods instead of backfilling.
function makeNext(task) {
  if (!task.repeat || task.nextCreated) return;
  const base = task.due || today;
  let due;
  const anchor = task.anchor || Number(base.slice(-2));
  if (task.repeat === "Monthly") {
    const start = new Date(base + "T12:00:00");
    const target = new Date((base > today ? base : today) + "T12:00:00");
    target.setDate(1);
    if (base >= today) target.setMonth(start.getMonth()+1);
    function setAnchor() {
      const last = new Date(target.getFullYear(),target.getMonth()+1,0).getDate();
      target.setDate(Math.min(anchor,last));
    }
    setAnchor();
    if (dayKey(target)<=today) {
      target.setDate(1);
      target.setMonth(target.getMonth()+1);
      setAnchor();
    }
    due=dayKey(target);
  } else {
    const step = task.repeat === "Weekly" ? 7 : 1;
    const daysLate = Math.floor((Date.parse(today)-Date.parse(base))/86400000);
    due=shifted(base,step*Math.max(1,Math.floor(daysLate/step)+1));
  }
  task.nextCreated = true;
  tasks.push({...task,id:undefined,done:false,due,anchor,nextCreated:false,finishedOn:null,
    steps:(task.steps || []).map(step=>({title:step.title,done:false}))});
  return due;
}
function checklist(task,details) {
  if (task.repeat) {
    const label = document.createElement("em");
    label.textContent = "↻ " + task.repeat;
    details.append(label);
  }
  if (!task.steps?.length) return;
  const box = document.createElement("details");
  const summary = document.createElement("summary");
  const update = () => summary.textContent = "Subtasks · " + task.steps.filter(step=>step.done).length + "/" + task.steps.length;
  update();
  box.append(summary);
  for (const step of task.steps) {
    const line = document.createElement("label");
    const input = document.createElement("input");
    input.type="checkbox";
    input.checked=!!step.done;
    input.onchange=()=>{
      step.done=input.checked;
      try { savePlan(); } catch { feedback("Could not save this subtask."); }
      update();
    };
    line.append(input,step.title);
    box.append(line);
  }
  details.append(box);
}
function readSteps() {
  const old = [...(editing?.steps || [])];
  return find("steps").value.split("\n").map(t=>t.trim()).filter(Boolean).map(title=>{
    const index=old.findIndex(item=>item.title===title);
    return index<0 ? {title,done:false} : old.splice(index,1)[0];
  });
}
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
  showRevisions();
  const dueToday = tasks.filter(t=>!t.done && t.due === today).length;
  find("dueCount").classList.toggle("due", dueToday > 0);
  find("dueCount").textContent = dueToday + (dueToday===1 ? " task" : " tasks") + " due today";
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
  find("current").textContent = !focusing ? "Take a breather" : selected ? selected.title : "No task selected";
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
  if (find("sort").value === "priority") rows.sort((a,b) => rank(a.task) - rank(b.task));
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
      const due = task.done && makeNext(task);
      if (task.done) {
        task.finishedOn = dayKey();
        logActivity(task.finishedOn,"tasks",1);
      } else {
        logActivity(task.finishedOn,"tasks",-1);
        task.finishedOn = null;
        delete task.reviewOn;
      }
      saveAndShow();
      if (task.done && !find(check.id)) feedback("Task complete · Set a revision under Completed");
      else if (due) feedback("Next task scheduled · " + due);
      else if (task.done && plan.every(item => item.done)) {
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
    if (task.priority || (task.due && !task.done)) {
      if (task.priority) {
        const priority = document.createElement("em");
        priority.textContent = "★ " + task.priority;
        details.append(priority);
      }
      if (!task.done && task.due) {
        const date = document.createElement("em");
        date.textContent = dueLabel(task.due);
        if (task.due <= today) date.className = "due";
        details.append(date);
      }
    }
    if (task.note) {
      const note = document.createElement("div");
      note.className = "taskNote";
      note.textContent = task.note;
      details.append(note);
    }
    questionLink(task,details);
    checklist(task,details);
    if (task.done) revisionPicker(task,details);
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
      find("steps").value = (task.steps || []).map(step=>step.title).join("\n");
      find("repeat").value = task.repeat || "";
      find("repeat").disabled = !!task.nextCreated || task.done;
      find("note").value = task.note || "";
      find("due").value = task.due || "";
      find("priority").value = task.priority || "";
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
    const actions = document.createElement("details");
    actions.className = "rowActions";
    const trigger = document.createElement("summary");
    trigger.textContent = "⋯";
    trigger.setAttribute("aria-label", "Actions for " + task.title);
    const options = document.createElement("div");
    options.append(edit, remove);
    actions.append(trigger, options);
    row.append(check, title, details, play, actions);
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
  const dueDate = find("due").value;
  const repeat = find("repeat").value;
  const anchor = editing && editing.due === dueDate && editing.repeat === repeat ? editing.anchor : undefined;
  const fields = {steps:readSteps(),repeat,anchor,title, category: find("category").value, minutes: Number(find("duration").value),
    note: find("note").value.trim(), due: find("due").value, priority: find("priority").value};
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
    {title:"Solve two array problems", category:templateCategory("DSA"), minutes:30, done:false},
    {title:"Test my planner on mobile", category:templateCategory("Projects"), minutes:20, done:false},
    {title:"Revise SQL joins", category:templateCategory("Core CS"), minutes:25, done:false, priority:priorities[0] || "", due:dayKey()}
  ];
  area = areas[0];
  filter = "All tasks";
  saveAndShow();
};
let editing = null;
function resetForm() {
  editing = null;
  find("repeat").disabled = false;
  find("form").reset();
  find("formTitle").textContent = "Add to your plan";
  find("submitTask").textContent = "+ Add task";
  find("editor").close();
}
find("cancel").onclick = resetForm;
find("editor").oncancel = () => { editing = null; };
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

const themeToggle = find("themeToggle");
let daytimeTheme = "light";
try {
  const saved = device.getItem("prepboard-day-theme");
  if (["light","forest","ocean"].includes(saved)) daytimeTheme = saved;
} catch { /* Use Evergreen when storage is blocked. */ }

function applyTheme(name) {
  if (!["light","dark","forest","ocean"].includes(name)) name="light";
  document.documentElement.classList.toggle("dark", name==="dark");
  document.documentElement.dataset.theme=name;
  find("theme").value=name;
  if (name !== "dark") daytimeTheme = name;
  themeToggle.setAttribute("aria-pressed",String(name === "dark"));
  themeToggle.title = name === "dark" ? "Switch to light mode" : "Switch to dark mode";
}
try { applyTheme(device.getItem("prepboard-theme")); }
catch { applyTheme("light"); }
function chooseTheme(name) {
  applyTheme(name);
  try {
    device.setItem("prepboard-theme",name);
    device.setItem("prepboard-day-theme",daytimeTheme);
  } catch { find("status").textContent = "Theme applies to this visit only."; }
}
find("theme").onchange = event => chooseTheme(event.target.value);
themeToggle.onclick = () => chooseTheme(find("theme").value === "dark" ? daytimeTheme : "dark");
themeToggle.disabled = false;

// Use a finish time so slow background tabs do not stretch the session.
let lengths = readSetting("prepboard-lengths",{focus:25,rest:5});
let focusing = true;
let sessionLength = lengths.focus * 60;
find("setTime").onclick = () => {
  find("focusLength").value = lengths.focus;
  find("breakLength").value = lengths.rest;
  find("timerSettings").showModal();
};
find("cancelTime").onclick = () => find("timerSettings").close();
find("timeForm").onsubmit = event => {
  event.preventDefault();
  lengths = {focus:Number(find("focusLength").value),rest:Number(find("breakLength").value)};
  remember("prepboard-lengths",lengths);
  sessionLength = (focusing ? lengths.focus : lengths.rest)*60;
  resetTimer();
  find("timerSettings").close();
};
let seconds = sessionLength;
let deadline = 0;
// Absolute deadlines survive reloads. Paused sessions retain their remaining seconds.
let lastTimer = "";
function showTime() {
  const state = JSON.stringify({deadline,seconds:deadline ? null : seconds,focusing,sessionLength,
    task:selected ? [tasks.indexOf(selected),selected.title] : null});
  if (state !== lastTimer) {
    try { sessionStorage.setItem(timerKey,state); lastTimer = state; }
    catch { find("status").textContent = "Timer cannot be restored after reload."; }
  }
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
    const record = JSON.parse(device.getItem("prepboard-focus"));
    if (record?.day === today && Number.isInteger(record.count)) dailyCount = record.count;
  } catch { /* Count in memory if storage is unavailable. */ }
  showDaily();
}
// Store only practice IDs in the plan. URLs come from this catalogue.
const practice = new Map();
function questionLink(task, parent) {
  const item = practice.get(task.practiceId);
  if (!item) return;
  const link = document.createElement("a");
  link.href = item.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = "question";
  link.textContent = item.url.includes("leetcode.com") ? "LeetCode ↗" : "IndiaBix ↗";
  link.setAttribute("aria-label", item.title + " (opens in a new tab)");
  parent.append(link);
}

function revisionPicker(task, parent, reviewing = false) {
  const pick = document.createElement("select");
  pick.className = "revise";
  pick.setAttribute("aria-label", "Revision for " + task.title);
  const scheduled = task.reviewOn;
  const caption = reviewing ? "Reviewed?" : !scheduled ? "Revise later?" :
    scheduled <= today ? "Revision due" : "Revise " + dateText(scheduled);
  pick.add(new Option(caption,""));
  pick.options[0].disabled = true;
  for (const [label, days] of [["Hard · tomorrow",1],["Medium · 3 days",3],["Easy · 7 days",7]]) {
    pick.add(new Option(label,days));
  }
  if (scheduled) pick.add(new Option(reviewing ? "Done · stop revising" : "Cancel revision","0"));
  pick.onchange = () => {
    if (!tasks.includes(task)) return;
    const days = Number(pick.value);
    if (days) task.reviewOn = shifted(dayKey(),days);
    else delete task.reviewOn;
    saveAndShow();
    feedback(days ? "Next revision · " + dateText(task.reviewOn) : "Removed from revision queue");
  };
  parent.append(pick);
}

function showRevisions() {
  const queue = find("revisions");
  const due = tasks.filter(t=>t.done && t.reviewOn && t.reviewOn <= today)
    .sort((a,b)=>a.reviewOn.localeCompare(b.reviewOn));
  queue.hidden = !due.length;
  queue.replaceChildren();
  if (!due.length) return;
  const heading = document.createElement("summary");
  heading.textContent = "Revision queue · " + due.length + " due";
  queue.append(heading);
  for (const task of due) {
    const row = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = task.title;
    row.append(name);
    questionLink(task,row);
    revisionPicker(task,row,true);
    queue.append(row);
  }
}


setupDashboard();
loadDaily();
function tick() {
  if (today !== dayKey()) {
    today = dayKey();
    updateCountdown();
    find("date").textContent = new Date().toLocaleDateString("en-GB", {weekday:"long",day:"numeric",month:"long"});
    loadDaily();
    refreshInsights();
    render();
  }
  if (!deadline) return;
  seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  if (seconds === 0) {
    if (focusing) {
      logActivity(today,"focus",1);
      dailyCount++;
      showDaily();
      if (dailyCount===Number(find("goal").value) && find("rewardToast").hidden) celebrate("★ Daily focus goal reached!");
      try { device.setItem("prepboard-focus", JSON.stringify({day:today, count:dailyCount})); }
      catch { find("status").textContent = "Focus count applies to this visit only."; }
    }
    deadline = 0;
    seconds = sessionLength;
    find("notice").textContent = focusing ? "Focus complete! Take a break." : "Break complete! Ready to focus?";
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
  const length = (focus ? lengths.focus : lengths.rest)*60;
  if (focus === focusing) return;
  focusing = focus;
  sessionLength = length;
  find("current").textContent = focus ? selected?.title || "No task selected" : "Take a breather";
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
function restoreTimer() {
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(timerKey)); } catch { return; }
  if (!saved || typeof saved.focusing !== "boolean" ||
      !Number.isFinite(saved.deadline) || saved.deadline < 0 ||
      !(saved.sessionLength >= 60 && saved.sessionLength <= 7200) ||
      (!saved.deadline && !(saved.seconds > 0 && saved.seconds <= saved.sessionLength))) return;
  if (saved.task) {
    const task = tasks[saved.task[0]];
    if (!task || task.done || task.title !== saved.task[1]) return;
    selected = task;
  }
  ({deadline,focusing,sessionLength} = saved);
  seconds = saved.seconds ?? sessionLength;
  find("focusMode").setAttribute("aria-pressed",String(focusing));
  find("breakMode").setAttribute("aria-pressed",String(!focusing));
  tick();
}
restoreTimer();
showTime();
refreshInsights();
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
  return [task.title, task.category, task.priority, task.note, ...(task.steps || []).map(step=>step.title)].join(" ").toLowerCase().includes(term);
}

function matchesQuick(task, key) {
  if (key === "starOnly") return !!task.priority;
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
  const more = find("moreSets");
  const buttons = find("setList").children;
  const expanded = open && more.getAttribute("aria-expanded") === "true";
  const limit = 4;
  more.hidden = !open || buttons.length <= limit;
  more.setAttribute("aria-expanded",String(expanded));
  more.textContent = expanded ? "Show less" : "Show more (" + (buttons.length-limit) + ")";
  Array.from(buttons).forEach((button,i)=>{ button.hidden = !expanded && i>=limit; });
  find("setNote").hidden = !expanded;
  // Suggest the nearest deadline, breaking ties with priority. Never change stored order.
  const term = find("search").value.trim().toLowerCase();
  const next = plan.filter(t => !t.done && (!quick || matchesQuick(t,quick)) && containsTerm(t, term)).sort((a,b) =>
    (a.due || "99999").localeCompare(b.due || "99999") || rank(a) - rank(b))[0];
  find("heroTag").textContent = next ? "Next up  /  " + next.category : plan.length ? "ALL DONE" : "PLACEMENT PREP";
  find("nextTitle").textContent = next ? next.title : plan.length ? "Plan complete!" : "What are you studying today?";
  find("nextInfo").textContent = next ? next.minutes + " min planned" + (next.due ? "  ·  " + dueLabel(next.due) : "") :
    plan.length ? "Take five before your next challenge." : "Add a task or pick a set.";
  const action = find("nextAction");
  action.textContent = next ? "Start timer" : plan.length ? "Start a break" : "Try a sample plan →";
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

function updateCountdown() {
  const date = find("examDate").value;
  const delta = (Date.parse(date) - Date.parse(today))/86400000;
  find("countdown").classList.toggle("hint",!date);
  find("countdown").textContent = !date ? "Pick a date to see how many days are left." : delta < 0 ? "Date passed" :
    delta === 0 ? "Test today" : delta === 1 ? "Tomorrow" : delta + " days left";
}

function setupDashboard() {
  const exam = find("examDate");
  exam.value = user ? source.exam || "" : readSetting("prepboard-exam","");
  exam.onchange = ()=>{
    if (!exam.validity.valid) return;
    if (user) savePlan(); else remember("prepboard-exam",exam.value);
    updateCountdown();
  };
  updateCountdown();
  setupLists();
  const code = "https://leetcode.com/problems/";
  const bank = "https://www.indiabix.com/";
  const aptitude = bank + "aptitude/";
  const hr = bank + "hr-interview/";
  const reasoning = bank + "verbal-reasoning/";
  const sets = [
    ["DSA warm-up","DSA",[
      ["Binary search",code+"binary-search/"],
      ["Two Sum II · sorted array",code+"two-sum-ii-input-array-is-sorted/"],
      ["Valid palindrome",code+"valid-palindrome/"]]],
    ["Mock interview","Interview",[
      ["Introduce yourself in 60 seconds",hr+"tell-me-about-yourself/"],
      ["Describe a challenge using STAR",hr+"what-was-the-toughest-challenge-you-have-ever-faced/"],
      ["Why should we hire you?",hr+"why-should-i-hire-you/"]]],
    ["SQL revision","Core CS",[
      ["Join two tables",code+"combine-two-tables/"],
      ["Find classes with five or more students",code+"classes-with-at-least-5-students/"],
      ["Find duplicate emails",code+"duplicate-emails/"]]],
    ["Aptitude drill","Aptitude",[
      ["Solve three ratio questions",aptitude+"ratio-and-proportion/"],
      ["Practise percentages",aptitude+"percentage/"],
      ["Find the missing average",aptitude+"average/"]]],
    ["HR answer practice","Comm skills",[
      ["Explain a strength and a weakness",hr+"what-are-your-strengths-and-weaknesses/"],
      ["Describe how you handle pressure",hr+"can-you-work-under-pressure/"],
      ["Explain your career goals",hr+"what-are-your-goals/"]]],
    ["Project revision","Projects",[
      ["Explain a creative project decision",hr+"give-me-an-example-of-your-creativity/"],
      ["Walk through the toughest bug you fixed",hr+"what-was-the-toughest-challenge-you-have-ever-faced/"],
      ["Describe a project deadline you handled",hr+"can-you-work-under-pressure/"]]],
    ["TCS · Aptitude","Aptitude",[
      ["TCS practice · ratios",aptitude+"ratio-and-proportion/"],
      ["TCS practice · time and work",aptitude+"time-and-work/"],
      ["TCS practice · profit and loss",aptitude+"profit-and-loss/"]]],
    ["Infosys · Reasoning","Aptitude",[
      ["Infosys practice · family relationships",reasoning+"blood-relation-test/"],
      ["Infosys practice · seating arrangements",reasoning+"seating-arrangement/"],
      ["Infosys practice · work rates",aptitude+"time-and-work/"]]],
    ["Amazon · Coding","DSA",[
      ["Amazon practice · contains duplicate",code+"contains-duplicate/"],
      ["Amazon practice · Two Sum",code+"two-sum/"],
      ["Amazon practice · valid anagram",code+"valid-anagram/"]]]
  ];
  sets.forEach(([name,original,questions],i) => {
    const titles = questions.map(([title,url]) => {
      practice.set(title,{title,url});
      return title;
    });
    const button = document.createElement("button");
    const icon = document.createElement("span");
    icon.textContent = ["</>","◎","▤","%","Aa","◇","T","I","A"][i];
    icon.style.setProperty("--tone",colorFor(templateCategory(original)));
    const copy = document.createElement("span");
    const sub = document.createElement("small");
    sub.textContent = "3 tasks with links · 45 min";
    copy.append(name,sub);
    button.append(icon,copy,"＋");
    button.title = titles.join(" · ");
    button.onclick = () => {
      const category = templateCategory(original);
      const items = titles.map((title,n) => ({title,practiceId:title,category,minutes:[10,25,10][n],done:false}))
        .filter(item => {
          const existing = tasks.find(t => !t.done && t.title === item.title && t.category === category);
          if (existing) existing.practiceId ||= item.practiceId;
          return !existing;
        });
      tasks.push(...items);
      clearView();
      find("expandSets").dataset.open = "no";
      saveAndShow();
      feedback(items.length ? name + " added · " + items.length + " new" : "Already in your plan");
    };
    find("setList").append(button);
  });
  find("moreSets").onclick = event => {
    const button = event.currentTarget;
    const opening = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded",String(opening));
    render();
    if (opening) find("setList").children[4]?.focus();
    else button.scrollIntoView({block:"nearest"});
  };
  find("expandSets").onclick = () => {
    find("expandSets").dataset.open = find("setList").hidden ? "yes" : "no";
    render();
  };
  find("clearFilters").onclick = () => { clearView(); render(); };
  document.addEventListener("keydown", event => {
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !event.target.matches("input,textarea,select") && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      find("search").focus();
    }
  });
  try {
    find("pad").value = device.getItem("prepboard-pad") || "";
    const goal = device.getItem("prepboard-goal");
    if (["1","2","3","4","6","8"].includes(goal)) find("goal").value = goal;
  } catch { find("padState").textContent = "This tab only"; }
  find("goal").onchange = () => {
    showGoal();
    try { device.setItem("prepboard-goal",find("goal").value); }
    catch { feedback("Goal applies to this visit only"); }
  };
  find("pad").oninput = () => {
    try {
      device.setItem("prepboard-pad",find("pad").value);
      find("padState").textContent = "Saved on this device";
    } catch { find("padState").textContent = "Not saved · copy your notes"; }
  };
  find("exportPlan").onclick = () => {
    const lines = tasks.map(t => (t.done ? "[x] " : "[ ] ") + t.title + " · " + t.category + " · " + t.minutes + " min" +
      (t.priority ? " · Priority: " + t.priority : "") + (t.due ? " · Due " + t.due : "") + (t.repeat ? " · " + t.repeat : "") + (t.steps || []).map(step=>"\n    " + (step.done ? "[x] " : "[ ] ") + step.title).join("") + (t.note ? "\n    " + t.note : ""));
    const file = new Blob(["Prepboard · " + dayKey() + "\n\n" + lines.join("\n") + "\n\nQuick notes\n" + find("pad").value],{type:"text/plain;charset=utf-8"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "Prepboard-" + dayKey() + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),10000);
  };
}

find("jumpTimer").onclick = ()=>find("timer").scrollIntoView({block:"center"});
document.addEventListener("click", event => {
  for (const menu of document.querySelectorAll(".rowActions[open]")) {
    if (!menu.querySelector("summary").contains(event.target)) {
      menu.open = false;
      if (menu.contains(event.target)) menu.querySelector("summary").focus();
    }
  }
}, true);
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  const menu = document.querySelector(".rowActions[open]");
  if (menu) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

const phoneLayout = matchMedia("(max-width:760px)");
const subjects = document.querySelector("main nav");
const notesPanel = subjects.querySelector(".pad");
function placeSubjects() {
  if (phoneLayout.matches) {
    document.querySelector("article .controls").before(subjects);
    document.querySelector("article").after(notesPanel);
  } else {
    document.querySelector("main").prepend(subjects);
    subjects.append(notesPanel);
  }
}
phoneLayout.addEventListener("change", placeSubjects);
placeSubjects();

find("jumpPlan").onclick = ()=>window.scrollTo(0,0);

connectPlan();
if (!user && ui("syncState").textContent==="Opening planner…") statusText("Guest");
}
boot().catch(()=>{
  statusText("Planner could not open. Retry to protect your saved tasks.");
  ui("reload").hidden=false;
});
