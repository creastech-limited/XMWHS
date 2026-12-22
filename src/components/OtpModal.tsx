import React, { useEffect, useState } from 'react';

interface OtpModalProps {
  open: boolean;
  email: string;
  error: string;
  isLoading: boolean;
  onVerify: (code: string) => void;
  onResend: () => void;
  onClose: () => void;
}

const CODE_LENGTH = 8;
const RESEND_WAIT = 30; // seconds

export const OtpModal: React.FC<OtpModalProps> = ({
  open, email, error, isLoading, onVerify, onResend, onClose,
}) => {
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(RESEND_WAIT);

  // Start fresh every time the modal opens
  useEffect(() => {
    if (open) {
      setCode('');
      setWait(RESEND_WAIT);
    }
  }, [open]);

  useEffect(() => {
    if (!open || wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [open, wait]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length === CODE_LENGTH && !isLoading) onVerify(code);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="otp-title"
      onKeyDown={(e) => e.key === 'Escape' && !isLoading && onClose()}
    >
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl">
        <h2 id="otp-title" className="text-xl font-bold text-indigo-900">Enter your login code</h2>
        <p className="mt-1 text-sm text-gray-600">
          We emailed an 8-digit code to <span className="font-medium break-all">{email}</span>.
          It expires 5 minutes after it was first sent.
        </p>

        <input
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="8-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
          className="mt-5 w-full rounded-lg border border-gray-300 py-3 bg-white text-gray-900 caret-indigo-700 text-center text-2xl tracking-[0.4em] focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        />

        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={code.length !== CODE_LENGTH || isLoading}
          className="mt-4 w-full rounded-lg bg-indigo-700 py-3 font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
        >
          {isLoading ? 'Verifying...' : 'Verify code'}
        </button>

        <div className="mt-4 flex justify-between text-sm">
          <button type="button" onClick={onClose} disabled={isLoading} className="text-gray-600 hover:underline">
            Cancel
          </button>
          <button
            type="button"
            disabled={wait > 0 || isLoading}
            onClick={() => { setWait(RESEND_WAIT); onResend(); }}
            className="text-indigo-700 hover:underline disabled:text-gray-400 disabled:no-underline"
          >
            {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
          </button>
        </div>
      </form>
    </div>
  );
};