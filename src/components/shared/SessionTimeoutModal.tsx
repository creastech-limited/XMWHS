import { useAuth } from '../../context/AuthContext';
import { useIdleTimeout } from '../../hooks/useIdleTimeout';

const IDLE_MS = 5 * 60 * 1000;
const WARNING_MS = 60 * 1000;

const btnBase: React.CSSProperties = {
  padding: '10px 18px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
  border: '1px solid transparent',
};

export const SessionTimeoutModal = () => {
  const { user, logout } = useAuth();

  const { isWarning, secondsLeft, stayLoggedIn } = useIdleTimeout({
    idleMs: IDLE_MS,
    warningMs: WARNING_MS,
    enabled: !!user,
    onTimeout: logout,
  });

  if (!user || !isWarning) return null;

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000,
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-title"
        style={{
          background: '#ffffff',
          color: '#111827',            // explicit text colour
          borderRadius: 12,
          padding: 24,
          width: 'min(92vw, 400px)',
          textAlign: 'center',
          boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        <h2 id="idle-title" style={{ margin: 0, fontSize: 20, color: '#111827' }}>
          Are you still there?
        </h2>
        <p style={{ margin: '12px 0 20px', color: '#374151' }}>
          You've been inactive for a while. You'll be logged out in{' '}
          <strong>{secondsLeft}s</strong>.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button
            onClick={() => logout()}
            style={{ ...btnBase, background: '#ffffff', color: '#374151', borderColor: '#d1d5db' }}
          >
            Log out
          </button>
          <button
            autoFocus
            onClick={stayLoggedIn}
            style={{ ...btnBase, background: '#2563eb', color: '#ffffff' }}
          >
            Stay logged in
          </button>
        </div>
      </div>
    </div>
  );
};