import { BUILTIN_SCENARIOS, cloneScenario } from './scenarios.js';
import {
  loadSettings,
  saveSettings,
  loadCustomScenarios,
  saveCustomScenarios,
  loadSessions,
  saveSessions,
  loadActiveSessionId,
  saveActiveSessionId,
  loadPhrasebook,
  savePhrasebook,
  exportAllData,
  importAllData,
  buildTranscriptMarkdown,
  downloadTextFile
} from './storage.js';
import {
  evaluateObjectives,
  analyzeUserTurn,
  generateContextualHints,
  generateDebriefReport
} from './coach.js';
import { generatePartnerReply, explainOrTranslateMessage } from './engine.js';
import {
  getVoices,
  onVoicesChanged,
  speakText,
  stopSpeaking,
  isSpeechRecognitionSupported,
  createRecognizer
} from './speech.js';

const state = {
  settings: loadSettings(),
  customScenarios: loadCustomScenarios(),
  sessions: loadSessions(),
  phrasebook: loadPhrasebook(),
  activeSessionId: loadActiveSessionId(),
  categoryFilter: 'all',
  searchQuery: '',
  isGenerating: false,
  recognizer: null,
  isRecording: false
};

const $ = id => document.getElementById(id);

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function getAllScenarios() {
  return [...state.customScenarios, ...BUILTIN_SCENARIOS];
}

function getScenarioById(id) {
  return getAllScenarios().find(s => s.id === id) || BUILTIN_SCENARIOS[0];
}

function getActiveSession() {
  return state.sessions.find(s => s.id === state.activeSessionId) || null;
}

