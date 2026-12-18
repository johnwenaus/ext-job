import type { ExtractedJobPage, SalaryCheck } from '../types/assessment';
import { checkSalary } from './salary/salary-parser';
import { estimateSeekSalaryRange } from './salary/seek-salary-estimator';

export { checkSalary } from './salary/salary-parser';
export { estimateSeekSalaryRange } from './salary/seek-salary-estimator';

const CONTRACT_OR_TEMP =
  /\b(?:contract(?:or)?|temporary|temp)\b|\bper[ -]?day\b|\/day\b|\bdaily\b/i;

export const isContractOrTemporaryJob = (
  jobPage: Pick<ExtractedJobPage, 'title' | 'content'>
): boolean =>
  CONTRACT_OR_TEMP.test(jobPage.title) ||
  CONTRACT_OR_TEMP.test(jobPage.content);

export const isSeekJobUrl = (url: string): boolean => {
  try {
    return new URL(url).hostname === 'au.seek.com';
  } catch {
    return false;
  }
};

export const checkJobSalary = async (
  jobPage: ExtractedJobPage,
  onSalaryChange?: (salary: number) => void
): Promise<SalaryCheck> => {
  if (isContractOrTemporaryJob(jobPage)) {
    return { jobUrl: jobPage.url, status: 'not-found' };
  }

  if (!isSeekJobUrl(jobPage.url)) {
    return { jobUrl: jobPage.url, status: 'not-found' };
  }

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
