import type { SalaryCheck } from '../types/assessment';

export const formatAud = (amount: number): string =>
  new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    maximumFractionDigits: 0,
  }).format(amount);

export const getSalaryDisplay = (check: SalaryCheck): string => {
  if (check.status === 'found') {
    return check.value;
  }

  const estimate = check.salaryUndisclosedEstimate;
  if (!estimate) {
    return 'TODO: Ask the recruiter to confirm the salary range.';
  }
  if (estimate.status === 'range-found') {
    return `Estimated salary range: ${formatAud(estimate.lowerBound)}–${formatAud(estimate.upperBound)} ("Salary undisclosed" appeared at ${formatAud(estimate.salaryUndisclosedAt)}).`;
  }
  if (estimate.status === 'lower-bound-not-found') {
    return `"Salary match" was not found by ${formatAud(estimate.checkedThrough)}.`;
  }
  return `Salary match began at ${formatAud(estimate.lowerBound)}, but "Salary undisclosed" was not found by ${formatAud(estimate.checkedThrough)}.`;
};

export const getSalaryDownloadDisplay = (
  check: SalaryCheck | null
): string => {
  if (!check) {
    return 'TODO: Ask the recruiter to confirm the salary range.';
  }
  if (check.status === 'found') {
    return check.value;
  }

  const estimate = check.salaryUndisclosedEstimate;
  if (estimate?.status === 'range-found') {
    return `${formatAud(estimate.lowerBound)}–${formatAud(estimate.upperBound)} estimated range`;
  }
  if (estimate?.status === 'upper-bound-not-found') {
    return `At least ${formatAud(estimate.lowerBound)} estimated minimum; upper bound not found by ${formatAud(estimate.checkedThrough)}`;
  }
  if (estimate?.status === 'lower-bound-not-found') {
    return `Salary range could not be estimated through ${formatAud(estimate.checkedThrough)}`;
  }
  return 'TODO: Ask the recruiter to confirm the salary range.';
};
