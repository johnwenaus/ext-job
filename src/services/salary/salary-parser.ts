import type { SalaryCheck } from '../../types/assessment';

const CURRENCY_AMOUNT =
  /(?:(?:A|AU|NZ|US|C)\$|[$£€¥]|(?:AUD|NZD|USD|CAD|GBP|EUR)\s*)\s?\d[\d,.]*(?:\s?[kKmM])?/i;
const SALARY_CONTEXT =
  /\b(?:salary|pay|remuneration|compensation|per\s+(?:annum|year|hour|week|month)|annual(?:ly)?|hourly|weekly|monthly|p\.?a\.?)\b/i;
const SALARY_LABEL = /\b(?:salary|pay|remuneration|compensation)\b/i;

const extractAmountText = (line: string): string =>
  line.slice(line.search(CURRENCY_AMOUNT)).trim();

export const checkSalary = (content: string, jobUrl: string): SalaryCheck => {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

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
