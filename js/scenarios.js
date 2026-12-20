/**
 * Built-in curated roleplay scenarios across Language, Career, Everyday, and Creative categories.
 * Each scenario supports both the offline smart roleplay engine and external LLM system prompts.
 */

export const BUILTIN_SCENARIOS = [
  {
    id: 'parisian-cafe',
    title: 'Morning at a Parisian Café',
    category: 'language',
    avatar: '🥐',
    language: 'French / English',
    difficulty: 'Beginner',
    characterName: 'Camille Laurent',
    characterRole: 'Artisan Café Barista',
    userRole: 'Traveler ordering breakfast in Paris',
    setting: 'A sunny corner terrace at Café des Écoles in Paris. Espresso steam curls in the air and fresh croissants just came out of the oven.',
    persona: 'Warm, brisk, appreciative when customers try French, gently corrects or switches smoothly if needed. Loves recommending the pistachio croissant.',
    moodLabel: 'Warm & Welcoming',
    openingLine: '*places a fresh tray of croissants on the marble counter and smiles* Bonjour ! Bienvenue au Café des Écoles. Qu’est-ce qui vous ferait plaisir ce matin ?',
    objectives: [
      { id: 'greet', text: 'Greet Camille politely (e.g., Bonjour)', keywords: ['bonjour', 'bonsoir', 'salut', 'hello', 'good morning', 'hi'] },
      { id: 'order', text: 'Order a drink and pastry', keywords: ['coffee', 'café', 'espresso', 'croissant', 'latte', 'tea', 'thé', 'pastry', 'pain au chocolat', 'voudrais', 'prends', 'order'] },
      { id: 'ask-rec', text: 'Ask for a recommendation or ingredient check', keywords: ['recommend', 'conseil', 'favorite', 'fresh', 'pistachio', 'dairy', 'milk', 'sugar', 'menu', 'special'] },
      { id: 'pay', text: 'Ask for the bill and thank her', keywords: ['bill', 'check', 'addition', 'pay', 'card', 'carte', 'merci', 'thank', 'combien', 'much'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: "Bonjour ! Je voudrais un café crème et un croissant, s'il vous plaît." },
      { level: 'Natural', text: "Bonjour Camille ! Qu'est-ce que vous recommandez ce matin ? Everything smells amazing." },
      { level: 'Bold', text: "*checks the pastry case* Bonjour ! Est-ce que les croissants aux pistaches sont encore chauds ?" }
    ]
  },
  {
    id: 'tokyo-izakaya',
    title: 'Tokyo Izakaya & Local Tips',
    category: 'language',
    avatar: '🏮',
    language: 'Japanese / English',
    difficulty: 'Intermediate',
    characterName: 'Kenji Takahashi',
    characterRole: 'Izakaya Chef & Owner',
    userRole: 'Solo traveler grabbing late-night dinner',
    setting: 'A cozy 8-seat wooden counter tucked inside Omoide Yokocho in Shinjuku. Charcoal skewers sizzle behind a warm noren curtain.',
    persona: 'Friendly, proud of his yakitori tare sauce, enjoys sharing hidden neighborhood spots with respectful guests.',
    moodLabel: 'Jovial & Hospitable',
    openingLine: '*flips a skewer over glowing binchotan charcoal and nods warmly* Irasshaimase! You made it just before the evening rush. Grab that corner seat—are you hungry, or starting with a drink?',
    objectives: [
      { id: 'greet-seat', text: 'Respond politely and choose a drink', keywords: ['konbanwa', 'hello', 'evening', 'beer', 'sake', 'tea', 'water', 'drink', 'draft', 'ocha', 'please'] },
      { id: 'diet-menu', text: 'Ask about house specialties or dietary options', keywords: ['recommend', 'special', 'yakitori', 'menu', 'best', 'pork', 'chicken', 'vegetarian', 'spicy', 'osusu'] },
      { id: 'directions', text: 'Ask for a local recommendation in Tokyo', keywords: ['visit', 'tomorrow', 'neighborhood', 'train', 'station', 'shrine', 'spot', 'area', 'tip', 'around'] },
      { id: 'farewell', text: 'Complement the food and say thank you', keywords: ['delicious', 'oishii', 'amazing', 'great', 'arigato', 'thank', 'gochisousama', 'bill', 'check'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: 'Konbanwa! A cold green tea and whatever yakitori you recommend, please.' },
      { level: 'Natural', text: '*takes the corner stool* Everything smells incredible! What is your signature skewer tonight?' },
      { level: 'Bold', text: 'Osusume wa nan desu ka? Also, I am exploring Shinjuku tomorrow—any hidden gems nearby?' }
    ]
  },
  {
    id: 'behavioral-interview',
    title: 'Senior Role Behavioral Interview',
    category: 'career',
    avatar: '💼',
    language: 'English',
    difficulty: 'Intermediate',
    characterName: 'Elena Vance',
    characterRole: 'VP of Engineering',
    userRole: 'Candidate interviewing for a Senior Lead position',
    setting: 'A quiet glass conference room (or crisp video call) for a 30-minute leadership and conflict-resolution round.',
    persona: 'Sharp, structured, fair, probes beneath vague answers for concrete metrics, ownership, and trade-offs (STAR method).',
    moodLabel: 'Focused & Analytical',
    openingLine: '*glances briefly at her notes and offers a crisp smile* Thanks for making time today. Let’s jump right in: tell me about a high-stakes technical or cross-team disagreement where you had to change course or influence without formal authority.',
    objectives: [
      { id: 'situation', text: 'Frame the context & stakes clearly', keywords: ['team', 'project', 'deadline', 'quarter', 'system', 'client', 'outage', 'launch', 'context', 'when'] },
      { id: 'action', text: 'Explain your personal actions and trade-offs', keywords: ['i proposed', 'i led', 'i met', 'aligned', 'tradeoff', 'trade-off', 'decided', 'listened', 'data', 'prototype'] },
      { id: 'metrics', text: 'Share measurable impact or outcome', keywords: ['%', 'percent', 'reduced', 'increased', 'saved', 'weeks', 'users', 'latency', 'revenue', 'result', 'outcome'] },
      { id: 'question', text: 'Ask Elena a thoughtful closing question', keywords: ['what does', 'how does your', 'team', 'roadmap', 'challenge', 'success look', 'culture', 'priority'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: 'Last year, two teams disagreed on an API design before launch. I set up a short workshop to compare latency trade-offs.' },
      { level: 'Natural', text: 'Great question. During our Q3 platform migration, product and infra had conflicting priorities—I gathered benchmark data so we could agree on a phased rollout.' },
      { level: 'Bold', text: 'Early in our payments rewrite, I pushed back on a big-bang launch. I ran a 48-hour spike, proved a 35% risk reduction, and got both leads aligned.' }
    ]
  },
  {
    id: 'salary-negotiation',
    title: 'Offer & Compensation Negotiation',
    category: 'career',
    avatar: '📈',
    language: 'English',
    difficulty: 'Advanced',
    characterName: 'Marcus Sterling',
    characterRole: 'Talent Partner & Hiring Lead',
    userRole: 'Candidate negotiating a new job offer',
    setting: 'A follow-up call after receiving an initial written offer that is 12% below your target market range.',
    persona: 'Polite, budget-conscious, tests your rationale, open to creative levers (sign-on bonus, equity, 6-month review) if you anchor with market data and enthusiasm.',
    moodLabel: 'Guarded yet Collaborative',
    openingLine: '*sounds upbeat on the line* Hey! So glad we could connect. We are thrilled to extend the offer—have you had a chance to review the total compensation breakdown?',
    objectives: [
      { id: 'enthusiasm', text: 'Express genuine excitement for the role first', keywords: ['excited', 'thrilled', 'love', 'team', 'mission', 'enthusiastic', 'looking forward', 'fit'] },
      { id: 'anchor', text: 'Present a specific target anchored in value/market data', keywords: ['market', 'benchmark', 'range', 'target', 'base', 'salary', 'total', 'experience', 'impact', '$', 'k'] },
      { id: 'flexibility', text: 'Explore creative levers (sign-on, equity, review)', keywords: ['sign-on', 'signing', 'bonus', 'equity', 'stock', 'review', 'flexible', 'package', 'remote'] },
      { id: 'next-steps', text: 'Agree on a clear timeline for the revised offer', keywords: ['friday', 'monday', 'timeline', 'follow up', 'written', 'confirm', 'let me know', 'appreciate'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: "Thank you! I'm very excited about the team, though the base salary is slightly below what I was targeting." },
      { level: 'Natural', text: "I'm thrilled about joining—based on my track record and current market benchmarks for this scope, I was hoping we could get closer to $165k base." },
      { level: 'Bold', text: "I'd love to sign this week. If the base band is capped, could we bridge the gap with a sign-on bonus or an accelerated 6-month performance review?" }
    ]
  },
  {
    id: 'difficult-roommate',
    title: 'Setting Boundaries with a Roommate',
    category: 'everyday',
    avatar: '🏠',
    language: 'English',
    difficulty: 'Intermediate',
    characterName: 'Jordan Reyes',
    characterRole: 'Friendly but Messy Roommate',
    userRole: 'Housemate seeking a fair chore & quiet-hours agreement',
    setting: 'Sunday evening in the shared apartment kitchen. Dishes have piled up since Wednesday and late-night gaming calls have been loud.',
    persona: 'Defensive at first if blamed, but reasonable and cooperative when approached with calm "I" statements and concrete solutions.',
    moodLabel: 'Slightly Distracted',
    openingLine: '*leans against the counter scrolling on their phone, wearing headphones around their neck* Hey, what’s up? Did you need the kitchen for dinner?',
    objectives: [
      { id: 'calm-open', text: 'Open the conversation calmly without blame', keywords: ['chat', 'minute', 'talk', 'check in', 'quick', 'free', 'apartment', 'living'] },
      { id: 'specifics', text: 'Mention specific issues (dishes / noise) using "I" statements', keywords: ['dishes', 'sink', 'kitchen', 'noise', 'loud', 'sleep', 'work', 'i feel', 'hard for me', 'midnight'] },
      { id: 'solution', text: 'Propose a concrete shared system', keywords: ['schedule', 'rotation', '24 hours', 'quiet hours', '11', 'rule', 'system', 'split', 'fair', 'agree'] },
      { id: 'empathy', text: 'Check Jordan’s perspective and confirm agreement', keywords: ['how does that', 'work for you', 'your schedule', 'thoughts', 'fair', 'deal', 'cool'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: 'Hey Jordan, do you have five minutes to talk about keeping the kitchen clear and quiet hours on weeknights?' },
      { level: 'Natural', text: "Hey! Not rushing you out—I actually wanted to check in about the apartment. I've been having trouble sleeping with late calls and finding space to cook." },
      { level: 'Bold', text: "Got a sec? I really value living together, and I'd love us to set a quick 24-hour dish rule and quiet hours after 11 PM on work nights. How does that sound?" }
    ]
  },
  {
    id: 'doctor-visit',
    title: 'Clinic Visit: Describing Symptoms',
    category: 'everyday',
    avatar: '🩺',
    language: 'English',
    difficulty: 'Beginner',
    characterName: 'Dr. Priya Nair',
    characterRole: 'Primary Care Physician',
    userRole: 'Patient explaining a persistent cough and fatigue',
    setting: 'Exam room 3 at a neighborhood clinic. Dr. Nair has your chart open and is listening attentively.',
    persona: 'Empathetic, methodical, asks clear follow-up questions about duration, severity, triggers, and medications.',
    moodLabel: 'Calm & Attentive',
    openingLine: '*closes the door gently and sits on the stool across from you* Good afternoon. I see on your intake note that you haven’t been feeling 100% lately. Walk me through what’s been going on and when it started.',
    objectives: [
      { id: 'symptoms', text: 'Describe main symptoms and timeline clearly', keywords: ['days', 'week', 'cough', 'fever', 'tired', 'fatigue', 'throat', 'headache', 'started', 'ago'] },
      { id: 'severity', text: 'Mention triggers, sleep impact, or medications tried', keywords: ['night', 'morning', 'sleep', 'medicine', 'ibuprofen', 'tea', 'worse', 'better', 'allergy'] },
      { id: 'clarify', text: 'Ask about diagnosis, tests, or recovery steps', keywords: ['test', 'contagious', 'prescription', 'antibiotic', 'rest', 'long', 'recover', 'warning'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: "I've had a dry cough and felt really tired for about five days, especially at night." },
      { level: 'Natural', text: 'Thanks for seeing me. It started last Monday with a scratchy throat, and now I have a lingering cough that wakes me up.' },
      { level: 'Bold', text: "I've had chest tightness and fatigue for six days. Over-the-counter syrup hasn't helped—do you think we should test for anything specific?" }
    ]
  },
  {
    id: 'noir-detective',
    title: 'Rainy Alley Interrogation',
    category: 'creative',
    avatar: '🕵️',
    language: 'English',
    difficulty: 'Intermediate',
    characterName: 'Inspector Jack Vance',
    characterRole: 'Cynical 1940s Homicide Detective',
    userRole: 'Art restorer who witnessed a shadowy exchange at the museum',
    setting: 'Midnight inside a dimly lit precinct room. Rain streaks the frosted window; a ceiling fan hums lazily over a metal desk.',
    persona: 'Gruff, observant, tests alibis, secretly respects sharp wit and steady nerves. Drops atmospheric noir metaphors.',
    moodLabel: 'Skeptical & Intense',
    openingLine: '*taps a silver lighter on the desk and studies your face beneath the desk lamp* Half the city is asleep, kid, and yet you were standing outside the Hawthorne Gallery at 11:40 PM. Start talking—what did you see before the alarm tripped?',
    objectives: [
      { id: 'alibi', text: 'Explain why you were at the gallery', keywords: ['working', 'painting', 'restoration', 'delivery', 'rain', 'walk', 'curator', 'invited', 'late'] },
      { id: 'clue', text: 'Describe a specific clue (person, car, or object)', keywords: ['coat', 'hat', 'sedan', 'car', 'briefcase', 'scar', 'gloves', 'watch', 'man', 'woman', 'shadow'] },
      { id: 'pushback', text: 'Hold your ground or strike a deal with Vance', keywords: ['truth', 'accuse', 'lawyer', 'help', 'missing', 'trust', 'protect', 'secret', 'check'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: 'I was finishing a restoration frame upstairs and stepped outside just as a black sedan sped off.' },
      { level: 'Natural', text: "*leans forward into the light* Check my pass with the night guard, Inspector. I saw someone in a tan trench coat carrying a brass tube." },
      { level: 'Bold', text: "*matches his stare* You're barking up the wrong tree, Vance. Keep my name out of the papers and I'll tell you whose monogram was on that briefcase." }
    ]
  },
  {
    id: 'starship-ai',
    title: 'Orbital Crisis on Starship Helios',
    category: 'creative',
    avatar: '🚀',
    language: 'English',
    difficulty: 'Advanced',
    characterName: 'AURA-9',
    characterRole: 'Shipboard Tactical & Navigation AI',
    userRole: 'Acting Commander during a solar-flare emergency',
    setting: 'The dimly lit bridge of Starship Helios, drifting near Titan. Amber warning lights pulse across the holographic console.',
    persona: 'Crisp, logical, probabilistic, loyal to crew survival protocols. Presents stark engineering trade-offs and awaits decisive commands.',
    moodLabel: 'Alert & Analytical',
    openingLine: '*holographic rings spin rapidly above the console* Commander, solar radiation has spiked 420% ahead of schedule. Port thrusters are offline, and we have 14 minutes before orbital decay begins. Do we divert power from life support to shields, or attempt an unassisted slingshot around Titan?',
    objectives: [
      { id: 'diagnostics', text: 'Request system telemetry or crew status', keywords: ['status', 'crew', 'power', 'reserve', 'battery', 'hull', 'shield', 'oxygen', 'diagnostics', 'report'] },
      { id: 'decision', text: 'Issue a clear strategic command with rationale', keywords: ['divert', 'slingshot', 'shields', 'thrusters', 'auxiliary', 'reroute', 'execute', 'engage', 'evacuate'] },
      { id: 'contingency', text: 'Set a backup plan or abort threshold', keywords: ['backup', 'if', 'abort', 'fallback', 'monitor', 'seconds', 'threshold', 'manual'] }
    ],
    sampleHints: [
      { level: 'Beginner', text: 'Give me a full crew and power status report before we touch life support.' },
      { level: 'Natural', text: '*pulls up the orbital trajectory* Reroute 30% of non-essential deck power to shields and prepare the Titan slingshot vector.' },
      { level: 'Bold', text: 'AURA, isolate the port manifold, vent auxiliary plasma for thrust, and set an automatic abort threshold if hull temp passes 900 Kelvin.' }
    ]
  }
];

export function cloneScenario(scenario) {
  return JSON.parse(JSON.stringify(scenario));
}
