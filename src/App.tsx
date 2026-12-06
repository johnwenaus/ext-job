import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { AssessmentResult, MasterCareerDocument, SalaryCheck } from './types/assessment';
import { readActiveTabJobContent } from './utils/activeTab';
import { getClaudeApiKey } from './utils/settings';
import { storeGet, storeRemove, storeSet } from './utils/storage';
import { checkJobSalary } from './services/salary';

const ReactMarkdown = lazy(() => import('react-markdown'));

const STORAGE_KEY_CAREER = 'ja-master-career';
const STORAGE_KEY_ASSESSMENT = 'ja-latest-assessment';
const STORAGE_KEY_SALARY_CHECK = 'ja-latest-salary-check';
const formatAud = (amount: number): string =>
  new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    maximumFractionDigits: 0,
  }).format(amount);

const getSalaryDisplay = (check: SalaryCheck): string => {
  if (check.status === 'found') {
    return check.value;
  }

  const estimate = check.salaryUndisclosedEstimate;
  if (!estimate) {
    return 'TODO: Ask the recruiter to confirm the salary range.';
  }
  if (estimate.status === 'range-found') {
    return `Estimated salary range: ${formatAud(estimate.lowerBound)}–${formatAud(estimate.upperBound)} ("Salary undisclosed" appeared at ${formatAud(estimate.salaryUndisclosedAt)}).`;
  }
  if (estimate.status === 'lower-bound-not-found') {
    return `"Salary match" was not found by ${formatAud(estimate.checkedThrough)}.`;
  }
  return `Salary match began at ${formatAud(estimate.lowerBound)}, but "Salary undisclosed" was not found by ${formatAud(estimate.checkedThrough)}.`;
};

const getSalaryDownloadDisplay = (check: SalaryCheck | null): string => {
  if (!check) {
    return 'TODO: Ask the recruiter to confirm the salary range.';
  }
  if (check.status === 'found') {
    return check.value;
  }

  const estimate = check.salaryUndisclosedEstimate;
  if (estimate?.status === 'range-found') {
    return `${formatAud(estimate.lowerBound)}–${formatAud(estimate.upperBound)} estimated range`;
  }
  if (estimate?.status === 'upper-bound-not-found') {
    return `At least ${formatAud(estimate.lowerBound)} estimated minimum; upper bound not found by ${formatAud(estimate.checkedThrough)}`;
  }
  if (estimate?.status === 'lower-bound-not-found') {
    return `Salary range could not be estimated through ${formatAud(estimate.checkedThrough)}`;
  }
  return 'TODO: Ask the recruiter to confirm the salary range.';
};

