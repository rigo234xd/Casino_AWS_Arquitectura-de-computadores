import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(null);

let idCounter = 0;

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++idCounter;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => remove(id), duration);
    return id;
  }, [remove]);

  const toast = {
    show,
    success: (msg, duration) => show(msg, 'success', duration),
    error: (msg, duration) => show(msg, 'error', duration),
    info: (msg, duration) => show(msg, 'info', duration),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div style={styles.container}>
        {toasts.map((t) => (
          <div
            key={t.id}
            style={{ ...styles.toast, ...typeStyles[t.type] }}
            onClick={() => remove(t.id)}
          >
            {t.message}
          </div>
        ))}
      </div>
      <style>{`
        @keyframes toast-in {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </ToastContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
};

const styles = {
  container: {
    position: 'fixed',
    top: '20px',
    right: '20px',
    zIndex: 2000,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxWidth: '320px',
  },
  toast: {
    padding: '14px 18px',
    borderRadius: '12px',
    color: 'white',
    fontSize: '0.85rem',
    fontWeight: 'bold',
    boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
    cursor: 'pointer',
    animation: 'toast-in 0.25s ease-out',
    border: '1px solid rgba(255,255,255,0.1)',
  },
};

const typeStyles = {
  success: { background: 'linear-gradient(135deg, #16803c, #0d5c2a)' },
  error: { background: 'linear-gradient(135deg, #b91c1c, #7f1d1d)' },
  info: { background: 'linear-gradient(135deg, #1f2937, #111827)' },
};
