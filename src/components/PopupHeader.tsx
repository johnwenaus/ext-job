export const PopupHeader = () => {
  const openSettings = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      void chrome.runtime.openOptionsPage();
    }
  };

  return (
    <header className="header">
      <h1 className="title">Job Assessor by John Wen</h1>
      <div className="header-actions">
        <button type="button" className="btn btn-small" onClick={openSettings}>
          Settings
        </button>
        <span className="subtitle">v1.0</span>
      </div>
    </header>
  );
};
