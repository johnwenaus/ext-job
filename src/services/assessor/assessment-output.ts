import { z } from 'zod';

const assessmentBulletSchema = z.string().trim().min(1);

export const assessmentOutputSchema = z
  .object({
    overallFit: z.enum(['Strong', 'Moderate', 'Weak']),
    alignment: z.array(assessmentBulletSchema).min(1).max(5),
    considerations: z.array(assessmentBulletSchema).min(1).max(5),
  })
  .strict();

export type AssessmentOutput = z.infer<typeof assessmentOutputSchema>;

const countWords = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

export const validateAssessmentOutputLimits = (
  output: AssessmentOutput
): void => {
  const bullets = [...output.alignment, ...output.considerations];
  if (bullets.some((bullet) => countWords(bullet) > 40)) {
    throw new Error(
      'Claude returned an assessment bullet longer than 40 words. Please try the assessment again.'
    );
  }

  const completeAssessment = [
    `Overall fit for you: ${output.overallFit}`,
    'Where it aligns with your career',
    ...output.alignment,
    'What to consider',
    ...output.considerations,
  ].join(' ');
  if (countWords(completeAssessment) > 750) {
    throw new Error(
      'Claude returned an assessment longer than 750 words. Please try the assessment again.'
    );
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isFitRating = (value: unknown): value is AssessmentOutput['overallFit'] =>
  value === 'Strong' || value === 'Moderate' || value === 'Weak';

const getStringItems = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];

export const formatPartialAssessment = (value: unknown): string => {
  if (!isRecord(value)) return '';

  const lines: string[] = [];
  if (isFitRating(value.overallFit)) {
    lines.push(`# Overall fit for you: ${value.overallFit}`);
  }

  const alignment = getStringItems(value.alignment);
  if (alignment.length > 0) {
    lines.push(
      '',
      '## Where it aligns with your career',
      ...alignment.map((point) => `- ${point}`)
    );
  }

  const considerations = getStringItems(value.considerations);
  if (considerations.length > 0) {
    lines.push(
      '',
      '## What to consider',
      ...considerations.map((point) => `- ${point}`)
    );
  }

  return lines.join('\n').trim();
};

export const formatAssessment = (output: AssessmentOutput): string =>
  formatPartialAssessment(output);
