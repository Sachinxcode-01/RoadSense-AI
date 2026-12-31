import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  useEffect(() => {
    if (toasts.length === 0) return;
    const latest = toasts[toasts.length - 1];
    const timer = window.setTimeout(() => onDismiss(latest.id), 4200);
    return () => window.clearTimeout(timer);
  }, [toasts, onDismiss]);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-viewport" aria-live="polite" aria-relevant="additions text">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${
            toast.type === 'success'
              ? 'toast-success'
              : toast.type === 'error'
              ? 'toast-error'
              : ''
          }`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          {toast.type === 'success' && (
            <CheckCircle2
              size={18}
              style={{ flexShrink: 0, color: 'var(--safe)', marginTop: 1 }}
              aria-hidden="true"
            />
          )}
          {toast.type === 'error' && (
            <AlertCircle
              size={18}
              style={{ flexShrink: 0, color: 'var(--sev-high)', marginTop: 1 }}
              aria-hidden="true"
            />
          )}
          {toast.type === 'info' && (
            <Info
              size={18}
              style={{ flexShrink: 0, color: 'var(--brand)', marginTop: 1 }}
              aria-hidden="true"
            />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
