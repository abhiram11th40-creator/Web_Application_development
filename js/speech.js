/**
 * Web Speech API wrapper for Text-to-Speech (TTS) and Speech-to-Text (STT).
 */

function stripStageDirections(text) {
  return text.replace(/\*[^*]+\*/g, '').replace(/\s+/g, ' ').trim();
}

export function inferLanguageCode(languageLabel = 'English') {
  const lower = languageLabel.toLowerCase();
  if (lower.includes('french') || lower.includes('français')) return 'fr-FR';
  if (lower.includes('japanese') || lower.includes('nihongo')) return 'ja-JP';
  if (lower.includes('spanish') || lower.includes('español')) return 'es-ES';
  if (lower.includes('german') || lower.includes('deutsch')) return 'de-DE';
  if (lower.includes('italian')) return 'it-IT';
  return 'en-US';
}

export function getVoices() {
  if (!('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices() || [];
}

export function onVoicesChanged(callback) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.addEventListener('voiceschanged', callback);
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, { voiceURI = '', rate = 1.0, language = 'English', onEnd } = {}) {
  if (!('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }

  const spoken = stripStageDirections(text);
  if (!spoken) {
    onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(spoken);
  utterance.rate = Number(rate) || 1.0;
  utterance.lang = inferLanguageCode(language);

  const voices = getVoices();
  if (voiceURI) {
    const selected = voices.find(v => v.voiceURI === voiceURI);
    if (selected) utterance.voice = selected;
  }

  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function createRecognizer({ language = 'English', onResult, onError, onEnd }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return null;

  const rec = new Recognition();
  rec.lang = inferLanguageCode(language);
  rec.interimResults = true;
  rec.continuous = false;

  rec.onresult = event => {
    let transcript = '';
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    const isFinal = event.results[event.results.length - 1]?.isFinal;
    onResult?.(transcript, isFinal);
  };

  rec.onerror = err => onError?.(err?.error || 'Voice input failed');
  rec.onend = () => onEnd?.();
  return rec;
}
