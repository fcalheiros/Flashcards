const DAY_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY = "falexc_flashcards_app_v1";
const VOICE_STORAGE_KEY = "falexc_flashcards_voices_v1";
const SETTINGS_STORAGE_KEY = "falexc_flashcards_settings_v1";

const DEFAULT_STATE = { decks: [] };
const DEFAULT_SETTINGS = { new_limit: 20, review_limit: 200, cutoff_hour: 4 };

let state = loadLocalState();
let voicePrefs = loadVoicePrefs();
let userSettings = loadUserSettings();
let activeDeckId = null;
let editingCardId = null;
let queue = [];
let currentCard = null;
let currentRun = null;
let voices = [];
let ttsUnlocked = false;
let speakTimer = null;
let manualStop = false;
let statusTimer = null;

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function loadLocalState() {
  const parsed = loadJson(STORAGE_KEY, null);
  return parsed && Array.isArray(parsed.decks)
    ? parsed
    : JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function saveLocalState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    setStatus("Erro ao guardar dados locais (espaço insuficiente?).", true);
  }
}

function loadVoicePrefs() { return loadJson(VOICE_STORAGE_KEY, {}); }
function saveVoicePrefs() { try { localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(voicePrefs)); } catch {} }

function clampInt(val, min, max, fallback) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function loadUserSettings() {
  const parsed = loadJson(SETTINGS_STORAGE_KEY, {});
  return {
    new_limit: clampInt(parsed.new_limit, 0, 200, DEFAULT_SETTINGS.new_limit),
    review_limit: clampInt(parsed.review_limit, 0, 1000, DEFAULT_SETTINGS.review_limit),
    cutoff_hour: clampInt(parsed.cutoff_hour, 0, 23, DEFAULT_SETTINGS.cutoff_hour),
  };
}

function saveUserSettings() { try { localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(userSettings)); } catch {} }

function getDeckVoice(deckId) {
  if (!deckId) return "";
  const v = voicePrefs[deckId];
  return typeof v === "string" ? v : "";
}

function setDeckVoice(deckId, voiceName) {
  if (!deckId) return;
  const clean = String(voiceName || "");
  if (clean) voicePrefs[deckId] = clean;
  else delete voicePrefs[deckId];
  saveVoicePrefs();
}

function populateVoices(selectEl, lang, selectedVoice = "") {
  if (!selectEl || !("speechSynthesis" in window)) return;
  voices = window.speechSynthesis.getVoices();
  const target = (lang || "en-US").toLowerCase();
  const prefix = target.split("-")[0];
  const matches = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  const list = matches.length ? matches : voices;
  const hasSaved = Boolean(selectedVoice) && list.some((v) => v.name === selectedVoice);

  selectEl.innerHTML = `<option value="">System default voice</option>`;
  list.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.name;
    opt.textContent = `${v.name} (${v.lang})`;
    if (hasSaved && v.name === selectedVoice) opt.selected = true;
    selectEl.appendChild(opt);
  });
  if (!hasSaved) selectEl.value = "";
}

const views = {
  decks: document.getElementById("decksView"),
  manage: document.getElementById("manageView"),
  history: document.getElementById("historyView"),
  batch: document.getElementById("batchView"),
  io: document.getElementById("ioView"),
  run: document.getElementById("runView"),
  results: document.getElementById("resultsView"),
};

