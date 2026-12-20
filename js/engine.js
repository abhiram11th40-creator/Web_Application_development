/**
 * Dual-mode Roleplay AI Engine:
 * 1. Built-in Offline Smart Roleplay Partner (zero-config, scenario & objective aware)
 * 2. Live LLM Adapter (Google Gemini, OpenAI-compatible, Local Ollama)
 */

function stripActions(text) {
  return text.replace(/\*[^*]+\*/g, '').replace(/\s+/g, ' ').trim();
}

function maybeAction(actionText, includeActions) {
  return includeActions && actionText ? `*${actionText}* ` : '';
}

function buildSystemPrompt(scenario, session, settings) {
  const objectivesList = (session.objectives || [])
    .map(o => `- [${o.done ? 'DONE' : 'TODO'}] ${o.text}`)
    .join('\n');

  const difficultyGuide = {
    Beginner: 'Be warm, patient, speak clearly in accessible phrasing, and gently help the user if they hesitate.',
    Intermediate: 'Respond realistically with natural idioms, moderate pacing, and realistic follow-up questions.',
    Advanced: 'Be nuanced, challenging, and realistic—introduce subtle objections, fast-paced idioms, or high-stakes trade-offs.'
  }[session.difficulty || scenario.difficulty || 'Intermediate'];

  const actionRule = settings.stageDirections
    ? 'Include brief expressive *stage directions* in asterisks (e.g., *glances at notes*) naturally.'
    : 'Do NOT use asterisks or stage directions; write pure spoken dialogue only.';

  return [
    `You are roleplaying as ${scenario.characterName}, ${scenario.characterRole}.`,
    `Target Language: ${scenario.language}.`,
    `Setting: ${scenario.setting}`,
    `User's Role: ${scenario.userRole}`,
    `Your Personality & Style: ${scenario.persona}`,
    `Difficulty Mode: ${session.difficulty || scenario.difficulty} — ${difficultyGuide}`,
    actionRule,
    `Stay 100% in character. Never mention being an AI unless the character itself is an AI.`,
    `Keep replies concise (2-5 sentences) and always leave room for the user to respond.`,
    objectivesList ? `User's hidden scenario objectives (guide naturally without spoiling):\n${objectivesList}` : ''
  ].filter(Boolean).join('\n\n');
}

