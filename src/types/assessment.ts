/**
 * Master career markdown document uploaded by the user.
 * Contains complete career history, summary, education, and self-assessment.
 */
export interface MasterCareerDocument {
  fileName: string;
  content: string;
  uploadedAt: string;
}

/**
 * Job posting text and metadata extracted from the active Chrome tab.
 */
export interface ExtractedJobPage {
  tabId: number;
  url: string;
  /** Job posting heading, not the browser tab's document title. */
  title: string;
  content: string;
  extractedAt: string;
}

/**
 * Job-seeker role-alignment assessment returned by Claude.
 */
export interface AssessmentResult {
  status: 'streaming' | 'completed' | 'incomplete';
  summary: string;
  jobTitle: string;
  jobUrl: string;
}
