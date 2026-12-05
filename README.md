# Job Assessor

A skeleton Chrome Extension (Manifest V3, TypeScript + React + Vite) for assessing job postings in the active Chrome tab against a user's master career Markdown (`.md`) document.

## Features (Skeleton)

- **Upload Master Career `.md`**: Upload and persist a comprehensive career markdown file in `chrome.storage.local`.
- **Assess Active Tab**: Extracts the job description from the most active Chrome tab using job-site description markers where available, with semantic page-content fallbacks.
- **Job Fit Assessment**: Helps a job seeker assess how a role aligns with their own career content. Sends the full master career document and extracted job description to Claude Haiku 5.5 using the user's API key; it does not evaluate hiring suitability. Temporary progress updates and the Markdown response stream into the popup; only the completed result is saved and can be downloaded with the job title and posting URL.

The assessment sends both documents to Anthropic's API. The API key is stored locally in the extension and must not be shared or committed.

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
