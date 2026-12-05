import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { clearClaudeApiKey, getClaudeApiKey, saveClaudeApiKey } from './utils/settings';
import './styles.css';

const Options = () => {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadKey = async () => {
      const saved = await getClaudeApiKey();
      setApiKeyInput(saved);
      setHasSavedKey(saved.length > 0);
    };

    void loadKey();
  }, []);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setStatusMessage('Please enter a Claude API key before saving.');
      return;
    }

    await saveClaudeApiKey(trimmed);
    setApiKeyInput(trimmed);
    setHasSavedKey(true);
    setStatusMessage('Claude API key saved locally.');
  };

  const handleClear = async () => {
    await clearClaudeApiKey();
    setApiKeyInput('');
    setHasSavedKey(false);
    setShowKey(false);
    setStatusMessage('Claude API key cleared.');
  };

  return (
    <main className="container options-container">
      <header className="header">
        <h1 className="title">Job Assessor Settings</h1>
        <span className="subtitle">v1.0</span>
      </header>

      <section className="card">
        <div className="section-label">Claude API Key</div>
        <p className="helper-text">
          Stored locally in Chrome extension storage (<code>chrome.storage.local</code>) on this
          device only. Never synced.
        </p>

        <form className="options-form" onSubmit={handleSave}>
          <div className="row">
            <input
              type={showKey ? 'text' : 'password'}
              className="text-input"
              placeholder="sk-ant-..."
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="btn"
              onClick={() => setShowKey((prev) => !prev)}
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>

          <div className="row">
            <button type="submit" className="btn btn-primary">
              Save Key
            </button>
            {hasSavedKey && (
              <button type="button" className="btn" onClick={handleClear}>
                Clear Key
              </button>
            )}
          </div>
        </form>

        <div className="file-status">
          Status: <strong>{hasSavedKey ? 'API key configured' : 'Not configured'}</strong>
        </div>

        {statusMessage && <div className="helper-text">{statusMessage}</div>}
      </section>
    </main>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <Options />
    </StrictMode>
  );
}

export default Options;
