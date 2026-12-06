import { jsPDF } from 'jspdf';
import type { ExtractedJobPage } from '../types/assessment';

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_LEFT = 18;
const MARGIN_RIGHT = 18;
const MARGIN_TOP = 18;
const MARGIN_BOTTOM = 18;
const LINE_HEIGHT = 5.5;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

export const downloadJobPdf = async (jobPage: ExtractedJobPage): Promise<void> => {
  const pdf = new jsPDF({
    unit: 'mm',
    format: 'a4',
    orientation: 'portrait',
  });

  let y = MARGIN_TOP;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  const titleLines = pdf.splitTextToSize(jobPage.title, CONTENT_WIDTH) as string[];
  for (const line of titleLines) {
    if (y > PAGE_HEIGHT - MARGIN_BOTTOM) {
      pdf.addPage();
      y = MARGIN_TOP;
    }
    pdf.text(line, MARGIN_LEFT, y);
    y += LINE_HEIGHT;
  }

  if (jobPage.companyName) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.text(jobPage.companyName, MARGIN_LEFT, y);
    y += LINE_HEIGHT;
  }

  pdf.setFontSize(9);
  const urlLines = pdf.splitTextToSize(jobPage.url, CONTENT_WIDTH) as string[];
  for (const line of urlLines) {
    pdf.text(line, MARGIN_LEFT, y);
    y += LINE_HEIGHT;
  }

  y += LINE_HEIGHT;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);

  const content = jobPage.content
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const contentLines = pdf.splitTextToSize(content, CONTENT_WIDTH) as string[];

  for (const line of contentLines) {
    if (y > PAGE_HEIGHT - MARGIN_BOTTOM) {
      pdf.addPage();
      y = MARGIN_TOP;
    }
    pdf.text(line, MARGIN_LEFT, y);
    y += LINE_HEIGHT;
  }

  const pdfBlob = pdf.output('blob');
  const pdfUrl = URL.createObjectURL(pdfBlob);

  try {
    await chrome.downloads.download({
      url: pdfUrl,
      filename: 'job.pdf',
      saveAs: false,
    });
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000);
  }
};
