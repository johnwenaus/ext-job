import type {
  ExtractedJobPage,
  MasterCareerDocument,
} from '../../types/assessment';

export const validateAssessmentInput = (
  careerDoc: MasterCareerDocument,
  jobPage: ExtractedJobPage,
  apiKey?: string
): string => {
  const normalizedApiKey = apiKey?.trim();
  if (!normalizedApiKey) {
    throw new Error('Claude API key is missing. Add it in Settings and try again.');
  }
  if (!careerDoc.content.trim()) {
    throw new Error('The master career document is empty.');
  }
  if (!jobPage.content.trim()) {
    throw new Error('The job description is empty.');
  }
  return normalizedApiKey;
};
