import Anthropic from '@anthropic-ai/sdk';
import type {
  AssessmentResult,
  ExtractedJobPage,
  MasterCareerDocument,
  SalaryCheck,
} from '../../types/assessment';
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
  const client = new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
  });
  const stream = client.messages.stream({
    model: ASSESSMENT_MODEL,
    max_tokens: 8192,
    output_config: { effort: 'low' },
    system: ASSESSMENT_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: JSON.stringify({
          masterCareerContent: careerDoc.content,
          jobDescription: jobPage.content,
          salaryCheck,
        }),
      },
    ],
  });
  stream.on('text', (_delta, snapshot) => onProgress?.(snapshot));
  const response = await stream.finalMessage();

  const summary = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (response.stop_reason === 'max_tokens') {
    throw new Error(
      'Claude reached the response limit before finishing the assessment. Try again; if it happens repeatedly, shorten the career document or job description.'
    );
  }

  if (!summary) {
    const blockTypes =
      response.content.map((block) => block.type).join(', ') || 'none';
    throw new Error(
      `Claude returned no text (stop reason: ${response.stop_reason ?? 'unknown'}; response blocks: ${blockTypes}).`
    );
  }

  return {
    status: 'completed',
    summary,
    jobTitle: jobPage.title,
    jobUrl: jobPage.url,
    salaryCheck,
    ...(jobPage.companyName ? { companyName: jobPage.companyName } : {}),
  };
};
