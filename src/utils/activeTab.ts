import type { ExtractedJobPage } from '../types/assessment';

const RESTRICTED_URL_PREFIXES = ['chrome://', 'chrome-extension://', 'edge://', 'about:'];

/**
 * Reads the currently active tab in the most recently focused Chrome window
 * and extracts its visible text content using `chrome.scripting.executeScript`.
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
      const text = document.body?.innerText ?? '';
      return text.replace(/\n{3,}/g, '\n\n').trim();
    },
  });

  const extractedText = results[0]?.result;
  if (typeof extractedText !== 'string' || extractedText.length === 0) {
    throw new Error('Active tab did not return any readable text content.');
  }

  return {
    tabId: activeTab.id,
    url,
    title: activeTab.title ?? 'Untitled Tab',
    content: extractedText,
    extractedAt: new Date().toISOString(),
  };
};