const el = {
  pageTitle: document.getElementById("pageTitle"),
  pageSubtitle: document.getElementById("pageSubtitle"),
  userBadge: document.getElementById("userBadge"),
  navDecksBtn: document.getElementById("navDecksBtn"),
  toggleCreateDeckBtn: document.getElementById("toggleCreateDeckBtn"),
  createDeckPanel: document.getElementById("createDeckPanel"),
  createDeckForm: document.getElementById("createDeckForm"),
  cancelCreateDeckBtn: document.getElementById("cancelCreateDeckBtn"),
  deckNameInput: document.getElementById("deckNameInput"),
  deckLangSelect: document.getElementById("deckLangSelect"),
  decksList: document.getElementById("decksList"),
  manageDeckTitle: document.getElementById("manageDeckTitle"),
  manageDeckMeta: document.getElementById("manageDeckMeta"),
  manageStartRunBtn: document.getElementById("manageStartRunBtn"),
  openHistoryBtn: document.getElementById("openHistoryBtn"),
  toggleBatchJsonBtn: document.getElementById("toggleBatchJsonBtn"),
  toggleManageIoBtn: document.getElementById("toggleManageIoBtn"),
  editDeckBody: document.getElementById("editDeckBody"),
  editDeckMetaForm: document.getElementById("editDeckMetaForm"),
  editDeckNameInput: document.getElementById("editDeckNameInput"),
  editDeckLangSelect: document.getElementById("editDeckLangSelect"),
  addCardForm: document.getElementById("addCardForm"),
  cardFrontInput: document.getElementById("cardFrontInput"),
  cardBackInput: document.getElementById("cardBackInput"),
  cardsList: document.getElementById("cardsList"),
  historyDeckMeta: document.getElementById("historyDeckMeta"),
  historyBackEditBtn: document.getElementById("historyBackEditBtn"),
  historyRunsList: document.getElementById("historyRunsList"),
  batchDeckMeta: document.getElementById("batchDeckMeta"),
  batchBackEditBtn: document.getElementById("batchBackEditBtn"),
  batchJsonInput: document.getElementById("batchJsonInput"),
  applyBatchJsonBtn: document.getElementById("applyBatchJsonBtn"),
  ioDeckMeta: document.getElementById("ioDeckMeta"),
  ioBackEditBtn: document.getElementById("ioBackEditBtn"),
  manageIoTextarea: document.getElementById("manageIoTextarea"),
  manageIoImportBtn: document.getElementById("manageIoImportBtn"),
  manageIoExportBtn: document.getElementById("manageIoExportBtn"),
  manageIoResetBtn: document.getElementById("manageIoResetBtn"),
  runVoiceSelect: document.getElementById("runVoiceSelect"),
  runStats: document.getElementById("runStats"),
  exitRunBtn: document.getElementById("exitRunBtn"),
  frontText: document.getElementById("frontText"),
  backText: document.getElementById("backText"),
  answerSection: document.getElementById("answerSection"),
  showAnswerBtn: document.getElementById("showAnswerBtn"),
  ratingRow: document.getElementById("ratingRow"),
  hintHard: document.getElementById("hintHard"),
  hintGood: document.getElementById("hintGood"),
  hintEasy: document.getElementById("hintEasy"),
  speakBtn: document.getElementById("speakBtn"),
  slowSpeakBtn: document.getElementById("slowSpeakBtn"),
  stopSpeakBtn: document.getElementById("stopSpeakBtn"),
  autoSpeak: document.getElementById("autoSpeak"),
  resultsBackDecksBtn: document.getElementById("resultsBackDecksBtn"),
  statusMsg: document.getElementById("statusMsg"),
  settingsPanel: document.getElementById("settingsPanel"),
  openSettingsBtn: document.getElementById("openSettingsBtn"),
  toggleSettingsBtn: document.getElementById("toggleSettingsBtn"),
  cfgNewLimit: document.getElementById("cfgNewLimit"),
  cfgReviewLimit: document.getElementById("cfgReviewLimit"),
  cfgCutoffHour: document.getElementById("cfgCutoffHour"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
};

function clearStatus() {
  clearTimeout(statusTimer);
  statusTimer = null;
  if (!el.statusMsg) return;
  el.statusMsg.textContent = "";
  el.statusMsg.style.color = "";
}

function setStatus(msg, isError = false, ttlMs = isError ? 6000 : 4000) {
  clearTimeout(statusTimer);
  const target = el.statusMsg || document.getElementById("statusMsg");
  if (!target) return;
  target.textContent = msg || "";
  target.classList.remove("hidden", "d-none", "sr-only");
  target.style.color = isError ? "#ff9c9c" : "";
  if (msg && ttlMs > 0) {
    statusTimer = setTimeout(() => { target.textContent = ""; target.style.color = ""; }, ttlMs);
  }
}

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function getActiveDeck() { return state.decks.find((d) => d.id === activeDeckId) || null; }

function nextSequentialDeckId() {
  let maxN = 0;
  state.decks.forEach((d) => {
    const m = /^deck-(\d+)$/.exec(String(d.id || ""));
    if (m) maxN = Math.max(maxN, parseInt(m[1], 10));
  });
  return `deck-${maxN + 1}`;
}

function setDecksPanel(panel) {
  if (el.createDeckPanel) el.createDeckPanel.classList.toggle("hidden", panel !== "create");
  if (el.settingsPanel) el.settingsPanel.classList.toggle("hidden", panel !== "settings");
}

function deckPayload(d) {
  return JSON.stringify({
    id: d.id, title: d.title, lang: d.lang,
    cards: d.cards, progress: d.progress || {}, runs: d.runs || []
  }, null, 2);
}

function setTtsPlaying(playing) {
  if (el.speakBtn) el.speakBtn.disabled = playing;
  if (el.slowSpeakBtn) el.slowSpeakBtn.disabled = playing;
  if (el.stopSpeakBtn) el.stopSpeakBtn.classList.toggle("hidden", !playing);
}

function stopSpeech() {
  clearTimeout(speakTimer);
  manualStop = true;
  if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch {} }
  setTtsPlaying(false);
}

