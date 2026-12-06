interface JobActionsProps {
  isAssessing: boolean;
  isCheckingSalary: boolean;
  isExportingJobPdf: boolean;
  errorMessage: string | null;
  progressMessage: string | null;
  onAssess: () => void;
  onCheckSalary: () => void;
  onExportJobPdf: () => void;
}

export const JobActions = ({
  isAssessing,
  isCheckingSalary,
  isExportingJobPdf,
  errorMessage,
  progressMessage,
  onAssess,
  onCheckSalary,
  onExportJobPdf,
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
        {isExportingJobPdf ? 'Preparing PDF...' : 'Export job as PDF'}
      </button>
    </div>
    <p className="helper-text">
      Choose “Save as PDF” in the print dialog to download the job posting as a
      PDF.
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
