import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SchoolThemeProvider } from './context/SchoolThemeContext';
import LoginPage from './pages/Public Pages/LoginPage.js';
import SchoolsPage from './pages/School/SchoolDashboard';
import SignUpPage from './pages/Public Pages/SignUpPage.js';
import StudentPage from './pages/School/StudentPage';
import { StorePage } from './pages/School/StorePage.js';
import SettingsPage from './pages/School/SettingsPage.js';
import ParentDashboard from './pages/Parent/ParentDashboard.js';
import FundWalletPage from './pages/Parent/FundWalletPage.js';
import PaystackCallback from './pages/Public Pages/PaystackCallback.js';
import PTransactionHistoryPage from './pages/Parent/PTransactionHistoryPage.js';
import PsettingsPage from './pages/Parent/PsettingsPage.js';
import TransferToKidsPage from './pages/Parent/TransferToKidsPage';
import PaySchoolBillsPage from './pages/Parent/PaySchoolBillsPage.js';
import PayToAgentPage from './pages/Parent/PayToAgentPage.js';
import SchoolFeesModule from './pages/School/SchoolFeesModule.js';
import TransactionModule from './pages/School/TransactionModule.js';
import WithdrawalPage from './pages/School/WithdrawalPage.js';
import KidsDashboard from './pages/Student/KidsDashboard.js';
import KidsSettingsPage from './pages/Student/KidsSettingsPage.js';
import KidPayAgentPage from './pages/Student/KidPayAgentPage.js';
import KidPaymentHistoryPage from './pages/Student/KidPaymentHistoryPage.js';
import SchoolSignUpPage from './pages/Public Pages/SchoolSignupPage.js';
import StudentRegistrationForm from './pages/Public Pages/StudentRegistrationForm.js';
import SecurityRegistrationForm from './pages/Public Pages/SecurityRegistrationForm';
import SchoolBillsPage from './pages/Student/SchoolBillsPage.js';
import StoreRegistrationForm from './pages/Public Pages/StoreRegistrationForm.js';
import StoreDashboard from './pages/Store/StoreDashboard.js';
import SecurityDashboard from './pages/Security/SecurityDashboard';
import SecuritySettingsPage from './pages/Security/SecuritySettingsPage';
import AgentDashboard from './pages/Agent/AgentDashboard.js';
import AgentScanQR from './pages/Agent/AgentScanOR.js';
import AgentTransferToStore from './pages/Agent/AgentTransferToStore.js';
import AgentTransactionHistory from './pages/Agent/AgentTransactionHistory.js';
import ManageAgentsPage from './pages/Store/ManageAgentsPage.js';
import STransactionHistoryPage from './pages/Store/STransactionHistoryPage.js';
import SWithdrawalPage from './pages/Store/SWithdrawalPage.js';
import StoreSettingsPage from './pages/Store/StoreSettingsPage.js';
import EditStudentDetails from './pages/School/EditStudentDetails.js';
import EditStoreDetails from './pages/School/EditStoreDetails.js';
import ViewStudentTransactions from './pages/School/ViewStudentTransactions.js';
import Pdispute from './pages/Parent/Pdispute.js';
import Kdispute from './pages/Student/Kdispute.js';
import DisputePage from './pages/School/Sdiputes.js';
import Storedispute from './pages/Store/Storedispute.js';
import Overview from './pages/Admin/overview';
import AllUsers from './pages/Admin/AllUsers';
import Schools from './pages/Admin/Schools';
import SchoolTransferPage from './pages/School/schooltransfer.js';
import SecurityPage from './pages/School/SecurityPage';
import AttendanceReportPage from './pages/School/AttendanceReportPage';
import ForgotPasswordPage from './pages/Public Pages/ForgotPasswordPage.js';
import ResetPasswordPage from './pages/Public Pages/ResetPasswordPage.js';
import PrivacyAndPolicy from './pages/Public Pages/PrivacyAndPolicy.js';
import IDCardGenerator from './pages/Admin/IDCardGenerator.js';
import GetCharges from './pages/Admin/GetCharges.js';
import Userwallets from './pages/Admin/Userwallets.js';
//import SystemWallet from './pages/Admin/SystemWallet';
import Getdisputes from './pages/Admin/Disputse.js';
import SuccessPage from './pages/Public Pages/SuccessPage.js';
import AdminSettingsPage from './pages/Admin/Settings';
import AdminTransactions from './pages/Admin/Transactions';
import SchoolLayout from './layouts/SchoolLayout.js';
import StoreLayout from './layouts/StoreLayout.js';
import StoreDidNumberPage from './pages/Store/StoreDidNumberPage.js';
import StoreInvoicesPage from './pages/Store/StoreInvoicesPage.js';
import DidAgentLayout from './layouts/DidAgentLayout.js';
import DidAgentDashboard from './pages/DidAgent/DidAgentDashboard.js';
import DidAgentCalls from './pages/DidAgent/DidAgentCalls.js';
import DidAgentReport from './pages/DidAgent/DidAgentReport.js';
import DidAgentNumbers from './pages/DidAgent/DidAgentNumbers.js';
import DidAgentInvoices from './pages/DidAgent/DidAgentInvoices.js';
import StoreCdrImportPage from './pages/Store/CdrImportPage.js';
import StoreReportPage from './pages/Store/StoreReportPage.js';
import InvoicePaymentCallback from './pages/Public Pages/InvoicePaymentCallback.js';
import DidAgentTransactionPage from './pages/DidAgent/DidAgentTransactionPage.js';
import { DIDStoreRoute } from './components/shared/DIDStoreRoute.js';
import AggregatorsPage from './pages/Admin/Aggregates.js';
import { SessionTimeoutModal } from './components/shared/SessionTimeoutModal.js';
import ChangePasswordPage from './pages/Public Pages/ChangePasswordPage.js';


