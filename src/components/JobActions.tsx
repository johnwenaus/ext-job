interface JobActionsProps {
  isAssessing: boolean;
  isCheckingSalary: boolean;
  isExportingJobPdf: boolean;
  canDownloadAssessment: boolean;
  errorMessage: string | null;
  progressMessage: string | null;
  onAssess: () => void;
  onCheckSalary: () => void;
  onExportJobPdf: () => void;
  onDownloadAssessment: () => void;
}

export const JobActions = ({
  isAssessing,
  isCheckingSalary,
  isExportingJobPdf,
  canDownloadAssessment,
  errorMessage,
  progressMessage,
  onAssess,
  onCheckSalary,
  onExportJobPdf,
  onDownloadAssessment,
}: JobActionsProps) => (
  <section className="card">
    <div className="section-label">2. Assess Active Job Tab</div>
    <p className="helper-text">
      Sends the job posting and your career document to Anthropic to help you
      assess how well the role fits you.
    </p>

    <div className="row">
      <button
        type="button"
        className="btn btn-primary"
        onClick={onAssess}
        disabled={isAssessing || isCheckingSalary || isExportingJobPdf}
      >
        {isAssessing ? 'Assessing...' : 'Assess'}
      </button>
      <button
        type="button"
        className="btn btn-primary"
        onClick={onCheckSalary}
        disabled={isAssessing || isCheckingSalary || isExportingJobPdf}
      >
        {isCheckingSalary ? 'Checking Salary...' : 'Check Salary'}
      </button>
      <button
        type="button"
        className="btn btn-primary"
        onClick={onExportJobPdf}
        disabled={isAssessing || isCheckingSalary || isExportingJobPdf}
      >
        {isExportingJobPdf ? 'Preparing job ad...' : 'Download job ad'}
      </button>
      {canDownloadAssessment && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={onDownloadAssessment}
        >
          Download Assessment
        </button>
      )}
    </div>
    <p className="helper-text">
      Downloads the extracted job posting as <strong>job.md</strong> and a
      completed assessment as <strong>assess.md</strong>.
    </p>

    {errorMessage && <div className="error-box">{errorMessage}</div>}
    {progressMessage && (
      <div className="progress-status" role="status" aria-live="polite">
        <span className="progress-spinner" aria-hidden="true" />
        <span>{progressMessage}</span>
      </div>
    )}
  </section>
);
