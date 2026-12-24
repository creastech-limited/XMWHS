import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { login as apiLogin } from '../services';
import { useAuth } from '../context/AuthContext';
import type { LoginRequest, LoginResponse } from '../types/auth';
import type { User } from '../types/user';
import { isDidAgent } from '../utils/didAgent';

interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

interface LoginFormErrors {
  email: string;
  password: string;
}

const MOBILE_ONLY_ROLES = ['security', 'agent', 'parent', 'student', 'individual'];

// The token itself says whether the password must be changed
const mustChangePassword = (token: string): boolean => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).pwdChange === true;
  } catch {
    return false;
  }
};

const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const serverMessage = error.response?.data?.message || error.response?.data?.error;
    const status = error.response?.status;
    if (status === 423) return serverMessage || 'Login is locked. Try again in an hour.';
    if (status === 429) return serverMessage || 'Too many code attempts. Try again in 15 minutes.';
    return serverMessage || error.message;
  }
  if (error instanceof Error) return error.message;
  return 'An error occurred. Please try again later.';
};

export const useLogin = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState<LoginFormData>({
    email: '',
    password: '',
    rememberMe: false
  });
  const [errors, setErrors] = useState<LoginFormErrors>({ email: '', password: '' });
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpError, setOtpError] = useState('');

  const validateForm = (): boolean => {
    const newErrors = { email: '', password: '' };

    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return !newErrors.email && !newErrors.password;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));

    if (errors[name as keyof LoginFormErrors]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const completeLogin = (data: LoginResponse) => {
    // Don't call login() yet: this token is rejected everywhere else
    if (mustChangePassword(data.accessToken)) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      navigate('/change-password', { state: { token: data.accessToken } });
      return;
    }

    const role = String(data.user?.role ?? '').toLowerCase();

    // Mobile-only roles get the download modal, except DID agents,
    // who use the web portal.
    if (MOBILE_ONLY_ROLES.includes(role) && !isDidAgent(data.user)) {
      setShowDownloadModal(true);
      return;
    }

    // login() redirects to the right home route itself (see AuthContext)
    login(data.user as User, data.accessToken);
  };

  // Without a code: password step (also used to resend).
  // With a code: verification step.
  const submitLogin = async (code?: string) => {
    const setError = code || showOtpModal ? setOtpError : setErrorMessage;
    setIsLoading(true);
    setError('');

    try {
      const credentials: LoginRequest = {
        email: formData.email,
        password: formData.password,
        rememberMe: formData.rememberMe,
        ...(code && { code })
      };

      const data = await apiLogin(credentials);

      // 202 is a "success" status, so check this before using data.user
      if (data.stepUpRequired) {
        setShowOtpModal(true);
        return;
      }

      setShowOtpModal(false);
      completeLogin(data);
    } catch (error: unknown) {
      console.error('Login error:', error);
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (validateForm()) await submitLogin();
  };

  const closeOtpModal = () => {
    setShowOtpModal(false);
    setOtpError('');
  };

  return {
    formData,
    errors,
    errorMessage,
    isLoading,
    showPassword,
    setShowPassword,
    showDownloadModal,
    setShowDownloadModal,
    showOtpModal,
    otpError,
    verifyOtp: (code: string) => submitLogin(code),
    resendOtp: () => submitLogin(),
    closeOtpModal,
    handleChange,
    handleSubmit
  };
};