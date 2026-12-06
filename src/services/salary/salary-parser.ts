import type { SalaryCheck } from '../../types/assessment';

const CURRENCY_AMOUNT =
  /(?:(?:A|AU|NZ|US|C)\$|[$£€¥]|(?:AUD|NZD|USD|CAD|GBP|EUR)\s*)\s?\d[\d,.]*(?:\s?[kKmM])?/i;
const SALARY_CONTEXT =
  /\b(?:salary|pay|remuneration|compensation|base|package|per\s+(?:annum|year|hour|week|month)|annual(?:ly)?|hourly|weekly|monthly|p\.?a\.?)\b/i;
const SALARY_LABEL = /\b(?:salary|pay|remuneration|compensation|base)\b/i;
const CURRENCY_RANGE =
  /(?:(?:A|AU|NZ|US|C)\$|[$£€¥]|(?:AUD|NZD|USD|CAD|GBP|EUR)\s*)\s?\d[\d,.]*(?:\s?[kKmM])?\s*(?:-|–|—|\bto\b)\s*(?:(?:A|AU|NZ|US|C)\$|[$£€¥]|(?:AUD|NZD|USD|CAD|GBP|EUR)\s*)?\s*\d[\d,.]*(?:\s?[kKmM])?/i;
const NUMERIC_RANGE =
  /\b\d[\d,.]*(?:\s?[kKmM])?\s*(?:-|–|—|\bto\b)\s*\d[\d,.]*(?:\s?[kKmM])?\b/i;

const extractAmountText = (line: string): string =>
  line.slice(line.search(CURRENCY_AMOUNT)).trim();

const extractSingleSalarySentence = (line: string, rangeIndex: number): string => {
  const labelMatches = Array.from(
    line.matchAll(/(?:\*\*)?(?:salary|pay|remuneration|compensation)(?:\*\*)?\s*[:\-]?/gi)
  );
  const precedingLabel = labelMatches
    .filter((match) => match.index !== undefined && match.index <= rangeIndex)
    .pop();
  const startIndex = precedingLabel?.index ?? rangeIndex;

  const remaining = line.slice(startIndex);
  const sentenceEnd = remaining.search(/[.!?]/);
  return (sentenceEnd >= 0 ? remaining.slice(0, sentenceEnd + 1) : remaining)
    .trim()
    .replace(/\s+/g, ' ');
};

const extractRangeText = (line: string): string | null => {
  const currencyRange = line.match(CURRENCY_RANGE);
  if (currencyRange?.index !== undefined) {
    return extractSingleSalarySentence(line, currencyRange.index);
  }

  if (SALARY_CONTEXT.test(line)) {
    const numericRange = line.match(NUMERIC_RANGE);
    if (numericRange?.index !== undefined) {
      return extractSingleSalarySentence(line, numericRange.index);
    }
  }

  return null;
};

export const checkSalary = (content: string, jobUrl: string): SalaryCheck => {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const range = extractRangeText(line);
    if (range) {
      return { jobUrl, status: 'found', value: range };
    }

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