function speakSafe(text, lang, rate = 1.0, voiceName = "", fromGesture = false) {
  if (!text || !("speechSynthesis" in window)) return;
  if (fromGesture) ttsUnlocked = true;
  clearTimeout(speakTimer);
  manualStop = false;
  setTtsPlaying(true);

  const run = () => {
    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
    } catch {}
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang || "en-US";
    utter.rate = rate;
    const chosen = voiceName ? voices.find((v) => v.name === voiceName) : null;
    if (chosen) utter.voice = chosen;
    utter.onstart = () => { setTtsPlaying(true); setStatus(`Speaking (${rate}x · ${utter.lang})...`, false, 0); };
    utter.onend = () => { setTtsPlaying(false); setStatus(`TTS finished (${utter.lang}).`, false, 1800); };
    utter.onerror = (ev) => {
      const code = ev?.error || "unknown";
      setTtsPlaying(false);
      if (manualStop || code === "interrupted" || code === "canceled") { manualStop = false; clearStatus(); return; }
      setStatus(`TTS error (${code})`, true);
    };
    try { window.speechSynthesis.speak(utter); }
    catch (err) { setTtsPlaying(false); setStatus(`TTS failed: ${err.message}`, true); }
  };

  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    try { window.speechSynthesis.cancel(); } catch {}
    speakTimer = setTimeout(run, 80);
  } else {
    run();
  }
}

function showView(name) {
  stopSpeech();
  clearStatus();
  Object.entries(views).forEach(([k, node]) => { if (node) node.classList.toggle("hidden", k !== name); });
  if (el.navDecksBtn) el.navDecksBtn.classList.toggle("hidden", name === "decks" || name === "run" || name === "results");
  if (el.runVoiceSelect) el.runVoiceSelect.classList.toggle("hidden", name !== "run");

  const d = getActiveDeck();
  if (name === "decks") {
    setDecksPanel(null);
    el.pageTitle.textContent = "Decks";
    el.pageSubtitle.textContent = `${state.decks.length} deck(s) available`;
    renderDecks();
  } else if (name === "manage" && d) {
    el.pageTitle.textContent = d.title;
    el.pageSubtitle.textContent = `${d.id} · ${d.lang} · ${d.cards.length} card(s)`;
    if (el.editDeckBody) el.editDeckBody.classList.remove("hidden");
    renderManage();
  } else if (name === "history" && d) {
    el.pageTitle.textContent = d.title;
    el.pageSubtitle.textContent = "Run history";
    renderHistory();
  } else if (name === "batch" && d) {
    el.pageTitle.textContent = d.title;
    el.pageSubtitle.textContent = "Load JSON batch";
    if (el.batchDeckMeta) el.batchDeckMeta.textContent = `${d.id} · ${d.title}`;
    el.batchJsonInput?.focus();
  } else if (name === "io" && d) {
    el.pageTitle.textContent = d.title;
    el.pageSubtitle.textContent = "Import / Export";
    if (el.ioDeckMeta) el.ioDeckMeta.textContent = `${d.id} · ${d.title}`;
    if (el.manageIoTextarea) el.manageIoTextarea.value = deckPayload(d);
  } else if (name === "run" && d) {
    el.pageTitle.textContent = d.title;
    el.pageSubtitle.textContent = "Focused run";
    populateVoices(el.runVoiceSelect, d.lang, getDeckVoice(d.id));
  } else if (name === "results" && d) {
    el.pageTitle.textContent = d.title;
    el.pageSubtitle.textContent = "Round results";
  }
}

