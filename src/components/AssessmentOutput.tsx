import { lazy, Suspense } from 'react';
import type { AssessmentResult, SalaryCheck } from '../types/assessment';
import { getSalaryDisplay } from '../utils/salaryFormat';

const ReactMarkdown = lazy(() => import('react-markdown'));

interface AssessmentOutputProps {
  assessment: AssessmentResult | null;
  salaryCheck: SalaryCheck | null;
  onDownload: () => void;
}

export const AssessmentOutput = ({
  assessment,
  salaryCheck,
  onDownload,
}: AssessmentOutputProps) => {
  const displayedSalaryCheck =
    salaryCheck ?? assessment?.salaryCheck ?? null;
  if (!assessment && !salaryCheck) return null;

  return (
    <div
      className="output-box"
      aria-live={assessment?.status === 'streaming' ? 'off' : 'polite'}
    >
      {assessment ? (
        <>
          <div className="section-label">
            Assessment Output ({assessment.status})
          </div>
          {assessment.jobTitle && (
            <div>
              <strong>Job title:</strong> {assessment.jobTitle}
            </div>
          )}
          {displayedSalaryCheck && (
            <div>
              <strong>Salary:</strong>{' '}
              {getSalaryDisplay(displayedSalaryCheck)}
            </div>
          )}
          {assessment.summary ? (
            <div className="assessment-summary">
              <Suspense fallback={null}>
                <ReactMarkdown>{assessment.summary}</ReactMarkdown>
              </Suspense>
            </div>
          ) : (
            <div className="assessment-summary">
              Claude is preparing your assessment...
            </div>
          )}
        </>
      ) : (
        <div>
          <strong>Salary:</strong>{' '}
          {displayedSalaryCheck
            ? getSalaryDisplay(displayedSalaryCheck)
            : 'TODO: Ask the recruiter to confirm the salary range.'}
        </div>
      )}
      {assessment?.status === 'completed' && (
        <div className="row">
          <button
            type="button"
            className="btn btn-small"
            onClick={onDownload}
          >
            Download Markdown
          </button>
        </div>
      )}
    </div>
  );
};
