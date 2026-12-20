/**
 * LocalStorage persistence, export/import backup, and Markdown transcript helpers.
 */

const STORAGE_KEYS = {
  SETTINGS: 'personastage_settings_v1',
  CUSTOM_SCENARIOS: 'personastage_custom_scenarios_v1',
  SESSIONS: 'personastage_sessions_v1',
  PHRASEBOOK: 'personastage_phrasebook_v1',
  ACTIVE_SESSION_ID: 'personastage_active_session_v1'
};

export const DEFAULT_SETTINGS = {
  provider: 'builtin', // 'builtin' | 'gemini' | 'openai' | 'ollama'
  apiKey: '',
  model: '',
  baseUrl: 'https://api.openai.com/v1',
  temperature: 0.7,
  voiceURI: '',
  speechRate: 1.0,
  stageDirections: true,
  autoSpeak: false,
  theme: 'light'
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Failed to persist to localStorage:', err);
  }
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...safeRead(STORAGE_KEYS.SETTINGS, {}) };
}

export function saveSettings(settings) {
  safeWrite(STORAGE_KEYS.SETTINGS, settings);
}

export function loadCustomScenarios() {
  return safeRead(STORAGE_KEYS.CUSTOM_SCENARIOS, []);
}

export function saveCustomScenarios(list) {
  safeWrite(STORAGE_KEYS.CUSTOM_SCENARIOS, list);
}

export function loadSessions() {
  return safeRead(STORAGE_KEYS.SESSIONS, []);
}

export function saveSessions(sessions) {
  safeWrite(STORAGE_KEYS.SESSIONS, sessions);
}

export function loadActiveSessionId() {
  return localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION_ID) || null;
}

export function saveActiveSessionId(id) {
  if (id) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION_ID, id);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION_ID);
  }
}

export function loadPhrasebook() {
  return safeRead(STORAGE_KEYS.PHRASEBOOK, []);
}

export function savePhrasebook(phrases) {
  safeWrite(STORAGE_KEYS.PHRASEBOOK, phrases);
}

export function exportAllData() {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { ...loadSettings(), apiKey: '' }, // Omit API key from backup for safety
    customScenarios: loadCustomScenarios(),
    sessions: loadSessions(),
    phrasebook: loadPhrasebook()
  };
}

export function importAllData(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  if (Array.isArray(payload.customScenarios)) {
    saveCustomScenarios(payload.customScenarios);
  }
  if (Array.isArray(payload.sessions)) {
    saveSessions(payload.sessions);
  }
  if (Array.isArray(payload.phrasebook)) {
    savePhrasebook(payload.phrasebook);
  }
  if (payload.settings && typeof payload.settings === 'object') {
    const current = loadSettings();
    saveSettings({ ...current, ...payload.settings, apiKey: current.apiKey });
  }
}

export function buildTranscriptMarkdown(session, scenario) {
  const lines = [
    `# Roleplay Transcript: ${scenario?.title || session.scenarioTitle}`,
    `- **Partner**: ${scenario?.characterName || session.characterName} (${scenario?.characterRole || ''})`,
    `- **Your Role**: ${scenario?.userRole || ''}`,
    `- **Difficulty**: ${session.difficulty || scenario?.difficulty || 'Intermediate'}`,
    `- **Date**: ${new Date(session.updatedAt || session.createdAt).toLocaleString()}`,
    '',
    '## Objectives',
    ...(session.objectives || []).map(obj => `- [${obj.done ? 'x' : ' '}] ${obj.text}`),
    '',
    '## Conversation'
  ];

  for (const msg of session.messages || []) {
    const speaker = msg.role === 'user' ? 'You' : (scenario?.characterName || session.characterName || 'Partner');
    lines.push(`\n**${speaker}** _(${new Date(msg.timestamp).toLocaleTimeString()})_:`);
    lines.push(msg.text);
  }

  return lines.join('\n');
}

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