function getStudyDayBoundsMs(nowMs = Date.now(), cutoffHour = userSettings.cutoff_hour) {
  const d = new Date(nowMs);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), cutoffHour, 0, 0, 0);
  if (d < start) start.setDate(start.getDate() - 1);
  return { startMs: start.getTime(), endMs: start.getTime() + DAY_MS };
}

function buildLocalQueue(deck) {
  if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) return [];
  const progress = deck.progress || {};
  const nowMs = Date.now();
  const { startMs, endMs } = getStudyDayBoundsMs(nowMs, userSettings.cutoff_hour);

  const learning = [];
  const dueReviews = [];
  const newCards = [];
  let reviewsDoneToday = 0;
  let newDoneToday = 0;

  for (const c of deck.cards) {
    const p = progress[c.id];
    if (!p || p.state === "new") { newCards.push(c); continue; }
    const lastRev = p.lastReviewedAt || 0;
    const reviewedToday = lastRev >= startMs && lastRev < endMs;

    if (p.state === "learning" || p.state === "relearning") {
      if ((p.due || 0) <= nowMs) learning.push({ card: c, due: p.due || 0 });
    } else if (p.state === "review" || p.reps > 0) {
      if (reviewedToday && p.reps === 1) newDoneToday += 1;
      else if (reviewedToday) reviewsDoneToday += 1;
      if ((p.due || 0) <= endMs) dueReviews.push({ card: c, due: p.due || 0 });
    } else {
      newCards.push(c);
    }
  }

  learning.sort((a, b) => a.due - b.due);
  dueReviews.sort((a, b) => a.due - b.due);

  return [
    ...learning.map((x) => x.card),
    ...dueReviews.slice(0, Math.max(0, userSettings.review_limit - reviewsDoneToday)).map((x) => x.card),
    ...newCards.slice(0, Math.max(0, userSettings.new_limit - newDoneToday)),
  ];
}

function renderDecks() {
  if (!state.decks.length) {
    el.decksList.innerHTML = `<p class="hint">No decks yet. Click "New deck" to create one.</p>`;
    return;
  }
  el.decksList.innerHTML = state.decks.map((d) => {
    const dueCount = buildLocalQueue(d).length;
    return `
      <div class="row">
        <div class="row-main">
          <strong>${escapeHtml(d.title)}</strong>
          <span class="row-sub">${escapeHtml(d.id)} · ${escapeHtml(d.lang)} · ${d.cards.length} cards · ${dueCount} due</span>
        </div>
        <div class="row-actions">
          <button class="btn btn-sm btn-primary" data-act="run" data-id="${escapeHtml(d.id)}" type="button">Start run</button>
          <button class="btn btn-sm" data-act="edit" data-id="${escapeHtml(d.id)}" type="button">Edit</button>
          <button class="btn btn-sm danger" data-act="delete" data-id="${escapeHtml(d.id)}" type="button">Delete</button>
        </div>
      </div>`;
  }).join("");
}

function renderManage() {
  const d = getActiveDeck();
  if (!d) return;
  el.manageDeckTitle.textContent = d.title;
  el.manageDeckMeta.textContent = `ID: ${d.id} · ${d.cards.length} card(s)`;
  el.editDeckNameInput.value = d.title;
  el.editDeckLangSelect.value = d.lang;

  if (!d.cards.length) {
    el.cardsList.innerHTML = `<p class="hint">No cards in this deck yet. Add one above or use "Load JSON batch".</p>`;
    return;
  }
  el.cardsList.innerHTML = d.cards.map((c) => {
    if (editingCardId === c.id) {
      return `
        <div class="row">
          <div class="card-edit-grid">
            <input id="editFront-${escapeHtml(c.id)}" type="text" value="${escapeHtml(c.front)}">
            <input id="editBack-${escapeHtml(c.id)}" type="text" value="${escapeHtml(c.back)}">
          </div>
          <div class="row-actions">
            <button class="btn btn-sm btn-primary" data-cact="save" data-cid="${escapeHtml(c.id)}" type="button">Save</button>
            <button class="btn btn-sm" data-cact="cancel" data-cid="${escapeHtml(c.id)}" type="button">Cancel</button>
          </div>
        </div>`;
    }
    return `
      <div class="row">
        <div class="row-main">
          <strong>${escapeHtml(c.front)}</strong>
          <span class="row-sub">${escapeHtml(c.back)}</span>
        </div>
        <div class="row-actions">
          <button class="btn btn-sm" data-cact="edit" data-cid="${escapeHtml(c.id)}" type="button">Edit</button>
          <button class="btn btn-sm danger" data-cact="remove" data-cid="${escapeHtml(c.id)}" type="button">Remove</button>
        </div>
      </div>`;
  }).join("");
}

