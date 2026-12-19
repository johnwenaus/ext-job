import { useEffect, useState, type ChangeEvent } from 'react';
import { checkJobSalary, isSeekJobUrl } from '../services/salary';
import type {
  AssessmentResult,
  MasterCareerDocument,
  SalaryCheck,
} from '../types/assessment';
import { readActiveTabJobContent } from '../utils/activeTab';
import { downloadAssessment } from '../utils/assessmentDownload';
import { downloadJobMarkdown } from '../utils/jobMarkdown';
import { getClaudeApiKey } from '../utils/settings';
import { storeGet, storeRemove, storeSet } from '../utils/storage';
import { formatAud } from '../utils/salaryFormat';

const STORAGE_KEY_CAREER = 'ja-master-career';
const STORAGE_KEY_ASSESSMENT = 'ja-latest-assessment';
const STORAGE_KEY_SALARY_CHECK = 'ja-latest-salary-check';

export const useJobAssessor = () => {
  const [careerDoc, setCareerDoc] = useState<MasterCareerDocument | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [isCheckingSalary, setIsCheckingSalary] = useState(false);
  const [isExportingJobPdf, setIsExportingJobPdf] = useState(false);
  const [progressMessage, setProgressMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);
  const [salaryCheck, setSalaryCheck] = useState<SalaryCheck | null>(null);
  const [shouldCheckSalary, setShouldCheckSalary] = useState(false);

  useEffect(() => {
    const loadSavedData = async () => {
      const [savedCareer, savedAssessment, savedSalaryCheck] = await Promise.all([
        storeGet<MasterCareerDocument | null>(STORAGE_KEY_CAREER, null),
        storeGet<AssessmentResult | null>(STORAGE_KEY_ASSESSMENT, null),
        storeGet<SalaryCheck | null>(STORAGE_KEY_SALARY_CHECK, null),
      ]);
      if (savedCareer) setCareerDoc(savedCareer);
      if (savedAssessment) setAssessment(savedAssessment);
      setSalaryCheck(savedSalaryCheck ?? savedAssessment?.salaryCheck ?? null);
    };

    void loadSavedData().catch((err: unknown) => {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to load saved assessment.'
      );
    });
  }, []);

  const uploadCareer = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.md')) {
      setErrorMessage('Please upload a Markdown (.md) file.');
      return;
    }

    try {
      const content = await file.text();
      if (!content.trim()) {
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
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to read uploaded file.'
      );
    }
  };

  const clearCareer = async () => {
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
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to clear saved content.'
      );
    }
  };

  const assessActiveJob = async () => {
    setAssessment(null);
    setSalaryCheck(null);
    setErrorMessage(null);
    setProgressMessage('Preparing your assessment...');
    setIsAssessing(true);

    try {
      await Promise.all([
        storeRemove(STORAGE_KEY_ASSESSMENT),
        storeRemove(STORAGE_KEY_SALARY_CHECK),
      ]);
      if (!careerDoc) {
        setErrorMessage(
          'Please upload your master career markdown (.md) file first.'
        );
        return;
      }

      setProgressMessage(
        'Reading the active job posting and loading your career content...'
      );
      const [jobPage, apiKey] = await Promise.all([
        readActiveTabJobContent(),
        getClaudeApiKey(),
      ]);
      const currentSalaryCheck = shouldCheckSalary
        ? await (async () => {
            setProgressMessage(
              'Checking salary information before starting the assessment...'
            );
            return checkJobSalary(jobPage, (salary) =>
              setProgressMessage(
                `Updating SEEK salary expectation to ${formatAud(salary)} and checking the job ad...`
              )
            );
          })()
        : { jobUrl: jobPage.url, status: 'not-found' as const };
      setSalaryCheck(currentSalaryCheck);
      await storeSet(STORAGE_KEY_SALARY_CHECK, currentSalaryCheck);

      setProgressMessage(
        'Asking Claude to compare the role with your master career content...'
      );
      const { assess } = await import('../services/assessor');
      const result = await assess(
        careerDoc,
        jobPage,
        currentSalaryCheck,
        apiKey,
        (summary) => {
          setProgressMessage('Receiving Claude’s assessment...');
          setAssessment({
            status: 'streaming',
            summary,
            jobTitle: jobPage.title,
            jobUrl: jobPage.url,
            ...(jobPage.companyName ? { companyName: jobPage.companyName } : {}),
            salaryCheck: currentSalaryCheck,
          });
        }
      );
      const resultWithSalary = { ...result, salaryCheck: currentSalaryCheck };
      setAssessment(resultWithSalary);
      await storeSet(STORAGE_KEY_ASSESSMENT, resultWithSalary);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to assess active tab.'
      );
      setAssessment((current) =>
        current?.status === 'streaming'
          ? { ...current, status: 'incomplete' }
          : current
      );
    } finally {
      setIsAssessing(false);
      setProgressMessage(null);
    }
  };

  const checkActiveJobSalary = async () => {
    setErrorMessage(null);
    setIsCheckingSalary(true);
    try {
      const jobPage = await readActiveTabJobContent();
      const result = isSeekJobUrl(jobPage.url)
        ? await checkJobSalary(jobPage, (salary) =>
            setProgressMessage(
              `Updating SEEK salary expectation to ${formatAud(salary)} and checking the job ad...`
            )
          )
        : { jobUrl: jobPage.url, status: 'not-found' as const };
      await storeSet(STORAGE_KEY_SALARY_CHECK, result);
      setSalaryCheck(result);
      if (assessment?.jobUrl === jobPage.url) {
        const updatedAssessment = { ...assessment, salaryCheck: result };
        setAssessment(updatedAssessment);
        await storeSet(STORAGE_KEY_ASSESSMENT, updatedAssessment);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to check the active job posting for salary.'
      );
    } finally {
      setIsCheckingSalary(false);
      setProgressMessage(null);
    }
  };

  const exportActiveJobMarkdown = async () => {
    setErrorMessage(null);
    setIsExportingJobPdf(true);
    try {
      const jobPage = await readActiveTabJobContent();
      downloadJobMarkdown(jobPage);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to download the active job.'
      );
    } finally {
      setIsExportingJobPdf(false);
    }
  };

  const downloadMarkdown = () => {
    if (!assessment) return;
    try {
      downloadAssessment(assessment, salaryCheck);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to download the assessment.'
      );
    }
  };

  return {
    careerDoc,
    assessment,
    salaryCheck,
    isAssessing,
    isCheckingSalary,
    isExportingJobPdf,
    progressMessage,
    errorMessage,
    uploadCareer,
    clearCareer,
    assessActiveJob,
    checkActiveJobSalary,
    exportActiveJobMarkdown,
    downloadMarkdown,
    shouldCheckSalary,
    setShouldCheckSalary,
  };
};
