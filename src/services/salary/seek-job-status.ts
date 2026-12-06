export type SalaryAdStatus = 'match' | 'undisclosed' | 'unknown' | 'ambiguous';

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

export const reloadJobAdAndCheckSalaryUndisclosed = async (
  jobTabId: number,
  expectedJobUrl: string
): Promise<SalaryAdStatus> => {
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let timeout: number;
    const finish = (error?: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    };
    const onUpdated = (
      updatedTabId: number,
      changeInfo: chrome.tabs.TabChangeInfo
    ) => {
      if (updatedTabId === jobTabId && changeInfo.status === 'complete') {
        finish();
      }
    };

    timeout = window.setTimeout(
      () => finish(new Error('The job ad did not finish refreshing.')),
      20_000
    );
    chrome.tabs.onUpdated.addListener(onUpdated);
    void chrome.tabs.reload(jobTabId).catch((err: unknown) => {
      finish(err instanceof Error ? err : new Error('Failed to refresh the job ad.'));
    });
  });

  const expectedUrl = new URL(expectedJobUrl);
  const currentTab = await chrome.tabs.get(jobTabId);
  const currentUrl = currentTab.url ? new URL(currentTab.url) : null;
  if (
    !currentUrl ||
    currentUrl.origin !== expectedUrl.origin ||
    currentUrl.pathname !== expectedUrl.pathname
  ) {
    throw new Error('The active job ad changed while checking its salary status.');
  }

  let previousTextLength = -1;
  let stableReadCount = 0;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const results = await chrome.scripting.executeScript({
      target: { tabId: jobTabId },
      func: () => {
        const text = document.body?.innerText ?? '';
        return {
          ready: document.readyState === 'complete' && text.trim().length > 100,
          textLength: text.length,
          hasSalaryMatch: /\bsalary\s+match\b/i.test(text),
          hasSalaryUndisclosed: /\bsalary\s+undisclosed\b/i.test(text),
        };
      },
    });
    const pageState = results[0]?.result;
    if (pageState?.ready) {
      if (pageState.hasSalaryMatch && pageState.hasSalaryUndisclosed) {
        return 'ambiguous';
      }
      if (pageState.hasSalaryMatch) {
        return 'match';
      }
      if (pageState.hasSalaryUndisclosed) {
        return 'undisclosed';
      }
      stableReadCount =
        pageState.textLength === previousTextLength ? stableReadCount + 1 : 0;
      previousTextLength = pageState.textLength;
      if (stableReadCount >= 3) {
        return 'undisclosed';
      }
    }
    await delay(500);
  }

  throw new Error(
    'Could not reliably read the refreshed job ad for its salary-match status.'
  );
};
