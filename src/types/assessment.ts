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
  title: string;
  content: string;
  extractedAt: string;
}

/**
 * Output returned by the job assessor (currently a skeleton placeholder,
 * structured to support future Claude integration).
 */
export interface AssessmentResult {
  status: 'placeholder' | 'completed';
  summary: string;
  jobTitle: string;
  jobUrl: string;
  careerFileName: string;
  careerCharCount: number;
  jobCharCount: number;
  jobContentPreview: string;
  assessedAt: string;
}
