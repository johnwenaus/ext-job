import { createAnthropic } from '@ai-sdk/anthropic';
import { Output, streamText } from 'ai';
import type {
  AssessmentResult,
  ExtractedJobPage,
  MasterCareerDocument,
  SalaryCheck,
} from '../../types/assessment';
import {
  assessmentOutputSchema,
  formatAssessment,
  formatPartialAssessment,
  validateAssessmentOutputLimits,
} from './assessment-output';
import {
  ASSESSMENT_MODEL,
  ASSESSMENT_SYSTEM_PROMPT,
} from './assessment-prompt';

export const createClaudeAssessment = async (
  careerDoc: MasterCareerDocument,
  jobPage: ExtractedJobPage,
  salaryCheck: SalaryCheck,
  apiKey: string,
  onProgress?: (summary: string) => void
): Promise<AssessmentResult> => {
  const anthropic = createAnthropic({
    apiKey,
    headers: {
      'anthropic-dangerous-direct-browser-access': 'true',
    },
  });
  const stream = streamText({
    model: anthropic(ASSESSMENT_MODEL),
    maxOutputTokens: 8192,
    system: ASSESSMENT_SYSTEM_PROMPT,
    prompt: JSON.stringify({
      masterCareerContent: careerDoc.content,
      jobDescription: jobPage.content,
      salaryCheck,
    }),
    output: Output.object({ schema: assessmentOutputSchema }),
  });

  for await (const partialOutput of stream.partialOutputStream) {
    const partialSummary = formatPartialAssessment(partialOutput);
    if (partialSummary) onProgress?.(partialSummary);
  }

  if ((await stream.finishReason) === 'length') {
    throw new Error(
      'Claude reached the response limit before finishing the assessment. Try again; if it happens repeatedly, shorten the career document or job description.'
    );
  }

  const output = await stream.output;
  validateAssessmentOutputLimits(output);
  const summary = formatAssessment(output);

  return {
    status: 'completed',
    summary,
    jobTitle: jobPage.title,
    jobUrl: jobPage.url,
    salaryCheck,
    ...(jobPage.companyName ? { companyName: jobPage.companyName } : {}),
  };
};
