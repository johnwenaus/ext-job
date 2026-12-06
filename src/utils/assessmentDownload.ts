import type { AssessmentResult, SalaryCheck } from '../types/assessment';
import { getSalaryDownloadDisplay } from './salaryFormat';

export const downloadAssessment = (
  assessment: AssessmentResult,
  salaryCheck: SalaryCheck | null
): void => {
  if (assessment.status !== 'completed') {
    return;
  }
  if (!assessment.jobUrl) {
    throw new Error('Run a new assessment to download the job URL with the result.');
  }

  const jobTitle = assessment.jobTitle.replace(/[\r\n]+/g, ' ').trim();
  const parsedJobUrl = new URL(assessment.jobUrl);
  const jobId = parsedJobUrl.pathname.match(/\/job\/(\d+)(?:\/|$)/i)?.[1];
  if (!jobId) {
    throw new Error(
      'Could not determine the SEEK job ID. Run a new assessment from the job ad.'
    );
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
    throw new Error(
      'Could not determine the job title or company name. Run a new assessment from the job ad.'
    );
  }

  const markdown = [
    `# ${jobTitle}`,
    '',
    `**Job URL:** <${jobUrl}>`,
    '',
    `**Salary:** ${getSalaryDownloadDisplay(
      assessment.salaryCheck ?? salaryCheck
    )}`,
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
};
