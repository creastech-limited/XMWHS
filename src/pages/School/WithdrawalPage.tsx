import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Landmark,
  Edit,
  Wallet,
  Lock,
  CheckCircle,
  X,
  AlertCircle,
  Search,
  ChevronDown,
  Info,
  Clock,
  Check,
} from 'lucide-react';
import { getBanks, getUserTransactions } from '../../services';
import type { Bank, WithdrawalValidation } from '../../types';

// Define types
interface User {
  name: string;
  wallet: {
    balance: number;
    currency: string;
    walletId: string;
  };
  withdrawalBank?: string;
  withdrawalAccountNumber?: string;
  withdrawalAccountName?: string;
}

interface SnackbarState {
  open: boolean;
  message: string;
  severity: 'success' | 'error' | 'info' | 'warning';
}

const steps = ['Select Bank', 'Account Details', 'Verify OTP'];

type WithdrawalStatus = 'processing' | 'paid' | 'failed';

interface WithdrawalRecord {
  id: string;
  amount: number;
  status: WithdrawalStatus;
  createdAt: Date;
  receiverAccount: string;
  receiverBank: string;
}

const RECENT_LIMIT = 3;

const naira = (n: number) =>
  `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const maskAccount = (acct: string) =>
  acct && acct.length >= 6 ? `${acct.slice(0, 4)} · ··${acct.slice(-2)}` : acct || '—';

const relativeTime = (d: Date): string => {
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24 && d.toDateString() === new Date().toDateString()) return `${hrs}h ago`;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

const mapStatus = (raw: unknown): WithdrawalStatus => {
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (s.includes('pending') || s.includes('processing')) return 'processing';
  if (s.includes('fail') || s.includes('cancel') || s.includes('reject')) return 'failed';
  return 'paid';
};

// Treat a transaction as a debit if any of these fields says so
const isDebit = (t: Record<string, unknown>) =>
  [t.type, t.transactionType, t.direction].some((v) =>
    String(v ?? '').toLowerCase().includes('debit')
  );

const STATUS_STYLES: Record<
  WithdrawalStatus,
  { label: string; icon: React.ReactNode; tile: string; text: string }
> = {
  processing: { label: 'PROCESSING', icon: <Clock size={16} />, tile: 'bg-amber-100 text-amber-600', text: 'text-amber-600' },
  paid: { label: 'PAID', icon: <Check size={16} />, tile: 'bg-green-50 text-green-600', text: 'text-green-600' },
  failed: { label: 'FAILED', icon: <X size={16} />, tile: 'bg-red-50 text-red-500', text: 'text-red-500' },
};

const WithdrawalPage: React.FC = () => {
  // ============================================================
  // CONFIRMED bank details — the ONLY source of truth for what is
  // actually saved in the backend. This drives the display card AND
  // is what withdrawals are submitted against. It only changes once,
  // inside handleSetBank(), after the OTP verify call succeeds.
  // ============================================================
  const [confirmedBank, setConfirmedBank] = useState<string>('');
  const [confirmedBankCode, setConfirmedBankCode] = useState<string>('');
  const [confirmedAccountNumber, setConfirmedAccountNumber] = useState<string>('');
  const [confirmedAccountName, setConfirmedAccountName] = useState<string>('');

  // ============================================================
  // DRAFT state — scratch space used ONLY while the "Set/Edit Bank"
  // modal is open. Always reset when the modal closes (cancelled or
  // completed), so a half-finished edit can never leak into the page.
  // ============================================================
  const [openModal, setOpenModal] = useState<boolean>(false);
  const [selectedBank, setSelectedBank] = useState<string>('');
  const [selectedBankCode, setSelectedBankCode] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountName, setAccountName] = useState<string>('');
  const [otp, setOtp] = useState<string>('');
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [isBankSet, setIsBankSet] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(
    null
  );

  // State for withdrawal form
  const [withdrawalAmount, setWithdrawalAmount] = useState<string>('');
  const [withdrawalNote, setWithdrawalNote] = useState<string>('');
  const [withdrawalError, setWithdrawalError] = useState<string>('');
  const [withdrawalSuccess, setWithdrawalSuccess] = useState<boolean>(false);
  const [withdrawalPin, setWithdrawalPin] = useState<string>('');
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [userHasPin, setUserHasPin] = useState<boolean>(false);
  const [withdrawalValidation, setWithdrawalValidation] = useState<WithdrawalValidation | null>(null);

  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState<boolean>(true);
  // Searchable bank dropdown states
  const [bankSearchQuery, setBankSearchQuery] = useState<string>('');
  const [filteredBanks, setFilteredBanks] = useState<Bank[]>([]);
  const [showBankDropdown, setShowBankDropdown] = useState<boolean>(false);
  const bankDropdownRef = useRef<HTMLDivElement>(null);

  // State for user profile (fetched from backend)
  const [user, setUser] = useState<User | null>(null);

  // State for banks (fetched from backend)
  const [banks, setBanks] = useState<Bank[]>([]);
  const [bankLoading, setBankLoading] = useState<boolean>(false);

  // Snackbar for notifications
  const [snackbar, setSnackbar] = useState<SnackbarState>({
    open: false,
    message: '',
    severity: 'success',
  });

  // API Base URL from environment variables
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  // Fetch banks from API
  useEffect(() => {
    const fetchBanks = async () => {
      setBankLoading(true);
      try {
        const banksData = await getBanks();
        console.log('Fetched banks:', banksData);

        const mappedBanks = banksData.map((bank) => ({
          id: bank.id.toString(),
          name: bank.name,
          code: bank.code,
        }));

        console.log('Mapped banks:', mappedBanks);
        setBanks(mappedBanks);
      } catch (error) {
        console.error('Error fetching banks:', error);
        setBanks([]);
      } finally {
        setBankLoading(false);
      }
    };

    fetchBanks();
  }, []);

  // Fetch the logged-in user's profile on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const fetchUserProfile = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/getuserone`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();

          // Validate API response structure
          if (!data || typeof data !== 'object') {
            throw new Error('Invalid user profile response format');
          }

          // Create safe user data with null coalescing and optional chaining
          const userInfo = data.user?.data || data.data || data;
          const walletInfo = data.user?.wallet || data.wallet;

          const userData: User = {
            name: userInfo.name ?? `${userInfo.firstName ?? ''} ${userInfo.lastName ?? ''}`.trim(),
            wallet: {
              balance: walletInfo?.balance || 0,
              currency: walletInfo?.currency || 'NGN',
              walletId: walletInfo?.walletId || '',
            },
            withdrawalBank: userInfo.bankDetails?.bankName || userInfo.withdrawalBank,
            withdrawalAccountNumber: userInfo.bankDetails?.accountNumber || userInfo.withdrawalAccountNumber,
            withdrawalAccountName: userInfo.bankDetails?.accountName || userInfo.withdrawalAccountName,
          };

          setUser(userData);
          setUserHasPin(!!userInfo.isPinSet);

          // Pre-populate CONFIRMED bank details if they exist.
          // NOTE: this feeds confirmedBank/confirmedAccountNumber/confirmedAccountName —
          // the display state — NOT the modal's draft state. The draft only
          // gets filled in when the user opens the modal (see handleOpenModal).
          const bankName = userInfo.bankDetails?.bankName || userInfo.withdrawalBank;
          const accountNumberFromApi = userInfo.bankDetails?.accountNumber || userInfo.withdrawalAccountNumber;
          const accountNameFromApi = userInfo.bankDetails?.accountName || userInfo.withdrawalAccountName;
          const bankCode = userInfo.bankDetails?.bankCode;

          if (bankName && accountNumberFromApi && accountNameFromApi) {
            setConfirmedBank(bankName);
            setConfirmedAccountNumber(accountNumberFromApi);
            setConfirmedAccountName(accountNameFromApi);
            if (bankCode) {
              setConfirmedBankCode(bankCode);
            }
            setIsBankSet(true);
          }
          if (bankName && accountNumberFromApi && accountNameFromApi) {
            setSelectedBank(bankName);
            setAccountNumber(accountNumberFromApi);
            setAccountName(accountNameFromApi);
            if (bankCode) {
              setSelectedBankCode(bankCode);
            }
            setIsBankSet(true);
          }
        } else {
          console.error('Failed to fetch user profile');
        }
      } catch (error) {
        console.error('Error fetching user profile:', error);
      }
      finally {
        setIsLoading(false); // Ensure loading state is updated after banks are fetched
      }
    };

    fetchUserProfile();
  }, [API_BASE_URL]);

  // Initialize filtered banks when banks load
  useEffect(() => {
    setFilteredBanks(banks);
  }, [banks]);

  // Filter banks as user types
  useEffect(() => {
    if (!bankSearchQuery.trim()) {
      setFilteredBanks(banks);
    } else {
      const q = bankSearchQuery.toLowerCase();
      setFilteredBanks(
        banks.filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.code.toLowerCase().includes(q)
        )
      );
    }
  }, [bankSearchQuery, banks]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(e.target as Node)) {
        setShowBankDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const availableBalance = user?.wallet?.balance || 0;

  // Opening the modal seeds the DRAFT from the CONFIRMED (saved) values,
  // so an edit starts from what's actually on record.
  const handleOpenModal = () => {
    setSelectedBank(confirmedBank);
    setSelectedBankCode(confirmedBankCode);
    setAccountNumber(confirmedAccountNumber);
    setAccountName(confirmedAccountName);
    setOtp('');
    setOtpSent(false);
    setVerificationStatus(null);
    setActiveStep(0);
    setOpenModal(true);
  };

  // Closing the modal ALWAYS discards the draft — whether the user
  // finished all steps or bailed out halfway. Nothing counts as
  // "saved" unless handleSetBank() actually completed. If they had
  // unverified progress, let them know it was cancelled.
  const handleCloseModal = () => {
    const hadUnsavedProgress = activeStep > 0 || verificationStatus === 'success' || otpSent;

    setOpenModal(false);
    resetModalForm();

    if (hadUnsavedProgress) {
      setSnackbar({
        open: true,
        message: 'Bank update cancelled — no changes were saved.',
        severity: 'info',
      });
    }
  };

  const resetModalForm = () => {
    setSelectedBank('');
    setSelectedBankCode('');
    setAccountNumber('');
    setAccountName('');
    setOtp('');
    setOtpSent(false);
    setActiveStep(0);
    setVerificationStatus(null);
    setBankSearchQuery('');
    setShowBankDropdown(false);
  };

  // Verify account number using the new API endpoint
  const handleVerifyAccount = async () => {
    if (accountNumber.length !== 10) {
      setVerificationStatus('error');
      setAccountName('');
      return;
    }

    if (!selectedBankCode) {
      alert('Bank code not found. Please reselect your bank.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/transaction/resolveaccount?account_number=${accountNumber}&bank_code=${selectedBankCode}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      console.log(accountNumber, selectedBankCode);
      if (response.ok) {
        const data = await response.json();
        // Assuming the API returns account_name in the response.
        // This only updates the DRAFT (accountName) — a resolved
        // preview name, nothing is saved to backend yet.
        setAccountName(data.account_name || data.data?.account_name);
        setVerificationStatus('success');
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Failed to verify account. Please check account number and try again.');
        setVerificationStatus('error');
        setAccountName('');
      }
    } catch (error) {
      console.error('Error verifying account:', error);
      alert('An error occurred while verifying account.');
      setVerificationStatus('error');
      setAccountName('');
    } finally {
      setLoading(false);
    }
  };

  // Send OTP via new backend API
  const handleSendOtp = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/otp/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setOtpSent(true);
        alert('OTP sent to your registered email address.');
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Failed to send OTP.');
      }
    } catch (error) {
      console.error('Error sending OTP:', error);
      alert('An error occurred while sending OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Update bank details with OTP verification using new API.
  // This is the ONLY place CONFIRMED bank state is allowed to change —
  // and only after the backend confirms the OTP (response.ok).
  const handleSetBank = async () => {
    if (!selectedBank || !accountNumber || !otp || !accountName) {
      alert('Please fill in all fields and enter the OTP.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/otp/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          otp,
          accountName,
          accountNumber,
          bankName: selectedBank,
          bankCode: selectedBankCode,
        }),
      });

      if (response.ok) {
        await response.json();

        // Backend confirmed the OTP — NOW it's safe to promote the
        // draft values into confirmed (saved) state.
        setConfirmedBank(selectedBank);
        setConfirmedBankCode(selectedBankCode);
        setConfirmedAccountNumber(accountNumber);
        setConfirmedAccountName(accountName);
        setIsBankSet(true);

        setOpenModal(false);
        resetModalForm();
        setSnackbar({
          open: true,
          message: 'Withdrawal bank details updated successfully!',
          severity: 'success',
        });

        // Update the user state to reflect the new bank details
        if (user) {
          setUser({
            ...user,
            withdrawalBank: selectedBank,
            withdrawalAccountNumber: accountNumber,
            withdrawalAccountName: accountName,
          });
        }
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Failed to verify OTP and set bank details.');
        // Explicitly do nothing to confirmed* state here — a failed
        // OTP must never touch what's displayed or used for withdrawals.
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      alert('An error occurred while verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handlePinConfirmation = async () => {
    if (!withdrawalPin || withdrawalPin.length !== 4) {
      setSnackbar({
        open: true,
        message: 'Please enter your 4-digit PIN.',
        severity: 'warning',
      });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const amount = parseFloat(withdrawalAmount);

      // IMPORTANT: submit against CONFIRMED (saved) bank details, never
      // the modal draft — the draft may be empty/stale if the modal
      // hasn't been opened this session.
      const response = await fetch(`${API_BASE_URL}/api/transaction/withdraw`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amount,
          description: withdrawalNote,
          pin: withdrawalPin,
          account_name: confirmedAccountName || accountName,
          account_number: confirmedAccountNumber || accountNumber,
          bank_code: confirmedBankCode || selectedBankCode,
        }),
      });

      if (response.ok) {
        await response.json();
        setWithdrawalSuccess(true);
        setWithdrawalAmount('');
        setWithdrawalNote('');
        setShowPinModal(false);
        setWithdrawalPin('');
        setWithdrawalValidation(null); // Reset validation data
        setSnackbar({
          open: true,
          message: 'Withdrawal request submitted successfully! Your funds will be processed within 24 hours.',
          severity: 'success',
        });
      } else {
        const errorData = await response.json();
        let errorMessage = 'Failed to submit withdrawal request.';

        if (errorData.message?.toLowerCase().includes('pin') ||
          errorData.message?.toLowerCase().includes('invalid')) {
          errorMessage = 'Invalid PIN. Please check your PIN and try again.';
        } else {
          errorMessage = errorData.message || 'Failed to submit withdrawal request.';
        }

        setSnackbar({
          open: true,
          message: errorMessage,
          severity: 'error',
        });
        setShowPinModal(false);
        setWithdrawalPin('');
      }
    } catch (error) {
      console.error('Withdrawal Error:', error);
      setSnackbar({
        open: true,
        message: 'An error occurred while processing your request. Please try again.',
        severity: 'error',
      });
      setShowPinModal(false);
      setWithdrawalPin('');
    } finally {
      setLoading(false);
    }
  };
  const validateWithdrawal = async (amount: number) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/transaction/validateaccount`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.data;
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to validate withdrawal');
      }
    } catch (error) {
      console.error('Validation Error:', error);
      throw error;
    }
  };
  // Modify the handleWithdrawalSubmit function
  const handleWithdrawalSubmit = async () => {
    setWithdrawalError('');
    setWithdrawalSuccess(false);
    setWithdrawalValidation(null); // Reset previous validation

    // Check if user has PIN set first
    if (!userHasPin) {
      alert('No PIN found. Please set your PIN in the settings page before making withdrawals.');
      return;
    }

    // Existing validation logic...
    if (!withdrawalAmount) {
      setWithdrawalError('Please enter an amount to withdraw.');
      return;
    }
    const amount = parseFloat(withdrawalAmount);
    if (isNaN(amount) || amount <= 0) {
      setWithdrawalError('Please enter a valid amount.');
      return;
    }
    if (amount > availableBalance) {
      setWithdrawalError('Insufficient balance.');
      return;
    }

    setLoading(true);
    try {
      // First validate the withdrawal to get charges
      const validationData = await validateWithdrawal(amount);

      // Ensure we have all required fields — use CONFIRMED bank details
      // as the fallback, since that's what will actually be paid out to.
      const validationResult = {
        amount: validationData.amount || amount,
        charge: validationData.charge || 0,
        total: (validationData.amount || amount) + (validationData.charge || 0),
        account_name: confirmedAccountName || '',
        account_number: confirmedAccountNumber || '',
        bank_name: confirmedBank || '',
      };

      setWithdrawalValidation(validationResult);

      // Only show PIN modal after successful validation
      setShowPinModal(true);
    } catch (error) {
      setWithdrawalError(
        error && typeof error === 'object' && 'message' in error
          ? (error as { message?: string }).message || 'Failed to validate withdrawal'
          : 'Failed to validate withdrawal'
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchWithdrawals = useCallback(async () => {
    try {
      const data = (await getUserTransactions()) as unknown as
        | { transactions?: unknown[]; data?: unknown }
        | unknown[];

      let list: unknown[] = [];
      if (Array.isArray(data)) list = data;
      else if (data?.transactions) list = data.transactions;
      else if (data?.data) list = Array.isArray(data.data) ? data.data : [data.data];

      const records: WithdrawalRecord[] = list
        .map((item) => item as Record<string, unknown> & { metadata?: Record<string, unknown> })
        .filter(isDebit)
        .map((t, i) => ({
          id: String(t._id || t.id || `W${i}`),
          amount: Math.abs(Number(t.amount) || 0),
          status: mapStatus(t.status),
          createdAt: new Date(String(t.createdAt || t.date || Date.now())),
          receiverAccount: String(t.metadata?.receiverAccount ?? ''),
          receiverBank: String(t.metadata?.receiverBank ?? ''),
        }))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, RECENT_LIMIT);

      setWithdrawals(records);
    } catch (error) {
      console.error('Error fetching withdrawals:', error);
      setWithdrawals([]);
    } finally {
      setWithdrawalsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWithdrawals();
  }, [fetchWithdrawals]);

  const bankNameFor = (codeOrName: string) =>
    banks.find((b) => b.code === codeOrName)?.name ||
    (/^\d+$/.test(codeOrName) ? confirmedBank : codeOrName) ||
    confirmedBank;

  return (
    <>
      <main className="flex-grow p-4 md:p-8 md:ml-64 overflow-x-auto">
        <div className="flex items-center gap-2 mb-6">
          <Wallet className="text-blue-600" size={24} />
          <h1 className="text-3xl md:text-4xl font-bold text-indigo-900">Withdrawal</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Balance Card */}
          <div className="md:col-span-4">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-gray-600 text-md font-medium mb-2">
                Available Balance
              </h2>
              <p className="text-3xl font-bold text-gray-800 mb-4">
                {isLoading ? 'Loading...' : `₦${availableBalance.toLocaleString()}`}
              </p>
              <p className="text-sm text-gray-500">
                Last updated: {new Date().toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Bank Details Card — always reads from CONFIRMED (saved) state */}
          <div className="md:col-span-8">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2">
                  <Landmark className="text-blue-600" size={20} />
                  <h2 className="text-lg font-medium text-gray-800">
                    Withdrawal Bank Details
                  </h2>
                </div>

                {!isLoading && isBankSet && (
                  <button
                    onClick={handleOpenModal}
                    className="text-blue-600 hover:text-blue-800"
                    title="Edit withdrawal bank details"
                  >
                    <Edit size={18} />
                  </button>
                )}
              </div>

              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-10">
                  <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-sm text-gray-500 mt-3">
                    Loading withdrawal bank details...
                  </p>
                </div>
              ) : !isBankSet ? (
                <div className="text-center py-6">
                  <p className="text-gray-600 mb-4">
                    Please set your withdrawal bank details to proceed.
                  </p>

                  <button
                    onClick={handleOpenModal}
                    className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition mx-auto"
                  >
                    <Landmark size={18} />
                    Set Withdrawal Bank
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Bank Name</p>
                    <p className="text-gray-800 font-medium">
                      {confirmedBank || 'Not set'}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-gray-500">Account Number</p>
                    <p className="text-gray-800 font-medium">
                      {confirmedAccountNumber || 'Not set'}
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <p className="text-sm text-gray-500">Account Name</p>
                    <p className="text-gray-800 font-medium">
                      {confirmedAccountName || 'Not set'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Withdrawal Form */}
          {isBankSet && (
            <div className="md:col-span-12">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Wallet className="text-blue-600" size={20} />
                  <h2 className="text-lg font-medium text-gray-800">
                    Make a Withdrawal
                  </h2>
                </div>

                {withdrawalSuccess && (
                  <div className="flex items-center gap-2 bg-green-100 text-green-800 p-4 rounded-md mb-4">
                    <CheckCircle size={18} />
                    <p>Withdrawal request submitted successfully!</p>
                  </div>
                )}

                {withdrawalError && (
                  <div className="flex items-center gap-2 bg-red-100 text-red-800 p-4 rounded-md mb-4">
                    <AlertCircle size={18} />
                    <p>{withdrawalError}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div>
                    <label
                      className="block text-gray-700 mb-2"
                      htmlFor="withdrawalAmount"
                    >
                      Withdrawal Amount (₦)
                    </label>
                    <input
                      id="withdrawalAmount"
                      type="number"
                      className={`w-full p-3 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 ${withdrawalError ? 'border-red-500' : 'border-gray-300'
                        }`}
                      value={withdrawalAmount}
                      onChange={(e) => setWithdrawalAmount(e.target.value)}
                      placeholder="Enter amount"
                    />
                  </div>
                  <div>
                    <label
                      className="block text-gray-700 mb-2"
                      htmlFor="withdrawalNote"
                    >
                      Note (Optional)
                    </label>
                    <input
                      id="withdrawalNote"
                      type="text"
                      className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                      value={withdrawalNote}
                      onChange={(e) => setWithdrawalNote(e.target.value)}
                      placeholder="Add a note for this withdrawal"
                    />
                  </div>
                </div>

                <button
                  onClick={handleWithdrawalSubmit}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-md transition disabled:bg-blue-400"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Wallet size={18} />
                  )}
                  Submit Withdrawal Request
                </button>
              </div>
            </div>
          )}

          {/* Recent Withdrawals */}
          <div className="md:col-span-12">
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
              <div className="p-5 pb-3">
                <h2 className="font-bold text-slate-900">Recent withdrawals</h2>
                <p className="text-xs text-slate-400">Most recent</p>
              </div>

              {withdrawalsLoading ? (
                <div className="flex justify-center py-10">
                  <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : withdrawals.length === 0 ? (
                <p className="px-5 py-10 text-sm text-center text-slate-500 border-t border-slate-100">
                  No withdrawals yet. Your payouts will show up here.
                </p>
              ) : (
                <ul>
                  {withdrawals.map((w) => {
                    const st = STATUS_STYLES[w.status];
                    return (
                      <li key={w.id} className="flex items-center gap-3 px-5 py-3.5 border-t border-slate-100">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${st.tile}`}>
                          {st.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900">{naira(w.amount)}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {bankNameFor(w.receiverBank)} · {maskAccount(w.receiverAccount)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-[11px] font-bold ${st.text}`}>{st.label}</p>
                          <p className="text-xs text-slate-400">{relativeTime(w.createdAt)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Withdrawal Tips Section */}
          <div className="md:col-span-12">
            <div className="bg-blue-50 border-l-4 border-blue-500 rounded-lg p-6">
              <div className="flex items-center gap-2 mb-4">
                <Info className="text-blue-600" size={20} />
                <h2 className="text-lg font-medium text-gray-800">
                  Withdrawal Tips
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-4 rounded-md shadow-sm">
                  <h3 className="font-medium text-gray-800 mb-2">
                    Processing Times
                  </h3>
                  <p className="text-gray-600">
                    Withdrawals are typically processed within 24 hours during
                    business days. Weekend requests may take longer.
                  </p>
                </div>
                <div className="bg-white p-4 rounded-md shadow-sm">
                  <h3 className="font-medium text-gray-800 mb-2">
                    Minimum Withdrawal
                  </h3>
                  <p className="text-gray-600">
                    The minimum withdrawal amount is ₦1,000. Ensure your
                    request meets this threshold to avoid rejections.
                  </p>
                </div>
                <div className="bg-white p-4 rounded-md shadow-sm">
                  <h3 className="font-medium text-gray-800 mb-2">
                    Verification
                  </h3>
                  <p className="text-gray-600">
                    Always ensure your bank details are correct. Withdrawals
                    to incorrectly specified accounts cannot be reversed.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* PIN Verification Modal */}
        {showPinModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg w-full max-w-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-800">Confirm Withdrawal</h2>
                <button
                  onClick={() => {
                    setShowPinModal(false);
                    setWithdrawalPin('');
                    setWithdrawalValidation(null); // Reset validation data
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Withdrawal Details - Only show if validation data exists */}
              {withdrawalValidation ? (
                <div className="mb-6 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Bank:</span>
                    <span className="font-medium text-black">{withdrawalValidation.bank_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Account Number:</span>
                    <span className="font-medium text-black">{withdrawalValidation.account_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Account Name:</span>
                    <span className="font-medium text-black">{withdrawalValidation.account_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Amount:</span>
                    <span className="font-medium text-black">₦{withdrawalValidation.amount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Fee:</span>
                    <span className="font-medium text-black">₦{withdrawalValidation.charge.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="text-gray-600 font-semibold">Total:</span>
                    <span className="font-bold text-black">₦{withdrawalValidation.total.toLocaleString()}</span>
                  </div>
                </div>
              ) : (
                <div className="mb-6 p-4 bg-gray-100 rounded-md">
                  <p className="text-gray-600">Loading withdrawal details...</p>
                </div>
              )}

              <div className="mb-4">
                <label className="block text-gray-700 mb-2">Enter your 4-digit PIN</label>
                <input
                  type="password"
                  maxLength={4}
                  className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center text-lg tracking-widest text-black"
                  value={withdrawalPin}
                  onChange={(e) => setWithdrawalPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                />
              </div>

              <button
                onClick={handlePinConfirmation}
                disabled={loading || withdrawalPin.length !== 4 || !withdrawalValidation}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-md transition disabled:bg-blue-400"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Lock size={18} />
                )}
                Confirm Withdrawal
              </button>
            </div>
          </div>
        )}
        {/* PIN Verification Modal */}
        {showPinModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg w-full max-w-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-800">Confirm Withdrawal</h2>
                <button
                  onClick={() => {
                    setShowPinModal(false);
                    setWithdrawalPin('');
                    setWithdrawalValidation(null); // Reset validation data
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Withdrawal Details - Only show if validation data exists */}
              {withdrawalValidation ? (
                <div className="mb-6 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Bank:</span>
                    <span className="font-medium text-black">{withdrawalValidation.bank_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Account Number:</span>
                    <span className="font-medium text-black">{withdrawalValidation.account_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Account Name:</span>
                    <span className="font-medium text-black">{withdrawalValidation.account_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Amount:</span>
                    <span className="font-medium text-black">₦{withdrawalValidation.amount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Fee:</span>
                    <span className="font-medium text-black">₦{withdrawalValidation.charge.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="text-gray-600 font-semibold">Total:</span>
                    <span className="font-bold text-black">₦{withdrawalValidation.total.toLocaleString()}</span>
                  </div>
                </div>
              ) : (
                <div className="mb-6 p-4 bg-gray-100 rounded-md">
                  <p className="text-gray-600">Loading withdrawal details...</p>
                </div>
              )}

              <div className="mb-4">
                <label className="block text-gray-700 mb-2">Enter your 4-digit PIN</label>
                <input
                  type="password"
                  maxLength={4}
                  className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center text-lg tracking-widest text-black"
                  value={withdrawalPin}
                  onChange={(e) => setWithdrawalPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                />
              </div>

              <button
                onClick={handlePinConfirmation}
                disabled={loading || withdrawalPin.length !== 4 || !withdrawalValidation}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-md transition disabled:bg-blue-400"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Lock size={18} />
                )}
                Confirm Withdrawal
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bank Setup Modal — uses DRAFT state only */}
      {openModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">
                Set Withdrawal Bank Details
              </h2>
              <button
                onClick={handleCloseModal}
                className="text-gray-500 hover:text-gray-700"
                title="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            {/* Stepper */}
            <div className="flex justify-between items-center mb-8">
              {steps.map((step, index) => (
                <div key={step} className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${activeStep >= index
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-600'
                      }`}
                  >
                    {index + 1}
                  </div>
                  <div className="text-xs text-gray-600">{step}</div>
                </div>
              ))}
            </div>

            {/* Step 1: Select Bank */}
            {activeStep === 0 && (
              <div className="relative" ref={bankDropdownRef}>
                <label className="block text-gray-700 mb-2 font-medium">
                  Select Bank
                </label>

                {bankLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span className="ml-2 text-gray-600">Loading banks...</span>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={18} className="text-gray-400" />
                      </div>

                      <input
                        type="text"
                        className="block w-full pl-10 pr-10 p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                        placeholder="Search or select your bank..."
                        value={bankSearchQuery}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBankSearchQuery(val);
                          // If user types something different from selected bank, clear selection
                          if (selectedBank && val !== selectedBank) {
                            setSelectedBank('');
                            setSelectedBankCode('');
                          }
                          setShowBankDropdown(true);
                        }}
                        onFocus={() => setShowBankDropdown(true)}
                      />

                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <ChevronDown size={18} className="text-gray-400" />
                      </div>
                    </div>

                    {/* Dropdown */}
                    {showBankDropdown && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                        {filteredBanks.length === 0 ? (
                          <div className="px-4 py-3 text-gray-500 text-sm text-center">
                            No banks found matching "{bankSearchQuery}"
                          </div>
                        ) : (
                          <ul className="py-1">
                            {filteredBanks.map((bank) => (
                              <li
                                key={bank.id}
                                className={`px-4 py-3 cursor-pointer hover:bg-blue-50 transition-colors ${selectedBank === bank.name ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                                  }`}
                                onClick={() => {
                                  setSelectedBank(bank.name);
                                  setSelectedBankCode(bank.code);
                                  setBankSearchQuery(bank.name);
                                  setShowBankDropdown(false);
                                  setActiveStep(1);
                                }}
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="font-medium text-gray-900">{bank.name}</p>
                                    <p className="text-xs text-gray-500">Code: {bank.code}</p>
                                  </div>
                                  {selectedBank === bank.name && (
                                    <CheckCircle size={16} className="text-blue-600" />
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    <p className="mt-2 text-xs text-gray-500">
                      {filteredBanks.length} of {banks.length} banks shown
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Step 2: Account Details */}
            {activeStep === 1 && (
              <div>
                <label className="block text-gray-700 mb-2">
                  Account Number
                </label>
                <input
                  type="text"
                  className="block text-gray-700 w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Enter 10-digit account number"
                />
                <button
                  onClick={handleVerifyAccount}
                  disabled={loading || accountNumber.length !== 10}
                  className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition disabled:bg-blue-400"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Lock size={16} />
                  )}
                  Verify Account
                </button>

                {verificationStatus === 'success' && (
                  <div className="flex items-center gap-2 bg-green-100 text-green-800 p-4 rounded-md mt-4">
                    <CheckCircle size={18} />
                    <div className="flex-1">
                      <p>Account verified: {accountName}</p>
                    </div>
                    <button
                      onClick={() => setActiveStep(2)}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      Continue
                    </button>
                  </div>
                )}

                {verificationStatus === 'error' && (
                  <div className="flex items-center gap-2 bg-red-100 text-red-800 p-4 rounded-md mt-4">
                    <AlertCircle size={18} />
                    <p>Invalid account number. Please check and try again.</p>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Verify OTP */}
            {activeStep === 2 && (
              <div className="text-center">
                <label className="block text-gray-700 mb-2">Enter OTP</label>
                <input
                  type="text"
                  className="block text-gray-700 w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP sent to your email"
                />

                {!otpSent ? (
                  <button
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition disabled:bg-blue-400 mx-auto"
                    title="Send OTP"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Lock size={16} />
                    )}
                    Send OTP
                  </button>
                ) : (
                  <button
                    onClick={handleSetBank}
                    disabled={loading || !otp}
                    className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition disabled:bg-green-400 mx-auto"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <CheckCircle size={16} />
                    )}
                    Verify & Set Bank
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Snackbar Notification */}
      {snackbar.open && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-white shadow-lg rounded-lg overflow-hidden">
          <div
            className={`px-4 py-3 flex items-center gap-2 ${snackbar.severity === 'success'
              ? 'bg-green-600 text-white'
              : snackbar.severity === 'error'
                ? 'bg-red-600 text-white'
                : 'bg-blue-600 text-white'
              }`}
          >
            {snackbar.severity === 'success' ? (
              <CheckCircle size={18} />
            ) : snackbar.severity === 'error' ? (
              <AlertCircle size={18} />
            ) : (
              <Info size={18} />
            )}
            <p className="flex-1">{snackbar.message}</p>
            <button
              onClick={() => setSnackbar({ ...snackbar, open: false })}
              className="text-white hover:text-gray-200"
              title="Close notification"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default WithdrawalPage;