function renderHistory() {
  const d = getActiveDeck();
  if (!d) return;
  el.historyDeckMeta.textContent = `${d.id} · ${d.title}`;
  const runs = d.runs || [];
  el.historyRunsList.innerHTML = runs.length
    ? runs.map((r) => `
        <div class="row">
          <span><strong>${escapeHtml(new Date(r.startedAt).toLocaleString())}</strong> (${escapeHtml(r.mode || "due")})</span>
          <span class="row-sub">Total: ${r.total} · Accuracy: ${r.retentionPct}% · Again: ${r.again}</span>
        </div>`).join("")
    : `<p class="hint">No study runs recorded yet.</p>`;
}

function computeSchedule(card, quality) {
  const d = getActiveDeck();
  const prev = (d.progress && d.progress[card.id]) || { reps: 0, interval: 0, ease: 2.5, state: "new", stepIndex: 0, lapses: 0 };
  let reps = prev.reps || 0;
  let ease = prev.ease || 2.5;
  let interval = 0;
  let stateName = prev.state || "new";
  let stepIndex = prev.stepIndex || 0;
  let lapses = prev.lapses || 0;

  if (quality === 1) {
    if (stateName === "review" || reps > 0) lapses += 1;
    reps = 0;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    interval = 0;
    stateName = lapses > 0 ? "relearning" : "learning";
    stepIndex = 0;
  } else {
    reps += 1;
    stateName = "review";
    stepIndex = 0;
    if (quality === 2) {
      ease = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
      interval = reps === 1 ? 1 : Math.max(1, Math.round((prev.interval || 1) * 0.8));
    } else if (quality === 3) {
      interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.max(1, Math.round((prev.interval || 1) * ease));
    } else {
      ease = Number((ease + 0.15).toFixed(2));
      interval = reps === 1 ? 4 : Math.max(4, Math.round((prev.interval || 1) * ease * 1.3));
    }
  }
  return { reps, ease, interval, state: stateName, stepIndex, lapses };
}

const fmtDays = (d) => (d === 0 ? "now" : d === 1 ? "1 day" : `${d} days`);

function startRun() {
  const d = getActiveDeck();
  if (!d || !d.cards.length) { setStatus("This deck has no cards yet.", true); return; }
  d.progress = d.progress || {};
  const queueCards = buildLocalQueue(d);
  if (!queueCards.length) { showView("decks"); setStatus("No cards due today.", false, 5000); return; }
  queue = queueCards;
  currentRun = { runId: `run-${Date.now()}`, startedAt: new Date().toISOString(), mode: "due", total: 0, again: 0, hard: 0, good: 0, easy: 0, retentionPct: 0 };
  showView("run");
  ttsUnlocked = true;
  renderRunCard(true);
}

function renderRunCard(allowAutoSpeak = false) {
  const d = getActiveDeck();
  el.answerSection.classList.add("hidden");
  el.ratingRow.classList.add("hidden");
  el.showAnswerBtn.classList.remove("hidden");
  el.runStats.textContent = `${queue.length} left · round: ${currentRun.total}`;
  if (!queue.length) return finishRun();
  currentCard = queue[0];
  el.frontText.textContent = currentCard.front;
  el.backText.textContent = currentCard.back;
  el.hintHard.textContent = fmtDays(computeSchedule(currentCard, 2).interval);
  el.hintGood.textContent = fmtDays(computeSchedule(currentCard, 3).interval);
  el.hintEasy.textContent = fmtDays(computeSchedule(currentCard, 4).interval);
  const voiceName = getDeckVoice(d.id);
  if (allowAutoSpeak && ttsUnlocked && el.autoSpeak.checked) speakSafe(currentCard.front, d.lang, 1.0, voiceName, false);
}

