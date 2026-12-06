import type { ExtractedJobPage } from '../types/assessment';

const RESTRICTED_URL_PREFIXES = ['chrome://', 'chrome-extension://', 'edge://', 'about:'];

/**
 * Reads the currently active tab in the most recently focused Chrome window
 * and extracts the job title and description using `chrome.scripting.executeScript`.
 */
export const readActiveTabJobContent = async (): Promise<ExtractedJobPage> => {
  if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
    throw new Error('Chrome extension APIs (tabs / scripting) are not available in this context.');
  }

  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!activeTab || activeTab.id === undefined) {
    throw new Error('No active Chrome tab found.');
  }

  const url = activeTab.url ?? '';
  if (RESTRICTED_URL_PREFIXES.some((prefix) => url.startsWith(prefix))) {
    throw new Error(`Cannot read restricted browser page: ${url}`);
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: activeTab.id },
    func: () => {
      const titleSelectors = [
        '[data-automation="job-detail-title"]',
        '[data-testid="job-title"]',
        'main h1',
        '[role="main"] h1',
        'article h1',
        'h1',
      ];
      const pageTitle = titleSelectors
        .map((selector) => document.querySelector<HTMLElement>(selector))
        .find((element) => Boolean(element?.innerText.trim()))
        ?.innerText.trim();

      const companySelectors = [
        '[data-automation="advertiser-name"]',
        '[data-automation="job-detail-company-name"]',
        '[data-testid="company-name"]',
        '[itemprop="hiringOrganization"]',
      ];
      const companyName = companySelectors
        .map((selector) => document.querySelector<HTMLElement>(selector))
        .map((element) => element?.getAttribute('content')?.trim() || element?.innerText.trim())
        .find((name) => Boolean(name));

      const descriptionSelectors = [
        '[data-automation="jobAdDetails"]',
        '[itemprop="description"]',
        '[data-testid="job-description"]',
        '[data-testid="jobDescription"]',
        '[data-automation="job-description"]',
        '[data-automation="jobDescription"]',
        '[id*="job-description"]',
        '[class*="jobDescription"]',
        '[data-automation="jobDetailsPage"]',
      ];

      const description = descriptionSelectors
        .map((selector) => document.querySelector<HTMLElement>(selector))
        .find((element) => Boolean(element?.innerText.trim()));
      const salarySelectors = [
        '[data-automation*="salary" i]',
        '[data-testid*="salary" i]',
        '[itemprop="baseSalary"]',
        '[class*="salary" i]',
      ];
      const salaryText = salarySelectors
        .flatMap((selector) => Array.from(document.querySelectorAll<HTMLElement>(selector)))
        .map((element) => element.innerText.trim())
        .filter(Boolean)
        .join('\n');
      const source =
        description ??
        document.querySelector<HTMLElement>('main, [role="main"], article') ??
        document.body;
      const cleanedSource = source.cloneNode(true) as HTMLElement;

      cleanedSource
        .querySelectorAll('script, style, noscript, nav, header, footer, button, form, [aria-hidden="true"]')
        .forEach((element) => element.remove());

      const text = cleanedSource.innerText ?? '';
      const content = text.replace(/\n{3,}/g, '\n\n').trim();
      return {
        title: pageTitle || document.title,
        companyName,
        content: salaryText && !content.includes(salaryText)
          ? `${content}\nSalary details:\n${salaryText}`.replace(/\n{3,}/g, '\n\n').trim()
          : content,
      };
    },
  });

  const extraction = results[0]?.result;
  if (
    !extraction ||
    typeof extraction !== 'object' ||
    !('content' in extraction) ||
    typeof extraction.content !== 'string' ||
    extraction.content.length === 0
  ) {
    throw new Error('Active tab did not return any readable text content.');
  }

  const title =
    'title' in extraction && typeof extraction.title === 'string' && extraction.title.trim()
      ? extraction.title.trim()
      : activeTab.title?.trim() || 'Untitled Tab';
  const companyName =
    'companyName' in extraction &&
    typeof extraction.companyName === 'string' &&
    extraction.companyName.trim()
      ? extraction.companyName.trim()
      : undefined;
  let normalizedUrl = url;
  try {
    const parsedUrl = new URL(url);
    const seekJobMatch = parsedUrl.pathname.match(/^\/job\/\d+(?:\/|$)/i);
    if (parsedUrl.hostname === 'au.seek.com' && seekJobMatch) {
      normalizedUrl = `${parsedUrl.origin}${seekJobMatch[0].replace(/\/$/, '')}`;
    }
  } catch {
    // Keep the original URL if it cannot be parsed.
  }

  return {
    tabId: activeTab.id,
    url: normalizedUrl,
    title,
    ...(companyName ? { companyName } : {}),
    content: extraction.content,
    extractedAt: new Date().toISOString(),
  };
};
