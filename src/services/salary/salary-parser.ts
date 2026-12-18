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
const EMPLOYMENT_TYPE =
  /\b(?:full[ -]?time|part[ -]?time|casual(?:\/vacation)?|contract(?:or)?(?:\/temp(?:orary)?)?|temporary|fixed[ -]?term|permanent)\b/i;
const CONTRACT_OR_TEMP =
  /\b(?:contract(?:or)?|temporary|temp)\b|\bper[ -]?day\b|\/day\b|\bdaily\b/i;
const SALARY_DETAILS_HEADER = /^Salary details:\s*$/i;
const MINIMUM_SALARY_AMOUNT = 100_000;
const SALARY_METADATA_LINES = 5;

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

interface SalaryCandidate {
  value: string;
  amountText: string;
}

const extractSalaryCandidate = (line: string): SalaryCandidate | null => {
  const currencyRange = line.match(CURRENCY_RANGE);
  if (currencyRange?.index !== undefined) {
    return {
      value: extractSingleSalarySentence(line, currencyRange.index),
      amountText: currencyRange[0],
    };
  }

  if (SALARY_CONTEXT.test(line)) {
    const numericRange = line.match(NUMERIC_RANGE);
    if (numericRange?.index !== undefined) {
      return {
        value: extractSingleSalarySentence(line, numericRange.index),
        amountText: numericRange[0],
      };
    }

    const currencyAmount = line.match(CURRENCY_AMOUNT);
    if (currencyAmount?.index !== undefined) {
      return {
        value: extractSingleSalarySentence(line, currencyAmount.index),
        amountText: currencyAmount[0],
      };
    }
  }

  const currencyAmount = line.match(CURRENCY_AMOUNT);
  return currencyAmount?.index === undefined
    ? null
    : { value: extractAmountText(line), amountText: currencyAmount[0] };
};

const amountValues = (text: string): number[] => {
  const matches = Array.from(
    text.matchAll(/(\d[\d,.]*)\s*([kKmM])?/g),
    (match) => ({
      amount: Number(match[1].replace(/,/g, '')),
      multiplier:
        match[2]?.toLowerCase() === 'm'
          ? 1_000_000
          : match[2]?.toLowerCase() === 'k'
            ? 1_000
            : 1,
    })
  );
  const sharedMultiplier =
    matches.find((match) => match.multiplier > 1)?.multiplier ?? 1;

  return matches.map(({ amount, multiplier }) =>
    multiplier === 1 && amount < 1_000 ? amount * sharedMultiplier : amount * multiplier
  );
};

const meetsMinimumSalary = (candidate: SalaryCandidate): boolean => {
  const values = amountValues(candidate.amountText);
  return values.length > 0 && values.every((amount) => amount >= MINIMUM_SALARY_AMOUNT);
};

const findSalaryInLines = (lines: string[]): string | null => {
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const candidate = extractSalaryCandidate(line);
    if (candidate && meetsMinimumSalary(candidate)) {
      return candidate.value;
    }

    if (!SALARY_LABEL.test(line)) continue;

    for (const amountLine of lines.slice(index, index + 3)) {
      const salaryLineCandidate = extractSalaryCandidate(amountLine);
      if (salaryLineCandidate && meetsMinimumSalary(salaryLineCandidate)) {
        return amountLine === line
          ? salaryLineCandidate.value
          : extractAmountText(`${line} ${amountLine}`);
      }
    }
  }

  return null;
};

export const checkSalary = (content: string, jobUrl: string): SalaryCheck => {
  if (CONTRACT_OR_TEMP.test(content)) {
    return { jobUrl, status: 'not-found' };
  }

  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const salaryDetailsIndex = lines.findIndex((line) =>
    SALARY_DETAILS_HEADER.test(line)
  );
  const postingLines =
    salaryDetailsIndex < 0 ? lines : lines.slice(0, salaryDetailsIndex);
  const employmentTypeIndex = postingLines.findIndex((line) =>
    EMPLOYMENT_TYPE.test(line)
  );
  if (employmentTypeIndex < 0) {
    return { jobUrl, status: 'not-found' };
  }

  const employmentTypeLine = postingLines[employmentTypeIndex];
  const employmentTypeMatch = employmentTypeLine.match(EMPLOYMENT_TYPE);
  const metadataLines = [
    employmentTypeMatch?.index === undefined
      ? ''
      : employmentTypeLine.slice(
          employmentTypeMatch.index + employmentTypeMatch[0].length
        ),
    ...postingLines.slice(
      employmentTypeIndex + 1,
      employmentTypeIndex + SALARY_METADATA_LINES + 1
    ),
  ];
  const metadataSalary = findSalaryInLines(metadataLines);
  if (metadataSalary) {
    return { jobUrl, status: 'found', value: metadataSalary };
  }

  if (salaryDetailsIndex >= 0) {
    const extractedSalary = findSalaryInLines(lines.slice(salaryDetailsIndex + 1));
    if (extractedSalary) {
      return { jobUrl, status: 'found', value: extractedSalary };
    }
  }

  return { jobUrl, status: 'not-found' };
};
