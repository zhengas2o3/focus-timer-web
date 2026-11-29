'use strict';
(() => {
  const KEY = 'focus-timer-web-v1';
  const defaults = { durations: { focus: 25, short: 5, long: 15 }, tasks: [], activeId: null, stats: { sessions: 0, seconds: 0 }, sound: true, theme: 'light' };
  const validMinutes = n => Number.isInteger(n) && n >= 1 && n <= 180;
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      if (!data || typeof data !== 'object') return structuredClone(defaults);
      const state = structuredClone(defaults);
      for (const mode of Object.keys(state.durations)) if (validMinutes(data.durations?.[mode])) state.durations[mode] = data.durations[mode];
      if (Array.isArray(data.tasks)) state.tasks = data.tasks.filter(t => t && typeof t.id === 'string' && typeof t.text === 'string' && t.text.trim()).map(t => ({ id: t.id, text: t.text.slice(0, 160), done: Boolean(t.done) }));
      state.activeId = state.tasks.some(t => t.id === data.activeId && !t.done) ? data.activeId : null;
      if (Number.isSafeInteger(data.stats?.sessions) && data.stats.sessions >= 0) state.stats.sessions = data.stats.sessions;
      if (Number.isFinite(data.stats?.seconds) && data.stats.seconds >= 0) state.stats.seconds = data.stats.seconds;
      state.sound = data.sound !== false;
      state.theme = data.theme === 'dark' ? 'dark' : 'light';
      return state;
    } catch { return structuredClone(defaults); }
  }
  const state = restore();
  const $ = id => document.getElementById(id);
  const names = { focus: 'Focus', short: 'Short Break', long: 'Long Break' };
  const timer = { mode: 'focus', running: false, remaining: state.durations.focus * 60000, total: state.durations.focus * 60000, deadline: 0 };
  let audioContext;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { $('announcement').textContent = 'Device storage is unavailable. Changes will last for this visit.'; }
  }
  function unlockAudio() {
    if (!state.sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) { audioContext ||= new Audio(); audioContext.resume().catch(() => {}); }
    } catch { /* Audio is optional. */ }
  }
  function chime() {
    if (!state.sound || !audioContext || audioContext.state !== 'running') return;
    try {
      [523.25, 659.25, 783.99].forEach((frequency, i) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const start = audioContext.currentTime + i * .22;
        oscillator.type = 'sine'; oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(.09, start + .03);
        gain.gain.exponentialRampToValueAtTime(.001, start + 1.1);
        oscillator.connect(gain); gain.connect(audioContext.destination);
        oscillator.start(start); oscillator.stop(start + 1.2);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      });
    } catch { /* The timer works even when audio is blocked. */ }
  }
  function renderTimer() {
    const seconds = Math.ceil(timer.remaining / 1000);
    const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    $('time-display').textContent = time;
    document.title = `${time} · ${names[timer.mode]}`;
    $('progress-ring').style.strokeDashoffset = String(2 * Math.PI * 126 * (1 - timer.remaining / timer.total));
    $('timer-status').textContent = timer.running ? (timer.mode === 'focus' ? 'Stay with this moment' : 'A little room to recharge') : timer.remaining === 0 ? 'Session complete' : timer.remaining === timer.total ? 'Ready when you are' : 'Paused · take your time';
    $('start-button').textContent = timer.running ? 'Pause' : timer.remaining === 0 ? 'Start again' : `Start ${timer.mode === 'focus' ? 'focus' : 'break'}`;
    for (const mode of Object.keys(names)) $('mode-' + mode).setAttribute('aria-pressed', String(timer.mode === mode));
  }
  function setMode(mode) {
    timer.mode = mode; timer.running = false;
    timer.total = state.durations[mode] * 60000; timer.remaining = timer.total;
    renderTimer();
  }
  function tick() {
    if (!timer.running) return;
    timer.remaining = Math.max(0, timer.deadline - Date.now());
    if (timer.remaining === 0) {
      timer.running = false;
      if (timer.mode === 'focus') { state.stats.sessions++; state.stats.seconds += timer.total / 1000; save(); renderStats(); }
      chime();
      $('announcement').textContent = `${names[timer.mode]} complete. ${timer.mode === 'focus' ? 'Time for a break.' : 'Ready for your next focus session.'}`;
    }
    renderTimer();
  }
  function toggle() {
    unlockAudio(); tick();
    if (timer.running) timer.running = false;
    else { if (timer.remaining === 0) timer.remaining = timer.total; timer.deadline = Date.now() + timer.remaining; timer.running = true; }
    renderTimer();
  }
  function renderStats() {
    $('stat-sessions').textContent = state.stats.sessions;
    $('stat-minutes').textContent = Math.floor(state.stats.seconds / 60);
  }
  function renderTasks() {
    $('task-list').replaceChildren();
    $('task-count').textContent = `${state.tasks.filter(t => !t.done).length} remaining`;
    $('empty-tasks').hidden = state.tasks.length > 0;
    $('active-task').textContent = state.tasks.find(t => t.id === state.activeId)?.text || 'A clear mind. A fresh start.';
    for (const task of state.tasks) {
      const li = document.createElement('li'); li.className = 'task' + (task.done ? ' done' : '');
      const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = task.done; checkbox.setAttribute('aria-label', `Complete ${task.text}`);
      checkbox.addEventListener('change', () => { task.done = checkbox.checked; if (task.done && state.activeId === task.id) state.activeId = null; save(); renderTasks(); });
      const select = document.createElement('button'); select.className = 'task-select'; select.textContent = task.text; select.setAttribute('aria-pressed', String(state.activeId === task.id)); select.setAttribute('aria-label', `Focus on ${task.text}`);
      select.addEventListener('click', () => { if (task.done) return; state.activeId = state.activeId === task.id ? null : task.id; save(); renderTasks(); });
      const remove = document.createElement('button'); remove.className = 'delete'; remove.textContent = '×'; remove.setAttribute('aria-label', `Delete ${task.text}`);
      remove.addEventListener('click', () => { state.tasks = state.tasks.filter(t => t.id !== task.id); if (state.activeId === task.id) state.activeId = null; save(); renderTasks(); });
      li.append(checkbox, select, remove); $('task-list').append(li);
    }
  }
  function renderTheme() {
    document.documentElement.dataset.theme = state.theme;
    const next = state.theme === 'dark' ? 'Light' : 'Dark';
    $('theme-toggle').textContent = `${next} theme`;
    $('theme-toggle').setAttribute('aria-label', `Switch to ${next.toLowerCase()} theme`);
  }
  for (const mode of Object.keys(names)) {
    $('mode-' + mode).addEventListener('click', () => setMode(mode));
    $('duration-' + mode).value = state.durations[mode];
    $('label-' + mode).textContent = `${state.durations[mode]}m`;
  }
  $('start-button').addEventListener('click', toggle);
  $('reset-button').addEventListener('click', () => setMode(timer.mode));
  $('skip-button').addEventListener('click', () => {
    tick();
    setMode(timer.mode === 'focus' ? (state.stats.sessions > 0 && state.stats.sessions % 4 === 0 ? 'long' : 'short') : 'focus');
    $('announcement').textContent = `${names[timer.mode]} ready. Press Start to begin.`;
  });
  $('task-form').addEventListener('submit', event => {
    event.preventDefault(); const text = $('task-input').value.trim(); if (!text) return;
    const task = { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, text, done: false };
    state.tasks.push(task); if (!state.activeId) state.activeId = task.id;
    $('task-input').value = ''; save(); renderTasks(); $('task-input').focus();
  });
  $('settings-form').addEventListener('submit', event => {
    event.preventDefault();
    const durations = Object.fromEntries(Object.keys(names).map(mode => [mode, Number($('duration-' + mode).value)]));
    if (!Object.values(durations).every(validMinutes)) return;
    state.durations = durations; save(); setMode(timer.mode);
    for (const mode of Object.keys(names)) $('label-' + mode).textContent = `${durations[mode]}m`;
    $('announcement').textContent = 'Durations saved. Current timer reset.';
  });
  $('sound-toggle').checked = state.sound;
  $('sound-toggle').addEventListener('change', () => { state.sound = $('sound-toggle').checked; unlockAudio(); save(); });
  $('theme-toggle').addEventListener('click', () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; save(); renderTheme(); });
  document.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, textarea, select, button, a, [contenteditable]')) return;
    if (event.code === 'Space') { event.preventDefault(); toggle(); }
    else if (event.key.toLowerCase() === 'r') { event.preventDefault(); setMode(timer.mode); }
  });
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('focus', tick);
  renderTheme(); renderTasks(); renderStats(); renderTimer();
  setInterval(tick, 200);
})();
