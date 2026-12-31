import { FormEvent, useState } from 'react';
import { isApiConfigured, sendContactFeedback } from '../lib/api';
import { validateContactForm } from '../lib/hazards';

interface ContactErrors {
  name?: string;
  email?: string;
  message?: string;
}

interface AboutContactPageProps {
  apiMode: boolean;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function AboutContactPage({ apiMode, onNotify }: AboutContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearFieldError = (field: keyof ContactErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateContactForm({ name, email, message });

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      onNotify('error', 'Fix the highlighted fields before sending.');
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      if (isApiConfigured) {
        await sendContactFeedback({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        });
        onNotify('success', 'Feedback saved to the backend API.');
      } else {
        onNotify(
          'info',
          'Feedback validated locally. Set VITE_API_URL to send messages to the backend.'
        );
      }
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      onNotify('error', 'Could not reach the feedback endpoint. Try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="grid-2" style={{ alignItems: 'start', gap: '2.5rem' }}>
        <div>
          <h1 className="page-title">About RoadSense-AI</h1>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '58ch', margin: '0 0 1.5rem' }}>
            RoadSense-AI is an open-source road hazard reporting and pre-trip safety map.
            It pairs an accessible React + Leaflet interface with an optional FastAPI
            backend so communities can track potholes, flooding, obstructions, and poor
            lighting before setting out.
          </p>

          <div className="surface-muted">
            <h2 style={{ fontSize: '1.05rem', margin: '0 0 0.4rem' }}>Current session</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              {apiMode
                ? 'Connected to the configured FastAPI backend seeded with real City of Seattle 311 road hazard reports.'
                : 'Running standalone with a real Seattle Open Data (311) snapshot stored in your browser via localStorage. You can sync fresh reports anytime on the Hazard Map page.'}
            </p>
          </div>
        </div>

        <div className="surface">
          <h2 style={{ fontSize: '1.25rem', margin: '0 0 1rem' }}>Send feedback</h2>

          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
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

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Sending...' : 'Send Feedback'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
