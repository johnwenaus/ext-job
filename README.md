# Job Assessor

A skeleton Chrome Extension (Manifest V3, TypeScript + React + Vite) for assessing job postings in the active Chrome tab against a user's master career Markdown (`.md`) document.

## User Manual

See the [User Manual](USER-MANUAL.md) for setup and usage instructions.

## Design

See the [Design Document](DESIGN.md) for the architecture, workflows, UI, and
data-handling design.

## Features (Skeleton)

- **Upload Master Career `.md`**: Upload and persist a comprehensive career markdown file in `chrome.storage.local`.
- **Assess Active Tab**: Extracts the job description from the most active Chrome tab using job-site description markers where available, with semantic page-content fallbacks.
- **Check Salary**: Runs the salary check when the "Check salary" checkbox is ticked before an assessment; with it unticked, the assessment skips the salary check. The standalone Check Salary button always runs it. Checks salary information around the job type in the active posting and ignores amounts below 100,000 as likely benefits. If no salary is found, it updates the SEEK salary expectation from AUD 140,000 up to AUD 300,000 in AUD 5,000 steps, refreshing the job ad each time. The first "Salary match" is the lower bound; the last match before "Salary undisclosed" returns is the upper bound. Sign in to SEEK manually with Google if prompted.
- **Job Fit Assessment**: Helps a job seeker assess how a role aligns with their own career content. Sends the full master career document and extracted job description to Claude Haiku 5.5 using the user's API key; it does not evaluate hiring suitability. Temporary progress updates and the Markdown response stream into the popup; only the completed result is saved and can be downloaded as `[job-id]-[position]-[first-company-word].md`.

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
