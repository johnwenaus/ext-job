import type {
  AssessmentResult,
  ExtractedJobPage,
  MasterCareerDocument,
  SalaryCheck,
} from '../types/assessment';
import { validateAssessmentInput } from './assessor/assessment-validator';
import { createClaudeAssessment } from './assessor/claude-assessment';

export { ASSESSMENT_MODEL, ASSESSMENT_SYSTEM_PROMPT } from './assessor/assessment-prompt';

export const assess = async (
  careerDoc: MasterCareerDocument,
  jobPage: ExtractedJobPage,
  salaryCheck: SalaryCheck,
  apiKey?: string,
  onProgress?: (summary: string) => void
): Promise<AssessmentResult> => {
  const normalizedApiKey = validateAssessmentInput(careerDoc, jobPage, apiKey);
  return createClaudeAssessment(
    careerDoc,
    jobPage,
    salaryCheck,
    normalizedApiKey,
    onProgress
  );
};
