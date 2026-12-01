import { useEffect, useState } from 'react';
import { Eye, EyeOff, RefreshCw, X } from 'lucide-react';

export interface CreateAggregatorPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
}

interface AddAggregatorDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateAggregatorPayload) => Promise<void>;
}

type FormErrors = Partial<Record<keyof CreateAggregatorPayload, string>>;

const EMPTY_FORM: CreateAggregatorPayload = { name: '', email: '', phone: '', password: '' };

const validate = (values: CreateAggregatorPayload): FormErrors => {
  const errors: FormErrors = {};
  if (!values.name.trim()) errors.name = 'Enter the aggregator\'s full name';
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (values.phone.replace(/\D/g, '').length < 10) errors.phone = 'Enter a valid phone number';
  if (values.password.length < 8) errors.password = 'Password must be at least 8 characters';
  return errors;
};

const AddAggregatorDrawer = ({ open, onClose, onSubmit }: AddAggregatorDrawerProps) => {
  const [values, setValues] = useState<CreateAggregatorPayload>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reset the form whenever the drawer closes
  useEffect(() => {
    if (!open) {
      setValues(EMPTY_FORM);
      setErrors({});
      setShowPassword(false);
      setSubmitError(null);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  const handleChange =
    (field: keyof CreateAggregatorPayload) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [field]: e.target.value }));
      if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      setSubmitting(true);
      setSubmitError(null);
      await onSubmit({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password
      });
      onClose();
    } catch (err) {
      console.error('Failed to create aggregator:', err);
      setSubmitError('Failed to create aggregator. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (error?: string) =>
    `w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:border-transparent text-gray-900 bg-white disabled:opacity-60 ${
      error ? 'border-red-300 focus:ring-red-400' : 'border-gray-300 focus:ring-blue-500'
    }`;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={() => !submitting && onClose()}
        aria-hidden="true"
        className={`fixed inset-0 bg-black/50 z-50 transition-opacity duration-300 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Slide-out panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-aggregator-title"
        aria-hidden={!open}
        className={`fixed right-0 top-0 z-50 h-full w-full max-w-md bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 id="add-aggregator-title" className="text-lg font-bold text-gray-900">
              Add Aggregator
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Create a new sales person account</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div>
              <label htmlFor="aggregator-name" className="block text-sm font-medium text-gray-700 mb-1.5">
                Full Name
              </label>
              <input
                id="aggregator-name"
                type="text"
                value={values.name}
                onChange={handleChange('name')}
                disabled={submitting}
                placeholder="e.g. Chinedu Okafor"
                className={inputClass(errors.name)}
              />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="aggregator-email" className="block text-sm font-medium text-gray-700 mb-1.5">
                Email Address
              </label>
              <input
                id="aggregator-email"
                type="email"
                value={values.email}
                onChange={handleChange('email')}
                disabled={submitting}
                placeholder="name@company.com"
                className={inputClass(errors.email)}
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="aggregator-phone" className="block text-sm font-medium text-gray-700 mb-1.5">
                Phone Number
              </label>
              <input
                id="aggregator-phone"
                type="tel"
                value={values.phone}
                onChange={handleChange('phone')}
                disabled={submitting}
                placeholder="08012345678"
                className={inputClass(errors.phone)}
              />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="aggregator-password" className="block text-sm font-medium text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="aggregator-password"
                  type={showPassword ? 'text' : 'password'}
                  value={values.password}
                  onChange={handleChange('password')}
                  disabled={submitting}
                  placeholder="At least 8 characters"
                  className={`${inputClass(errors.password)} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3 text-gray-500 hover:text-gray-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
            </div>

            {submitError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                {submitError}
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors font-medium disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Creating…
                </>
              ) : (
                'Create Aggregator'
              )}
            </button>
          </div>
        </form>
      </aside>
    </>
  );
};

export default AddAggregatorDrawer;