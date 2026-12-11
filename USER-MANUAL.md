# Job Assessor — User Manual

Job Assessor compares a job posting with your own career history to help you assess role fit. It is a self-assessment tool, not a hiring evaluation.

## Get started

1. In Chrome, open **Extensions → Manage Extensions**, enable **Developer mode**, then choose **Load unpacked** and select this project's `dist` folder.
2. Open the extension's **Settings**, enter and save your Anthropic API key.
3. In the popup, upload your master career document as a non-empty `.md` file.
4. Open a job posting in the active tab, open Job Assessor, then choose **Assess**.

The assessment and progress appear in the popup. A completed assessment can be downloaded as Markdown. Replacing or clearing your career file also clears the saved assessment and salary result.

## Actions

- **Assess** — extracts the active page's job details, checks for salary information, then asks Claude to compare the job with your career document.
- **Check Salary** — finds listed salary details. If none are found, it estimates a range using SEEK's salary-match indicators.
- **Download job ad** — saves the extracted posting as `job.md`.
- **Download Assessment** — saves a completed result as `assess.md`; available after **Assess** finishes.

<details>
<summary>Salary estimate details</summary>

The salary parser checks the job header around the employment type and any salary-specific page text. It treats amounts below 100,000 as benefit information, not salary; the threshold applies to the posted amount and does not annualize hourly rates.

Salary estimation requires a SEEK job ad and a signed-in SEEK profile. It opens your SEEK profile in a background tab and tests salary expectations from AUD 140,000 to AUD 300,000 in AUD 5,000 steps. Sign in to SEEK manually with Google if prompted. The estimate is based on the first “Salary match” and the first subsequent “Salary undisclosed” result; it is not a confirmed offer.

**This process changes your SEEK profile's salary expectation** as it tests values. Review or reset that expectation in SEEK afterward if needed. If salary is listed on the posting, no SEEK estimation is needed.
</details>

<details>
<summary>Privacy and stored data</summary>

Your career document, latest result, salary check, and API key are stored in Chrome extension storage on this device. The API key is not synced. To produce an assessment, the extension sends your full career document and the extracted job posting to Anthropic's API using your key; review Anthropic's terms and applicable API charges before use. Clearing the career document also removes the saved result and salary check. Clear the API key separately in **Settings**.
</details>

<details>
<summary>Install or build from source</summary>

Requires Node.js 18+ and pnpm 9+.

```sh
pnpm install
pnpm build
```

Then load this project's `dist` folder in Chrome using **Load unpacked**. Run `pnpm type-check` to check TypeScript without building.
</details>

## Troubleshooting

- **API key missing or request failed:** save a valid key in **Settings** and check your network/API access.
- **No job text found:** open the actual job-ad page in the active tab and try again.
- **SEEK sign-in required:** sign in to SEEK manually, return to the job ad, then check salary again.
- **Assessment download unavailable:** wait for the assessment to complete. Downloading also requires a SEEK job URL with a job ID, plus an extracted job title and company name.
