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
  companyName?: string;
  content: string;
  extractedAt: string;
}

export type SalaryUndisclosedEstimate =
  | {
      status: 'range-found';
      lowerBound: number;
      upperBound: number;
      salaryUndisclosedAt: number;
    }
  | { status: 'lower-bound-not-found'; checkedThrough: number }
  | { status: 'upper-bound-not-found'; lowerBound: number; checkedThrough: number };

export type SalaryCheck =
  | { jobUrl: string; status: 'found'; value: string }
  | { jobUrl: string; status: 'not-found'; salaryUndisclosedEstimate?: SalaryUndisclosedEstimate };

/**
 * Job-seeker role-alignment assessment returned by Claude.
 */
export interface AssessmentResult {
  status: 'streaming' | 'completed' | 'incomplete';
  summary: string;
  jobTitle: string;
  jobUrl: string;
  companyName?: string;
  salaryCheck?: SalaryCheck;
}
