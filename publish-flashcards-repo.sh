#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# publish-flashcards-repo.sh
# Generates README.md (with app icon preview + full user manual),
# PRIVACY_POLICY.md, LICENSE (MIT), and .gitignore in English, initializes Git
# with anonymous GitHub handle (fcalheiros), commits the existing project,
# creates the public repository "Flashcards" under https://github.com/fcalheiros,
# pushes to main, and fills the GitHub "About" (description & topics).
#
# Usage:
#   chmod +x publish-flashcards-repo.sh
#   ./publish-flashcards-repo.sh [project_dir] [repo_name] [commit_message]
#
# Example:
#   ./publish-flashcards-repo.sh ~/flashcards-offline-apk Flashcards "feat: initial release"
# ==============================================================================

PROJECT_DIR="${1:-$HOME/flashcards-offline-apk}"
GITHUB_USER="fcalheiros"
GITHUB_NOREPLY_EMAIL="${GITHUB_USER}@users.noreply.github.com"
REPO_NAME="${2:-Flashcards}"
COMMIT_MSG="${3:-feat: initial 100% offline Flashcards app with manual, privacy policy, and MIT license}"
REPO_DESC="100% offline Android & Web Flashcards app with Spaced Repetition (SRS) and local browser TTS."
REPO_TOPICS="flashcards,srs,spaced-repetition,android,capacitor,offline-first,tts,javascript"
REPO_URL="https://github.com/${GITHUB_USER}/${REPO_NAME}.git"
YEAR="$(date +%Y)"

if [ ! -d "$PROJECT_DIR" ]; then
  echo "ERROR: Project directory not found: $PROJECT_DIR" >&2
  exit 1
fi

cd "$PROJECT_DIR"
echo "==> Working in: $(pwd)"

# ------------------------------------------------------------------------------
# 1) .gitignore
# ------------------------------------------------------------------------------
echo "==> Writing .gitignore..."
cat > .gitignore <<'EOF'
# Dependencies
node_modules/

# Android / Gradle build outputs & local SDK paths
android/.gradle/
android/app/build/
android/build/
android/local.properties
android/captures/
*.apk
*.aab
*.keystore
*.jks

# IDE / OS
.idea/
.vscode/
.DS_Store
*.log
EOF

# ------------------------------------------------------------------------------
# 2) LICENSE (MIT, using only GitHub handle)
# ------------------------------------------------------------------------------
echo "==> Writing LICENSE..."
cat > LICENSE <<EOF
MIT License

Copyright (c) ${YEAR} ${GITHUB_USER}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
EOF

# ------------------------------------------------------------------------------
# 3) PRIVACY_POLICY.md (English)
# ------------------------------------------------------------------------------
echo "==> Writing PRIVACY_POLICY.md..."
cat > PRIVACY_POLICY.md <<EOF
# Privacy Policy

**Last updated:** December ${YEAR}

