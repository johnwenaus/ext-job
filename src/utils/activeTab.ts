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
      const source =
        description ??
        document.querySelector<HTMLElement>('main, [role="main"], article') ??
        document.body;
      const cleanedSource = source.cloneNode(true) as HTMLElement;

      cleanedSource
        .querySelectorAll('script, style, noscript, nav, header, footer, button, form, [aria-hidden="true"]')
        .forEach((element) => element.remove());

      const text = cleanedSource.innerText ?? '';
      return {
        title: pageTitle || document.title,
        content: text.replace(/\n{3,}/g, '\n\n').trim(),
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

  return {
    tabId: activeTab.id,
    url,
    title,
    content: extraction.content,
    extractedAt: new Date().toISOString(),
  };
};
