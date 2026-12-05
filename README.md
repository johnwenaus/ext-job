# Job Assessor

A skeleton Chrome Extension (Manifest V3, TypeScript + React + Vite) for assessing job postings in the active Chrome tab against a user's master career Markdown (`.md`) document.

## Features (Skeleton)

- **Upload Master Career `.md`**: Upload and persist a comprehensive career markdown file in `chrome.storage.local`.
- **Assess Active Tab**: Extracts the job description from the most active Chrome tab using job-site description markers where available, with semantic page-content fallbacks.
- **Claude Integration Entry Point**: `src/services/assessor.ts` (`assessJobWithClaude`) provides a typed placeholder ready for future Anthropic Claude API integration.

## Setup & Build

```bash
pnpm install
pnpm type-check
pnpm build
```

## Load in Chrome

1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `/Users/john/Projects/extension/job/dist`.