function finishRun() {
  const d = getActiveDeck();
  if (d && currentRun && currentRun.total > 0) {
    d.runs = d.runs || [];
    d.runs.unshift(currentRun);
    d.runs = d.runs.slice(0, 50);
    saveLocalState();
  }
  document.getElementById("resTotal").textContent = currentRun.total;
  document.getElementById("resRetention").textContent = `${currentRun.retentionPct}%`;
  document.getElementById("resAgain").textContent = currentRun.again;
  document.getElementById("resHard").textContent = currentRun.hard;
  document.getElementById("resGood").textContent = currentRun.good;
  document.getElementById("resEasy").textContent = currentRun.easy;
  showView("results");
}

function rateCard(q) {
  const d = getActiveDeck();
  if (!currentCard || !d) return;
  ttsUnlocked = true;
  const sched = computeSchedule(currentCard, q);
  const now = Date.now();
  d.progress[currentCard.id] = { ...sched, due: sched.interval === 0 ? now : now + sched.interval * DAY_MS, lastQuality: q, lastReviewedAt: now };
  currentRun.total += 1;
  if (q === 1) currentRun.again += 1; else if (q === 2) currentRun.hard += 1; else if (q === 3) currentRun.good += 1; else currentRun.easy += 1;
  currentRun.retentionPct = Math.round(((currentRun.hard + currentRun.good + currentRun.easy) / currentRun.total) * 100);
  saveLocalState();
  queue.shift();
  if (q === 1) queue.splice(Math.min(2, queue.length), 0, currentCard);
  renderRunCard(true);
}

function applySettingsToInputs() {
  if (el.cfgNewLimit) el.cfgNewLimit.value = String(userSettings.new_limit);
  if (el.cfgReviewLimit) el.cfgReviewLimit.value = String(userSettings.review_limit);
  if (el.cfgCutoffHour) el.cfgCutoffHour.value = String(userSettings.cutoff_hour);
}

function saveStudySettings() {
  userSettings = {
    new_limit: clampInt(el.cfgNewLimit?.value, 0, 200, DEFAULT_SETTINGS.new_limit),
    review_limit: clampInt(el.cfgReviewLimit?.value, 0, 1000, DEFAULT_SETTINGS.review_limit),
    cutoff_hour: clampInt(el.cfgCutoffHour?.value, 0, 23, DEFAULT_SETTINGS.cutoff_hour),
  };
  saveUserSettings();
  applySettingsToInputs();
  renderDecks();
  setStatus("Study settings saved locally.", false);
}

el.navDecksBtn?.addEventListener("click", () => showView("decks"));
el.resultsBackDecksBtn?.addEventListener("click", () => showView("decks"));
el.exitRunBtn?.addEventListener("click", () => (currentRun && currentRun.total > 0 ? finishRun() : showView("decks")));
el.toggleCreateDeckBtn?.addEventListener("click", () => setDecksPanel(el.createDeckPanel.classList.contains("hidden") ? "create" : null));
el.cancelCreateDeckBtn?.addEventListener("click", () => setDecksPanel(null));
el.openSettingsBtn?.addEventListener("click", () => {
  const opening = el.settingsPanel.classList.contains("hidden");
  applySettingsToInputs();
  setDecksPanel(opening ? "settings" : null);
});
el.toggleSettingsBtn?.addEventListener("click", () => setDecksPanel(null));
el.saveSettingsBtn?.addEventListener("click", saveStudySettings);

el.runVoiceSelect?.addEventListener("change", () => {
  const d = getActiveDeck();
  if (!d) return;
  setDeckVoice(d.id, el.runVoiceSelect.value);
  setStatus(el.runVoiceSelect.value ? `Voice saved for ${d.id}: ${el.runVoiceSelect.value}` : `Using system default voice for ${d.id}.`);
});

el.createDeckForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = el.deckNameInput.value.trim();
  if (!title) return;
  const deck = { id: nextSequentialDeckId(), title, lang: el.deckLangSelect.value, cards: [], progress: {}, runs: [] };
  state.decks.push(deck);
  saveLocalState();
  el.deckNameInput.value = "";
  setDecksPanel(null);
  el.pageSubtitle.textContent = `${state.decks.length} deck(s) available`;
  renderDecks();
  setStatus(`Created ${deck.id} (${title}).`);
});

