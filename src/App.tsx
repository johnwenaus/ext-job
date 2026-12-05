import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { AssessmentResult, MasterCareerDocument } from './types/assessment';
import { readActiveTabJobContent } from './utils/activeTab';
import { getClaudeApiKey } from './utils/settings';
import { storeGet, storeRemove, storeSet } from './utils/storage';

const ReactMarkdown = lazy(() => import('react-markdown'));

const STORAGE_KEY_CAREER = 'ja-master-career';
const STORAGE_KEY_ASSESSMENT = 'ja-latest-assessment';

const App = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [careerDoc, setCareerDoc] = useState<MasterCareerDocument | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [progressMessage, setProgressMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);

  useEffect(() => {
    const loadSavedData = async () => {
      const [savedCareer, savedAssessment] = await Promise.all([
        storeGet<MasterCareerDocument | null>(STORAGE_KEY_CAREER, null),
        storeGet<AssessmentResult | null>(STORAGE_KEY_ASSESSMENT, null),
      ]);
      if (savedCareer) {
        setCareerDoc(savedCareer);
      }
      if (savedAssessment) {
        setAssessment(savedAssessment);
      }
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
      await storeRemove(STORAGE_KEY_ASSESSMENT);
      setCareerDoc(nextDoc);
      setAssessment(null);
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
      ]);
      setCareerDoc(null);
      setAssessment(null);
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
    setErrorMessage(null);
    setProgressMessage('Preparing your assessment...');
    setIsAssessing(true);

    try {
      await storeRemove(STORAGE_KEY_ASSESSMENT);
      if (!careerDoc) {
        setErrorMessage('Please upload your master career markdown (.md) file first.');
        return;
      }

      setProgressMessage('Reading the active job posting and loading your career content...');
      const [jobPage, apiKey] = await Promise.all([
        readActiveTabJobContent(),
        getClaudeApiKey(),
      ]);

      setProgressMessage('Asking Claude to compare the role with your master career content...');
      const { assess } = await import('./services/assessor');
      const result = await assess(careerDoc, jobPage, apiKey, (summary) => {
        setProgressMessage('Receiving Claude’s assessment...');
        setAssessment({
          status: 'streaming',
          summary,
          jobTitle: jobPage.title,
          jobUrl: jobPage.url,
        });
      });
      setAssessment(result);
      setProgressMessage(null);
      await storeSet(STORAGE_KEY_ASSESSMENT, result);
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
      const markdown = [
        `# ${jobTitle}`,
        '',
        `**Job URL:** <${assessment.jobUrl}>`,
        '',
        assessment.summary,
        '',
      ].join('\n');
      const filenameSlug = jobTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
      const filename = `${filenameSlug || 'job'}-assessment.md`;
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
            disabled={isAssessing}
          >
            {isAssessing ? 'Assessing...' : 'Assess'}
          </button>
        </div>

        {errorMessage && <div className="error-box">{errorMessage}</div>}
        {progressMessage && (
          <div className="progress-status" role="status" aria-live="polite">
            <span className="progress-spinner" aria-hidden="true" />
            <span>{progressMessage}</span>
          </div>
        )}

        {assessment && (
          <div
            className="output-box"
            aria-live={assessment.status === 'streaming' ? 'off' : 'polite'}
          >
            <div className="section-label">Assessment Output ({assessment.status})</div>
            {assessment.jobTitle && (
              <div>
                <strong>Job title:</strong> {assessment.jobTitle}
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
            {assessment.status === 'completed' && (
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
