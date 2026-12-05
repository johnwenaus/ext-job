import type {
  AssessmentResult,
  ExtractedJobPage,
  MasterCareerDocument,
} from '../types/assessment';

const PREVIEW_MAX_CHARS = 500;

/**
 * Entry point for future Claude integration.
 *
 * TODO(claude-integration):
 * 1. Send `careerDoc.content` (master career markdown) and `jobPage.content`
 *    (extracted job posting) to Claude (via Anthropic Messages API or a local/cloud backend).
 * 2. Return structured fit assessment, strengths, gaps, and tailored recommendations.
 *
 * For now, this skeleton validates both inputs and returns a placeholder result
 * so the UI and Chrome tab-reading pipeline can be tested end-to-end.
 */
export const assessJobWithClaude = async (
  careerDoc: MasterCareerDocument,
  jobPage: ExtractedJobPage,
  apiKey?: string
): Promise<AssessmentResult> => {
  const preview =
    jobPage.content.length > PREVIEW_MAX_CHARS
      ? `${jobPage.content.slice(0, PREVIEW_MAX_CHARS)}...`
      : jobPage.content;

  const hasApiKey = Boolean(apiKey && apiKey.trim().length > 0);

  return {
    status: 'placeholder',
    summary: hasApiKey
      ? 'Assessment preview ready. Claude API key is configured, and both your master career markdown and the active tab job content were captured.'
      : 'Assessment preview ready. Claude API key is not configured yet (open Settings to add one) — both your master career markdown and the active tab job content were captured.',
    jobTitle: jobPage.title,
    jobUrl: jobPage.url,
    careerFileName: careerDoc.fileName,
    careerCharCount: careerDoc.content.length,
    jobCharCount: jobPage.content.length,
    jobContentPreview: preview,
    assessedAt: new Date().toISOString(),
  };
};
