import type { ExtractedJobPage } from '../types/assessment';

const SECTION_HEADINGS = [
  'About Orica',
  'About the role',
  'What you will be doing',
  'What you will bring',
  'What we offer',
  'We respect and value all',
];

const splitSentences = (text: string): string[] =>
  text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

const formatJobContent = (content: string): string => {
  const normalized = content
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const headingPattern = new RegExp(
    `(${SECTION_HEADINGS.map((heading) => heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  );
  const matches = Array.from(normalized.matchAll(headingPattern));
  if (matches.length === 0) {
    return normalized;
  }

  const sections: string[] = [];
  let leadText = normalized.slice(0, matches[0].index).trim();
  if (leadText) {
    sections.push(leadText);
  }

  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    const heading = match[0].replace(/\s+/g, ' ').trim();
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? normalized.length) : normalized.length;
    const body = normalized.slice(start + match[0].length, end).trim();
    if (!body) return;

    sections.push(`### ${heading}`);
    if (
      /^(What you will be doing|What you will bring)$/i.test(heading)
    ) {
      sections.push(
        splitSentences(body).map((sentence) => `- ${sentence}`).join('\n')
      );
    } else {
      sections.push(body);
    }
  });

  return sections.join('\n\n');
};

export const downloadJobMarkdown = (jobPage: ExtractedJobPage): void => {
  const title = jobPage.title.replace(/[\r\n]+/g, ' ').trim() || 'Untitled Job';
  const content = formatJobContent(jobPage.content);
  const markdown = [
    `# ${title}`,
    '',
    ...(jobPage.companyName
      ? [`**Company:** ${jobPage.companyName.replace(/[\r\n]+/g, ' ').trim()}`, '']
      : []),
    `**Job URL:** <${jobPage.url}>`,
    '',
    '## Job Posting',
    '',
    content,
    '',
  ].join('\n');
  const downloadUrl = URL.createObjectURL(
    new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
  );
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = 'job.md';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
};