el.decksList?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const { act, id } = btn.dataset;
  activeDeckId = id;
  editingCardId = null;
  if (act === "edit") showView("manage");
  else if (act === "run") { ttsUnlocked = true; startRun(); }
  else if (act === "delete") {
    if (!window.confirm(`Delete deck "${id}"?`)) return;
    state.decks = state.decks.filter((d) => d.id !== id);
    delete voicePrefs[id];
    saveVoicePrefs();
    if (activeDeckId === id) activeDeckId = null;
    saveLocalState();
    el.pageSubtitle.textContent = `${state.decks.length} deck(s) available`;
    renderDecks();
    setStatus(`Deleted ${id}.`);
  }
});

el.manageStartRunBtn?.addEventListener("click", () => { ttsUnlocked = true; startRun(); });
el.openHistoryBtn?.addEventListener("click", () => showView("history"));
el.historyBackEditBtn?.addEventListener("click", () => showView("manage"));
el.toggleBatchJsonBtn?.addEventListener("click", () => showView("batch"));
el.batchBackEditBtn?.addEventListener("click", () => showView("manage"));
el.toggleManageIoBtn?.addEventListener("click", () => showView("io"));
el.ioBackEditBtn?.addEventListener("click", () => showView("manage"));

el.applyBatchJsonBtn?.addEventListener("click", () => {
  const d = getActiveDeck();
  if (!d || !el.batchJsonInput) return;
  try {
    const parsed = JSON.parse(el.batchJsonInput.value.trim());
    const arr = Array.isArray(parsed) ? parsed : parsed.cards;
    if (!Array.isArray(arr)) throw new Error("Expected JSON array or {cards:[...]}.");
    const added = arr.map((c, i) => ({
      id: String(c.id || `b-${Date.now()}-${i + 1}`),
      front: String(c.front ?? c.q ?? "").trim(),
      back: String(c.back ?? c.a ?? "").trim(),
    })).filter((c) => c.front && c.back);
    if (!added.length) throw new Error("No valid cards found.");
    d.cards.push(...added);
    saveLocalState();
    el.batchJsonInput.value = "";
    showView("manage");
    setStatus(`Added ${added.length} card(s).`);
  } catch (err) { setStatus(`JSON batch error: ${err.message}`, true); }
});

el.manageIoExportBtn?.addEventListener("click", async () => {
  const d = getActiveDeck();
  if (!d || !el.manageIoTextarea) return;
  const payload = deckPayload(d);
  el.manageIoTextarea.value = payload;
  try { await navigator.clipboard.writeText(payload); setStatus(`Exported ${d.id} to box & clipboard.`); }
  catch { setStatus(`Exported ${d.id} to box.`); }
});

el.manageIoImportBtn?.addEventListener("click", () => {
  const d = getActiveDeck();
  if (!d || !el.manageIoTextarea) return;
  try {
    const raw = el.manageIoTextarea.value.trim();
    if (!raw) throw new Error("Empty input.");
    let incoming = [];
    if (raw.startsWith("{") || raw.startsWith("[")) {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.cards) ? parsed.cards : null);
      if (!list) throw new Error("JSON must be an array or {cards:[...]}.");
      incoming = list.map((c, i) => ({
        id: String(c.id || `card-${Date.now()}-${i + 1}`),
        front: String(c.front ?? c.q ?? "").trim(),
        back: String(c.back ?? c.a ?? "").trim(),
      })).filter((c) => c.front && c.back);
    } else {
      incoming = raw.split(/\r?\n/).map((line, i) => {
        const p = line.split(";");
        if (p.length < 2) return null;
        const front = p[0].trim();
        const back = p.slice(1).join(";").trim();
        return front && back ? { id: `card-${Date.now()}-${i + 1}`, front, back } : null;
      }).filter(Boolean);
    }
    if (!incoming.length) throw new Error("No valid cards found.");
    const ids = new Set((d.cards || []).map((c) => c.id));
    for (const card of incoming) {
      while (ids.has(card.id)) card.id = `${card.id}-dup`;
      ids.add(card.id);
      d.cards.push(card);
    }
    saveLocalState();
    showView("manage");
    setStatus(`Imported ${incoming.length} card(s) into ${d.id}.`);
  } catch (err) { setStatus(`Import failed: ${err.message}`, true); }
});

