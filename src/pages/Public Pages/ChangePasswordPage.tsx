import React, { useState } from 'react';
import { Link as RouterLink, Navigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { apiClient } from '../../services/api/client';
import { PasswordInput } from '../../components/shared/PasswordInput';
import { SubmitButton } from '../../components/shared/SubmitButton';
import { ErrorAlert } from '../../components/shared/ErrorAlert';
import { SuccessAlert } from '../../components/shared/SuccessAlert';
import logo from '../5.png';
import bgImage from '../bg.jpeg';

const FIELDS = [
  { name: 'currentPassword', placeholder: 'Current password' },
  { name: 'newPassword', placeholder: 'New password' },
  { name: 'confirmPassword', placeholder: 'Confirm new password' },
] as const;

type Field = (typeof FIELDS)[number]['name'];
type Values = Record<Field, string>;

const EMPTY: Values = { currentPassword: '', newPassword: '', confirmPassword: '' };

const ChangePasswordPage: React.FC = () => {
  // The restricted token is handed over by the login page
  const token = (useLocation().state as { token?: string } | null)?.token;

  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Values>(EMPTY);
  const [visible, setVisible] = useState<Partial<Record<Field, boolean>>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [done, setDone] = useState(false);

  if (!token) return <Navigate to="/login" replace />;

  const validate = () => {
    const next = { ...EMPTY };
    if (!values.currentPassword) next.currentPassword = 'Enter your current password';
    if (values.newPassword.length < 8) next.newPassword = 'Use at least 8 characters';
    else if (values.newPassword === values.currentPassword) {
      next.newPassword = 'Choose a password different from the current one';
    }
    if (values.confirmPassword !== values.newPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    return Object.values(next).every((e) => !e);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setErrorMessage('');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    try {
      await apiClient.post(
        '/api/users/updatePassword',
        { currentPassword: values.currentPassword, newPassword: values.newPassword },
        config
      );
      // End the restricted session. A failure here shouldn't hide the success.
      await apiClient.post('/api/users/logout', {}, config).catch(() => {});
      setValues(EMPTY);
      setDone(true);
    } catch (error) {
      setErrorMessage(
        (axios.isAxiosError(error) && error.response?.data?.message) ||
          'Could not change your password. Please sign in again and retry.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center bg-no-repeat relative"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 to-indigo-900/60 z-0" />

      <div className="z-10 w-full max-w-md p-8 bg-white bg-opacity-95 rounded-xl shadow-2xl backdrop-blur-md">
        <div className="flex flex-col items-center">
          <div className="w-28 h-28 rounded-full bg-white flex items-center justify-center shadow-lg mb-6 border-4 border-indigo-100">
            <img src={logo} alt="Logo" className="w-20 h-20 object-contain" />
          </div>
          <h1 className="text-3xl font-bold text-indigo-900 mb-2">Change your password</h1>
          <p className="text-gray-600 mb-6 text-center">
            {done ? 'Sign in again with your new password.' : 'Set your own password before you continue.'}
          </p>
        </div>

        <ErrorAlert message={errorMessage} />
        <SuccessAlert message={done ? 'Password changed successfully.' : ''} />

        {!done && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {FIELDS.map(({ name, placeholder }) => (
              <PasswordInput
                key={name}
                name={name}
                placeholder={placeholder}
                value={values[name]}
                onChange={(value: string) => setValues((v) => ({ ...v, [name]: value }))}
                error={errors[name]}
                showPassword={!!visible[name]}
                onToggleShow={() => setVisible((v) => ({ ...v, [name]: !v[name] }))}
                disabled={isLoading}
              />
            ))}
            <SubmitButton isLoading={isLoading} loadingText="Saving..." defaultText="Change password" />
          </form>
        )}

        <div className="mt-6 text-center">
          <RouterLink to="/login" replace className="text-indigo-900 font-medium hover:text-indigo-700">
            {done ? 'Sign in' : 'Back to Login'}
          </RouterLink>
        </div>
      </div>
    </div>
  );
};

export default ChangePasswordPage;