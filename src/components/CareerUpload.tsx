import { useRef, type ChangeEvent } from 'react';
import type { MasterCareerDocument } from '../types/assessment';

interface CareerUploadProps {
  careerDoc: MasterCareerDocument | null;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

export const CareerUpload = ({
  careerDoc,
  onUpload,
  onClear,
}: CareerUploadProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section className="card">
      <div className="section-label">1. Master Career Content (.md)</div>
      <p className="helper-text">
        Upload your full career markdown (summary, experience, education,
        self-assessment).
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept=".md,text/markdown"
        className="file-input-hidden"
        onChange={onUpload}
      />

      <div className="row">
        <button
          type="button"
          className="btn"
          onClick={() => fileInputRef.current?.click()}
        >
          {careerDoc ? 'Replace .md File' : 'Upload .md File'}
        </button>
        {careerDoc && (
          <button type="button" className="btn" onClick={onClear}>
            Clear
          </button>
        )}
      </div>

      <div className="file-status">
        {careerDoc ? (
          <>
            Loaded: <strong>{careerDoc.fileName}</strong> (
            {careerDoc.content.length.toLocaleString()} chars)
          </>
        ) : (
          'No master career file uploaded yet.'
        )}
      </div>
    </section>
  );
};