function showToast(msg, duration = 2600) {
  const toast = $('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), duration);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.settings.theme || 'light');
  $('theme-icon').textContent = state.settings.theme === 'dark' ? '☀️' : '🌙';
}

function updateModePill() {
  const labels = {
    builtin: 'Built-in Partner',
    gemini: `Gemini (${state.settings.model || 'gemini-2.5-flash'})`,
    openai: `OpenAI (${state.settings.model || 'gpt-4o-mini'})`,
    ollama: `Ollama (${state.settings.model || 'llama3.2'})`
  };
  $('active-mode-label').textContent = labels[state.settings.provider] || 'Built-in Partner';
}

function ensureInitialSession() {
  if (!getActiveSession()) {
    if (state.sessions.length > 0) {
      state.activeSessionId = state.sessions[0].id;
      saveActiveSessionId(state.activeSessionId);
    } else {
      startNewSession(BUILTIN_SCENARIOS[0].id);
    }
  }
}

function startNewSession(scenarioId) {
  const scenario = cloneScenario(getScenarioById(scenarioId));
  const session = {
    id: uid('sess'),
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    characterName: scenario.characterName,
    difficulty: scenario.difficulty,
    mood: scenario.moodLabel || 'Welcoming',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    objectives: (scenario.objectives || []).map(o => ({ ...o, done: false })),
    messages: [
      {
        id: uid('msg'),
        role: 'assistant',
        text: scenario.openingLine,
        timestamp: Date.now()
      }
    ]
  };
  state.sessions.unshift(session);
  state.activeSessionId = session.id;
  saveSessions(state.sessions);
  saveActiveSessionId(session.id);
  hideHints();
  renderAll();
}

function updateSession(session) {
  session.updatedAt = Date.now();
  const idx = state.sessions.findIndex(s => s.id === session.id);
  if (idx !== -1) state.sessions[idx] = session;
  saveSessions(state.sessions);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMessageHtml(text) {
  const safe = escapeHtml(text);
  // Render *action* segments in italic stage-action styling and preserve line breaks
  return safe
    .replace(/\*([^*]+)\*/g, '<span class="stage-action">*$1*</span>')
    .replace(/\n/g, '<br>');
}

// ---------------- Rendering ----------------

function renderAll() {
  renderScenarios();
  renderSessions();
  renderStage();
  renderCoachPanel();
  renderPhrasebookBadge();
  updateModePill();
}

function renderScenarios() {
  const container = $('scenario-list');
  const activeSession = getActiveSession();
  const query = state.searchQuery.trim().toLowerCase();

  const filtered = getAllScenarios().filter(sc => {
    const matchesCat = state.categoryFilter === 'all' || sc.category === state.categoryFilter;
    const hay = `${sc.title} ${sc.characterName} ${sc.characterRole} ${sc.language} ${sc.category}`.toLowerCase();
    return matchesCat && (!query || hay.includes(query));
  });

  if (filtered.length === 0) {
    container.innerHTML = '<p class="muted-text">No scenarios match your filter. Try creating a custom one!</p>';
    return;
  }

  container.innerHTML = filtered.map(sc => {
    const isActive = activeSession?.scenarioId === sc.id;
    const isCustom = Boolean(sc.isCustom);
    return `
      <div class="scenario-card ${isActive ? 'active' : ''}" data-scenario-id="${escapeHtml(sc.id)}">
        <div class="scenario-card-top">
          <div class="scenario-card-title">
            <span>${escapeHtml(sc.avatar || '🎭')}</span>
            <span>${escapeHtml(sc.title)}</span>
          </div>
          ${isCustom ? `
            <div class="btn-row">
              <button class="icon-btn-sm" data-edit-scenario="${escapeHtml(sc.id)}" title="Edit scenario">✏️</button>
              <button class="icon-btn-sm" data-delete-scenario="${escapeHtml(sc.id)}" title="Delete scenario">🗑️</button>
            </div>
          ` : ''}
        </div>
        <div class="scenario-card-desc">${escapeHtml(sc.characterName)} · ${escapeHtml(sc.characterRole)}</div>
        <div class="scenario-card-meta">
          <span class="pill pill-neutral">${escapeHtml(sc.language)}</span>
          <span class="pill ${sc.difficulty === 'Advanced' ? 'pill-warm' : 'pill-accent'}">${escapeHtml(sc.difficulty)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderSessions() {
  const list = $('session-list');
  $('sessions-summary').textContent = `${state.sessions.length} saved session${state.sessions.length === 1 ? '' : 's'}`;

  if (state.sessions.length === 0) {
    list.innerHTML = '<p class="muted-text">No saved sessions yet.</p>';
    return;
  }

  list.innerHTML = state.sessions.map(sess => {
    const sc = getScenarioById(sess.scenarioId);
    const active = sess.id === state.activeSessionId;
    const userTurns = (sess.messages || []).filter(m => m.role === 'user').length;
    const done = (sess.objectives || []).filter(o => o.done).length;
    const total = (sess.objectives || []).length;
    return `
      <div class="scenario-card ${active ? 'active' : ''}" data-session-id="${escapeHtml(sess.id)}">
        <div class="scenario-card-top">
          <div class="scenario-card-title">
            <span>${escapeHtml(sc.avatar || '🎭')}</span>
            <span>${escapeHtml(sess.scenarioTitle)}</span>
          </div>
          <button class="icon-btn-sm" data-delete-session="${escapeHtml(sess.id)}" title="Delete session">✕</button>
        </div>
        <div class="scenario-card-desc">${userTurns} turns · ${new Date(sess.updatedAt).toLocaleDateString()}</div>
        <div class="scenario-card-meta">
          <span class="pill pill-neutral">${escapeHtml(sess.difficulty || sc.difficulty)}</span>
          ${total ? `<span class="pill pill-success">${done}/${total} goals</span>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderStage() {
  const session = getActiveSession();
  const scenario = getScenarioById(session?.scenarioId);

  $('stage-avatar').textContent = scenario.avatar || '🎭';
  $('stage-character-name').textContent = scenario.characterName;
  $('stage-character-role').textContent = `${scenario.characterRole} — ${scenario.title}`;
  $('stage-difficulty-badge').textContent = session?.difficulty || scenario.difficulty;
  $('stage-language-badge').textContent = scenario.language;

  $('brief-setting').textContent = scenario.setting;
  $('brief-user-role').textContent = scenario.userRole;
  $('brief-persona-style').textContent = scenario.persona || 'Natural conversational partner.';

  $('toggle-autospeak').checked = Boolean(state.settings.autoSpeak);
  $('select-difficulty').value = session?.difficulty || scenario.difficulty || 'Intermediate';
  $('partner-mood-label').textContent = session?.mood || scenario.moodLabel || 'Engaged';

  const userTurns = (session?.messages || []).filter(m => m.role === 'user').length;
  $('turn-counter').textContent = `Turn ${userTurns}`;

  renderMessages(session, scenario);
}

function renderMessages(session, scenario) {
  const log = $('chat-messages');
  const messages = session?.messages || [];

  log.innerHTML = messages.map((msg, idx) => {
    const isUser = msg.role === 'user';
    const speaker = isUser ? 'You' : scenario.characterName;
    const avatar = isUser ? '🧑' : (scenario.avatar || '🎭');
    const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const actionsHtml = isUser
      ? `
        <div class="msg-actions">
          <button class="msg-action-btn" data-edit-msg="${escapeHtml(msg.id)}">✏️ Edit & Retry</button>
          <button class="msg-action-btn" data-copy-msg="${escapeHtml(msg.id)}">📋 Copy</button>
        </div>
      `
      : `
        <div class="msg-actions">
          <button class="msg-action-btn" data-speak-msg="${escapeHtml(msg.id)}">🔊 Listen</button>
          <button class="msg-action-btn" data-explain-msg="${escapeHtml(msg.id)}">🔍 Breakdown</button>
          <button class="msg-action-btn" data-save-msg="${escapeHtml(msg.id)}">⭐ Save Phrase</button>
          ${idx === messages.length - 1 && idx > 0 ? `<button class="msg-action-btn" data-retry-msg="${escapeHtml(msg.id)}">🔄 Regenerate</button>` : ''}
        </div>
      `;

    return `
      <div class="msg-row ${isUser ? 'user' : 'assistant'}">
        <div class="avatar" aria-hidden="true">${avatar}</div>
        <div class="msg-bubble">
          <div class="msg-meta">
            <strong>${escapeHtml(speaker)}</strong>
            <span>${time}</span>
          </div>
          <div class="msg-text">${formatMessageHtml(msg.text)}</div>
          ${msg.breakdown ? `<div class="feedback-suggestion" style="margin-top:0.5rem;">${escapeHtml(msg.breakdown).replace(/\n/g, '<br>')}</div>` : ''}
          ${actionsHtml}
        </div>
      </div>
    `;
  }).join('');

  if (state.isGenerating) {
    log.insertAdjacentHTML('beforeend', `
      <div class="msg-row assistant">
        <div class="avatar">${escapeHtml(scenario.avatar || '🎭')}</div>
        <div class="msg-bubble">
          <div class="typing-indicator"><span></span><span></span><span></span></div>
        </div>
      </div>
    `);
  }

  log.scrollTop = log.scrollHeight;
}

function renderCoachPanel() {
  const session = getActiveSession();
  const userMessages = (session?.messages || []).filter(m => m.role === 'user' && m.analysis);
  const latest = userMessages[userMessages.length - 1]?.analysis;

  if (!latest) {
    $('coach-readiness-score').textContent = '—';
    $('metric-clarity').style.width = '0%';
    $('metric-tone').style.width = '0%';
    $('metric-engagement').style.width = '0%';
    $('latest-feedback-content').innerHTML = '<div class="feedback-empty">Send your first message to receive real-time feedback on tone, clarity, natural phrasing, and roleplay alignment.</div>';
  } else {
    const avgScore = Math.round(userMessages.reduce((s, m) => s + m.analysis.overall, 0) / userMessages.length);
    $('coach-readiness-score').textContent = `${avgScore}%`;
    $('metric-clarity').style.width = `${latest.clarity}%`;
    $('metric-tone').style.width = `${latest.tone}%`;
    $('metric-engagement').style.width = `${latest.engagement}%`;

    $('latest-feedback-content').innerHTML = `
      <div class="feedback-badge-row">
        <span class="pill pill-accent">${escapeHtml(latest.toneTag)} (${latest.overall}%)</span>
        <span class="pill pill-neutral">${latest.wordCount} words</span>
        ${latest.hasAction ? '<span class="pill pill-success">*Action* used</span>' : ''}
      </div>
      <div class="feedback-block">
        ${latest.tips.map(t => `<div>• ${escapeHtml(t)}</div>`).join('')}
        <div class="feedback-suggestion">
          <strong>Try phrasing like:</strong><br>${escapeHtml(latest.alternative)}
        </div>
      </div>
    `;
  }

  // Objectives
  const objectives = session?.objectives || [];
  const doneCount = objectives.filter(o => o.done).length;
  $('goals-progress-text').textContent = `${doneCount} / ${objectives.length}`;
  $('objectives-list').innerHTML = objectives.map((obj, idx) => `
    <li class="objective-item ${obj.done ? 'done' : ''}" data-toggle-objective="${idx}">
      <input type="checkbox" ${obj.done ? 'checked' : ''} aria-label="${escapeHtml(obj.text)}" />
      <span>${escapeHtml(obj.text)}</span>
    </li>
  `).join('');
}

function renderPhrasebookBadge() {
  $('phrasebook-count').textContent = String(state.phrasebook.length);
}

// ---------------- Conversation Flow ----------------

async function handleSendMessage(rawText) {
  const text = rawText.trim();
  if (!text || state.isGenerating) return;

  const session = getActiveSession();
  const scenario = getScenarioById(session.scenarioId);

  const { updatedObjectives, newlyCompleted } = evaluateObjectives(text, session.objectives);
  session.objectives = updatedObjectives;

  const analysis = analyzeUserTurn(text, scenario, session);
  session.messages.push({
    id: uid('msg'),
    role: 'user',
    text,
    analysis,
    timestamp: Date.now()
  });

  updateSession(session);
  $('chat-input').value = '';
  hideHints();

  if (newlyCompleted.length > 0) {
    showToast(`Objective completed: ${newlyCompleted[0]}`);
  }

  await triggerPartnerResponse(session, scenario);
}

async function triggerPartnerResponse(session, scenario) {
  state.isGenerating = true;
  renderStage();
  renderCoachPanel();

  try {
    const reply = await generatePartnerReply({ scenario, session, settings: state.settings });
    session.mood = reply.mood || session.mood;
    session.messages.push({
      id: uid('msg'),
      role: 'assistant',
      text: reply.text,
      timestamp: Date.now()
    });
    updateSession(session);

    if (state.settings.autoSpeak) {
      speakText(reply.text, {
        voiceURI: state.settings.voiceURI,
        rate: state.settings.speechRate,
        language: scenario.language
      });
    }
  } catch (err) {
    showToast(err.message || 'Failed to generate reply', 4000);
  } finally {
    state.isGenerating = false;
    renderAll();
  }
}

function showHints() {
  const session = getActiveSession();
  const scenario = getScenarioById(session.scenarioId);
  const hints = generateContextualHints(scenario, session);
  $('hints-list').innerHTML = hints.map(h => `
    <button type="button" class="hint-chip" data-hint-text="${escapeHtml(h.text)}">
      <strong>${escapeHtml(h.level)}</strong>
      <span>${escapeHtml(h.text)}</span>
    </button>
  `).join('');
  $('hints-bar').classList.remove('hidden');
}

function hideHints() {
  $('hints-bar').classList.add('hidden');
}

// ---------------- Modals ----------------

function openModal(modalId) {
  $('modal-backdrop').classList.remove('hidden');
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  $(modalId).classList.remove('hidden');
}

function closeModals() {
  $('modal-backdrop').classList.add('hidden');
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
}

function openScenarioModal(existing = null) {
  $('modal-scenario-title').textContent = existing ? 'Edit Custom Scenario' : 'Create Custom Roleplay Scenario';
  $('edit-scenario-id').value = existing?.id || '';
  $('sc-title').value = existing?.title || '';
  $('sc-category').value = existing?.category || 'everyday';
  $('sc-avatar').value = existing?.avatar || '🎭';
  $('sc-language').value = existing?.language || 'English';
  $('sc-difficulty').value = existing?.difficulty || 'Intermediate';
  $('sc-char-name').value = existing?.characterName || '';
  $('sc-char-role').value = existing?.characterRole || '';
  $('sc-user-role').value = existing?.userRole || '';
  $('sc-setting').value = existing?.setting || '';
  $('sc-persona').value = existing?.persona || '';
  $('sc-opening').value = existing?.openingLine || '';
  $('sc-objectives').value = existing?.objectives?.map(o => o.text).join('\n') || '';
  openModal('modal-scenario');
}

function openSettingsModal() {
  const s = state.settings;
  $('setting-provider').value = s.provider || 'builtin';
  $('setting-api-key').value = s.apiKey || '';
  $('setting-model').value = s.model || '';
  $('setting-base-url').value = s.baseUrl || 'https://api.openai.com/v1';
  $('setting-temperature').value = s.temperature ?? 0.7;
  $('temp-value').textContent = String(s.temperature ?? 0.7);
  $('setting-speech-rate').value = s.speechRate ?? 1.0;
  $('rate-value').textContent = String(s.speechRate ?? 1.0);
  $('setting-stage-directions').checked = s.stageDirections !== false;
  populateVoiceSelect();
  syncProviderFields();
  openModal('modal-settings');
}

function syncProviderFields() {
  const provider = $('setting-provider').value;
  $('provider-api-fields').classList.toggle('hidden', provider === 'builtin');
  $('wrap-api-key').classList.toggle('hidden', provider === 'ollama');
  $('wrap-base-url').classList.toggle('hidden', provider === 'gemini');
  if (provider === 'gemini' && !$('setting-model').value) $('setting-model').placeholder = 'gemini-2.5-flash';
  if (provider === 'openai' && !$('setting-model').value) $('setting-model').placeholder = 'gpt-4o-mini';
  if (provider === 'ollama') {
    if (!$('setting-model').value) $('setting-model').placeholder = 'llama3.2';
    if ($('setting-base-url').value === 'https://api.openai.com/v1') {
      $('setting-base-url').value = 'http://localhost:11434';
    }
  }
}

function populateVoiceSelect() {
  const select = $('setting-voice');
  const voices = getVoices();
  select.innerHTML = '<option value="">System Default Voice</option>' + voices.map(v =>
    `<option value="${escapeHtml(v.voiceURI)}" ${v.voiceURI === state.settings.voiceURI ? 'selected' : ''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`
  ).join('');
}

function openPhrasebookModal() {
  const list = $('phrasebook-list');
  if (state.phrasebook.length === 0) {
    list.innerHTML = '<p class="muted-text">No saved phrases yet. Click ⭐ Save Phrase on any reply or add one from the Live Coach panel.</p>';
  } else {
    list.innerHTML = state.phrasebook.map(p => `
      <div class="phrase-item">
        <div>
          <strong>${escapeHtml(p.phrase)}</strong>
          ${p.note ? `<div class="muted-text">${escapeHtml(p.note)}</div>` : ''}
          <div class="small-note muted-text">${escapeHtml(p.scenarioTitle || 'General')} · ${new Date(p.createdAt).toLocaleDateString()}</div>
        </div>
        <div class="btn-row">
          <button class="icon-btn-sm" data-speak-phrase="${escapeHtml(p.phrase)}" title="Listen">🔊</button>
          <button class="icon-btn-sm" data-delete-phrase="${escapeHtml(p.id)}" title="Delete">🗑️</button>
        </div>
      </div>
    `).join('');
  }
  openModal('modal-phrasebook');
}

function openDebriefModal() {
  const session = getActiveSession();
  const scenario = getScenarioById(session.scenarioId);
  const report = generateDebriefReport(session, scenario);

  $('debrief-body').innerHTML = `
    <div class="debrief-grid">
      <div class="debrief-stat">
        <div class="val">${report.overallScore}%</div>
        <div class="lbl">Readiness Score</div>
      </div>
      <div class="debrief-stat">
        <div class="val">${report.doneCount}/${report.totalObjectives}</div>
        <div class="lbl">Objectives Met</div>
      </div>
      <div class="debrief-stat">
        <div class="val">${report.turns} turns</div>
        <div class="lbl">${report.totalWords} words (${report.vocabRichness}% unique)</div>
      </div>
    </div>
    <div class="form-stack">
      <div class="coach-card">
        <h3>Score Breakdown</h3>
        <p class="muted-text">Clarity: <strong>${report.avgClarity}%</strong> · Tone Fit: <strong>${report.avgTone}%</strong> · Engagement: <strong>${report.avgEngagement}%</strong></p>
      </div>
      <div class="coach-card">
        <h3>Key Strengths</h3>
        <ul>${report.strengths.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
      </div>
      <div class="coach-card">
        <h3>Next Focus Areas</h3>
        <ul>${report.improvements.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
      </div>
    </div>
  `;
  openModal('modal-debrief');
}

function addPhrase(phrase, note = '') {
  const clean = phrase.trim();
  if (!clean) return;
  const session = getActiveSession();
  state.phrasebook.unshift({
    id: uid('phr'),
    phrase: clean,
    note: note.trim(),
    scenarioTitle: session?.scenarioTitle || 'General',
    createdAt: Date.now()
  });
  savePhrasebook(state.phrasebook);
  renderPhrasebookBadge();
  showToast('Saved to Phrasebook');
}

// ---------------- Event Bindings ----------------

function bindEvents() {
  // Responsive Drawers
  $('btn-toggle-sidebar').addEventListener('click', () => $('sidebar-panel').classList.toggle('open'));
  $('btn-toggle-coach').addEventListener('click', () => $('coach-panel').classList.toggle('open'));

  // Theme Toggle
  $('btn-theme').addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings(state.settings);
    applyTheme();
  });

  // Sidebar Tabs
  document.querySelectorAll('[data-sidebar-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-sidebar-tab]').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      const tab = btn.dataset.sidebarTab;
      $('sidebar-scenarios-view').classList.toggle('hidden', tab !== 'scenarios');
      $('sidebar-sessions-view').classList.toggle('hidden', tab !== 'sessions');
    });
  });

  // Coach Tabs
  document.querySelectorAll('[data-coach-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-coach-tab]').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      const tab = btn.dataset.coachTab;
      $('coach-feedback-view').classList.toggle('hidden', tab !== 'coach');
      $('coach-goals-view').classList.toggle('hidden', tab !== 'goals');
    });
  });

  // Search & Category Filters
  $('scenario-search').addEventListener('input', e => {
    state.searchQuery = e.target.value;
    renderScenarios();
  });

  $('category-filters').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#category-filters .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    state.categoryFilter = chip.dataset.category;
    renderScenarios();
  });

  // Scenario Click / Edit / Delete
  $('scenario-list').addEventListener('click', e => {
    const editBtn = e.target.closest('[data-edit-scenario]');
    if (editBtn) {
      e.stopPropagation();
      const sc = state.customScenarios.find(c => c.id === editBtn.dataset.editScenario);
      if (sc) openScenarioModal(sc);
      return;
    }
    const delBtn = e.target.closest('[data-delete-scenario]');
    if (delBtn) {
      e.stopPropagation();
      state.customScenarios = state.customScenarios.filter(c => c.id !== delBtn.dataset.deleteScenario);
      saveCustomScenarios(state.customScenarios);
      renderScenarios();
      showToast('Custom scenario deleted');
      return;
    }
    const card = e.target.closest('[data-scenario-id]');
    if (card) {
      startNewSession(card.dataset.scenarioId);
      $('sidebar-panel').classList.remove('open');
    }
  });

  // Session History Click / Delete
  $('session-list').addEventListener('click', e => {
    const delBtn = e.target.closest('[data-delete-session]');
    if (delBtn) {
      e.stopPropagation();
      state.sessions = state.sessions.filter(s => s.id !== delBtn.dataset.deleteSession);
      if (state.activeSessionId === delBtn.dataset.deleteSession) {
        state.activeSessionId = state.sessions[0]?.id || null;
      }
      saveSessions(state.sessions);
      ensureInitialSession();
      renderAll();
      return;
    }
    const card = e.target.closest('[data-session-id]');
    if (card) {
      state.activeSessionId = card.dataset.sessionId;
      saveActiveSessionId(state.activeSessionId);
      $('sidebar-panel').classList.remove('open');
      renderAll();
    }
  });

  $('btn-clear-sessions').addEventListener('click', () => {
    state.sessions = [];
    state.activeSessionId = null;
    saveSessions([]);
    ensureInitialSession();
    renderAll();
    showToast('History cleared');
  });

  // Stage Controls
  $('btn-scene-brief').addEventListener('click', () => {
    $('scene-brief-drawer').classList.toggle('hidden');
  });

  $('btn-restart-session').addEventListener('click', () => {
    const sess = getActiveSession();
    if (sess) startNewSession(sess.scenarioId);
    showToast('Started a fresh run');
  });

  $('btn-export-chat').addEventListener('click', () => {
    const sess = getActiveSession();
    const sc = getScenarioById(sess.scenarioId);
    downloadTextFile(`${sc.id}-transcript.md`, buildTranscriptMarkdown(sess, sc), 'text/markdown;charset=utf-8');
    showToast('Transcript downloaded');
  });

  // Chat Form & Input
  $('chat-form').addEventListener('submit', e => {
    e.preventDefault();
    handleSendMessage($('chat-input').value);
  });

  $('chat-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage($('chat-input').value);
    }
  });

  $('btn-insert-action').addEventListener('click', () => {
    const input = $('chat-input');
    const pos = input.selectionStart || input.value.length;
    const before = input.value.slice(0, pos);
    const after = input.value.slice(pos);
    input.value = `${before}*looks thoughtfully* ${after}`;
    input.focus();
  });

  $('btn-get-hint').addEventListener('click', showHints);
  $('btn-close-hints').addEventListener('click', hideHints);

  $('hints-list').addEventListener('click', e => {
    const chip = e.target.closest('[data-hint-text]');
    if (!chip) return;
    $('chat-input').value = chip.dataset.hintText;
    $('chat-input').focus();
    hideHints();
  });

  $('toggle-autospeak').addEventListener('change', e => {
    state.settings.autoSpeak = e.target.checked;
    saveSettings(state.settings);
    if (!state.settings.autoSpeak) stopSpeaking();
  });

  $('select-difficulty').addEventListener('change', e => {
    const sess = getActiveSession();
    if (!sess) return;
    sess.difficulty = e.target.value;
    updateSession(sess);
    renderStage();
    showToast(`Difficulty set to ${sess.difficulty}`);
  });

  // Message Actions
  $('chat-messages').addEventListener('click', async e => {
    const session = getActiveSession();
    const scenario = getScenarioById(session.scenarioId);
    if (!session) return;

    const speakBtn = e.target.closest('[data-speak-msg]');
    if (speakBtn) {
      const msg = session.messages.find(m => m.id === speakBtn.dataset.speakMsg);
      if (msg) {
        speakText(msg.text, {
          voiceURI: state.settings.voiceURI,
          rate: state.settings.speechRate,
          language: scenario.language
        });
      }
      return;
    }

    const copyBtn = e.target.closest('[data-copy-msg]');
    if (copyBtn) {
      const msg = session.messages.find(m => m.id === copyBtn.dataset.copyMsg);
      if (msg && navigator.clipboard) {
        navigator.clipboard.writeText(msg.text);
        showToast('Message copied');
      }
      return;
    }

    const saveBtn = e.target.closest('[data-save-msg]');
    if (saveBtn) {
      const msg = session.messages.find(m => m.id === saveBtn.dataset.saveMsg);
      if (msg) addPhrase(msg.text.replace(/\*[^*]+\*/g, '').trim(), `From ${scenario.characterName}`);
      return;
    }

    const explainBtn = e.target.closest('[data-explain-msg]');
    if (explainBtn) {
      const msg = session.messages.find(m => m.id === explainBtn.dataset.explainMsg);
      if (!msg) return;
      msg.breakdown = msg.breakdown ? '' : await explainOrTranslateMessage(msg.text, scenario, state.settings);
      updateSession(session);
      renderMessages(session, scenario);
      return;
    }

    const editBtn = e.target.closest('[data-edit-msg]');
    if (editBtn) {
      const idx = session.messages.findIndex(m => m.id === editBtn.dataset.editMsg);
      if (idx === -1) return;
      $('chat-input').value = session.messages[idx].text;
      session.messages = session.messages.slice(0, idx);
      updateSession(session);
      renderAll();
      $('chat-input').focus();
      return;
    }

    const retryBtn = e.target.closest('[data-retry-msg]');
    if (retryBtn) {
      const idx = session.messages.findIndex(m => m.id === retryBtn.dataset.retryMsg);
      if (idx > 0) {
        session.messages = session.messages.slice(0, idx);
        updateSession(session);
        await triggerPartnerResponse(session, scenario);
      }
    }
  });

  // Objectives Manual Toggle
  $('objectives-list').addEventListener('click', e => {
    const item = e.target.closest('[data-toggle-objective]');
    if (!item) return;
    const idx = Number(item.dataset.toggleObjective);
    const session = getActiveSession();
    if (session?.objectives?.[idx]) {
      session.objectives[idx].done = !session.objectives[idx].done;
      updateSession(session);
      renderCoachPanel();
      renderSessions();
    }
  });

  // Quick Save Phrase
  $('btn-save-quick-phrase').addEventListener('click', () => {
    const phrase = $('quick-phrase-input').value;
    const note = $('quick-phrase-note').value;
    if (!phrase.trim()) {
      showToast('Enter a phrase first');
      return;
    }
    addPhrase(phrase, note);
    $('quick-phrase-input').value = '';
    $('quick-phrase-note').value = '';
  });

  // Voice Input (STT)
  $('btn-mic').addEventListener('click', () => {
    if (!isSpeechRecognitionSupported()) {
      showToast('Speech-to-Text is not supported in this browser (try Chrome/Edge).', 3500);
      return;
    }
    if (state.isRecording && state.recognizer) {
      state.recognizer.stop();
      return;
    }
    const session = getActiveSession();
    const scenario = getScenarioById(session.scenarioId);
    state.isRecording = true;
    $('btn-mic').classList.add('recording');
    state.recognizer = createRecognizer({
      language: scenario.language,
      onResult: transcript => {
        $('chat-input').value = transcript;
      },
      onError: err => {
        showToast(`Voice input: ${err}`);
      },
      onEnd: () => {
        state.isRecording = false;
        $('btn-mic').classList.remove('recording');
      }
    });
    state.recognizer?.start();
  });

  // Modals Open/Close
  $('btn-new-scenario').addEventListener('click', () => openScenarioModal());
  $('btn-settings').addEventListener('click', openSettingsModal);
  $('btn-phrasebook').addEventListener('click', openPhrasebookModal);
  $('btn-debrief').addEventListener('click', openDebriefModal);

  document.querySelectorAll('[data-close-modal]').forEach(btn => btn.addEventListener('click', closeModals));
  $('modal-backdrop').addEventListener('click', e => {
    if (e.target === $('modal-backdrop')) closeModals();
  });

  // Custom Scenario Submit
  $('form-scenario').addEventListener('submit', e => {
    e.preventDefault();
    const existingId = $('edit-scenario-id').value;
    const objLines = $('sc-objectives').value
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .map((line, idx) => ({
        id: `obj-${idx}`,
        text: line,
        keywords: line.toLowerCase().split(/\s+/).filter(w => w.length > 3).slice(0, 4)
      }));

    const scenarioObj = {
      id: existingId || uid('custom'),
      isCustom: true,
      title: $('sc-title').value.trim(),
      category: $('sc-category').value,
      avatar: $('sc-avatar').value.trim() || '🎭',
      language: $('sc-language').value.trim() || 'English',
      difficulty: $('sc-difficulty').value,
      characterName: $('sc-char-name').value.trim(),
      characterRole: $('sc-char-role').value.trim(),
      userRole: $('sc-user-role').value.trim(),
      setting: $('sc-setting').value.trim(),
      persona: $('sc-persona').value.trim(),
      openingLine: $('sc-opening').value.trim(),
      moodLabel: 'Engaged',
      objectives: objLines
    };

    if (existingId) {
      const idx = state.customScenarios.findIndex(c => c.id === existingId);
      if (idx !== -1) state.customScenarios[idx] = scenarioObj;
    } else {
      state.customScenarios.unshift(scenarioObj);
    }

    saveCustomScenarios(state.customScenarios);
    closeModals();
    startNewSession(scenarioObj.id);
    showToast(existingId ? 'Scenario updated' : 'Custom scenario created');
  });

  // Settings Events
  $('setting-provider').addEventListener('change', syncProviderFields);
  $('setting-temperature').addEventListener('input', e => { $('temp-value').textContent = e.target.value; });
  $('setting-speech-rate').addEventListener('input', e => { $('rate-value').textContent = e.target.value; });

  $('btn-save-settings').addEventListener('click', () => {
    state.settings = {
      ...state.settings,
      provider: $('setting-provider').value,
      apiKey: $('setting-api-key').value.trim(),
      model: $('setting-model').value.trim(),
      baseUrl: $('setting-base-url').value.trim() || 'https://api.openai.com/v1',
      temperature: Number($('setting-temperature').value),
      voiceURI: $('setting-voice').value,
      speechRate: Number($('setting-speech-rate').value),
      stageDirections: $('setting-stage-directions').checked
    };
    saveSettings(state.settings);
    updateModePill();
    closeModals();
    showToast('Settings saved');
  });

  $('btn-export-backup').addEventListener('click', () => {
    downloadTextFile(
      `personastage-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(exportAllData(), null, 2),
      'application/json'
    );
    showToast('Backup exported');
  });

  $('input-import-backup').addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      importAllData(parsed);
      state.settings = loadSettings();
      state.customScenarios = loadCustomScenarios();
      state.sessions = loadSessions();
      state.phrasebook = loadPhrasebook();
      ensureInitialSession();
      applyTheme();
      renderAll();
      closeModals();
      showToast('Backup restored!');
    } catch (err) {
      showToast(err.message || 'Could not import backup', 3500);
    }
    e.target.value = '';
  });

  // Phrasebook Modal Actions
  $('phrasebook-list').addEventListener('click', e => {
    const speakBtn = e.target.closest('[data-speak-phrase]');
    if (speakBtn) {
      speakText(speakBtn.dataset.speakPhrase, {
        voiceURI: state.settings.voiceURI,
        rate: state.settings.speechRate
      });
      return;
    }
    const delBtn = e.target.closest('[data-delete-phrase]');
    if (delBtn) {
      state.phrasebook = state.phrasebook.filter(p => p.id !== delBtn.dataset.deletePhrase);
      savePhrasebook(state.phrasebook);
      renderPhrasebookBadge();
      openPhrasebookModal();
    }
  });

  $('btn-export-phrases').addEventListener('click', () => {
    const md = ['# PersonaStage Phrasebook', '']
      .concat(state.phrasebook.map(p => `- **${p.phrase}**${p.note ? ` — ${p.note}` : ''} _(${p.scenarioTitle})_`))
      .join('\n');
    downloadTextFile('personastage-phrasebook.md', md, 'text/markdown;charset=utf-8');
  });

  $('btn-debrief-export').addEventListener('click', () => {
    const sess = getActiveSession();
    const sc = getScenarioById(sess.scenarioId);
    downloadTextFile(`${sc.id}-debrief-transcript.md`, buildTranscriptMarkdown(sess, sc), 'text/markdown;charset=utf-8');
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModals();
    if ((e.ctrlKey || e.metaKey) && e.key === '/') {
      e.preventDefault();
      showHints();
    }
  });
}

// ---------------- Boot ----------------

onVoicesChanged(populateVoiceSelect);
applyTheme();
ensureInitialSession();
bindEvents();
renderAll();
