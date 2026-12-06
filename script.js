const KEY = "daily-tasks-v1";
const $ = function (id) {
  return document.getElementById(id);
};

let state = load();
let view = startOfDay(new Date());
let deferred = null;

const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.tasks)) return saved;
  } catch (e) {}
  return { tasks: [], theme: null };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {}
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function ds(d) {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function applyTheme() {
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const t = state.theme || (dark ? "dark" : "light");
  document.documentElement.dataset.theme = t;
  $("themeMeta").content = t === "dark" ? "#0b0b0c" : "#e4e4e6";
}

function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}

function dayTasks() {
  const key = ds(view);
  const today = ds(startOfDay(new Date()));
  return state.tasks
    .filter(function (t) {
      return t.date === key || (key === today && !t.done && t.date < today);
    })
    .sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (a.time || "99:99").localeCompare(b.time || "99:99");
    });
}

function dayName() {
  const diff = Math.round((view - startOfDay(new Date())) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return view.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function taskCard(t) {
  const el = make("article", "task" + (t.done ? " done" : ""));

  const row = make("div", "row");
  const check = make("button", "check");
  check.type = "button";
  check.innerHTML = CHECK;
  check.setAttribute("aria-label", "Mark done");
  check.addEventListener("click", function () {
    t.done = !t.done;
    t.doneDate = t.done ? ds(startOfDay(new Date())) : null;
    update();
  });
  const del = make("button", "del");
  del.type = "button";
  del.innerHTML = CROSS;
  del.setAttribute("aria-label", "Delete task");
  del.addEventListener("click", function () {
    state.tasks = state.tasks.filter(function (x) {
      return x.id !== t.id;
    });
    update();
  });
  row.append(check, del);

  el.append(row, make("h3", "", t.title));
  if (t.note) el.appendChild(make("p", "", t.note));

  const foot = make("div", "foot");
  if (t.time) foot.appendChild(make("span", "chip", t.time));
  if (t.date < ds(startOfDay(new Date())) && !t.done) foot.appendChild(make("span", "chip late", "Late " + t.date.slice(5)));
  el.appendChild(foot);
  return el;
}

function renderTasks() {
  const list = $("list");
  list.replaceChildren();
  dayTasks().forEach(function (t) {
    list.appendChild(taskCard(t));
  });
  const add = make("button", "addCard");
  add.type = "button";
  add.innerHTML = PLUS + "<span>Add task</span>";
  add.addEventListener("click", openDialog);
  list.appendChild(add);
  $("dayLabel").textContent = dayName();
}

function renderStats() {
  const today = dayTasks();
  const done = today.filter(function (t) {
    return t.done;
  }).length;
  $("allDone").textContent = state.tasks.filter(function (t) {
    return t.done;
  }).length;
  $("allPending").textContent = state.tasks.filter(function (t) {
    return !t.done;
  }).length;
  $("bTotal").textContent = today.length;
  $("bOpen").textContent = today.length - done;
  $("bDone").textContent = done;

  const prefix = ds(startOfDay(new Date())).slice(0, 7);
  const month = state.tasks.filter(function (t) {
    return t.date.indexOf(prefix) === 0;
  });
  const mDone = month.filter(function (t) {
    return t.done;
  }).length;
  const pct = month.length ? Math.round((mDone / month.length) * 100) : 0;
  $("ring").style.setProperty("--p", pct);
  $("ringText").textContent = pct + "%";
  $("mDone").textContent = mDone;
  $("mOpen").textContent = month.length - mDone;
}

function renderWeek() {
  const now = startOfDay(new Date());
  const mon = addDays(now, -((now.getDay() + 6) % 7));
  const counts = [];
  for (let i = 0; i < 7; i++) {
    const key = ds(addDays(mon, i));
    counts.push(
      state.tasks.filter(function (t) {
        return t.doneDate === key;
      }).length
    );
  }
  const W = 300;
  const H = 110;
  const P = 16;
  const max = Math.max(3, Math.max.apply(null, counts));
  const pts = counts.map(function (c, i) {
    return [P + (i * (W - 2 * P)) / 6, H - P - (c / max) * (H - 2 * P)];
  });
  let d = "M" + pts[0][0] + "," + pts[0][1];
  for (let i = 1; i < 7; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a[0] + b[0]) / 2;
    d += " C" + mx + "," + a[1] + " " + mx + "," + b[1] + " " + b[0] + "," + b[1];
  }
  const idx = (now.getDay() + 6) % 7;
  $("chart").innerHTML =
    '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Tasks done this week">' +
    '<path d="' + d + '" stroke="var(--ink)" stroke-width="2.5" fill="none"/>' +
    '<circle cx="' + pts[idx][0] + '" cy="' + pts[idx][1] + '" r="5" fill="var(--panel)" stroke="var(--ink)" stroke-width="3"/>' +
    "</svg>";
  $("weekTotal").textContent =
    counts.reduce(function (a, b) {
      return a + b;
    }, 0) + " done";
  $("days").replaceChildren();
  "MTWTFSS".split("").forEach(function (letter, i) {
    $("days").appendChild(make("span", i === idx ? "now" : "", letter));
  });
}

function update() {
  save();
  renderTasks();
  renderStats();
  renderWeek();
}

function openDialog() {
  $("form").reset();
  $("fDate").value = ds(view);
  $("dlg").showModal();
  $("fTitle").focus();
}

$("form").addEventListener("submit", function (e) {
  e.preventDefault();
  const title = $("fTitle").value.trim();
  if (!title) return;
  state.tasks.push({
    id: Date.now(),
    title: title,
    note: $("fNote").value.trim(),
    date: $("fDate").value || ds(view),
    time: $("fTime").value,
    done: false,
    doneDate: null
  });
  $("dlg").close();
  update();
});

["dlg", "hint"].forEach(function (id) {
  $(id).addEventListener("click", function (e) {
    if (e.target === $(id)) $(id).close();
  });
});

$("cancel").addEventListener("click", function () {
  $("dlg").close();
});
$("addTop").addEventListener("click", openDialog);
$("prev").addEventListener("click", function () {
  view = addDays(view, -1);
  update();
});
$("next").addEventListener("click", function () {
  view = addDays(view, 1);
  update();
});

$("theme").addEventListener("click", function () {
  state.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  save();
  applyTheme();
});

$("export").addEventListener("click", function () {
  const blob = new Blob([JSON.stringify(state.tasks, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "daily-tasks-backup.json";
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 1000);
});

const hour = new Date().getHours();
$("hello").textContent = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + "!";
$("today").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

const links = document.querySelectorAll(".nav a");
links.forEach(function (a) {
  a.addEventListener("click", function () {
    links.forEach(function (x) {
      x.classList.toggle("on", x === a);
    });
  });
});

const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
if (ios && !standalone) $("install").hidden = false;

window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  deferred = e;
  $("install").hidden = false;
});

window.addEventListener("appinstalled", function () {
  $("install").hidden = true;
});

$("install").addEventListener("click", function () {
  if (deferred) {
    deferred.prompt();
    deferred = null;
    $("install").hidden = true;
  } else {
    $("hint").showModal();
  }
});

$("hintOk").addEventListener("click", function () {
  $("hint").close();
});

applyTheme();
update();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  });
}
