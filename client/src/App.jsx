import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  });

  // Auth state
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // History & active result
  const [history, setHistory] = useState([]);
  const [activeResult, setActiveResult] = useState(null);

  useEffect(() => {
    if (token) fetchHistory();
  }, [token]);

  async function fetchHistory() {
    try {
      const res = await fetch(`${API_BASE}/analyses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) return handleLogout();
      const data = await res.json();
      setHistory(Array.isArray(data) ? data : []);
      if (data.length > 0 && !activeResult) setActiveResult(data[0]);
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
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('jobTitle', jobTitle);
      formData.append('jobDescription', jobDescription);
      if (resumeFile) formData.append('resume', resumeFile);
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

  if (!token) {
    return (
      <div className="auth-shell">
        <div className="card auth-card">
          <h1>AI Resume & Job Intelligence</h1>
          <p className="muted">Hybrid rule-based + LLM ATS analyzer backed by PostgreSQL.</p>

          <div className="tabs">
            <button className={authMode === 'login' ? 'active' : ''} onClick={() => setAuthMode('login')}>Login</button>
            <button className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>Register</button>
          </div>

          <form onSubmit={handleAuth}>
            {authMode === 'register' && (
              <input placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            )}
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" placeholder="Password (6+ chars)" value={password} onChange={(e) => setPassword(e.target.value)} required />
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
          <span className="muted">Welcome, {user?.name}</span>
        </div>
        <button className="ghost-btn" onClick={handleLogout}>Logout</button>
      </header>

      <main className="grid-layout">
        <aside className="card history-panel">
          <h3>Analysis History ({history.length})</h3>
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
                  <div>
                    <strong>{item.job_title}</strong>
                    <div className="muted small">{item.resume_filename}</div>
                  </div>
                  <div className="history-right">
                    <span className="score-pill">{item.overall_score}%</span>
                    <button
                      className="del-btn"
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
            <label className="field-label">Upload Resume PDF (max 5MB):</label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setResumeFile(e.target.files[0] || null)}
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
                  <span className="muted small">File: {activeResult.resume_filename}</span>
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
                    {(activeResult.matched_skills || []).map((s) => (
                      <span key={s} className="chip green">{s}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <h4>Missing Skills (Gaps)</h4>
                  <div className="chip-wrap">
                    {(activeResult.missing_skills || []).map((s) => (
                      <span key={s} className="chip red">{s}</span>
                    ))}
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
    </div>
  );
}