el.manageIoResetBtn?.addEventListener("click", () => {
  const d = getActiveDeck();
  if (!d || !window.confirm(`Reset progress and runs for ${d.title}?`)) return;
  d.progress = {};
  d.runs = [];
  saveLocalState();
  if (el.manageIoTextarea) el.manageIoTextarea.value = deckPayload(d);
  setStatus(`Reset progress and runs for ${d.id}.`);
});

el.editDeckMetaForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const d = getActiveDeck();
  if (!d) return;
  d.title = el.editDeckNameInput.value.trim() || d.title;
  d.lang = el.editDeckLangSelect.value;
  saveLocalState();
  renderManage();
  setStatus("Deck updated.");
});

el.addCardForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const d = getActiveDeck();
  if (!d) return;
  const front = el.cardFrontInput.value.trim();
  const back = el.cardBackInput.value.trim();
  if (!front || !back) return;
  d.cards.push({ id: `u-${Date.now()}`, front, back });
  saveLocalState();
  el.cardFrontInput.value = "";
  el.cardBackInput.value = "";
  renderManage();
  setStatus("Card added.");
});

el.cardsList?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-cact]");
  const d = getActiveDeck();
  if (!btn || !d) return;
  const { cact, cid } = btn.dataset;
  if (cact === "edit") { editingCardId = cid; renderManage(); }
  else if (cact === "cancel") { editingCardId = null; renderManage(); }
  else if (cact === "save") {
    const card = d.cards.find((c) => c.id === cid);
    const front = document.getElementById(`editFront-${cid}`)?.value.trim() || "";
    const back = document.getElementById(`editBack-${cid}`)?.value.trim() || "";
    if (card && front && back) { card.front = front; card.back = back; }
    editingCardId = null;
    saveLocalState();
    renderManage();
    setStatus("Card updated.");
  } else if (cact === "remove") {
    if (!window.confirm("Remove this card?")) return;
    d.cards = d.cards.filter((c) => c.id !== cid);
    if (d.progress) delete d.progress[cid];
    saveLocalState();
    renderManage();
    setStatus("Card removed.");
  }
});

el.speakBtn?.addEventListener("click", () => {
  const d = getActiveDeck();
  if (currentCard && d) speakSafe(currentCard.front, d.lang, 1.0, getDeckVoice(d.id), true);
});
el.slowSpeakBtn?.addEventListener("click", () => {
  const d = getActiveDeck();
  if (currentCard && d) speakSafe(currentCard.front, d.lang, 0.75, getDeckVoice(d.id), true);
});
el.stopSpeakBtn?.addEventListener("click", () => { stopSpeech(); setStatus("TTS stopped."); });
el.showAnswerBtn?.addEventListener("click", () => {
  if (!currentCard) return;
  ttsUnlocked = true;
  el.answerSection.classList.remove("hidden");
  el.showAnswerBtn.classList.add("hidden");
  el.ratingRow.classList.remove("hidden");
});
el.ratingRow?.addEventListener("click", (e) => {
  const btn = e.target.closest(".rate");
  if (btn) rateCard(parseInt(btn.dataset.q, 10));
});

document.addEventListener("keydown", (e) => {
  if (views.run.classList.contains("hidden")) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
  if (e.code === "Space" && !el.showAnswerBtn.classList.contains("hidden")) { e.preventDefault(); el.showAnswerBtn.click(); }
  else if (e.key.toLowerCase() === "r" && currentCard) { const d = getActiveDeck(); if (d && !el.speakBtn.disabled) speakSafe(currentCard.front, d.lang, 1.0, getDeckVoice(d.id), true); }
  else if (e.key.toLowerCase() === "s" && currentCard) { const d = getActiveDeck(); if (d && !el.slowSpeakBtn.disabled) speakSafe(currentCard.front, d.lang, 0.75, getDeckVoice(d.id), true); }
  else if (e.key.toLowerCase() === "x" && !el.stopSpeakBtn.classList.contains("hidden")) { stopSpeech(); clearStatus(); }
  else if (!el.ratingRow.classList.contains("hidden") && ["1", "2", "3", "4"].includes(e.key)) rateCard(parseInt(e.key, 10));
});

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    const d = getActiveDeck();
    if (d && !views.run.classList.contains("hidden")) populateVoices(el.runVoiceSelect, d.lang, getDeckVoice(d.id));
  };
}

applySettingsToInputs();
showView("decks");
