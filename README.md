<p align="center">
  <img src="assets/icon.png" alt="Flashcards App Icon" width="128" height="128" />
</p>

# Flashcards

A lightweight, **100% offline** Flashcards application with **Spaced Repetition (SRS)** and **local Text-to-Speech (TTS)**, packaged for **Android** with Capacitor 6 and runnable directly in any modern browser.

## Features

- **100% Offline-First**: No backend, no accounts, no internet connection required. All data stays on the device in `localStorage`.
- **Spaced Repetition (SRS)**: Daily queue prioritizing `learning` / `relearning` cards, due reviews, and new cards within configured daily limits.
- **Built-in TTS (Web Speech API)**: Per-deck language and voice selection, normal (`1.0x`) and slow (`0.75x`) playback, stop button, and optional auto-read.
- **Deck & Card Management**: Create, rename, and delete decks; add, edit, and remove cards.
- **Batch & Import/Export**:
  - **Load JSON batch** (`[{"front":"...","back":"..."}]`, `{"cards":[...]}`, or `q`/`a` keys).
  - **Import / Export** decks as JSON or cards as CSV (`phrase;answer`).
  - **Reset progress** for any deck (clears SRS state and run history).
- **Study Settings**: Configure daily new-card limit, daily review limit, and study-day cutoff hour.
- **Run History**: Stores up to 50 recent study sessions per deck.
- **Keyboard Shortcuts**: Fast desktop review flow.

## User Manual

### 1. Creating a Deck
1. On the **Decks** screen, click **New deck**.
2. Enter a **Deck name** and choose the **TTS language** (e.g., `en-US`, `en-GB`, `es-ES`, `fr-FR`, `de-DE`, `it-IT`, `pt-PT`, `pt-BR`, `ja-JP`).
3. Click **Create deck**.

### 2. Study Settings
Click **Settings** on the **Decks** screen to customize:
- **New cards / day** (`0–200`, default `20`)
- **Reviews / day** (`0–1000`, default `200`)
- **Day cutoff hour** (`0–23`, default `4`)

### 3. Managing Cards
Click **Edit** on any deck to:
- Update the deck title or TTS language.
- Select a device TTS voice and toggle **Auto-read on study**.
- Add individual cards (**Phrase or excerpt** / **Answer**).
- Edit or delete cards.
- Open **Load JSON batch** to paste multiple cards at once.
- Open **Import / Export** to back up, import JSON/CSV, or **Reset progress**.

### 4. Import Formats

**JSON array (also accepts `q`/`a` or `{"cards": [...]}`):**
```json
[
  { "front": "Good morning", "back": "Bom dia" },
  { "front": "How are you?", "back": "Como estás?" },
  { "front": "See you later", "back": "Até logo" }
]
```

**CSV (`phrase;answer`):**
```text
Good morning;Bom dia
How are you?;Como estás?
See you later;Até logo
```

### 5. Study Session & SRS Ratings
Click **Start run** on a deck with due cards:
- **1 · Again**: Resets `reps = 0`, lowers ease (`-0.2`, min `1.3`), marks as `learning`/`relearning` (increments `lapses` if previously reviewed), and reinserts the card in the current round.
- **2 · Hard**: Lowers ease (`-0.15`), schedules `1 day` (or `0.8x` previous interval).
- **3 · Good**: Schedules `1 day` → `3 days` → `interval * ease`.
- **4 · Easy**: Increases ease (`+0.15`), schedules `4 days` (or `interval * ease * 1.3`).

### 6. Keyboard Shortcuts
| Key | Action |
| --- | --- |
| `Space` | Show answer |
| `R` | Listen (`1.0x`) |
| `S` | Listen slowly (`0.75x`) |
| `X` | Stop TTS playback |
| `1` / `2` / `3` / `4` | Rate: Again / Hard / Good / Easy |

## Local Storage Keys
- `falexc_flashcards_app_v1` — decks, cards, SRS state, and run history
- `falexc_flashcards_voices_v1` — saved TTS voice and auto-read setting per deck
- `falexc_flashcards_settings_v1` — daily study limits and cutoff hour

## Building the Android APK (Capacitor)
```bash
npm install
npx cap sync android
echo "sdk.dir=${ANDROID_HOME:-$HOME/Android/Sdk}" > android/local.properties
cd android
./gradlew assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Privacy Policy
See [PRIVACY_POLICY.md](PRIVACY_POLICY.md).

## License
Licensed under the **MIT License** — see [LICENSE](LICENSE).
