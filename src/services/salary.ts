import type { ExtractedJobPage, SalaryCheck } from '../types/assessment';
import { checkSalary } from './salary/salary-parser';
import { estimateSeekSalaryRange } from './salary/seek-salary-estimator';

export { checkSalary } from './salary/salary-parser';
export { estimateSeekSalaryRange } from './salary/seek-salary-estimator';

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
