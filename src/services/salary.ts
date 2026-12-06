import type {
  ExtractedJobPage,
  SalaryCheck,
  SalaryUndisclosedEstimate,
} from '../types/assessment';

const CURRENCY_AMOUNT =
  /(?:(?:A|AU|NZ|US|C)\$|[$£€¥]|(?:AUD|NZD|USD|CAD|GBP|EUR)\s*)\s?\d[\d,.]*(?:\s?[kKmM])?/i;
const SALARY_CONTEXT =
  /\b(?:salary|pay|remuneration|compensation|per\s+(?:annum|year|hour|week|month)|annual(?:ly)?|hourly|weekly|monthly|p\.?a\.?)\b/i;
const SALARY_LABEL = /\b(?:salary|pay|remuneration|compensation)\b/i;
const INITIAL_SEEK_SALARY = 150_000;
const SALARY_INCREMENT = 5_000;
const MAX_SEEK_SALARY = 300_000;
const PAGE_ACTION_DELAY_MS = 2_000;

type SalaryAdStatus = 'match' | 'undisclosed' | 'unknown' | 'ambiguous';

const extractAmountText = (line: string): string =>
  line.slice(line.search(CURRENCY_AMOUNT)).trim();

export const checkSalary = (content: string, jobUrl: string): SalaryCheck => {
  const lines = content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!SALARY_LABEL.test(line)) {
      continue;
    }

    const amountLine = [line, ...lines.slice(index + 1, index + 3)].find((candidate) =>
      CURRENCY_AMOUNT.test(candidate)
    );
    if (amountLine) {
      return {
        jobUrl,
        status: 'found',
        value: extractAmountText(amountLine === line ? line : `${line} ${amountLine}`),
      };
    }
  }

  const salaryLine = lines.find(
    (line) => CURRENCY_AMOUNT.test(line) && SALARY_CONTEXT.test(line)
  );
  return salaryLine
    ? { jobUrl, status: 'found', value: extractAmountText(salaryLine) }
    : { jobUrl, status: 'not-found' };
};

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

const setSeekSalaryExpectation = async (profileTabId: number, salary: number): Promise<void> => {
  let editButtonClicked = false;
  let saveButtonClicked = false;

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const profileTab = await chrome.tabs.get(profileTabId);
    const hostname = profileTab.url ? new URL(profileTab.url).hostname : '';
    if (hostname === 'login.seek.com') {
      await chrome.tabs.update(profileTabId, { active: true });
      throw new Error('Please sign in to SEEK manually with Google in the opened tab, then check salary again.');
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: profileTabId },
      args: [salary, !editButtonClicked, saveButtonClicked],
      func: (expectedSalary: number, canOpenEditor: boolean, waitingForSave: boolean) => {
        const bodyText = document.body?.innerText ?? '';
        const amountText = bodyText.replace(/[^\d]/g, '');
        const shorthandAmount = new RegExp(`\\b${expectedSalary / 1000}\\s*k\\b`, 'i');
        const label = Array.from(
          document.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6,label,div,span,p')
        ).find((element) => element.innerText?.trim().toLowerCase() === 'salary expectation');
        const salaryDialog = Array.from(
          document.querySelectorAll<HTMLElement>('[role="dialog"]')
        ).find((element) => /salary expectation/i.test(element.innerText ?? ''));

        let salarySection: HTMLElement | null = label ?? null;
        for (let depth = 0; salarySection && depth < 6; depth += 1) {
          if (salarySection.querySelector('input:not([type="hidden"]),textarea,select')) {
            break;
          }
          salarySection = salarySection.parentElement;
        }

        const editor = salaryDialog ??
          (salarySection?.querySelector('input:not([type="hidden"]),textarea,select')
            ? salarySection
            : null);

        if (waitingForSave) {
          const stillEditing = Boolean(
            editor?.querySelector('input:not([type="hidden"]),textarea,select')
          );
          return !stillEditing &&
            (amountText.includes(String(expectedSalary)) || shorthandAmount.test(bodyText))
            ? 'saved' as const
            : 'waiting' as const;
        }

        if (!editor) {
          if (!canOpenEditor || !label) {
            return 'waiting' as const;
          }

          const editButton = Array.from(
            document.querySelectorAll<HTMLElement>('button,[role="button"]')
          ).find((button) =>
            /edit.*salary expectation|salary expectation.*edit/i.test(
              `${button.innerText} ${button.getAttribute('aria-label') ?? ''} ${button.title}`
            )
          );
          if (!editButton) {
            return 'waiting' as const;
          }

          editButton.click();
          return 'edit-opened' as const;
        }

        const setNativeValue = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
          const prototype = input instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
          const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
          setter?.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        };

        const inputs = Array.from(
          editor.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')
        ).filter((input) => input.type !== 'hidden' && input.getClientRects().length > 0);
        const describeInput = (input: HTMLInputElement | HTMLTextAreaElement) => {
          const parentText = input.closest('label,[role="group"],fieldset')?.textContent ?? '';
          return `${input.name} ${input.id} ${input.placeholder} ${input.getAttribute('aria-label') ?? ''} ${parentText}`;
        };
        const amountInput = inputs.find((input) =>
          /salary|amount|expected/i.test(describeInput(input))
        ) ?? inputs.find((input) => input.type === 'text' || input.type === 'number');

        if (!amountInput) {
          return 'waiting' as const;
        }
        setNativeValue(amountInput, amountInput.type === 'number' ? String(expectedSalary) : expectedSalary.toLocaleString('en-AU'));

        const selects = Array.from(editor.querySelectorAll<HTMLSelectElement>('select'));
        const currencySelect = selects.find((select) =>
          /currency/i.test(`${select.name} ${select.id} ${select.getAttribute('aria-label') ?? ''}`)
        ) ?? selects.find((select) =>
          Array.from(select.options).some((option) =>
            /aud|australian dollar/i.test(`${option.value} ${option.text}`)
          )
        );
        if (currencySelect) {
          const audOption = Array.from(currencySelect.options).find((option) =>
            /aud|australian dollar/i.test(`${option.value} ${option.text}`)
          );
          if (audOption) {
            currencySelect.value = audOption.value;
            currencySelect.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }

        const periodSelect = selects.find((select) =>
          /period|frequency|basis|interval/i.test(
            `${select.name} ${select.id} ${select.getAttribute('aria-label') ?? ''}`
          )
        ) ?? selects.find((select) =>
          Array.from(select.options).some((option) =>
            /annual|yearly|per year|per annum/i.test(`${option.value} ${option.text}`)
          )
        );
        if (periodSelect) {
          const annualOption = Array.from(periodSelect.options).find((option) =>
            /annual|yearly|per year|per annum/i.test(`${option.value} ${option.text}`)
          );
          if (annualOption) {
            periodSelect.value = annualOption.value;
            periodSelect.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }

        const saveButton = Array.from(
          editor.querySelectorAll<HTMLButtonElement>('button,[role="button"]')
        ).find((button) => /\bsave\b|\bupdate\b/i.test(button.innerText?.trim() ?? ''));
        if (!saveButton) {
          return 'waiting' as const;
        }

        saveButton.click();
        return 'saving' as const;
      },
    });

    const result = results[0]?.result ?? 'waiting';
    if (result === 'edit-opened') {
      editButtonClicked = true;
    } else if (result === 'saving') {
      saveButtonClicked = true;
    } else if (result === 'saved') {
      return;
    }
    await delay(400);
  }

  throw new Error(`Could not save an AUD ${salary.toLocaleString('en-AU')} salary expectation on SEEK.`);
};

