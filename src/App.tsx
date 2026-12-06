import { AssessmentOutput } from './components/AssessmentOutput';
import { CareerUpload } from './components/CareerUpload';
import { JobActions } from './components/JobActions';
import { PopupHeader } from './components/PopupHeader';
import { useJobAssessor } from './hooks/useJobAssessor';

const App = () => {
  const {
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
    exportActiveJobPdf,
    downloadMarkdown,
  } = useJobAssessor();

  return (
    <main className="container">
      <PopupHeader />
      <CareerUpload
        careerDoc={careerDoc}
        onUpload={uploadCareer}
        onClear={() => void clearCareer()}
      />
      <JobActions
        isAssessing={isAssessing}
        isCheckingSalary={isCheckingSalary}
        isExportingJobPdf={isExportingJobPdf}
        errorMessage={errorMessage}
        progressMessage={progressMessage}
        onAssess={() => void assessActiveJob()}
        onCheckSalary={() => void checkActiveJobSalary()}
        onExportJobPdf={() => void exportActiveJobPdf()}
      />
      <AssessmentOutput
        assessment={assessment}
        salaryCheck={salaryCheck}
        onDownload={downloadMarkdown}
      />
    </main>
  );
};

export default App;
