# Meet Summarizer

Chrome extension that captures Google Meet captions and turns them into AI meeting notes (TL;DR, decisions, action items), with one-click Gmail sending.

- Providers: Google Gemini (free key, automatic best-model selection with fallbacks) or Anthropic Claude.
- Live progress: toolbar badge, popup status card, step-by-step log on the report page.

## Install
1. `chrome://extensions` → enable Developer mode → **Load unpacked** → select this folder.
2. Open the extension's options and paste your API key (stored only in Chrome's local storage).
