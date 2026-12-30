import { FormEvent, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export function AboutContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus({
        type: 'error',
        text: 'Please fill in your name, email address, and message.',
      });
      return;
    }
    if (!email.includes('@')) {
      setStatus({
        type: 'error',
        text: 'Please enter a valid email address.',
      });
      return;
    }

    setStatus({
      type: 'success',
      text: 'Feedback validated! Note: Email delivery is not yet connected in this prototype.',
    });
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="container" style={{ padding: '2.5rem 1.25rem' }}>
      <div className="grid-2">
        <div>
          <h1 style={{ margin: '0 0 0.75rem' }}>About RoadSense-AI</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            [PLACEHOLDER: Add your team, project origin, or organization details here.]
          </p>
          <div className="card" style={{ marginTop: '1.5rem', background: 'var(--bg-muted)' }}>
            <h2 style={{ fontSize: '1.1rem', margin: '0 0 0.5rem' }}>Project Status</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Currently in v1 prototype stage with demo hazard data and local session
              reporting.
            </p>
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.3rem', margin: '0 0 1rem' }}>Contact &amp; Feedback</h2>

          {status && (
            <div
              className={`alert-box ${
                status.type === 'success' ? 'alert-success' : 'alert-error'
              }`}
              role="status"
            >
              {status.type === 'success' ? (
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              ) : (
                <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="contact-name" className="form-label">
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-email" className="form-label">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-message" className="form-label">
                Message
              </label>
              <textarea
                id="contact-message"
                className="form-textarea"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share feedback or questions about RoadSense-AI..."
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Send Feedback
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
