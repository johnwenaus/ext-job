import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { assessJobWithClaude } from './services/claudeAssessor';
import type { AssessmentResult, MasterCareerDocument } from './types/assessment';
import { readActiveTabJobContent } from './utils/activeTab';
import { getClaudeApiKey } from './utils/settings';
import { storeGet, storeRemove, storeSet } from './utils/storage';

const STORAGE_KEY_CAREER = 'ja-master-career';

const App = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [careerDoc, setCareerDoc] = useState<MasterCareerDocument | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);

  useEffect(() => {
    const loadSavedCareer = async () => {
      const saved = await storeGet<MasterCareerDocument | null>(STORAGE_KEY_CAREER, null);
      if (saved) {
        setCareerDoc(saved);
      }
    };

    void loadSavedCareer();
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
      setCareerDoc(nextDoc);
      setErrorMessage(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to read uploaded file.';
      setErrorMessage(message);
    }
  };

  const handleClearCareer = async () => {
    await storeRemove(STORAGE_KEY_CAREER);
    setCareerDoc(null);
    setAssessment(null);
    setErrorMessage(null);
  };

  const handleOpenSettings = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      void chrome.runtime.openOptionsPage();
    }
  };

  const handleAssess = async () => {
    if (!careerDoc) {
      setErrorMessage('Please upload your master career markdown (.md) file first.');
      return;
    }

    setIsAssessing(true);
    setErrorMessage(null);

    try {
      const [jobPage, apiKey] = await Promise.all([
        readActiveTabJobContent(),
        getClaudeApiKey(),
      ]);
      const result = await assessJobWithClaude(careerDoc, jobPage, apiKey);
      setAssessment(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to assess active tab.';
      setErrorMessage(message);
      setAssessment(null);
    } finally {
      setIsAssessing(false);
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
          Reads the job posting from the most active Chrome tab and prepares it for assessment.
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

        {assessment && (
          <div className="output-box" aria-live="polite">
            <div className="section-label">Assessment Output ({assessment.status})</div>
            <div>{assessment.summary}</div>
            <div className="output-meta">
              <span>
                <strong>Tab:</strong> {assessment.jobTitle}
              </span>
              <span>
                <strong>URL:</strong> {assessment.jobUrl}
              </span>
              <span>
                <strong>Inputs:</strong> {assessment.careerFileName} (
                {assessment.careerCharCount.toLocaleString()} chars) vs. Job Page (
                {assessment.jobCharCount.toLocaleString()} chars)
              </span>
            </div>
            <pre className="output-preview">{assessment.jobContentPreview}</pre>
          </div>
        )}
      </section>
    </main>
  );
};

export default App;
