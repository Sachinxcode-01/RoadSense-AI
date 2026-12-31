import { useEffect, useState } from 'react';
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

const TITLES: Record<ToastItem['type'], string> = {
  success: 'Updated',
  error: 'Action needed',
  info: 'Notice',
};

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);

  const handleClose = () => {
    setExiting(true);
    window.setTimeout(() => onDismiss(toast.id), 210);
  };

  useEffect(() => {
    if (paused || exiting) return;
    const timer = window.setTimeout(() => {
      setExiting(true);
      window.setTimeout(() => onDismiss(toast.id), 210);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [paused, exiting, onDismiss, toast.id]);

  return (
    <div
      className={`rs-toast rs-toast-${toast.type} ${exiting ? 'is-exiting' : ''}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="rs-toast-icon" aria-hidden="true">
        {toast.type === 'success' && <CheckCircle2 size={17} />}
        {toast.type === 'error' && <AlertCircle size={17} />}
        {toast.type === 'info' && <Info size={17} />}
      </span>

      <div className="rs-toast-body">
        <strong className="rs-toast-title">{TITLES[toast.type]}</strong>
        <span className="rs-toast-text">{toast.text}</span>
      </div>

      <button
        type="button"
        className="rs-toast-close"
        onClick={handleClose}
        aria-label="Dismiss notification"
      >
        <X size={15} aria-hidden="true" />
      </button>

      <span
        className={`rs-toast-progress ${paused ? 'is-paused' : ''}`}
        aria-hidden="true"
      />
    </div>
  );
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="rs-toast-viewport" aria-live="polite" aria-relevant="additions text">
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
