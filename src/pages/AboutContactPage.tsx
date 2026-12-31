import { FormEvent, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface ContactErrors {
  name?: string;
  email?: string;
  message?: string;
}

export function AboutContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const clearFieldError = (field: keyof ContactErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: ContactErrors = {};
    if (!name.trim()) nextErrors.name = 'Please enter your name.';
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!email.includes('@')) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!message.trim()) nextErrors.message = 'Please enter a message.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStatus({
        type: 'error',
        text: 'Please fix the highlighted fields before submitting.',
      });
      return;
    }

    setErrors({});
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
              role={status.type === 'error' ? 'alert' : 'status'}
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
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'contact-name-error' : undefined}
                onChange={(e) => {
                  setName(e.target.value);
                  clearFieldError('name');
                }}
                placeholder="Your name"
                required
              />
              {errors.name && (
                <p id="contact-name-error" className="field-error">
                  {errors.name}
                </p>
              )}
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
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'contact-email-error' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError('email');
                }}
                placeholder="you@example.com"
                required
              />
              {errors.email && (
                <p id="contact-email-error" className="field-error">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="contact-message" className="form-label">
                Message
              </label>
              <textarea
                id="contact-message"
                className="form-textarea"
                value={message}
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
                onChange={(e) => {
                  setMessage(e.target.value);
                  clearFieldError('message');
                }}
                placeholder="Share feedback or questions about RoadSense-AI..."
                required
              />
              {errors.message && (
                <p id="contact-message-error" className="field-error">
                  {errors.message}
                </p>
              )}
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
