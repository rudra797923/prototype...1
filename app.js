/* =========================================================
   Study Forever — Schedule & Daily Tracker
   Vanilla JS, no dependencies. Data persists in localStorage.
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- Constants ---------------- */
  const LS_KEY = 'studyforever.v1';
  const LS_KEY_LEGACY = 'dayflow.v1';
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const DAYS_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const HOUR_START = 6;          // 6:00 AM first slot
  const HOUR_END = 23;           // 11:00 PM last slot
  const SLOT_H = 52;             // px per hour
  const TOTAL_H = HOUR_END - HOUR_START;
  const COLORS = [
    { id: 'indigo',  hex: '#c9a7eb' }, // lilac
    { id: 'cyan',    hex: '#8fd1b6' }, // mint
    { id: 'emerald', hex: '#9ad0c0' }, // soft sage
    { id: 'amber',   hex: '#f7c873' }, // butter
    { id: 'rose',    hex: '#ff6fae' }, // hot pink
    { id: 'violet',  hex: '#d8a7eb' }  // lavender
  ];
  const PRIO = { high: 0, medium: 1, low: 2 };
  const POMO_DUR = { focus: 25 * 60, break: 5 * 60 };

  /* ---------------- Small helpers ---------------- */
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayKey() { return dateKey(new Date()); }
  function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
  function dayDiff(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000); }
  const wday = (d) => (d.getDay() + 6) % 7; // Mon=0 … Sun=6

  function mondayOf(offset) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - wday(now) + offset * 7);
  }

  function fmtTime(min) {
    const h = Math.floor(min / 60), m = min % 60;
    const ap = h >= 12 ? 'PM' : 'AM';
    const hh = h % 12 === 0 ? 12 : h % 12;
    return hh + ':' + pad(m) + ' ' + ap;
  }

  function fmtShortDate(d) {
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function fmtDuration(min) {
    min = Math.max(0, Math.round(min));
    if (min < 60) return min + 'm';
    const h = Math.floor(min / 60), m = min % 60;
    return m ? h + 'h ' + m + 'm' : h + 'h';
  }

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toastWrap').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 2400);
  }

  function beep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.18, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      o.start(); o.stop(ctx.currentTime + 0.55);
    } catch (e) { /* audio not available */ }
  }

  /* ---------------- State ---------------- */
  function seedState() {
    const t = todayKey();
    const y = new Date(); y.setDate(y.getDate() - 1);
    const y2 = new Date(); y2.setDate(y2.getDate() - 2);
    const y3 = new Date(); y3.setDate(y3.getDate() - 3);
    const tomo = new Date(); tomo.setDate(tomo.getDate() + 1);
    return {
      name: '',
      weekOffset: 0,
      events: [
        { id: uid(), day: 0, start: 9 * 60,      end: 9 * 60 + 30, title: 'Team standup',      color: 'indigo' },
        { id: uid(), day: 1, start: 10 * 60,     end: 12 * 60,     title: 'Deep work block',   color: 'cyan' },
        { id: uid(), day: 2, start: 18 * 60,     end: 19 * 60,     title: 'Gym session',       color: 'emerald' },
        { id: uid(), day: 3, start: 14 * 60,     end: 15 * 60,     title: 'Design review',     color: 'violet' },
        { id: uid(), day: 4, start: 16 * 60,     end: 17 * 60,     title: 'Weekly planning',   color: 'amber' },
        { id: uid(), day: 5, start: 10 * 60 + 30, end: 11 * 60 + 30, title: 'Coffee with Sam',  color: 'rose' }
      ],
      tasks: [
        { id: uid(), title: 'Review pull requests', priority: 'high',   date: t,    done: false },
        { id: uid(), title: 'Prepare presentation', priority: 'medium', date: dateKey(tomo), done: false },
        { id: uid(), title: 'Water the plants',     priority: 'low',    date: t,    done: true },
        { id: uid(), title: 'Plan next week',        priority: 'medium', date: '',   done: false }
      ],
      habits: [
        { id: uid(), name: 'Drink water',  icon: '💧', color: 'cyan',    log: {} },
        { id: uid(), name: 'Exercise',     icon: '🏃', color: 'emerald', log: {} },
        { id: uid(), name: 'Read 20 pages', icon: '📚', color: 'violet', log: {} }
      ],
      journal: {},
      study: {
        goal: 120,
        sessions: (function () {
          const out = [];
          const mk = (subject, minutes, daysAgo) => {
            const d = new Date(); d.setDate(d.getDate() - daysAgo);
            out.push({ id: uid(), subject, minutes, date: dateKey(d) });
          };
          mk('Calculus', 45, 0);
          mk('Calculus', 30, 0);
          mk('Programming', 60, 1);
          mk('Reading', 25, 1);
          mk('Calculus', 50, 2);
          mk('Programming', 90, 3);
          mk('History', 40, 4);
          mk('Calculus', 35, 6);
          return out;
        })()
      }
    };
  }

  function loadState() {
    try {
      let raw = localStorage.getItem(LS_KEY);
      // migrate data saved under the old app name
      if (!raw) {
        const legacy = localStorage.getItem(LS_KEY_LEGACY);
        if (legacy) { localStorage.setItem(LS_KEY, legacy); localStorage.removeItem(LS_KEY_LEGACY); raw = legacy; }
      }
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object' && Array.isArray(s.events) && Array.isArray(s.tasks)) {
          // migrate: ensure newer keys exist for data saved before they were added
          if (!s.study || typeof s.study !== 'object') s.study = { goal: 120, sessions: [] };
          if (!Array.isArray(s.study.sessions)) s.study.sessions = [];
          if (typeof s.study.goal !== 'number') s.study.goal = 120;
          return s;
        }
      }
    } catch (e) { /* corrupted -> reseed */ }
    const s = seedState();
    // give habits a couple of past days so streaks look alive
    const t = todayKey();
    const d1 = new Date(); d1.setDate(d1.getDate() - 1);
    const d2 = new Date(); d2.setDate(d2.getDate() - 2);
    s.habits[0].log[t] = true; s.habits[0].log[dateKey(d1)] = true; s.habits[0].log[dateKey(d2)] = true;
    s.habits[1].log[dateKey(d1)] = true; s.habits[1].log[dateKey(d2)] = true;
    s.habits[2].log[t] = true;
    saveState(s);
    return s;
  }

  let state = loadState();

  function saveState() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }

  /* ---------------- Navigation ---------------- */
  let currentView = 'dashboard';
  const VIEWS = ['dashboard', 'schedule', 'tasks', 'habits', 'study', 'journal'];

  function switchView(v) {
    currentView = v;
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
    document.querySelectorAll('.view').forEach((sec) => sec.classList.toggle('active', sec.id === 'view-' + v));
    RENDER[v]();
  }

  /* ---------------- Rendering registry ---------------- */
  const RENDER = {
    dashboard: renderDashboard,
    schedule: renderSchedule,
    tasks: renderTasks,
    habits: renderHabits,
    study: renderStudy,
    journal: renderJournal
  };

  /* =========================================================
     DASHBOARD
     ========================================================= */
  function renderDashboard() {
    const now = new Date();
    const h = now.getHours();
    const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    $('greetText').textContent = state.name ? greet + ', ' + state.name + ' 👋' : greet + ' 👋';
    $('heroDate').textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

    const today = todayKey();
    const todayTasks = state.tasks.filter((t) => t.date === today);
    const done = todayTasks.filter((t) => t.done).length;
    const total = todayTasks.length;
    $('statDone').textContent = done;
    $('statTotal').textContent = total;

    const C = 2 * Math.PI * 52;
    const pct = total ? Math.round((done / total) * 100) : 0;
    $('ringFg').style.strokeDashoffset = C * (1 - pct / 100);
    $('ringPct').textContent = total ? pct + '%' : '—';

    const dayIdx = wday(now);
    const todayEvents = state.events
      .filter((e) => e.day === dayIdx)
      .sort((a, b) => a.start - b.start);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    $('timelineCount').textContent = todayEvents.length + ' events';

    const tl = $('todayTimeline');
    if (!todayEvents.length) {
      tl.innerHTML = '<p class="tl-empty">Nothing scheduled today — enjoy the open space! 🌤️</p>';
    } else {
      tl.innerHTML = todayEvents.map((e) => {
        const col = COLORS.find((c) => c.id === e.color) || COLORS[0];
        const isNext = e.start > nowMin && e.start - nowMin <= 240;
        return '<div class="tl-item' + (isNext ? ' next' : '') + '">' +
          '<span class="tl-dot" style="background:' + col.hex + '"></span>' +
          '<span class="tl-time">' + fmtTime(e.start) + ' – ' + fmtTime(e.end) + '</span>' +
          '<span class="tl-title">' + esc(e.title) + '</span></div>';
      }).join('');
    }

    const remaining = todayEvents.filter((e) => e.end > nowMin).length;
    const taskWords = total === 0 ? 'No tasks due today' : total + ' task' + (total === 1 ? '' : 's') + ' due today';
    $('heroSub').textContent = taskWords + ' · ' + (remaining ? remaining + ' event' + (remaining === 1 ? '' : 's') + ' left' : 'no more events today');

    // habits mini list
    const habits = state.habits;
    $('dashHabitCount').textContent = habits.filter((hb) => hb.log[today]).length + '/' + habits.length;
    const dh = $('dashHabits');
    if (!habits.length) {
      dh.innerHTML = '<p class="tl-empty">No habits yet — add some in the Habits tab! 🌱</p>';
    } else {
      dh.innerHTML = habits.map((hb) => {
        const doneH = !!hb.log[today];
        const col = COLORS.find((c) => c.id === hb.color) || COLORS[0];
        return '<div class="dash-habit' + (doneH ? ' done' : '') + '" data-habit-id="' + hb.id + '" role="button">' +
          '<span class="h-icon">' + esc(hb.icon || '⭐') + '</span>' +
          '<span class="h-name">' + esc(hb.name) + '</span>' +
          '<span class="h-check" style="' + (doneH ? '' : '') + '">✓</span>' +
          '<span class="h-color" style="display:none">' + col.hex + '</span></div>';
      }).join('');
    }

    // study summary
    const sa = studyAggregate();
    $('dashStudyTime').textContent = fmtDuration(sa.todayMinutes);
    $('dashStudyPill').textContent = fmtDuration(sa.todayMinutes);
    $('dashStudyGoal').textContent = fmtDuration(sa.goal);
    const sPct = sa.goal > 0 ? Math.min(100, Math.round((sa.todayMinutes / sa.goal) * 100)) : (sa.todayMinutes > 0 ? 100 : 0);
    $('dashStudyFill').style.width = sPct + '%';
    $('dashStudyFill').classList.toggle('over', sa.todayMinutes >= sa.goal && sa.goal > 0);
  }

  /* =========================================================
     SCHEDULE
     ========================================================= */
  function renderSchedule() {
    const start = mondayOf(state.weekOffset);
    const grid = $('scheduleGrid');
    $('weekLabel').textContent = fmtShortDate(start) + ' – ' + fmtShortDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
    $('weekToday').style.visibility = state.weekOffset === 0 ? 'hidden' : 'visible';

    let html = '<div class="sched-corner"></div>';

    // day headers
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const isToday = state.weekOffset === 0 && dateKey(d) === todayKey();
      html += '<div class="day-head' + (isToday ? ' today' : '') + '">' +
        '<span class="d-name">' + DAYS[i] + '</span>' +
        '<span class="d-date">' + d.getDate() + '</span></div>';
    }

    // time ruler
    html += '<div class="sched-time-col">';
    for (let hh = HOUR_START; hh <= HOUR_END; hh++) {
      html += '<div class="hour-line" style="top:' + (hh - HOUR_START) * SLOT_H + 'px"></div>' +
        '<span class="hour-label" style="top:' + (hh - HOUR_START) * SLOT_H + 'px">' + fmtTime(hh * 60) + '</span>';
    }
    html += '</div>';

    // day columns
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const isToday = state.weekOffset === 0 && dateKey(d) === todayKey();
      html += '<div class="sched-day-col' + (isToday ? ' today' : '') + '" data-day="' + i + '">';
      // background lines + click layer
      html += '<div class="day-bg" data-day="' + i + '"></div>';
      for (let hh = HOUR_START; hh <= HOUR_END; hh++) {
        html += '<div class="hour-line" style="top:' + (hh - HOUR_START) * SLOT_H + 'px"></div>';
      }
      // events
      state.events.filter((e) => e.day === i).forEach((e) => {
        const col = COLORS.find((c) => c.id === e.color) || COLORS[0];
        const top = (e.start / 60 - HOUR_START) * SLOT_H;
        const height = ((e.end - e.start) / 60) * SLOT_H - 3;
        const mini = (e.end - e.start) <= 30;
        html += '<div class="event" data-event-id="' + e.id + '" style="top:' + top + 'px;height:' + Math.max(height, 22) + 'px;background:' + col.hex + 'cc;">' +
          '<span class="evt-time">' + fmtTime(e.start) + (mini ? '' : ' – ' + fmtTime(e.end)) + '</span>' +
          '<span class="evt-title">' + esc(e.title) + '</span></div>';
      });
      // now line
      if (isToday) {
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        if (nowMin >= HOUR_START * 60 && nowMin <= HOUR_END * 60) {
          const top = (nowMin / 60 - HOUR_START) * SLOT_H;
          html += '<div class="now-line" style="top:' + top + 'px"><span class="now-pill">now</span></div>';
        }
      }
      html += '</div>';
    }
    grid.innerHTML = html;
  }

  /* -------- Event modal -------- */
  let editingEventId = null;
  let selectedEventColor = 'indigo';

  function colorSwatchesHTML(container, current) {
    container.innerHTML = COLORS.map((c) =>
      '<button type="button" class="swatch' + (c.id === current ? ' sel' : '') + '" data-color="' + c.id + '" style="background:' + c.hex + '" title="' + c.id + '"></button>'
    ).join('');
    container.querySelectorAll('.swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        container.querySelectorAll('.swatch').forEach((s) => s.classList.remove('sel'));
        sw.classList.add('sel');
        selectedEventColor = sw.dataset.color;
      });
    });
  }

  function openEventModal(evt, dayIdx, startMin) {
    editingEventId = evt ? evt.id : null;
    $('eventModalTitle').textContent = evt ? 'Edit event' : 'New event';
    $('eventTitle').value = evt ? evt.title : '';
    $('eventDay').value = String(evt ? evt.day : dayIdx);
    $('eventStart').value = fmtTimeInput(evt ? evt.start : startMin);
    $('eventEnd').value = fmtTimeInput(evt ? evt.end : Math.min(startMin + 60, HOUR_END * 60));
    selectedEventColor = evt ? evt.color : 'indigo';
    colorSwatchesHTML($('eventColors'), selectedEventColor);
    $('eventDelete').classList.toggle('hidden', !evt);
    $('eventModal').classList.remove('hidden');
    setTimeout(() => $('eventTitle').focus(), 60);
  }

  function fmtTimeInput(min) {
    return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  }

  function closeModals() {
    $('eventModal').classList.add('hidden');
    $('habitModal').classList.add('hidden');
    $('studyModal').classList.add('hidden');
  }

  function saveEvent(e) {
    e.preventDefault();
    const title = $('eventTitle').value.trim();
    const day = Number($('eventDay').value);
    const [sh, sm] = $('eventStart').value.split(':').map(Number);
    const [eh, em] = $('eventEnd').value.split(':').map(Number);
    const start = sh * 60 + sm, end = eh * 60 + em;
    if (!title) { toast('Please enter a title'); return; }
    if (end <= start) { toast('End time must be after start time'); return; }
    if (start < HOUR_START * 60 || end > HOUR_END * 60) {
      toast('Events must be between ' + fmtTime(HOUR_START * 60) + ' and ' + fmtTime(HOUR_END * 60));
      return;
    }
    if (editingEventId) {
      const ev = state.events.find((x) => x.id === editingEventId);
      if (ev) Object.assign(ev, { title, day, start, end, color: selectedEventColor });
      toast('Event updated');
    } else {
      state.events.push({ id: uid(), title, day, start, end, color: selectedEventColor });
      toast('Event added to your schedule');
    }
    saveState();
    closeModals();
    renderSchedule();
    if (currentView === 'dashboard') renderDashboard();
  }

  function deleteEvent() {
    if (!editingEventId) return;
    const ev = state.events.find((x) => x.id === editingEventId);
    if (ev && confirm('Delete "' + ev.title + '" from your schedule?')) {
      state.events = state.events.filter((x) => x.id !== editingEventId);
      saveState();
      closeModals();
      renderSchedule();
      toast('Event deleted');
    }
  }

  /* =========================================================
     TASKS
     ========================================================= */
  let taskFilter = 'all';

  function renderTasks() {
    const list = state.tasks.slice().sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (PRIO[a.priority] !== PRIO[b.priority]) return PRIO[a.priority] - PRIO[b.priority];
      if (a.date && b.date) return a.date < b.date ? -1 : 1;
      if (a.date) return -1;
      if (b.date) return 1;
      return 0;
    });
    const filtered = list.filter((t) => taskFilter === 'all' ? true : taskFilter === 'active' ? !t.done : t.done);
    const total = state.tasks.length;
    const doneN = state.tasks.filter((t) => t.done).length;
    $('taskCount').textContent = doneN + '/' + total + ' done';
    $('taskEmpty').classList.toggle('hidden', filtered.length > 0);

    const today = todayKey();
    $('taskList').innerHTML = filtered.map((t) => {
      const overdue = t.date && !t.done && t.date < today;
      const dueLabel = t.date
        ? (t.date === today ? 'Today' : overdue ? 'Overdue · ' + fmtShortDate(parseKey(t.date)) : fmtShortDate(parseKey(t.date)))
        : '';
      return '<div class="task-item' + (t.done ? ' done' : '') + '" data-task-id="' + t.id + '">' +
        '<button class="task-check" data-action="toggle" title="Toggle">✓</button>' +
        '<span class="task-title">' + esc(t.title) + '</span>' +
        '<span class="task-meta">' +
        (dueLabel ? '<span class="due' + (overdue ? ' overdue' : '') + '">' + dueLabel + '</span>' : '') +
        '<span class="prio ' + t.priority + '">' + t.priority + '</span>' +
        '<button class="task-del" data-action="del" title="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>' +
        '</span></div>';
    }).join('');
  }

  function addTask(title, date, priority) {
    if (!title) return;
    state.tasks.unshift({ id: uid(), title, priority, date: date || '', done: false });
    saveState();
  }

  /* =========================================================
     HABITS
     ========================================================= */
  let selectedHabitColor = 'emerald';

  function habitStreak(h) {
    let d = new Date();
    if (!h.log[todayKey()]) d.setDate(d.getDate() - 1);
    let s = 0;
    while (h.log[dateKey(d)]) { s++; d.setDate(d.getDate() - 1); }
    return s;
  }

  function habitBest(h) {
    const keys = Object.keys(h.log).sort();
    let best = 0, run = 0, prev = null;
    for (const k of keys) {
      const cur = parseKey(k);
      run = prev && dayDiff(prev, cur) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = cur;
    }
    return best;
  }

  function renderHabits() {
    const start = mondayOf(state.weekOffset);
    $('habitWeekLabel').textContent = fmtShortDate(start) + ' – ' + fmtShortDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
    $('habitEmpty').classList.toggle('hidden', state.habits.length > 0);

    $('habitList').innerHTML = state.habits.map((hb) => {
      const col = COLORS.find((c) => c.id === hb.color) || COLORS[0];
      const weekKeys = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        weekKeys.push(dateKey(d));
      }
      const weekDone = weekKeys.filter((k) => hb.log[k]).length;
      const daysHTML = weekKeys.map((k) => {
        const on = !!hb.log[k];
        return '<button class="habit-day' + (on ? ' on' : '') + '" data-habit-id="' + hb.id + '" data-date="' + k + '" style="' +
          (on ? 'background:' + col.hex + ';border-color:' + col.hex : '') + '" title="' + k + '">✓</button>';
      }).join('');
      return '<div class="habit-row">' +
        '<div class="habit-name"><span class="h-icon">' + esc(hb.icon || '⭐') + '</span>' +
        '<span class="h-label">' + esc(hb.name) + '</span>' +
        '<button class="habit-del" data-del-habit="' + hb.id + '" title="Delete habit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button></div>' +
        '<div class="habit-days">' + daysHTML + '</div>' +
        '<div class="habit-stats">🔥 <b>' + habitStreak(hb) + '</b> · week <b>' + weekDone + '/7</b> · best <b>' + habitBest(hb) + '</b></div>' +
        '</div>';
    }).join('');
  }

  function openHabitModal() {
    $('habitName').value = '';
    $('habitIcon').value = '⭐';
    selectedHabitColor = 'emerald';
    colorSwatchesHTML($('habitColors'), selectedHabitColor);
    $('habitModal').classList.remove('hidden');
    setTimeout(() => $('habitName').focus(), 60);
  }

  function saveHabit(e) {
    e.preventDefault();
    const name = $('habitName').value.trim();
    if (!name) { toast('Please enter a habit name'); return; }
    const icon = $('habitIcon').value.trim() || '⭐';
    state.habits.push({ id: uid(), name, icon, color: selectedHabitColor, log: {} });
    saveState();
    closeModals();
    renderHabits();
    toast('Habit added — start checking days!');
  }

  /* =========================================================
     JOURNAL
     ========================================================= */
  let journalDate = todayKey();
  let journalTimer = null;

  function renderJournal() {
    const d = parseKey(journalDate);
    $('journalDateLabel').textContent = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    $('journalText').value = state.journal[journalDate] || '';
    $('journalChars').textContent = (state.journal[journalDate] || '').length + ' chars';
    $('journalSaved').textContent = 'Ready';
    $('journalSaved').classList.remove('saved');

    const entries = Object.keys(state.journal).sort().reverse();
    $('journalEmpty').classList.toggle('hidden', entries.length > 0);
    $('journalList').innerHTML = entries.map((k) => {
      const txt = (state.journal[k] || '').trim();
      const d2 = parseKey(k);
      const label = k === todayKey() ? 'Today' : d2.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      return '<div class="jentry' + (k === journalDate ? ' active' : '') + '" data-jdate="' + k + '">' +
        '<div class="j-date">' + label + '</div>' +
        '<div class="j-preview">' + esc(txt.slice(0, 90) || '(empty)') + '</div>' +
        '<button class="j-del" data-jdel="' + k + '" title="Delete entry"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button></div>';
    }).join('');
  }

  function queueJournalSave() {
    const v = $('journalText').value;
    $('journalSaved').textContent = 'Saving…';
    clearTimeout(journalTimer);
    journalTimer = setTimeout(() => {
      if (v.trim()) state.journal[journalDate] = v;
      else delete state.journal[journalDate];
      saveState();
      renderJournal(); // refresh list + char count (keeps textarea value)
      $('journalSaved').textContent = 'Saved ✓';
      $('journalSaved').classList.add('saved');
    }, 500);
  }

  function shiftJournalDate(delta) {
    const d = parseKey(journalDate);
    d.setDate(d.getDate() + delta);
    journalDate = dateKey(d);
    renderJournal();
  }

  /* =========================================================
     STUDY TRACKER
     ========================================================= */
  function studyAggregate() {
    const study = state.study;
    const today = todayKey();
    const mon = mondayOf(0);
    const weekKeys = new Set();
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
      weekKeys.add(dateKey(d));
    }
    const last7 = []; // {key, label, minutes}
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7.push({ key: dateKey(d), label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), minutes: 0 });
    }
    const bySubject = {};
    const byDay7 = {};
    last7.forEach((b) => { byDay7[b.key] = b; });
    let todayMinutes = 0, weekMinutes = 0, allMinutes = 0;
    study.sessions.forEach((s) => {
      allMinutes += s.minutes;
      if (s.date === today) todayMinutes += s.minutes;
      if (weekKeys.has(s.date)) weekMinutes += s.minutes;
      if (byDay7[s.date]) byDay7[s.date].minutes += s.minutes;
      bySubject[s.subject] = (bySubject[s.subject] || 0) + s.minutes;
    });
    return { todayMinutes, weekMinutes, allMinutes, last7, bySubject, count: study.sessions.length, goal: study.goal, weekKeysCount: 7 };
  }

  function renderStudy() {
    const a = studyAggregate();
    const study = state.study;

    // stat cards
    $('studyTodayVal').textContent = fmtDuration(a.todayMinutes);
    $('studyWeekVal').textContent = fmtDuration(a.weekMinutes);
    $('studyAllVal').textContent = fmtDuration(a.allMinutes);
    $('studyAllSub').textContent = a.count + ' session' + (a.count === 1 ? '' : 's');
    const goalPct = a.goal > 0 ? Math.round((a.todayMinutes / a.goal) * 100) : (a.todayMinutes > 0 ? 100 : 0);
    $('studyTodayFill').style.width = Math.min(100, goalPct) + '%';
    $('studyTodayFill').classList.toggle('over', a.todayMinutes >= a.goal && a.goal > 0);
    $('studyTodayGoal').textContent = a.goal > 0 ? goalPct + '% of ' + fmtDuration(a.goal) + ' goal' : 'no daily goal set';
    const weekGoal = a.goal * 7;
    $('studyWeekGoal').textContent = weekGoal > 0 ? fmtDuration(a.weekMinutes) + ' of ' + fmtDuration(weekGoal) : 'this week';

    // goal input
    if (document.activeElement !== $('goalInput')) $('goalInput').value = study.goal;

    // chart
    const max = Math.max(60, a.last7.reduce((m, b) => Math.max(m, b.minutes), 0));
    const total7 = a.last7.reduce((s, b) => s + b.minutes, 0);
    $('studyChartPill').textContent = fmtDuration(total7) + ' total';
    const today = todayKey();
    $('studyChart').innerHTML = a.last7.map((b) => {
      const h = Math.max(b.minutes > 0 ? 6 : 0, Math.round((b.minutes / max) * 100));
      const isToday = b.key === today;
      return '<div class="bar-col' + (isToday ? ' today' : '') + '">' +
        '<div class="bar-track"><div class="bar" style="height:' + h + '%"' + (isToday ? ' data-today="1"' : '') + '></div>' +
        (b.minutes > 0 ? '<span class="bar-val">' + fmtDuration(b.minutes) + '</span>' : '') + '</div>' +
        '<span class="bar-label">' + b.label + '</span></div>';
    }).join('');

    // by subject
    const subjects = Object.keys(a.bySubject).sort((x, y) => a.bySubject[y] - a.bySubject[x]);
    const subMax = subjects.length ? a.bySubject[subjects[0]] : 1;
    $('studySubjectsEmpty').classList.toggle('hidden', subjects.length > 0);
    const palette = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#22d3ee', '#fbbf24'];
    $('studySubjects').innerHTML = subjects.map((name, i) => {
      const min = a.bySubject[name];
      const w = Math.round((min / subMax) * 100);
      const col = palette[i % palette.length];
      const pctAll = a.allMinutes ? Math.round((min / a.allMinutes) * 100) : 0;
      return '<div class="subject-row">' +
        '<div class="subject-top"><span class="subject-name"><span class="subject-dot" style="background:' + col + '"></span>' + esc(name) + '</span>' +
        '<span class="subject-min"><b>' + fmtDuration(min) + '</b> · ' + pctAll + '%</span></div>' +
        '<div class="subject-bar"><span style="width:' + w + '%;background:' + col + '"></span></div></div>';
    }).join('');

    // recent sessions
    const recent = study.sessions.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
    $('studyEmpty').classList.toggle('hidden', recent.length > 0);
    $('studyListPill').textContent = recent.length + ' total';
    $('studyList').innerHTML = recent.slice(0, 40).map((s) => {
      const d = parseKey(s.date);
      const isToday = s.date === today;
      const label = isToday ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      return '<div class="study-item">' +
        '<span class="study-item-icon">⏱</span>' +
        '<span class="study-item-subj">' + esc(s.subject) + '</span>' +
        '<span class="study-item-date">' + label + '</span>' +
        '<span class="study-item-min">' + fmtDuration(s.minutes) + '</span>' +
        '<button class="study-del" data-study-del="' + s.id + '" title="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>' +
        '</div>';
    }).join('');
  }

  /* -------- Study session timer -------- */
  const studyTimer = { startedAt: null, elapsed: 0, subject: '', intervalId: null };

  function studyElapsedSec() {
    return studyTimer.elapsed + (studyTimer.startedAt ? Math.floor((Date.now() - studyTimer.startedAt) / 1000) : 0);
  }

  function studyTimerRender() {
    const sec = studyElapsedSec();
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    $('studyTimer').textContent = pad(h) + ':' + pad(m) + ':' + pad(s);
    const running = !!studyTimer.startedAt;
    $('studyStart').textContent = running ? 'Pause' : (studyTimer.elapsed ? 'Resume' : 'Start');
    $('studyStart').classList.toggle('running', running);
    $('studyStop').disabled = sec < 1;
    $('studyTimerState').textContent = running ? 'running' : (studyTimer.elapsed ? 'paused' : 'idle');
    $('studyTimerState').classList.toggle('on', running);
    const hint = running
      ? 'Studying "' + (studyTimer.subject || 'General') + '" — keep going! Stop when you finish.'
      : (studyTimer.elapsed ? 'Paused. Resume or stop to log ' + Math.max(1, Math.round(studyElapsedSec() / 60)) + 'm.' : 'Start the timer while you study, then stop to log the time automatically.');
    $('studyHint').textContent = hint;
    if ($('studyTimerBtn')) $('studyTimerBtn').textContent = running ? '⏸ Pause' : (studyTimer.elapsed ? '▶ Resume' : '▶ Start session');
  }

  function studyStartToggle() {
    if (studyTimer.startedAt) {
      // pause
      studyTimer.elapsed += Math.floor((Date.now() - studyTimer.startedAt) / 1000);
      studyTimer.startedAt = null;
      clearInterval(studyTimer.intervalId);
      studyTimer.intervalId = null;
    } else {
      const subj = $('studySubject').value.trim();
      if (!studyTimer.elapsed) studyTimer.subject = subj || 'General';
      studyTimer.startedAt = Date.now();
      studyTimer.intervalId = setInterval(studyTimerRender, 1000);
    }
    studyTimerRender();
  }

  function studyStop() {
    const sec = studyElapsedSec();
    if (sec < 1) { toast('No time to log yet'); return; }
    const minutes = Math.max(1, Math.round(sec / 60));
    const subject = studyTimer.subject || $('studySubject').value.trim() || 'General';
    state.study.sessions.push({ id: uid(), subject, minutes, date: todayKey() });
    saveState();
    studyTimerReset();
    toast('Logged ' + fmtDuration(minutes) + ' of ' + subject + ' 🎉');
    renderStudy();
    if (currentView === 'dashboard') renderDashboard();
  }

  function studyTimerReset() {
    clearInterval(studyTimer.intervalId);
    studyTimer.intervalId = null;
    studyTimer.startedAt = null;
    studyTimer.elapsed = 0;
    studyTimer.subject = '';
    studyTimerRender();
  }

  /* -------- Study log modal -------- */
  function openStudyModal() {
    $('studyFormSubject').value = $('studySubject').value.trim();
    $('studyFormDate').value = todayKey();
    $('studyFormMinutes').value = 30;
    const subs = Array.from(new Set(state.study.sessions.map((s) => s.subject))).sort();
    $('studySubjectsList').innerHTML = subs.map((s) => '<option value="' + esc(s) + '">').join('');
    $('studyModal').classList.remove('hidden');
    setTimeout(() => $('studyFormSubject').focus(), 60);
  }

  function saveStudy(e) {
    e.preventDefault();
    const subject = $('studyFormSubject').value.trim();
    const date = $('studyFormDate').value;
    const minutes = parseInt($('studyFormMinutes').value, 10);
    if (!subject) { toast('Please enter a subject'); return; }
    if (!date) { toast('Please pick a date'); return; }
    if (!minutes || minutes < 1) { toast('Enter a valid number of minutes'); return; }
    if (minutes > 1440) { toast('Max is 1440 minutes (24h)'); return; }
    state.study.sessions.push({ id: uid(), subject, minutes, date });
    saveState();
    closeModals();
    renderStudy();
    if (currentView === 'dashboard') renderDashboard();
    toast('Logged ' + fmtDuration(minutes) + ' of ' + subject);
  }

  function changeGoal(delta) {
    let v = Number($('goalInput').value) || 0;
    v = Math.max(0, Math.min(1440, v + delta));
    $('goalInput').value = v;
    state.study.goal = v;
    saveState();
    renderStudy();
    if (currentView === 'dashboard') renderDashboard();
  }

  /* =========================================================
     POMODORO TIMER
     ========================================================= */
  const pomo = { mode: 'focus', left: POMO_DUR.focus, running: false, timerId: null };

  function pomoRender() {
    const m = Math.floor(pomo.left / 60), s = pomo.left % 60;
    $('pomoTime').textContent = pad(m) + ':' + pad(s);
    $('pomoModeLabel').textContent = pomo.mode === 'focus' ? 'Focus' : 'Break';
    $('pomoHint').textContent = pomo.mode === 'focus'
      ? '25 min of deep work, then a 5 min break.'
      : 'Break time — stretch, hydrate, rest your eyes.';
    $('pomoToggle').textContent = pomo.running ? 'Pause' : pomo.left < POMO_DUR[pomo.mode] ? 'Resume' : 'Start';
  }

  function pomoTick() {
    pomo.left--;
    if (pomo.left <= 0) {
      beep();
      pomo.mode = pomo.mode === 'focus' ? 'break' : 'focus';
      pomo.left = POMO_DUR[pomo.mode];
      toast(pomo.mode === 'focus' ? 'Break over — back to focus! 🔥' : 'Focus session complete — take a break! 🎉');
    }
    pomoRender();
  }

  function pomoToggle() {
    if (pomo.running) {
      pomo.running = false;
      clearInterval(pomo.timerId);
    } else {
      pomo.running = true;
      pomo.timerId = setInterval(pomoTick, 1000);
    }
    pomoRender();
  }

  function pomoReset() {
    pomo.running = false;
    clearInterval(pomo.timerId);
    pomo.left = POMO_DUR[pomo.mode];
    pomoRender();
  }

  /* =========================================================
     EVENT LISTENERS
     ========================================================= */
  function init() {
    // nav
    document.querySelectorAll('.nav-btn').forEach((b) =>
      b.addEventListener('click', () => switchView(b.dataset.view)));

    // name
    $('userName').value = state.name || '';
    $('userName').addEventListener('input', (e) => {
      state.name = e.target.value.trim();
      saveState();
      if (currentView === 'dashboard') renderDashboard();
    });

    // reset data
    $('resetData').addEventListener('click', () => {
      if (!confirm('Delete ALL your data (schedule, tasks, habits, journal)? This cannot be undone.')) return;
      localStorage.removeItem(LS_KEY);
      localStorage.removeItem(LS_KEY_LEGACY);
      state = seedState();
      saveState();
      $('userName').value = '';
      pomoReset();
      studyTimerReset();
      journalDate = todayKey();
      switchView('dashboard');
      toast('All data cleared — fresh start!');
    });

    // quick add task (dashboard)
    $('quickTaskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('quickTaskInput');
      if (!inp.value.trim()) return;
      addTask(inp.value.trim(), todayKey(), 'medium');
      inp.value = '';
      saveState();
      toast('Task added for today');
      renderDashboard();
    });

    // week nav (schedule)
    $('weekPrev').addEventListener('click', () => { state.weekOffset--; saveState(); renderSchedule(); });
    $('weekNext').addEventListener('click', () => { state.weekOffset++; saveState(); renderSchedule(); });
    $('weekToday').addEventListener('click', () => { state.weekOffset = 0; saveState(); renderSchedule(); });

    // schedule grid: click empty slot / event
    $('scheduleGrid').addEventListener('click', (e) => {
      const evEl = e.target.closest('.event');
      if (evEl) {
        const ev = state.events.find((x) => x.id === evEl.dataset.eventId);
        if (ev) openEventModal(ev);
        return;
      }
      const bg = e.target.closest('.day-bg');
      if (bg) {
        const col = bg.closest('.sched-day-col');
        const rect = col.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const hourF = HOUR_START + y / SLOT_H;
        const half = Math.max(HOUR_START, Math.min(HOUR_END - 1, Math.round(hourF * 2) / 2));
        openEventModal(null, Number(bg.dataset.day), half * 60);
      }
    });

    // event modal
    $('eventForm').addEventListener('submit', saveEvent);
    $('eventCancel').addEventListener('click', closeModals);
    $('eventDelete').addEventListener('click', deleteEvent);

    // tasks
    $('taskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('taskTitle').value.trim();
      if (!title) return;
      addTask(title, $('taskDate').value || '', $('taskPriority').value);
      $('taskTitle').value = '';
      saveState();
      renderTasks();
      toast('Task added');
    });
    $('taskFilters').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      taskFilter = chip.dataset.f;
      document.querySelectorAll('#taskFilters .chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderTasks();
    });
    $('taskList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const item = btn.closest('.task-item');
      const task = state.tasks.find((t) => t.id === item.dataset.taskId);
      if (!task) return;
      if (btn.dataset.action === 'toggle') {
        task.done = !task.done;
        toast(task.done ? 'Nice! Task completed 🎉' : 'Task reopened');
      } else if (btn.dataset.action === 'del') {
        if (!confirm('Delete "' + task.title + '"?')) return;
        state.tasks = state.tasks.filter((t) => t.id !== task.id);
        toast('Task deleted');
      }
      saveState();
      renderTasks();
      if (currentView === 'dashboard') renderDashboard();
    });

    // habits
    $('addHabitBtn').addEventListener('click', openHabitModal);
    $('habitForm').addEventListener('submit', saveHabit);
    $('habitCancel').addEventListener('click', closeModals);
    $('habitList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-del-habit]');
      if (del) {
        const hb = state.habits.find((h) => h.id === del.dataset.delHabit);
        if (hb && confirm('Delete habit "' + hb.name + '" and its history?')) {
          state.habits = state.habits.filter((h) => h.id !== hb.id);
          saveState();
          renderHabits();
          toast('Habit deleted');
        }
        return;
      }
      const day = e.target.closest('.habit-day');
      if (day) {
        const hb = state.habits.find((h) => h.id === day.dataset.habitId);
        if (hb) {
          if (hb.log[day.dataset.date]) delete hb.log[day.dataset.date];
          else hb.log[day.dataset.date] = true;
          saveState();
          renderHabits();
          if (currentView === 'dashboard') renderDashboard();
        }
      }
    });
    $('habitWeekPrev').addEventListener('click', () => { state.weekOffset--; saveState(); renderHabits(); });
    $('habitWeekNext').addEventListener('click', () => { state.weekOffset++; saveState(); renderHabits(); });

    // dashboard habit toggles
    $('dashHabits').addEventListener('click', (e) => {
      const row = e.target.closest('.dash-habit');
      if (!row) return;
      const hb = state.habits.find((h) => h.id === row.dataset.habitId);
      if (!hb) return;
      const t = todayKey();
      if (hb.log[t]) delete hb.log[t];
      else { hb.log[t] = true; toast('Logged "' + hb.name + '" — nice! 💪'); }
      saveState();
      renderDashboard();
    });

    // journal
    $('journalPrev').addEventListener('click', () => shiftJournalDate(-1));
    $('journalNext').addEventListener('click', () => shiftJournalDate(1));
    $('journalToday').addEventListener('click', () => { journalDate = todayKey(); renderJournal(); });
    $('journalText').addEventListener('input', queueJournalSave);
    $('journalList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-jdel]');
      if (del) {
        if (confirm('Delete this journal entry?')) {
          delete state.journal[del.dataset.jdel];
          saveState();
          if (journalDate === del.dataset.jdel) journalDate = todayKey();
          renderJournal();
          toast('Entry deleted');
        }
        return;
      }
      const ent = e.target.closest('.jentry');
      if (ent) { journalDate = ent.dataset.jdate; renderJournal(); }
    });

    // pomodoro
    $('pomoToggle').addEventListener('click', pomoToggle);
    $('pomoReset').addEventListener('click', pomoReset);

    // study tracker
    $('studyTimerBtn').addEventListener('click', () => { if (currentView === 'study') studyStartToggle(); else switchView('study'); });
    $('studyStart').addEventListener('click', studyStartToggle);
    $('studyStop').addEventListener('click', studyStop);
    $('studyReset').addEventListener('click', () => {
      if (studyElapsedSec() > 0 && !confirm('Discard the current study session timer?')) return;
      studyTimerReset();
    });
    $('addStudyBtn').addEventListener('click', openStudyModal);
    $('studyForm').addEventListener('submit', saveStudy);
    $('studyCancel').addEventListener('click', closeModals);
    $('goalMinus').addEventListener('click', () => changeGoal(-15));
    $('goalPlus').addEventListener('click', () => changeGoal(15));
    $('goalInput').addEventListener('change', () => {
      const v = Math.max(0, Math.min(1440, Number($('goalInput').value) || 0));
      $('goalInput').value = v;
      state.study.goal = v;
      saveState();
      renderStudy();
      if (currentView === 'dashboard') renderDashboard();
    });
    $('studySubject').addEventListener('input', () => {
      if (!studyTimer.startedAt) studyTimer.subject = $('studySubject').value.trim() || 'General';
    });
    $('studyList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-study-del]');
      if (!del) return;
      const s = state.study.sessions.find((x) => x.id === del.dataset.studyDel);
      if (s && confirm('Delete this session (' + fmtDuration(s.minutes) + ' of ' + s.subject + ')?')) {
        state.study.sessions = state.study.sessions.filter((x) => x.id !== s.id);
        saveState();
        renderStudy();
        if (currentView === 'dashboard') renderDashboard();
        toast('Session deleted');
      }
    });
    $('dashStudyGo').addEventListener('click', () => switchView('study'));

    // modals: backdrop click + ESC
    document.querySelectorAll('.modal-backdrop').forEach((m) =>
      m.addEventListener('click', (e) => { if (e.target === m) closeModals(); }));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModals(); });

    // keep "now" line fresh
    setInterval(() => {
      if (currentView === 'schedule' && state.weekOffset === 0) renderSchedule();
      if (currentView === 'dashboard') renderDashboard();
      if (currentView === 'study') renderStudy();
    }, 60000);

    // initial render
    $('userName').value = state.name || '';
    renderDashboard();
    renderSchedule();
    renderTasks();
    renderHabits();
    renderStudy();
    renderJournal();
    pomoRender();
    studyTimerRender();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
