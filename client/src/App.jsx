import { useEffect, useRef, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  });

  // Navigation & Auth state
  const [activeTab, setActiveTab] = useState('analyzer');
  const [authMode, setAuthMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Analyzer state
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeText, setResumeText] = useState('');
  const [reusedFilename, setReusedFilename] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  // History & active result
  const [history, setHistory] = useState([]);
  const [historySearch, setHistorySearch] = useState('');
  const [activeResult, setActiveResult] = useState(null);
  const [expandedResumeId, setExpandedResumeId] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (token) fetchHistory();
  }, [token]);

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  async function fetchHistory() {
    try {
      const res = await fetch(`${API_BASE}/analyses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) return handleLogout();
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setHistory(list);
      setActiveResult((prev) => (prev && list.some((i) => i.id === prev.id) ? prev : list[0] || null));
    } catch {
      setError('Could not connect to backend server.');
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch(`${API_BASE}/auth/${authMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authMode === 'register' ? { name, email, password } : { email, password })
      });
      const data = await res.json();
      if (!res.ok) return setAuthError(data.error || 'Authentication failed.');

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setActiveTab('analyzer');
      setName('');
      setPassword('');
    } catch {
      setAuthError('Server unreachable. Make sure the backend is running on port 5000.');
    }
  }

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setHistory([]);
    setActiveResult(null);
    setActiveTab('analyzer');
    setReusedFilename('');
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('jobTitle', jobTitle);
      formData.append('jobDescription', jobDescription);
      if (resumeFile) {
        formData.append('resume', resumeFile);
      } else if (reusedFilename) {
        formData.append('resumeFilename', reusedFilename);
      }
      if (resumeText.trim()) formData.append('resumeText', resumeText);

      const res = await fetch(`${API_BASE}/analyses`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');

      setActiveResult(data);
      setHistory((prev) => [data, ...prev]);
      setJobTitle('');
      setJobDescription('');
      setResumeFile(null);
      setResumeText('');
      setReusedFilename('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    await fetch(`${API_BASE}/analyses/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const updated = history.filter((item) => item.id !== id);
    setHistory(updated);
    if (activeResult?.id === id) setActiveResult(updated[0] || null);
  }

  function handleReuseResume(item) {
    setResumeFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setResumeText(item.resume_text || '');
    setReusedFilename(item.resume_filename || 'saved-resume.txt');
    setActiveTab('analyzer');
  }

  function handleOpenReport(item) {
    setActiveResult(item);
    setActiveTab('analyzer');
  }

  const filteredHistory = history.filter((item) => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.job_title || '').toLowerCase().includes(q) ||
      (item.resume_filename || '').toLowerCase().includes(q)
    );
  });

  if (!token) {
    return (
      <div className="auth-shell">
        <button type="button" className="theme-btn floating-theme" onClick={toggleTheme}>
          {theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
        </button>

        <div className="card auth-card">
          <h1>AI Resume & Job Intelligence</h1>
          <p className="muted">Hybrid rule-based + LLM ATS analyzer backed by PostgreSQL.</p>

          <div className="tabs">
            <button
              type="button"
              className={authMode === 'login' ? 'active' : ''}
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={authMode === 'register' ? 'active' : ''}
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth}>
            {authMode === 'register' && (
              <input placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            )}
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input
              type="password"
              placeholder="Password (6+ chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {authError && <p className="error">{authError}</p>}
            <button type="submit" className="primary-btn">
              {authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h2>AI Resume & Job Intelligence</h2>
          <span className="muted">Welcome, {user?.name} ({user?.email})</span>
        </div>

        <div className="topbar-actions">
          <nav className="nav-pills">
            <button
              type="button"
              className={activeTab === 'analyzer' ? 'active' : ''}
              onClick={() => setActiveTab('analyzer')}
            >
              Analyzer
            </button>
            <button
              type="button"
              className={activeTab === 'history' ? 'active' : ''}
              onClick={() => setActiveTab('history')}
            >
              History ({history.length})
            </button>
          </nav>

          <button type="button" className="theme-btn" onClick={toggleTheme}>
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
          <button type="button" className="ghost-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {activeTab === 'history' ? (
        <section className="card history-section">
          <div className="history-section-header">
            <div>
              <h3>Saved Files & Analysis History</h3>
              <p className="muted small">
                All uploaded resumes and ATS evaluations remain linked to your account across sessions.
              </p>
            </div>
            <input
              className="search-input"
              placeholder="Search by job role or filename..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
            />
          </div>

          {filteredHistory.length === 0 ? (
            <p className="muted">No matching history records found.</p>
          ) : (
            <div className="history-cards-grid">
              {filteredHistory.map((item) => (
                <article key={item.id} className="history-record-card">
                  <div className="record-top">
                    <div className="history-info">
                      <h4 className="history-title" title={item.job_title}>{item.job_title}</h4>
                      <div className="muted small history-file" title={item.resume_filename}>
                        📄 {item.resume_filename}
                      </div>
                      <div className="muted small">{formatDate(item.created_at)}</div>
                    </div>
                    <span className="score-pill large">{item.overall_score}%</span>
                  </div>

                  <div className="record-scores">
                    <span>Keyword: <strong>{item.keyword_score}%</strong></span>
                    <span>LLM Fit: <strong>{item.semantic_score}%</strong></span>
                    <span>Matched: <strong>{(item.matched_skills || []).length}</strong></span>
                    <span>Missing: <strong>{(item.missing_skills || []).length}</strong></span>
                  </div>

                  <p className="record-summary">{item.summary}</p>

                  {expandedResumeId === item.id && (
                    <pre className="saved-resume-preview">
                      {item.resume_text || 'No saved resume text available.'}
                    </pre>
                  )}

                  <div className="record-actions">
                    <button type="button" className="primary-btn compact" onClick={() => handleOpenReport(item)}>
                      View Full Report
                    </button>
                    <button type="button" className="ghost-btn compact" onClick={() => handleReuseResume(item)}>
                      Reuse Resume
                    </button>
                    <button
                      type="button"
                      className="ghost-btn compact"
                      onClick={() => setExpandedResumeId(expandedResumeId === item.id ? null : item.id)}
                    >
                      {expandedResumeId === item.id ? 'Hide Text' : 'Preview Resume'}
                    </button>
                    <button type="button" className="danger-btn compact" onClick={() => handleDelete(item.id)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <main className="grid-layout">
          <aside className="card history-panel">
            <div className="panel-head">
              <h3>Recent History ({history.length})</h3>
              {history.length > 0 && (
                <button type="button" className="link-btn" onClick={() => setActiveTab('history')}>
                  View All
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="muted">No analyses saved yet.</p>
            ) : (
              <ul className="history-list">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className={activeResult?.id === item.id ? 'selected' : ''}
                    onClick={() => setActiveResult(item)}
                  >
                    <div className="history-info">
                      <strong className="history-title" title={item.job_title}>{item.job_title}</strong>
                      <div className="muted small history-file" title={item.resume_filename}>
                        {item.resume_filename}
                      </div>
                    </div>
                    <div className="history-right">
                      <span className="score-pill">{item.overall_score}%</span>
                      <button
                        type="button"
                        className="del-btn"
                        aria-label="Delete analysis"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(item.id);
                        }}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section className="content-panel">
            <form className="card" onSubmit={handleAnalyze}>
              <h3>New Resume vs. JD Analysis</h3>
              <input
                placeholder="Target Role (e.g., Full-Stack Developer - Deloitte)"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                required
              />

              {reusedFilename && (
                <div className="reused-banner">
                  <span>Reusing saved resume: <strong>{reusedFilename}</strong></span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setReusedFilename('');
                      setResumeText('');
                    }}
                  >
                    Clear
                  </button>
                </div>
              )}

              <label className="field-label">Upload Resume PDF (max 5MB):</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={(e) => {
                  setResumeFile(e.target.files[0] || null);
                  if (e.target.files[0]) setReusedFilename('');
                }}
              />
              <label className="field-label">Or paste resume text directly:</label>
              <textarea
                rows={3}
                placeholder="Optional if PDF is uploaded..."
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
              />
              <label className="field-label">Target Job Description:</label>
              <textarea
                rows={5}
                placeholder="Paste the complete Job Description here..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                required
              />
              {error && <p className="error">{error}</p>}
              <button type="submit" className="primary-btn" disabled={loading}>
                {loading ? 'Analyzing Pipeline...' : 'Run ATS & LLM Analysis'}
              </button>
            </form>

            {activeResult && (
              <div className="card result-card">
                <div className="result-header">
                  <div>
                    <h3>{activeResult.job_title}</h3>
                    <span className="muted small">
                      File: {activeResult.resume_filename} • {formatDate(activeResult.created_at)}
                    </span>
                  </div>
                  <div className="score-grid">
                    <div className="metric"><span>Overall</span><strong>{activeResult.overall_score}%</strong></div>
                    <div className="metric"><span>Keyword</span><strong>{activeResult.keyword_score}%</strong></div>
                    <div className="metric"><span>LLM Fit</span><strong>{activeResult.semantic_score}%</strong></div>
                  </div>
                </div>

                <p className="summary-box">{activeResult.summary}</p>

                <div className="skills-split">
                  <div>
                    <h4>Matched Skills</h4>
                    <div className="chip-wrap">
                      {(activeResult.matched_skills || []).length > 0 ? (
                        activeResult.matched_skills.map((s) => (
                          <span key={s} className="chip green">{s}</span>
                        ))
                      ) : (
                        <span className="muted small">No exact catalog matches detected.</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h4>Missing Skills (Gaps)</h4>
                    <div className="chip-wrap">
                      {(activeResult.missing_skills || []).length > 0 ? (
                        activeResult.missing_skills.map((s) => (
                          <span key={s} className="chip red">{s}</span>
                        ))
                      ) : (
                        <span className="muted small">No major catalog gaps detected.</span>
                      )}
                    </div>
                  </div>
                </div>

                <h4>Tailored Resume Suggestions</h4>
                <ul className="bullet-list">
                  {(activeResult.suggestions || []).map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>

                <h4>Targeted Interview Preparation</h4>
                <ul className="bullet-list">
                  {(activeResult.interview_questions || []).map((q, i) => (
                    <li key={i}>
                      <strong>[{q.focusArea}]</strong> {q.question}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}