const App = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [careerDoc, setCareerDoc] = useState<MasterCareerDocument | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [isCheckingSalary, setIsCheckingSalary] = useState(false);
  const [isExportingJobPdf, setIsExportingJobPdf] = useState(false);
  const [progressMessage, setProgressMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);
  const [salaryCheck, setSalaryCheck] = useState<SalaryCheck | null>(null);

  useEffect(() => {
    const loadSavedData = async () => {
      const [savedCareer, savedAssessment, savedSalaryCheck] = await Promise.all([
        storeGet<MasterCareerDocument | null>(STORAGE_KEY_CAREER, null),
        storeGet<AssessmentResult | null>(STORAGE_KEY_ASSESSMENT, null),
        storeGet<SalaryCheck | null>(STORAGE_KEY_SALARY_CHECK, null),
      ]);
      if (savedCareer) {
        setCareerDoc(savedCareer);
      }
      if (savedAssessment) {
        setAssessment(savedAssessment);
      }
      setSalaryCheck(savedSalaryCheck ?? savedAssessment?.salaryCheck ?? null);
    };

    void loadSavedData().catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Failed to load saved assessment.';
      setErrorMessage(message);
    });
  }, []);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input so re-uploading the same file triggers onChange.
    event.target.value = '';

    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith('.md')) {
      setErrorMessage('Please upload a Markdown (.md) file.');
      return;
    }

    try {
      const content = await file.text();
      if (content.trim().length === 0) {
        setErrorMessage('The uploaded markdown file is empty.');
        return;
      }

      const nextDoc: MasterCareerDocument = {
        fileName: file.name,
        content,
        uploadedAt: new Date().toISOString(),
      };

      await storeSet(STORAGE_KEY_CAREER, nextDoc);
      await Promise.all([
        storeRemove(STORAGE_KEY_ASSESSMENT),
        storeRemove(STORAGE_KEY_SALARY_CHECK),
      ]);
      setCareerDoc(nextDoc);
      setAssessment(null);
      setSalaryCheck(null);
      setErrorMessage(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to read uploaded file.';
      setErrorMessage(message);
    }
  };

  const handleClearCareer = async () => {
    try {
      await Promise.all([
        storeRemove(STORAGE_KEY_CAREER),
        storeRemove(STORAGE_KEY_ASSESSMENT),
        storeRemove(STORAGE_KEY_SALARY_CHECK),
      ]);
      setCareerDoc(null);
      setAssessment(null);
      setSalaryCheck(null);
      setErrorMessage(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to clear saved content.';
      setErrorMessage(message);
    }
  };

  const handleOpenSettings = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      void chrome.runtime.openOptionsPage();
    }
  };

  const handleAssess = async () => {
    setAssessment(null);
    setSalaryCheck(null);
    setErrorMessage(null);
    setProgressMessage('Preparing your assessment...');
    setIsAssessing(true);

    try {
      await storeRemove(STORAGE_KEY_ASSESSMENT);
      await storeRemove(STORAGE_KEY_SALARY_CHECK);
      if (!careerDoc) {
        setErrorMessage('Please upload your master career markdown (.md) file first.');
        return;
      }

      setProgressMessage('Reading the active job posting and loading your career content...');
      const [jobPage, apiKey] = await Promise.all([
        readActiveTabJobContent(),
        getClaudeApiKey(),
      ]);
      setProgressMessage('Checking salary information before starting the assessment...');
      const currentSalaryCheck = await checkJobSalary(jobPage, (salary) =>
        setProgressMessage(
          `Updating SEEK salary expectation to ${formatAud(salary)} and checking the job ad...`
        )
      );
      setSalaryCheck(currentSalaryCheck);
      await storeSet(STORAGE_KEY_SALARY_CHECK, currentSalaryCheck);

      setProgressMessage('Asking Claude to compare the role with your master career content...');
      const { assess } = await import('./services/assessor');
      const result = await assess(careerDoc, jobPage, currentSalaryCheck, apiKey, (summary) => {
        setProgressMessage('Receiving Claude’s assessment...');
        setAssessment({
          status: 'streaming',
          summary,
          jobTitle: jobPage.title,
          jobUrl: jobPage.url,
          ...(jobPage.companyName ? { companyName: jobPage.companyName } : {}),
          salaryCheck: currentSalaryCheck,
        });
      });
      const resultWithSalary = { ...result, salaryCheck: currentSalaryCheck };
      setAssessment(resultWithSalary);
      setProgressMessage(null);
      await storeSet(STORAGE_KEY_ASSESSMENT, resultWithSalary);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to assess active tab.';
      setErrorMessage(message);
      setProgressMessage(null);
      setAssessment((current) =>
        current?.status === 'streaming' ? { ...current, status: 'incomplete' } : current
      );
    } finally {
      setIsAssessing(false);
      setProgressMessage(null);
    }
  };

  const handleCheckSalary = async () => {
    setErrorMessage(null);
    setIsCheckingSalary(true);

    try {
      const jobPage = await readActiveTabJobContent();
      const result = await checkJobSalary(jobPage, (salary) =>
        setProgressMessage(
          `Updating SEEK salary expectation to ${formatAud(salary)} and checking the job ad...`
        )
      );

      await storeSet(STORAGE_KEY_SALARY_CHECK, result);
      setSalaryCheck(result);

      if (assessment?.jobUrl === jobPage.url) {
        const updatedAssessment = { ...assessment, salaryCheck: result };
        setAssessment(updatedAssessment);
        await storeSet(STORAGE_KEY_ASSESSMENT, updatedAssessment);
      }

    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to check the active job posting for salary.';
      setErrorMessage(message);
    } finally {
      setIsCheckingSalary(false);
      setProgressMessage(null);
    }
  };

  const handleExportJobPdf = async () => {
    setErrorMessage(null);
    setIsExportingJobPdf(true);

    try {
      const jobPage = await readActiveTabJobContent();
      await chrome.scripting.executeScript({
        target: { tabId: jobPage.tabId },
        func: () => window.print(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to open the print dialog for the active job.';
      setErrorMessage(message);
    } finally {
      setIsExportingJobPdf(false);
    }
  };

  const handleDownloadAssessment = () => {
    if (!assessment) {
      return;
    }
    if (assessment.status !== 'completed') {
      return;
    }
    if (!assessment.jobUrl) {
      setErrorMessage('Run a new assessment to download the job URL with the result.');
      return;
    }

    try {
      const jobTitle = assessment.jobTitle.replace(/[\r\n]+/g, ' ').trim();
      const parsedJobUrl = new URL(assessment.jobUrl);
      const jobId = parsedJobUrl.pathname.match(/\/job\/(\d+)(?:\/|$)/i)?.[1];
      if (!jobId) {
        setErrorMessage('Could not determine the SEEK job ID. Run a new assessment from the job ad.');
        return;
      }
      const jobUrl = `${parsedJobUrl.origin}/job/${jobId}`;

      const sanitizeFilenamePart = (value: string): string =>
        value
          .replace(/[\u0000-\u001f<>:"/\\|?*]/g, '')
          .trim()
          .replace(/[. ]+$/g, '');
      const position = sanitizeFilenamePart(jobTitle);
      const firstCompanyWord = sanitizeFilenamePart(
        assessment.companyName?.trim().split(/\s+/)[0] ?? ''
      );
      if (!position || !firstCompanyWord) {
        setErrorMessage('Could not determine the job title or company name. Run a new assessment from the job ad.');
        return;
      }

      const salaryDisplay = getSalaryDownloadDisplay(
        assessment.salaryCheck ?? salaryCheck ?? null
      );
      const markdown = [
        `# ${jobTitle}`,
        '',
        `**Job URL:** <${jobUrl}>`,
        '',
        `**Salary:** ${salaryDisplay}`,
        '',
        assessment.summary,
        '',
      ].join('\n');
      const filename = `${jobId}-${position}-${firstCompanyWord}.md`;
      const downloadUrl = URL.createObjectURL(
        new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
      );
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to download the assessment.';
      setErrorMessage(message);
    }
  };

  const displayedSalaryCheck = salaryCheck ?? assessment?.salaryCheck ?? null;

  return (
    <main className="container">
      <header className="header">
        <h1 className="title">Job Assessor by John Wen</h1>
        <div className="header-actions">
          <button type="button" className="btn btn-small" onClick={handleOpenSettings}>
            Settings
          </button>
          <span className="subtitle">v1.0</span>
        </div>
      </header>

      <section className="card">
        <div className="section-label">1. Master Career Content (.md)</div>
        <p className="helper-text">
          Upload your full career markdown (summary, experience, education, self-assessment).
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".md,text/markdown"
          className="file-input-hidden"
          onChange={handleFileChange}
        />

        <div className="row">
          <button type="button" className="btn" onClick={handleUploadClick}>
            {careerDoc ? 'Replace .md File' : 'Upload .md File'}
          </button>
          {careerDoc && (
            <button type="button" className="btn" onClick={handleClearCareer}>
              Clear
            </button>
          )}
        </div>

        <div className="file-status">
          {careerDoc ? (
            <>
              Loaded: <strong>{careerDoc.fileName}</strong> ({careerDoc.content.length.toLocaleString()} chars)
            </>
          ) : (
            'No master career file uploaded yet.'
          )}
        </div>
      </section>

      <section className="card">
        <div className="section-label">2. Assess Active Job Tab</div>
        <p className="helper-text">
          Sends the job posting and your career document to Anthropic to help you assess how well the role fits you.
        </p>

        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAssess}
            disabled={isAssessing || isCheckingSalary || isExportingJobPdf}
          >
            {isAssessing ? 'Assessing...' : 'Assess'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCheckSalary}
            disabled={isAssessing || isCheckingSalary || isExportingJobPdf}
          >
            {isCheckingSalary ? 'Checking Salary...' : 'Check Salary'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExportJobPdf}
            disabled={isAssessing || isCheckingSalary || isExportingJobPdf}
          >
            {isExportingJobPdf ? 'Preparing PDF...' : 'Export job as PDF'}
          </button>
        </div>
        <p className="helper-text">Choose “Save as PDF” in the print dialog to download the job posting as a PDF.</p>

        {errorMessage && <div className="error-box">{errorMessage}</div>}
        {progressMessage && (
          <div className="progress-status" role="status" aria-live="polite">
            <span className="progress-spinner" aria-hidden="true" />
            <span>{progressMessage}</span>
          </div>
        )}

        {(assessment || salaryCheck) && (
          <div
            className="output-box"
            aria-live={assessment?.status === 'streaming' ? 'off' : 'polite'}
          >
            {assessment ? (
              <>
                <div className="section-label">Assessment Output ({assessment.status})</div>
                {assessment.jobTitle && (
                  <div>
                    <strong>Job title:</strong> {assessment.jobTitle}
                  </div>
                )}
                {displayedSalaryCheck && (
                  <div>
                    <strong>Salary:</strong> {getSalaryDisplay(displayedSalaryCheck)}
                  </div>
                )}
                {assessment.summary ? (
                  <div className="assessment-summary">
                    <Suspense fallback={null}>
                      <ReactMarkdown>{assessment.summary}</ReactMarkdown>
                    </Suspense>
                  </div>
                ) : (
                  <div className="assessment-summary">Claude is preparing your assessment...</div>
                )}
              </>
            ) : (
              <>
                {displayedSalaryCheck ? (
                  <div>
                    <strong>Salary:</strong> {getSalaryDisplay(displayedSalaryCheck)}
                  </div>
                ) : (
                  <div>
                    <strong>Salary:</strong> TODO: Ask the recruiter to confirm the salary range.
                  </div>
                )}
              </>
            )}
            {assessment?.status === 'completed' && (
              <div className="row">
                <button type="button" className="btn btn-small" onClick={handleDownloadAssessment}>
                  Download Markdown
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
};

export default App;