const reloadJobAdAndCheckSalaryUndisclosed = async (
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
    const onUpdated = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (updatedTabId === jobTabId && changeInfo.status === 'complete') {
        finish();
      }
    };

    timeout = window.setTimeout(
      () => finish(new Error('The job ad did not finish refreshing.')),
      20000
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
      stableReadCount = pageState.textLength === previousTextLength ? stableReadCount + 1 : 0;
      previousTextLength = pageState.textLength;
      if (stableReadCount >= 3) {
        return 'unknown';
      }
    }
    await delay(500);
  }

  throw new Error('Could not reliably read the refreshed job ad for its salary-match status.');
};

export const estimateSeekSalaryRange = async (
  jobTabId: number,
  jobUrl: string,
  onSalaryChange?: (salary: number) => void
): Promise<SalaryUndisclosedEstimate> => {
  if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
    throw new Error('Chrome extension APIs (tabs / scripting) are not available in this context.');
  }

  const profileTab = await chrome.tabs.create({
    url: 'https://au.seek.com/profile/me',
    active: false,
  });
  if (profileTab.id === undefined) {
    throw new Error('SEEK profile tab could not be opened.');
  }
  const profileTabId = profileTab.id;
  try {
    const checkAtSalary = async (salary: number): Promise<SalaryAdStatus> => {
      onSalaryChange?.(salary);
      await delay(PAGE_ACTION_DELAY_MS);
      await setSeekSalaryExpectation(profileTabId, salary);
      await delay(PAGE_ACTION_DELAY_MS);
      const status = await reloadJobAdAndCheckSalaryUndisclosed(jobTabId, jobUrl);
      if (status === 'unknown') {
        throw new Error('Could not find either "Salary match" or "Salary undisclosed" on the refreshed job ad.');
      }
      if (status === 'ambiguous') {
        throw new Error('The refreshed job ad shows both "Salary match" and "Salary undisclosed".');
      }
      return status;
    };

    let lowerBound: number | undefined;
    let salary = INITIAL_SEEK_SALARY;
    let status = await checkAtSalary(salary);
    if (status === 'match') {
      lowerBound = salary;
    } else {
      for (salary += SALARY_INCREMENT; salary <= MAX_SEEK_SALARY; salary += SALARY_INCREMENT) {
        status = await checkAtSalary(salary);
        if (status === 'match') {
          lowerBound = salary;
          break;
        }
      }
    }

    if (lowerBound === undefined) {
      return { status: 'lower-bound-not-found', checkedThrough: MAX_SEEK_SALARY };
    }

    for (salary = lowerBound + SALARY_INCREMENT; salary <= MAX_SEEK_SALARY; salary += SALARY_INCREMENT) {
      status = await checkAtSalary(salary);
      if (status === 'undisclosed') {
        return {
          status: 'range-found',
          lowerBound,
          upperBound: salary - SALARY_INCREMENT,
          salaryUndisclosedAt: salary,
        };
      }
    }

    return { status: 'upper-bound-not-found', lowerBound, checkedThrough: MAX_SEEK_SALARY };
  } finally {
    await chrome.tabs.remove(profileTabId).catch(() => undefined);
  }
};

export const checkJobSalary = async (
  jobPage: ExtractedJobPage,
  onSalaryChange?: (salary: number) => void
): Promise<SalaryCheck> => {
  const result = checkSalary(jobPage.content, jobPage.url);
  if (result.status === 'found') {
    return result;
  }

  const salaryUndisclosedEstimate = await estimateSeekSalaryRange(
    jobPage.tabId,
    jobPage.url,
    onSalaryChange
  );
  return { ...result, salaryUndisclosedEstimate };
};
