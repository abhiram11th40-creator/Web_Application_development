# PersonaStage — Roleplay Conversation Partner

An interactive, zero-dependency web application for practicing real-world, career, language-immersion, and creative roleplay conversations.

## Features

- **8 Curated Scenarios + Custom Scenario Builder**: Practice Parisian café French, Tokyo izakaya Japanese, Senior Behavioral Interviews, Salary Negotiations, Difficult Roommate Conversations, Doctor Visits, Noir Detective Interrogations, and Starship AI Crisis Command—or design and edit your own characters, settings, and goals.
- **Dual-Mode AI Conversation Engine**:
  - **Built-in Smart Partner (Offline Ready)**: Works immediately out of the box with zero API keys, tracking scenario objectives, difficulty levels (`Beginner`, `Intermediate`, `Advanced`), and `*stage directions*`.
  - **Live LLM Support (BYOK)**: Connect your own **Google Gemini**, **OpenAI / Compatible**, or local **Ollama** endpoint in Settings (keys stay strictly in browser `localStorage`).
- **Real-Time Communication Coach & Objective Tracker**:
  - Scores every turn on **Clarity**, **Tone Fit**, and **Engagement**, with actionable phrasing tips and "Try phrasing like..." alternatives.
  - Automatically checks off scenario objectives as you achieve them (or lets you toggle them manually).
- **Contextual Reply Hints & Message Breakdown**:
  - Press `Ctrl+/` or click **Suggest Reply** for tiered response ideas (`Beginner`, `Natural`, `Expressive`).
  - Click **Breakdown** on partner replies for meaning, stage cues, and vocabulary notes; click **Edit & Retry** or **Regenerate** to iterate on any turn.
- **Voice Input & Read-Aloud (Web Speech API)**:
  - Hands-free **Auto-speak** TTS with voice selection and speed control, plus **🎤 Voice Input** (in supported browsers like Chrome/Edge).
- **Phrasebook, Session History, Debrief & Export**:
  - Save useful expressions to your Phrasebook, review end-of-session **Debrief Reports**, switch between saved conversation runs, toggle Light/Dark theme, and export transcripts (`.md`) or full backups (`.json`).

## Running Locally

Because the app uses standard ES modules (`<script type="module">`), serve it over HTTP:

### Windows (Zero dependencies)
Double-click `start.bat`, or run in PowerShell:
```powershell
.\start.ps1
```
Then open `http://localhost:4173/`.

### Any OS with Python or Node (optional)
```bash
python -m http.server 4173
# or
npx serve -l 4173
```

## Project Structure

- `index.html` — Semantic 3-column studio shell and modals
- `styles.css` — Light/Dark theme variables, responsive drawers, roleplay formatting
- `js/scenarios.js` — Curated built-in scenario library
- `js/engine.js` — Built-in roleplay engine + Gemini/OpenAI/Ollama adapters
- `js/coach.js` — Real-time turn analyzer, objective evaluator, hints & debrief generator
- `js/speech.js` — Web Speech API TTS & STT wrapper
- `js/storage.js` — `localStorage` persistence, backup import/export, Markdown export
- `js/app.js` — Main application state & UI controller
- `start.ps1` / `start.bat` — Built-in Windows static HTTP server
