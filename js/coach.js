/**
 * Real-time Communication Coach, Objective Tracker, Hint Generator, and Session Debrief Engine.
 */

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, num));
}

function stripStageDirections(text) {
  return text.replace(/\*[^*]+\*/g, '').replace(/\s+/g, ' ').trim();
}

export function evaluateObjectives(userText, objectives = []) {
  const lower = userText.toLowerCase();
  const newlyCompleted = [];

  const updatedObjectives = objectives.map(obj => {
    if (obj.done) return obj;
    const keywords = Array.isArray(obj.keywords) ? obj.keywords : [];
    const matched = keywords.some(kw => lower.includes(kw.toLowerCase()));
    if (matched) {
      newlyCompleted.push(obj.text);
      return { ...obj, done: true };
    }
    return obj;
  });

  return { updatedObjectives, newlyCompleted };
}

export function analyzeUserTurn(userText, scenario, session) {
  const hasAction = /\*[^*]+\*/.test(userText);
  const spoken = stripStageDirections(userText);
  const words = spoken ? spoken.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const lower = spoken.toLowerCase();

  // 1. Clarity score
  let clarity = 68;
  if (wordCount >= 6) clarity += 12;
  if (wordCount >= 14) clarity += 8;
  if (wordCount <= 2) clarity -= 22;
  if (/[.!?]$/.test(spoken)) clarity += 6;
  const fillerMatches = lower.match(/\b(um+|uh+|like|basically|literally|stuff|things)\b/g) || [];
  clarity -= fillerMatches.length * 5;
  clarity = clamp(clarity, 30, 99);

  // 2. Tone Fit score
  let tone = 72;
  const politeMarkers = /\b(please|thank|thanks|merci|s'il vous plaît|arigato|appreciate|sorry|excuse|bonjour|konbanwa|could you|would you|may i)\b/i;
  const collaborativeMarkers = /\b(we|together|agree|perspective|fair|schedule|help|thoughts|work for you)\b/i;
  const concreteMarkers = /(\d+%|\$\d+|\d+ (days|weeks|months|years|minutes|hours)|i led|i proposed|benchmark|data|result)/i;

  if (scenario.category === 'language' || scenario.category === 'everyday') {
    if (politeMarkers.test(spoken)) tone += 16;
    if (scenario.id === 'difficult-roommate' && collaborativeMarkers.test(spoken)) tone += 14;
    if (/\b(you always|you never|stupid|fault|annoying)\b/i.test(spoken)) tone -= 20;
  } else if (scenario.category === 'career') {
    if (concreteMarkers.test(spoken)) tone += 18;
    if (politeMarkers.test(spoken)) tone += 6;
    if (/\b(maybe|i guess|kind of|sort of|just)\b/i.test(spoken)) tone -= 8;
  } else if (scenario.category === 'creative') {
    if (hasAction) tone += 15;
    if (wordCount >= 10) tone += 10;
  }
  tone = clamp(tone, 35, 99);

  // 3. Engagement score
  let engagement = 65;
  if (spoken.includes('?')) engagement += 16;
  if (hasAction) engagement += 10;
  if (wordCount >= 10) engagement += 10;
  if (wordCount <= 3) engagement -= 20;
  engagement = clamp(engagement, 30, 99);

  const overall = Math.round((clarity + tone + engagement) / 3);

  // Generate actionable feedback notes & natural upgrade
  const tips = [];
  if (wordCount <= 4) {
    tips.push('Your reply is quite brief—adding one detail or follow-up question keeps the scene moving naturally.');
  }
  if (fillerMatches.length > 0) {
    tips.push(`Watch out for filler words (${[...new Set(fillerMatches)].join(', ')}) to sound more confident.`);
  }
  if (!spoken.includes('?') && (session?.messages?.length || 0) < 8) {
    tips.push('Asking an open question invites your partner to share richer context.');
  }
  if (scenario.category === 'career' && !concreteMarkers.test(spoken)) {
    tips.push('In career scenarios, anchor your point with a specific metric, timeline, or concrete action.');
  }
  if (scenario.category === 'language' && !politeMarkers.test(spoken)) {
    tips.push('Including a polite greeting or softener (e.g., "please", "merci", "s’il vous plaît") elevates cultural naturalness.');
  }
  if (scenario.category === 'creative' && !hasAction) {
    tips.push('Try weaving in *stage directions* (e.g., *glances toward the door*) to heighten dramatic immersion.');
  }
  if (tips.length === 0) {
    tips.push('Strong turn—clear intent, natural pacing, and well-matched tone for the scene.');
  }

  const alternative = buildAlternativeSuggestion(spoken, scenario, tips);

  return {
    clarity,
    tone,
    engagement,
    overall,
    wordCount,
    hasAction,
    toneTag: overall >= 85 ? 'Compelling' : overall >= 70 ? 'Natural' : 'Developing',
    tips,
    alternative
  };
}

function buildAlternativeSuggestion(spoken, scenario, tips) {
  if (!spoken) {
    return 'Try pairing your *action* with a line of spoken dialogue so your partner knows how to respond.';
  }
  if (scenario.id === 'parisian-cafe') {
    return "« Bonjour ! Je voudrais un café crème et un croissant aux pistaches, s'il vous plaît. Est-ce qu'ils sont encore chauds ? »";
  }
  if (scenario.id === 'tokyo-izakaya') {
    return 'Konbanwa! Could I start with a cold ocha and two of your signature yakitori skewers? What do you recommend tonight?';
  }
  if (scenario.id === 'behavioral-interview') {
    return 'During our Q3 release, two teams clashed on schema ownership. I facilitated a 30-minute trade-off review using latency benchmarks, which cut integration delays by 40%.';
  }
  if (scenario.id === 'salary-negotiation') {
    return "I'm genuinely excited to join the team. Based on my scope and current market benchmarks, I'm targeting $165k base—if the band is firm, could we explore a sign-on bonus?";
  }
  if (scenario.id === 'difficult-roommate') {
    return "Hey, I've been struggling to cook and sleep with dishes piling up and late calls. Could we agree on a 24-hour sink rule and quiet hours after 11 PM?";
  }
  if (tips.length > 0 && spoken.length < 40) {
    return `${spoken.replace(/[.!?]*$/, '')} — and could you tell me a bit more about what you recommend from here?`;
  }
  return `Strong phrasing! To push it further, add a quick question at the end to hand the floor back to ${scenario.characterName}.`;
}

export function generateContextualHints(scenario, session) {
  const userTurns = (session?.messages || []).filter(m => m.role === 'user').length;
  if (userTurns === 0 && Array.isArray(scenario.sampleHints) && scenario.sampleHints.length > 0) {
    return scenario.sampleHints;
  }

  const nextObjective = (session?.objectives || []).find(o => !o.done);
  if (nextObjective) {
    return [
      {
        level: 'Objective Focus',
        text: buildHintForObjective(nextObjective.text, scenario, 'beginner')
      },
      {
        level: 'Natural',
        text: buildHintForObjective(nextObjective.text, scenario, 'natural')
      },
      {
        level: 'Expressive',
        text: `*keeps eye contact with ${scenario.characterName}* ${buildHintForObjective(nextObjective.text, scenario, 'bold')}`
      }
    ];
  }

  return [
    { level: 'Wrap Up', text: `Thank you so much, ${scenario.characterName}. That covers everything I needed!` },
    { level: 'Deepen', text: 'Wait—before we finish, is there one detail I might have overlooked?' },
    { level: 'Expressive', text: `*nods appreciatively* I really appreciate your perspective on this.` }
  ];
}

function buildHintForObjective(objText, scenario, tier) {
  const clean = objText.replace(/^[A-Z]/, c => c.toLowerCase());
  if (tier === 'beginner') {
    return `Could we discuss this next: I'd like to ${clean}.`;
  }
  if (tier === 'natural') {
    return `By the way, I also wanted to ${clean}—what would you suggest?`;
  }
  return `Let's tackle the next piece: I want to ${clean}. Where do we stand?`;
}

export function generateDebriefReport(session, scenario) {
  const userMessages = (session?.messages || []).filter(m => m.role === 'user');
  const analyses = userMessages.map(m => m.analysis).filter(Boolean);

  const avg = (arr, key) =>
    arr.length ? Math.round(arr.reduce((sum, item) => sum + (item[key] || 0), 0) / arr.length) : 0;

  const avgClarity = avg(analyses, 'clarity');
  const avgTone = avg(analyses, 'tone');
  const avgEngagement = avg(analyses, 'engagement');
  const overallScore = analyses.length ? Math.round((avgClarity + avgTone + avgEngagement) / 3) : 0;

  const allWords = userMessages
    .map(m => stripStageDirections(m.text).toLowerCase())
    .join(' ')
    .split(/[^a-zA-ZÀ-ÿ0-9']+/)
    .filter(Boolean);
  const uniqueWords = new Set(allWords).size;
  const vocabRichness = allWords.length ? Math.round((uniqueWords / allWords.length) * 100) : 0;

  const objectives = session?.objectives || [];
  const doneCount = objectives.filter(o => o.done).length;

  const strengths = [];
  const improvements = [];

  if (avgClarity >= 80) strengths.push('Clear, well-structured phrasing across your turns.');
  else if (analyses.length) improvements.push('Expand short replies into full sentences with fewer filler words.');

  if (avgTone >= 80) strengths.push(`Strong tone alignment for "${scenario?.title || 'this scenario'}".`);
  else if (analyses.length) improvements.push('Lean into scenario-specific politeness, data points, or character voice.');

  if (avgEngagement >= 80) strengths.push('High conversational momentum—you kept the dialogue interactive.');
  else if (analyses.length) improvements.push('Use more follow-up questions or *stage actions* to drive the scene.');

  if (objectives.length && doneCount === objectives.length) {
    strengths.push('Completed 100% of scenario objectives!');
  } else if (objectives.length) {
    improvements.push(`Complete remaining ${objectives.length - doneCount} objective(s) on your next run.`);
  }

  return {
    turns: userMessages.length,
    totalWords: allWords.length,
    uniqueWords,
    vocabRichness,
    avgClarity,
    avgTone,
    avgEngagement,
    overallScore,
    doneCount,
    totalObjectives: objectives.length,
    strengths: strengths.length ? strengths : ['Start conversing to unlock personalized strengths.'],
    improvements: improvements.length ? improvements : ['Try switching difficulty to Advanced for a tougher challenge!']
  };
}
