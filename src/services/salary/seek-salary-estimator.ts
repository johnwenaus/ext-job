import type { SalaryUndisclosedEstimate } from '../../types/assessment';
import { reloadJobAdAndCheckSalaryUndisclosed } from './seek-job-status';
import { setSeekSalaryExpectation } from './seek-salary-profile';

const INITIAL_SEEK_SALARY = 140_000;
const SALARY_INCREMENT = 5_000;
const MAX_SEEK_SALARY = 210_000;
const PAGE_ACTION_DELAY_MS = 2_000;

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

export const estimateSeekSalaryRange = async (
  jobTabId: number,
  jobUrl: string,
  onSalaryChange?: (salary: number) => void
): Promise<SalaryUndisclosedEstimate> => {
  try {
    if (new URL(jobUrl).hostname !== 'au.seek.com') {
      throw new Error('Salary expectation can only be updated for au.seek.com job ads.');
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'Salary expectation can only be updated for au.seek.com job ads.') {
      throw error;
    }
    throw new Error('Salary expectation can only be updated for au.seek.com job ads.');
  }

  if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
    throw new Error(
      'Chrome extension APIs (tabs / scripting) are not available in this context.'
    );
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
    const checkAtSalary = async (salary: number) => {
      onSalaryChange?.(salary);
      await delay(PAGE_ACTION_DELAY_MS);
      await setSeekSalaryExpectation(profileTabId, salary);
      await delay(PAGE_ACTION_DELAY_MS);
      const status = await reloadJobAdAndCheckSalaryUndisclosed(jobTabId, jobUrl);
      if (status === 'unknown') {
        return 'undisclosed';
      }
      if (status === 'ambiguous') {
        throw new Error(
          'The refreshed job ad shows both "Salary match" and "Salary undisclosed".'
        );
      }
      return status;
    };

    let lowerBound: number | undefined;
    let salary = INITIAL_SEEK_SALARY;
    let status = await checkAtSalary(salary);
    if (status === 'match') {
      lowerBound = salary;
    } else {
      for (
        salary += SALARY_INCREMENT;
        salary <= MAX_SEEK_SALARY;
        salary += SALARY_INCREMENT
      ) {
        status = await checkAtSalary(salary);
        if (status === 'match') {
          lowerBound = salary;
          break;
        }
      }
    }

    if (lowerBound === undefined) {
      return {
        status: 'lower-bound-not-found',
        checkedThrough: MAX_SEEK_SALARY,
      };
    }

    for (
      salary = lowerBound + SALARY_INCREMENT;
      salary <= MAX_SEEK_SALARY;
      salary += SALARY_INCREMENT
    ) {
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

    return {
      status: 'upper-bound-not-found',
      lowerBound,
      checkedThrough: MAX_SEEK_SALARY,
    };
  } finally {
    await chrome.tabs.remove(profileTabId).catch(() => undefined);
  }
};