export async function generatePartnerReply({ scenario, session, settings }) {
  const provider = settings.provider || 'builtin';

  if (provider === 'builtin') {
    await new Promise(r => setTimeout(r, 320));
    return generateOfflineReply(scenario, session, settings);
  }

  const systemPrompt = buildSystemPrompt(scenario, session, settings);
  const history = (session.messages || []).slice(-16).map(m => ({
    role: m.role === 'user' ? 'user' : 'assistant',
    content: m.text
  }));

  if (provider === 'gemini') {
    if (!settings.apiKey) throw new Error('Gemini API key is missing in Settings.');
    const model = settings.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
    const contents = history.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: Number(settings.temperature ?? 0.7) }
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) throw new Error('Gemini returned an empty response.');
    return { text: reply, mood: inferMoodFromText(reply, scenario.moodLabel) };
  }

  if (provider === 'openai') {
    if (!settings.apiKey) throw new Error('OpenAI API key is missing in Settings.');
    const baseUrl = (settings.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = settings.model || 'gpt-4o-mini';
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: Number(settings.temperature ?? 0.7),
        messages: [{ role: 'system', content: systemPrompt }, ...history]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error('OpenAI returned an empty response.');
    return { text: reply, mood: inferMoodFromText(reply, scenario.moodLabel) };
  }

  if (provider === 'ollama') {
    const baseUrl = (settings.baseUrl || 'http://localhost:11434').replace(/\/+$/, '');
    const model = settings.model || 'llama3.2';
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: Number(settings.temperature ?? 0.7) },
        messages: [{ role: 'system', content: systemPrompt }, ...history]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    const reply = data?.message?.content?.trim();
    if (!reply) throw new Error('Ollama returned an empty response.');
    return { text: reply, mood: inferMoodFromText(reply, scenario.moodLabel) };
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

function inferMoodFromText(text, fallback) {
  const lower = text.toLowerCase();
  if (/\b(smile|warm|glad|wonderful|excellent|merci|delicious|deal)\b/.test(lower)) return 'Warm & Receptive';
  if (/\b(concern|careful|wait|however|risk|deadline|warning)\b/.test(lower)) return 'Cautious & Probing';
  if (/\b(sorry|understand|appreciate|fair)\b/.test(lower)) return 'Empathetic';
  return fallback || 'Engaged';
}

function generateOfflineReply(scenario, session, settings) {
  const messages = session.messages || [];
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  const rawInput = lastUser?.text || '';
  const spoken = stripActions(rawInput).toLowerCase();
  const userTurn = messages.filter(m => m.role === 'user').length;
  const includeActions = settings.stageDirections !== false;
  const difficulty = session.difficulty || scenario.difficulty || 'Intermediate';
  const pendingObj = (session.objectives || []).find(o => !o.done);

  // Scenario-specific rich contextual responders
  const handler = OFFLINE_HANDLERS[scenario.id];
  if (handler) {
    return handler({ spoken, rawInput, userTurn, includeActions, difficulty, pendingObj, scenario });
  }

  // Generic intelligent responder for user-created custom scenarios
  return generateCustomScenarioReply({ spoken, rawInput, userTurn, includeActions, difficulty, pendingObj, scenario });
}

const OFFLINE_HANDLERS = {
  'parisian-cafe': ({ spoken, userTurn, includeActions, difficulty, pendingObj }) => {
    if (/(bill|check|addition|combien|pay|carte|card)/.test(spoken)) {
      return {
        text: `${maybeAction('prints a small receipt and places it beside your saucer', includeActions)}Voilà ! Ça fait 8 euros 50. Vous pouvez payer par carte ou en espèces. Merci beaucoup et bonne journée à Paris !`,
        mood: 'Delighted'
      };
    }
    if (/(recommend|conseil|favorite|fresh|pistachio|special)/.test(spoken)) {
      const challenge = difficulty === 'Advanced'
        ? ' Aujourd’hui notre formule petit-déjeuner inclut un jus d’orange pressé — vous la voulez avec ?'
        : ' Our pistachio croissants just came out of the oven two minutes ago—would you like one with a café crème?';
      return {
        text: `${maybeAction('eyes light up and she gestures toward the golden tray', includeActions)}Je vous recommande vraiment le croissant aux pistaches !${challenge}`,
        mood: 'Enthusiastic'
      };
    }
    if (/(coffee|café|espresso|croissant|latte|tea|thé|voudrais|prends|order|pain au chocolat)/.test(spoken)) {
      return {
        text: `${maybeAction('begins steaming fresh milk with practiced ease', includeActions)}Très bien, un excellent choix ! Et vous préférez manger sur place en terrasse, ou c’est à emporter ?`,
        mood: 'Attentive'
      };
    }
    if (userTurn <= 1 && /(bonjour|bonsoir|salut|hello|hi|morning)/.test(spoken)) {
      return {
        text: `${maybeAction('smiles warmly', includeActions)}Bonjour ! Votre accent est charmant. Prenez votre temps—qu’est-ce que je peux vous préparer aujourd’hui ?`,
        mood: 'Warm & Welcoming'
      };
    }
    const nudge = pendingObj ? ` By the way, let me know when you're ready to ${pendingObj.text.toLowerCase()}.` : '';
    return {
      text: `${maybeAction('wipes the espresso wand with a clean towel', includeActions)}D’accord ! Si vous avez besoin d’un conseil sur nos pâtisseries ou boissons, demandez-moi.${nudge}`,
      mood: 'Helpful'
    };
  },

  'tokyo-izakaya': ({ spoken, includeActions, pendingObj }) => {
    if (/(bill|check|arigato|gochisousama|thank|delicious|oishii)/.test(spoken)) {
      return {
        text: `${maybeAction('bows slightly with a broad grin', includeActions)}Arigato gozaimasu! Hearing "oishii" is the best compliment a chef can get. Safe travels in Tokyo—come back anytime!`,
        mood: 'Grateful'
      };
    }
    if (/(visit|tomorrow|neighborhood|train|station|shrine|spot|area|tip|around)/.test(spoken)) {
      return {
        text: `${maybeAction('leans over the counter and lowers his voice like sharing a secret', includeActions)}If you have time tomorrow morning, take the Chuo line early to Yanaka Ginza before 9 AM—quiet shrines, old wooden cafes, and almost zero crowds. Are you exploring on foot or by rail?`,
        mood: 'Friendly Insider'
      };
    }
    if (/(recommend|special|yakitori|menu|best|pork|chicken|vegetarian|spicy|osusu)/.test(spoken)) {
      return {
        text: `${maybeAction('points proudly to a clay pot of glossy tare glaze', includeActions)}Tonight’s osusume is the negima—charcoal chicken thigh and sweet scallion brushed with my 15-year tare sauce. Should I fire two skewers for you?`,
        mood: 'Proud & Jovial'
      };
    }
    if (/(beer|sake|tea|water|drink|draft|ocha|konbanwa)/.test(spoken)) {
      return {
        text: `${maybeAction('sets a chilled glass and warm oshibori towel in front of you', includeActions)}Hai! One cold drink coming right up. Take a look at the wooden menu tags on the wall—do you like savory or spicy flavors?`,
        mood: 'Hospitable'
      };
    }
    return {
      text: `${maybeAction('fans the charcoal gently as sparks rise', includeActions)}Haha, I like your energy! ${pendingObj ? `So, what about ${pendingObj.text.toLowerCase()}?` : 'Anything else catching your eye on the grill?'}`,
      mood: 'Jovial'
    };
  },

  'behavioral-interview': ({ spoken, userTurn, includeActions, difficulty, pendingObj }) => {
    const hasMetrics = /(\d+%|\d+ |reduced|increased|saved|latency|revenue|weeks)/.test(spoken);
    if (/(what does|how does your|roadmap|challenge|success look|culture|priority)/.test(spoken)) {
      return {
        text: `${maybeAction('leans back thoughtfully and nods', includeActions)}That’s a sharp question. Right now our biggest focus in the next two quarters is cutting cross-service deployment friction in half while scaling our core reliability team. What part of that problem space excites you most?`,
        mood: 'Impressed'
      };
    }
    if (hasMetrics && userTurn >= 2) {
      return {
        text: `${maybeAction('jots down a quick star next to a line in her notebook', includeActions)}I appreciate the concrete numbers—that makes the impact very clear. Looking back, if you had to run that project again with twice the team size, what single thing would you change?`,
        mood: 'Engaged & Probing'
      };
    }
    if (difficulty === 'Advanced' || !hasMetrics) {
      return {
        text: `${maybeAction('tilts her head slightly, pen poised', includeActions)}Helpful context. Let’s zoom in on your direct ownership: when push came to shove, what specific trade-off did *you* champion, and how did you measure whether it actually worked?`,
        mood: 'Analytical'
      };
    }
    return {
      text: `${maybeAction('nods slowly', includeActions)}Got it. ${pendingObj ? `Could you walk me through a bit more around: ${pendingObj.text}?` : 'Do you have any questions for me about the team or role?'}`,
      mood: 'Focused'
    };
  },

  'salary-negotiation': ({ spoken, includeActions, difficulty }) => {
    if (/(sign-on|signing|bonus|equity|stock|review|flexible)/.test(spoken)) {
      return {
        text: `${maybeAction('clicks his pen while scanning the compensation band sheet', includeActions)}That’s actually a constructive path. While our base band for this level is tight, I have discretion on a one-time sign-on bonus and can put a 6-month scope review in writing. If we add a $12k sign-on, does that get us across the finish line?`,
        mood: 'Collaborative'
      };
    }
    if (/(market|benchmark|range|target|base|salary|\$|k)/.test(spoken)) {
      const pushback = difficulty === 'Advanced'
        ? 'That number sits near the very top of our band, where we normally expect multi-year domain tenure.'
        : 'I hear where you’re coming from on market data, and we definitely want to be competitive.';
      return {
        text: `${maybeAction('exhales softly and checks his notes', includeActions)}${pushback} Help me make the business case to finance—what unique leverage do you see yourself bringing in the first 90 days, or are there other components like sign-on or equity that matter most?`,
        mood: 'Testing Rationale'
      };
    }
    if (/(friday|monday|timeline|follow up|written|confirm)/.test(spoken)) {
      return {
        text: `${maybeAction('sounds pleased', includeActions)}Perfect—let’s lock that in. I’ll take this to our VP tonight and send over an updated written summary by tomorrow afternoon. Looking forward to welcoming you aboard!`,
        mood: 'Warm & Aligned'
      };
    }
    return {
      text: `${maybeAction('listens attentively', includeActions)}We’re equally excited about what you’d bring to the team. Talk me through your thoughts on the numbers—where do you see the biggest gap right now?`,
      mood: 'Receptive'
    };
  },

  'difficult-roommate': ({ spoken, includeActions }) => {
    const aggressive = /\b(always|never|lazy|disgusting|ridiculous|fault|sick of)\b/.test(spoken);
    if (aggressive) {
      return {
        text: `${maybeAction('crosses their arms and frowns', includeActions)}Whoa, hold on—I’ve been slammed with work shifts all week. Coming at me like I’m doing this on purpose isn’t super fair. Can we talk about what specifically is bothering you without turning it into a lecture?`,
        mood: 'Defensive'
      };
    }
    if (/(schedule|rotation|24 hours|quiet hours|11|rule|system|split|fair)/.test(spoken)) {
      return {
        text: `${maybeAction('sets their phone face-down on the counter and nods', includeActions)}Okay, a 24-hour sink rule and headphones after 11 PM on weeknights actually sounds really reasonable. I can stick to that—just remind me if I ever slip during finals week, deal?`,
        mood: 'Cooperative'
      };
    }
    if (/(dishes|sink|kitchen|noise|loud|sleep|work|i feel|midnight)/.test(spoken)) {
      return {
        text: `${maybeAction('glances toward the sink, looking genuinely sheepish', includeActions)}Ah… yeah, seeing it piled up like that, I get why it’s frustrating when you’re trying to cook and sleep. What kind of setup do you think would work for both of our schedules?`,
        mood: 'Receptive'
      };
    }
    return {
      text: `${maybeAction('pulls one headphone ear off', includeActions)}Yeah, sure—I’ve got a few minutes right now. What’s on your mind?`,
      mood: 'Listening'
    };
  },

  'doctor-visit': ({ spoken, includeActions }) => {
    if (/(test|contagious|prescription|antibiotic|rest|recover|warning)/.test(spoken)) {
      return {
        text: `${maybeAction('writes a quick note on your chart', includeActions)}Good question. Since your symptoms point toward a viral upper-respiratory infection, antibiotics won’t help, so let’s focus on hydration, honey-lemon tea, and a nighttime cough suppressant. Seek care promptly if you develop a fever over 101.5°F or shortness of breath. Does that plan feel manageable?`,
        mood: 'Reassuring'
      };
    }
    if (/(night|morning|sleep|medicine|ibuprofen|tea|worse|better|allergy)/.test(spoken)) {
      return {
        text: `${maybeAction('listens to your lungs with a stethoscope and nods', includeActions)}Your lungs sound clear, which is reassuring. Worsening at night is very common with post-nasal drip. Have you had any fever, body aches, or known allergies—and would you like to discuss recovery options?`,
        mood: 'Thorough'
      };
    }
    return {
      text: `${maybeAction('types a quick timeline into your chart', includeActions)}Thank you for laying that out clearly. How is it affecting your sleep or appetite, and have you tried any over-the-counter remedies so far?`,
      mood: 'Calm & Attentive'
    };
  },

  'noir-detective': ({ spoken, includeActions }) => {
    if (/(truth|accuse|lawyer|help|missing|trust|protect|secret|check)/.test(spoken)) {
      return {
        text: `${maybeAction('snaps the lighter shut and leans back into the shadows', includeActions)}Guts—I’ll give you that much. Tell you what: keep your phone close and your mouth shut to the press. Give me the name tied to that monogram, and your name stays off my suspect board.`,
        mood: 'Intrigued'
      };
    }
    if (/(coat|hat|sedan|car|briefcase|scar|gloves|watch|shadow)/.test(spoken)) {
      return {
        text: `${maybeAction('taps his cigarette ash into a tin tray, eyes narrowing', includeActions)}A tan trench coat and a brass tube… Now we’re getting somewhere. That matches a courier who skipped town in 1944. You sure nobody saw you looking?`,
        mood: 'Sharply Focused'
      };
    }
    return {
      text: `${maybeAction('slides a rain-spotted photograph across the steel desk', includeActions)}Everyone’s got a tidy story at midnight, pal. Give me something concrete—what did the person leaving the side door look like?`,
      mood: 'Skeptical'
    };
  },

  'starship-ai': ({ spoken, includeActions }) => {
    if (/(backup|abort|fallback|monitor|threshold|manual)/.test(spoken)) {
      return {
        text: `${maybeAction('orbital vector lines shift from amber to emerald', includeActions)}Contingency locked: automatic thruster cutoff armed at 900 Kelvin hull threshold, with manual override routed to your console. Slingshot burn commences in 45 seconds on your mark, Commander.`,
        mood: 'Mission-Ready'
      };
    }
    if (/(divert|slingshot|shields|thrusters|auxiliary|reroute|execute|engage)/.test(spoken)) {
      return {
        text: `${maybeAction('deck lights dim as auxiliary plasma conduits hum', includeActions)}Acknowledged, Commander. Re-routing auxiliary power now—shield integrity stabilizing at 78%. Caution: Titan’s gravity well leaves a 3-second margin of error. Shall I program an abort threshold in case hull temperature spikes?`,
        mood: 'Alert & Executing'
      };
    }
    return {
      text: `${maybeAction('projects a rotating wireframe of Starship Helios', includeActions)}Telemetry report: 42 crew members secured in Deck 2 shelter; reserve batteries at 61%; forward shields holding for 9 more minutes. Awaiting your tactical decision, Commander.`,
      mood: 'Analytical'
    };
  }
};

function generateCustomScenarioReply({ spoken, userTurn, includeActions, pendingObj, scenario }) {
  const name = scenario.characterName || 'Partner';
  const actionChoices = [
    'pauses for a moment, taking in what you just said',
    'nods thoughtfully and meets your gaze',
    'shifts posture slightly, weighing your words'
  ];
  const action = maybeAction(actionChoices[userTurn % actionChoices.length], includeActions);

  if (spoken.includes('?')) {
    const promptNext = pendingObj
      ? ` Also, I’m curious—how are you thinking about "${pendingObj.text}"?`
      : ' What’s your next move from here?';
    return {
      text: `${action}That’s a fair question, especially given everything happening here. From my perspective as ${scenario.characterRole}, the key detail is making sure we stay aligned on the real goal.${promptNext}`,
      mood: 'Engaged'
    };
  }

  if (pendingObj) {
    return {
      text: `${action}I hear you. Staying in character with how things stand—what do you think we should do to ${pendingObj.text.toLowerCase()}?`,
      mood: 'Curious'
    };
  }

  return {
    text: `${action}You’ve handled this conversation well so far! Is there anything else you’d like to bring up before we wrap up this scene with ${name}?`,
    mood: 'Supportive'
  };
}

export async function explainOrTranslateMessage(text, scenario, settings) {
  const provider = settings.provider || 'builtin';
  if (provider !== 'builtin' && (provider === 'ollama' || settings.apiKey)) {
    try {
      const explainSession = {
        difficulty: scenario.difficulty,
        objectives: [],
        messages: [
          {
            role: 'user',
            text: `Break down this line from ${scenario.characterName} in "${scenario.title}" (${scenario.language}). Provide: 1) Plain English meaning/subtext, 2) Key vocabulary or idioms, 3) A great way to reply.\n\nLine: "${text}"`
          }
        ]
      };
      const explainScenario = {
        ...scenario,
        characterName: 'Language & Subtext Guide',
        characterRole: 'Helpful Tutor',
        persona: 'Concise, structured, encouraging.'
      };
      const res = await generatePartnerReply({
        scenario: explainScenario,
        session: explainSession,
        settings: { ...settings, stageDirections: false }
      });
      return res.text;
    } catch {
      // Fall back to offline explanation if API call fails
    }
  }

  const actions = text.match(/\*([^*]+)\*/g) || [];
  const spoken = stripActions(text);
  const words = spoken.split(/\s+/).filter(w => w.length > 5).slice(0, 4);

  const parts = [];
  if (actions.length) {
    parts.push(`Stage cue: ${actions.join(', ')} shows ${scenario.characterName}'s body language and mood.`);
  }
  parts.push(`Spoken intent: "${spoken}"`);
  if (words.length) {
    parts.push(`Key terms to note: ${words.map(w => w.replace(/[.,!?«»"']/g, '')).join(', ')}.`);
  }
  parts.push(`Tip: Mirror ${scenario.characterName}'s energy and answer any question they posed.`);
  return parts.join('\n');
}