function App() {
  return (
    <Router>
      <AuthProvider>
        <SchoolThemeProvider>
            <SessionTimeoutModal />

          <Routes>
            <Route path="/privacyAndPolicy" element={<PrivacyAndPolicy />} />
            <Route path="/terms" element={<PrivacyAndPolicy />} />
            <Route path="/success" element={<SuccessPage />} />


            {/* Redirect root to login */}
            <Route path="/" element={<Navigate to="/login" replace />} />

            {/* Public Routes */}

            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/schoolsignup" element={<SchoolSignUpPage />} />
            <Route path="/students/new" element={<StudentRegistrationForm />} />
            <Route path="/attendance/security/new" element={<SecurityRegistrationForm />} />
            <Route path="/stores/new" element={<StoreRegistrationForm />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />

            {/* School Routes */}
            <Route element={<SchoolLayout />}>
              <Route path="/schools" element={<SchoolsPage />} />
              <Route path="/students" element={<StudentPage />} />
              <Route path="/stores" element={<StorePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/schoolfees" element={<SchoolFeesModule />} />
              <Route path="/schooltransfer" element={<SchoolTransferPage />} />
              <Route path="/attendance/security" element={<SecurityPage />} />
              <Route path="/attendance/report" element={<AttendanceReportPage />} />
              <Route path="/transactions" element={<TransactionModule />} />
              <Route path="/withdrawal" element={<WithdrawalPage />} />
              <Route path="/Sdisputes" element={<DisputePage />} />
              <Route path="/schools/students/:id/edit" element={<EditStudentDetails />} />
              <Route path="/schools/stores/:id/edit" element={<EditStoreDetails />} />
              <Route path="/schools/students/:id/transactions" element={<ViewStudentTransactions />} />
            </Route>


            {/* Parent Routes */}
            <Route path="/parent" element={<ParentDashboard />} />
            <Route path="/fundwallet" element={<FundWalletPage />} />
            <Route path="/payschoolbills" element={<PaySchoolBillsPage />} />
            <Route path="/ptransactionhistory" element={<PTransactionHistoryPage />} />
            <Route path="/Pdispute" element={<Pdispute />} />
            <Route path="/Psettings" element={<PsettingsPage />} />
            <Route path="/paytoagent" element={<PayToAgentPage />} />
            <Route path="/transfertokids" element={<TransferToKidsPage />} />

            {/* Student Routes */}
            <Route path="/kidswallet" element={<KidsDashboard />} />
            <Route path="/ksettings" element={<KidsSettingsPage />} />
            <Route path="/kidpayagent" element={<KidPayAgentPage />} />
            <Route path="/kidpaymenthistory" element={<KidPaymentHistoryPage />} />
            <Route path="/schoolbills" element={<SchoolBillsPage />} />
            <Route path="/kdispute" element={<Kdispute />} />

            {/* Store Routes */}
            <Route element={<StoreLayout />}>
              <Route path="/store" element={<StoreDashboard />} />
              <Route path="/agents" element={<ManageAgentsPage />} />
              <Route path="/add-did-number" element={<DIDStoreRoute><StoreDidNumberPage /></DIDStoreRoute>} />
              <Route path="/stransactions" element={<STransactionHistoryPage />} />
              <Route path="/store/reports" element={<DIDStoreRoute><StoreReportPage /></DIDStoreRoute>} />
              <Route path="/Swithdrawal" element={<SWithdrawalPage />} />
              <Route path="/Storedispute" element={<Storedispute />} />
              <Route path="/store/settings" element={<StoreSettingsPage />} />
              <Route path="/store/invoices" element={<DIDStoreRoute><StoreInvoicesPage /></DIDStoreRoute>} />
              <Route path="/store/cdr-import" element={<DIDStoreRoute><StoreCdrImportPage /></DIDStoreRoute>} />
            </Route>

            {/* DID Agent Routes */}
            <Route element={<DidAgentLayout />}>
              <Route path="/did-agent" element={<Navigate to="/did-agent/dashboard" replace />} />
              <Route path="/did-agent/dashboard" element={<DidAgentDashboard />} />
              <Route path="/did-agent/calls" element={<DidAgentCalls />} />
              <Route path="/did-agent/report" element={<DidAgentReport />} />
              <Route path="/did-agent/numbers" element={<DidAgentNumbers />} />
              <Route path="/did-agent/invoices" element={<DidAgentInvoices />} />
              <Route path="/did-agent/transactions" element={<DidAgentTransactionPage />} />
            </Route>

            {/* Security Routes */}
            <Route path="/security" element={<SecurityDashboard />} />
            <Route path="/security/settings" element={<SecuritySettingsPage />} />

            {/* Agent Routes */}
            <Route path="/agent" element={<AgentDashboard />} />
            <Route path="/agent/scanqr" element={<AgentScanQR />} />
            <Route path="/agent/transfertostore" element={<AgentTransferToStore />} />
            <Route path="/agent/transactions" element={<AgentTransactionHistory />} />

            {/* Admin Routes */}
            <Route path="/admin" element={<Overview />} />
            <Route path="/admin/users" element={<AllUsers />} />
            <Route path="/admin/schools" element={<Schools />} />
            <Route path="/admin/stores" element={<AllUsers />} />
            <Route path="/admin/parents" element={<AllUsers />} />
            <Route path="/admin/agents" element={<AllUsers />} />
            <Route path="/admin/aggregates" element={<AggregatorsPage />} />
            <Route path="/admin/transactions" element={<AdminTransactions />} />

            {/* Compatibility aliases for legacy admin menu paths */}
            <Route path="/admin/management/all-users" element={<AllUsers />} />
            <Route path="/admin/management/schools" element={<Schools />} />
            <Route path="/admin/management/parents" element={<AllUsers />} />
            <Route path="/admin/id-cards" element={<IDCardGenerator />} />
            <Route path="/admin/get-charges" element={<GetCharges />} />
            <Route path="/admin/user-wallets" element={<Userwallets />} />
            {/* <Route path="/admin/wallet/system" element={<SystemWallet />} /> */}
            <Route path="/admin/disputes" element={<Getdisputes />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />




            {/* Paystack */}
            <Route path="/payment/callback" element={<PaystackCallback />} />
            <Route path="/did/invoices/callback" element={<InvoicePaymentCallback />} />

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/login" replace />} />

          </Routes>
        </SchoolThemeProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