**Flashcards** (\`com.falexc.flashcards\`) is a 100% offline study application maintained at \`https://github.com/${GITHUB_USER}\`.

## 1. Data Collection

We do **not** collect, transmit, sell, or share any personal data.

- No account registration is required.
- No remote servers or backend APIs are contacted by the application.
- No analytics, tracking pixels, telemetry, or advertising SDKs are included.

## 2. Local Storage

All data created in the application—including decks, flashcards, spaced-repetition (SRS) progress, run history, voice preferences, and daily study settings—is stored **exclusively on the user's device** using local browser/WebView storage (\`localStorage\`).

Users have full control over their data:
- Export any deck as JSON at any time using **Import / Export**.
- Reset a deck's progress and run history inside **Import / Export**.
- Delete individual decks or cards, clear app storage, or uninstall the application to remove all data permanently.

## 3. Text-to-Speech (TTS)

Audio playback uses the device's built-in **Web Speech API / Android TTS engine**. Text processing is handled by the system TTS provider configured on the device. No audio or text is sent to the maintainers.

## 4. Permissions

The application does not require access to the camera, microphone, contacts, location, or files outside standard clipboard/export actions initiated directly by the user.

## 5. Third-Party Services

The application runs locally and does not integrate with third-party cloud services, ad networks, or analytics providers.

## 6. Children's Privacy

Because no personal information is collected, the application does not knowingly collect data from children or any other users.

## 7. Changes to This Policy

Any future updates to this Privacy Policy will be published in this repository with an updated date.

## 8. Contact

For questions regarding this Privacy Policy, please open an issue at:
https://github.com/${GITHUB_USER}/${REPO_NAME}/issues
EOF

# ------------------------------------------------------------------------------
# 4) README.md (English documentation + Icon + complete User Manual)
# ------------------------------------------------------------------------------
echo "==> Writing README.md..."
ICON_REL_PATH=""
if [ -f "assets/icon.png" ]; then
  ICON_REL_PATH="assets/icon.png"
elif [ -f "assets/icon.webp" ]; then
  ICON_REL_PATH="assets/icon.webp"
fi

cat > README.md <<EOF
<p align="center">
  <img src="${ICON_REL_PATH:-assets/icon.png}" alt="Flashcards App Icon" width="128" height="128" />
</p>

# Flashcards

A lightweight, **100% offline** Flashcards application with **Spaced Repetition (SRS)** and **local Text-to-Speech (TTS)**, packaged for **Android** with Capacitor 6 and runnable directly in any modern browser.

## Features

- **100% Offline-First**: No backend, no accounts, no internet connection required. All data stays on the device in \`localStorage\`.
- **Spaced Repetition (SRS)**: Daily queue prioritizing \`learning\` / \`relearning\` cards, due reviews, and new cards within configured daily limits.
- **Built-in TTS (Web Speech API)**: Per-deck language and voice selection, normal (\`1.0x\`) and slow (\`0.75x\`) playback, stop button, and optional auto-read.
- **Deck & Card Management**: Create, rename, and delete decks; add, edit, and remove cards.
- **Batch & Import/Export**:
  - **Load JSON batch** (\`[{"front":"...","back":"..."}]\`, \`{"cards":[...]}\`, or \`q\`/\`a\` keys).
  - **Import / Export** decks as JSON or cards as CSV (\`phrase;answer\`).
  - **Reset progress** for any deck (clears SRS state and run history).
- **Study Settings**: Configure daily new-card limit, daily review limit, and study-day cutoff hour.
- **Run History**: Stores up to 50 recent study sessions per deck.
- **Keyboard Shortcuts**: Fast desktop review flow.

## User Manual

### 1. Creating a Deck
1. On the **Decks** screen, click **New deck**.
2. Enter a **Deck name** and choose the **TTS language** (e.g., \`en-US\`, \`en-GB\`, \`es-ES\`, \`fr-FR\`, \`de-DE\`, \`it-IT\`, \`pt-PT\`, \`pt-BR\`, \`ja-JP\`).
3. Click **Create deck**.

### 2. Study Settings
Click **Settings** on the **Decks** screen to customize:
- **New cards / day** (\`0–200\`, default \`20\`)
- **Reviews / day** (\`0–1000\`, default \`200\`)
- **Day cutoff hour** (\`0–23\`, default \`4\`)

### 3. Managing Cards
Click **Edit** on any deck to:
- Update the deck title or TTS language.
- Select a device TTS voice and toggle **Auto-read on study**.
- Add individual cards (**Phrase or excerpt** / **Answer**).
- Edit or delete cards.
- Open **Load JSON batch** to paste multiple cards at once.
- Open **Import / Export** to back up, import JSON/CSV, or **Reset progress**.

### 4. Import Formats

**JSON array (also accepts \`q\`/\`a\` or \`{"cards": [...]}\`):**
\`\`\`json
[
  { "front": "Good morning", "back": "Bom dia" },
  { "front": "How are you?", "back": "Como estás?" },
  { "front": "See you later", "back": "Até logo" }
]
\`\`\`

**CSV (\`phrase;answer\`):**
\`\`\`text
Good morning;Bom dia
How are you?;Como estás?
See you later;Até logo
\`\`\`

### 5. Study Session & SRS Ratings
Click **Start run** on a deck with due cards:
- **1 · Again**: Resets \`reps = 0\`, lowers ease (\`-0.2\`, min \`1.3\`), marks as \`learning\`/\`relearning\` (increments \`lapses\` if previously reviewed), and reinserts the card in the current round.
- **2 · Hard**: Lowers ease (\`-0.15\`), schedules \`1 day\` (or \`0.8x\` previous interval).
- **3 · Good**: Schedules \`1 day\` → \`3 days\` → \`interval * ease\`.
- **4 · Easy**: Increases ease (\`+0.15\`), schedules \`4 days\` (or \`interval * ease * 1.3\`).

### 6. Keyboard Shortcuts
| Key | Action |
| --- | --- |
| \`Space\` | Show answer |
| \`R\` | Listen (\`1.0x\`) |
| \`S\` | Listen slowly (\`0.75x\`) |
| \`X\` | Stop TTS playback |
| \`1\` / \`2\` / \`3\` / \`4\` | Rate: Again / Hard / Good / Easy |

## Local Storage Keys
- \`falexc_flashcards_app_v1\` — decks, cards, SRS state, and run history
- \`falexc_flashcards_voices_v1\` — saved TTS voice and auto-read setting per deck
- \`falexc_flashcards_settings_v1\` — daily study limits and cutoff hour

## Building the Android APK (Capacitor)
\`\`\`bash
npm install
npx cap sync android
echo "sdk.dir=/home/falexc/Android/Sdk" > android/local.properties
cd android
./gradlew assembleDebug
\`\`\`
Output APK: \`android/app/build/outputs/apk/debug/app-debug.apk\`

## Privacy Policy
See [PRIVACY_POLICY.md](PRIVACY_POLICY.md).

## License
Licensed under the **MIT License** — see [LICENSE](LICENSE).
EOF

# ------------------------------------------------------------------------------
# 5) Git init, anonymous identity (if unset), stage & commit
# ------------------------------------------------------------------------------
if [ ! -d .git ]; then
  echo "==> Initializing Git repository..."
  git init -b main
fi

if ! git config user.name >/dev/null 2>&1; then
  git config user.name "$GITHUB_USER"
fi
if ! git config user.email >/dev/null 2>&1; then
  git config user.email "$GITHUB_NOREPLY_EMAIL"
fi

echo "==> Checking status..."
git status --short

echo "==> Staging all project files..."
git add -A

if git diff --cached --quiet; then
  echo "==> No changes to commit."
else
  echo "==> Committing..."
  git commit -m "$COMMIT_MSG"
fi

# ------------------------------------------------------------------------------
# 6) Create GitHub repository, push, and fill About (description & topics)
# ------------------------------------------------------------------------------
if ! command -v gh >/dev/null 2>&1; then
  echo "WARNING: GitHub CLI ('gh') not found."
  echo "Create '${REPO_NAME}' on https://github.com/${GITHUB_USER} and run:"
  echo "  git remote add origin ${REPO_URL}"
  echo "  git push -u origin main"
  exit 0
fi

echo "==> Checking GitHub CLI authentication..."
if ! gh auth status >/dev/null 2>&1; then
  echo "ERROR: Not authenticated with GitHub CLI. Run 'gh auth login' first." >&2
  exit 1
fi

if gh repo view "${GITHUB_USER}/${REPO_NAME}" >/dev/null 2>&1; then
  echo "==> Repository ${GITHUB_USER}/${REPO_NAME} already exists."
  if ! git remote get-url origin >/dev/null 2>&1; then
    git remote add origin "$REPO_URL"
  else
    git remote set-url origin "$REPO_URL"
  fi
  git push -u origin main
else
  echo "==> Creating public repository ${GITHUB_USER}/${REPO_NAME} and pushing..."
  gh repo create "${GITHUB_USER}/${REPO_NAME}" \
    --public \
    --source=. \
    --remote=origin \
    --description "$REPO_DESC" \
    --push
fi

echo "==> Updating GitHub 'About' (description & topics)..."
gh repo edit "${GITHUB_USER}/${REPO_NAME}" \
  --description "$REPO_DESC" \
  --add-topic "$REPO_TOPICS"

echo ""
echo "=================================================================="
echo "Done! Repository created and published:"
echo "  https://github.com/${GITHUB_USER}/${REPO_NAME}"
echo "=================================================================="
