import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight, Search, Download, Calendar, CheckCircle, Clock, XCircle, User, Building2,
  Store as StoreIcon, Shield, GraduationCap, Users, ChevronLeft, ChevronRight, Eye,
  RefreshCw, RotateCcw, Copy, Printer,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AdminSidebar from '../../components/Adminsidebar';
import AdminHeader from '../../components/AdminHeader';
import {
  getAdminTransactionsPage, getAllUsers, getAllParents, getAllStudents, getAllSchools,
  getStoresInSchoolByAdmin, getStudentsInSchoolByAdmin, extractStudentName, extractStudentEmail,
} from '../../services';
import type { Transaction, UserData, Store } from '../../types/user';
import type { Kid, SchoolsResponse, StudentsInSchoolResponse } from '../../types/student';

type RoleTab = 'all' | 'student' | 'school' | 'parent' | 'agent' | 'store';
type Rec = Record<string, unknown>;

interface EnrichedTransaction extends Transaction {
  userRole?: string;
  userName?: string;
  userEmail?: string;
  displayDate?: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Lookups {
  userById: Map<string, UserData['user']>;
  userByEmail: Map<string, UserData['user']>;
  userByWallet: Map<string, UserData['user']>;
  studentById: Map<string, Kid>;
  studentByEmail: Map<string, Kid>;
  studentByName: Map<string, Kid>;
  storeById: Map<string, Store>;
  storeByEmail: Map<string, Store>;
  storeByName: Map<string, Store>;
}

/* ------------------------------- Helpers ------------------------------- */

const formatCurrency = (amount?: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount || 0);

const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleString('en-NG', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : 'N/A';

const obj = (value: unknown): Rec | undefined =>
  value && typeof value === 'object' ? (value as Rec) : undefined;

const firstValue = (...values: unknown[]) => String(values.find(Boolean) || '');

const fullName = (r?: Rec) => (r ? `${r.firstName || ''} ${r.lastName || ''}`.trim() : '');

/** Every value in a transaction (ids, emails, nested objects) as one searchable string. */
const searchableText = (value: unknown): string =>
  value && typeof value === 'object'
    ? Object.values(value).map(searchableText).join(' ')
    : String(value ?? '').toLowerCase();

const getTxType = (tx: EnrichedTransaction) => {
  const raw = tx as Rec;
  return String(tx.transactionType || raw.type || raw.category || 'Transfer');
};

const getTxDirection = (tx: EnrichedTransaction) =>
  String(tx.direction || (tx as Rec).category || 'debit').toLowerCase();

const normalizeStatus = (status?: unknown) => {
  const s = String(status || 'successful').toLowerCase();
  if (['success', 'successful', 'completed'].includes(s)) return 'successful';
  if (['failed', 'declined', 'cancelled'].includes(s)) return 'failed';
  return s;
};

const normalizeResponse = (res: unknown, page: number, limit: number) => {
  const r = obj(res) ?? {};
  const inner = obj(r.data);
  const items = ([res, r.data, r.transactions, inner?.transactions, inner?.data].find(Array.isArray) ??
    []) as Transaction[];
  const p = (r.pagination || inner?.pagination || {}) as Partial<PaginationMeta>;
  const total = p.total ?? items.length;
  const size = p.limit ?? limit;
  return {
    items,
    pagination: {
      page: p.page ?? page,
      limit: size,
      total,
      totalPages: p.totalPages ?? Math.max(1, Math.ceil(total / (size || 1))),
    },
  };
};

const fetchEveryTransaction = async (): Promise<Transaction[]> => {
  const all: Transaction[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await getAdminTransactionsPage({ page, limit: 1000 });
    const result = normalizeResponse(res, page, 1000);
    all.push(...result.items);
    totalPages = result.pagination.totalPages;
    page++;
  } while (page <= totalPages);
  return all;
};

/* ------------------------------- Lookups ------------------------------- */

/** Heavy (many requests), so the component runs this once and caches it. */
const buildLookups = async (): Promise<Lookups> => {
  const [users, parents, students, schools] = await Promise.all([
    getAllUsers().catch(() => [] as UserData[]),
    getAllParents().catch(() => [] as UserData[]),
    getAllStudents().catch(() => [] as Kid[]),
    getAllSchools().catch(() => ({ data: [], schools: [] } as SchoolsResponse)),
  ]);

  const l: Lookups = {
    userById: new Map(), userByEmail: new Map(), userByWallet: new Map(),
    studentById: new Map(), studentByEmail: new Map(), studentByName: new Map(),
    storeById: new Map(), storeByEmail: new Map(), storeByName: new Map(),
  };

  const indexUser = (user: UserData['user']) => {
    if (!user) return;
    const u = user as unknown as Rec;
    [user._id, u.id, u.storeId].forEach((id) => id && l.userById.set(String(id), user));
    [user.accountNumber, user.wallet?.walletId].forEach((n) => n && l.userByWallet.set(n, user));
    if (user.email) l.userByEmail.set(user.email.toLowerCase(), user);
  };

  const indexKid = (kid: Kid) => {
    const k = kid as unknown as Rec;
    [kid._id, kid.student_id, kid.id, k.studentId, k.admissionNumber].forEach(
      (id) => id && l.studentById.set(String(id), kid)
    );
    if (kid.email) l.studentByEmail.set(kid.email.toLowerCase(), kid);
    [kid.name, k.fullName].forEach((n) => {
      const name = String(n || '').toLowerCase().trim();
      if (name && !['unknown student', 'unknown', 'unnamed', 'unnamed student'].includes(name)) {
        l.studentByName.set(name, kid);
      }
    });
  };

  const indexStore = (store: Store) => {
    const s = store as unknown as Rec;
    [store._id, s.id, s.storeId, s.store_id, s.accountNumber].forEach(
      (id) => id && l.storeById.set(String(id), store)
    );
    if (store.email) l.storeByEmail.set(store.email.toLowerCase(), store);
    if (store.storeName) l.storeByName.set(store.storeName.toLowerCase().trim(), store);
  };

  users.forEach((entry) => {
    // Users may be wrapped ({ user: {...} }) or flat
    const user = entry.user || (entry as unknown as UserData['user']);
    indexUser(user);
    if (user && (user.role?.toLowerCase() === 'store' || user.storeName)) {
      indexStore(user as unknown as Store);
    }
  });
  parents.forEach((entry) => indexUser(entry.user));
  students.forEach(indexKid);

  const schoolList = (schools as SchoolsResponse).data ?? (schools as SchoolsResponse).schools ?? [];
  await Promise.allSettled(
    (Array.isArray(schoolList) ? schoolList : []).map(async (school) => {
      const schoolId = school.schoolId || school.school_id || school._id;
      if (!schoolId) return;
      const [stores, res] = await Promise.all([
        getStoresInSchoolByAdmin(schoolId).catch(() => [] as Store[]),
        getStudentsInSchoolByAdmin(schoolId).catch(() => ({ data: [] } as StudentsInSchoolResponse)),
      ]);
      if (Array.isArray(stores)) stores.forEach(indexStore);

      const list = (res as StudentsInSchoolResponse).data ?? (res as StudentsInSchoolResponse).students ?? [];
      (Array.isArray(list) ? list : []).forEach((st) => {
        const s = st as unknown as Rec;
        const name = extractStudentName(s);
        const email = extractStudentEmail(s);
        indexKid({
          id: firstValue(s.studentId, st._id, st.student_id, st.admissionNumber, email),
          student_id: firstValue(st.student_id, s.studentId, st._id),
          _id: firstValue(st._id, s.studentId),
          name,
          email,
          isBeneficiary: false,
          avatar: name?.[0] || 'S',
        });
      });
    })
  );

  return l;
};

/* ------------------------------ Enrichment ----------------------------- */

const enrich = (list: Transaction[], l: Lookups): EnrichedTransaction[] =>
  list.map((tx, index) => {
    const raw = tx as Rec;
    const user = obj(raw.user);
    const student = obj(raw.student);
    const store = obj(raw.store);
    const sender = obj(raw.sender);
    const recipient = obj(raw.recipient);
    const customer = obj(raw.customer);
    const wallet = obj(raw.senderWalletId);
    const receiver = obj(raw.receiverWalletId);
    const meta = obj(raw.metadata);
    const text = (v: unknown) => (typeof v === 'string' ? v : '');

    const id = firstValue(
      raw.userId, raw.studentId, raw.student_id, raw.storeId, raw.store_id, raw.agentId, raw.agent_id,
      text(raw.user), text(raw.customer), text(raw.senderId), text(raw.recipientId),
      text(raw.receiverId), text(raw.store),
      student?.studentId, student?._id, student?.id, store?._id, store?.id, store?.storeId,
      user?._id, user?.userId, customer?._id, sender?._id, recipient?._id, recipient?.storeId
    );
    const email = firstValue(
      raw.email, raw.userEmail, raw.studentEmail, raw.storeEmail, raw.customerEmail, raw.senderEmail,
      raw.recipientEmail, raw.receiverEmail, student?.email, store?.email, user?.email,
      customer?.email, sender?.email, recipient?.email, wallet?.email, receiver?.email,
      meta?.email, meta?.customerEmail, meta?.studentEmail, meta?.storeEmail
    ).toLowerCase();
    const walletNo = firstValue(
      text(raw.senderWalletId), text(raw.receiverWalletId), raw.accountNumber,
      raw.senderAccountNumber, raw.receiverAccountNumber, wallet?.walletId, wallet?.accountNumber,
      receiver?.walletId, receiver?.accountNumber
    );
    const name = firstValue(
      raw.studentName, raw.storeName, raw.userName, raw.customerName, raw.accountName,
      raw.senderName, raw.recipientName, raw.name, student?.name, student?.fullName,
      store?.storeName, customer?.name
    ).toLowerCase().trim();

    const studentExact = l.studentById.get(id) || l.studentByEmail.get(email);
    const matchedStudent = studentExact || l.studentByName.get(name);
    const matchedStore = l.storeById.get(id) || l.storeByEmail.get(email) || l.storeByName.get(name);
    const matchedUser = l.userById.get(id) || l.userByEmail.get(email) || l.userByWallet.get(walletNo);

    const hasRole = (role: string) =>
      [raw.role, raw.userRole, matchedUser?.role].some((r) => String(r || '').toLowerCase() === role);

    const isStore = Boolean(
      matchedStore || raw.store || raw.storeId || raw.store_id || raw.storeName || hasRole('store')
    );
    const isStudent = !isStore && Boolean(
      matchedStudent || student || raw.studentId || raw.student_id || raw.studentName ||
      raw.studentEmail || hasRole('student')
    );

    const role = isStore ? 'store' : isStudent ? 'student' : firstValue(
      raw.role, raw.userRole, user?.role, matchedUser?.role,
      (raw.agent || raw.agentId) && 'agent', raw.schoolId && 'school', raw.parentId && 'parent', 'other'
    );

    const studentName = firstValue(student?.name, fullName(student), student?.fullName, raw.studentName, studentExact?.name);
    const storeName = firstValue(matchedStore?.storeName, store?.storeName, raw.storeName, text(raw.store), matchedUser?.storeName);
    const matched = matchedUser as unknown as Rec | undefined;

    return {
      ...tx,
      _id: tx._id || `tx-${index}`,
      amount: Number(tx.amount) || 0,
      userRole: role.toLowerCase(),
      userName: firstValue(
        isStore && storeName, studentName, storeName, raw.userName, user?.name, fullName(user),
        customer?.name, sender?.name, recipient?.name, raw.customerName, raw.senderName,
        raw.recipientName, raw.accountName, raw.schoolName, matched?.name, fullName(matched),
        matched?.schoolName, 'Unknown User'
      ),
      userEmail: firstValue(
        isStore && (matchedStore?.email || raw.storeEmail), studentExact?.email, matchedStore?.email,
        student?.email, store?.email, raw.studentEmail, raw.storeEmail, matchedUser?.email, email
      ),
      displayDate: formatDate(tx.createdAt || tx.date),
      status: tx.status || 'Successful',
      // No random fallback: a reference must stay the same so it can be searched
      reference: firstValue(tx.reference, raw.transactionId, tx._id, 'N/A'),
    };
  });

/* ----------------------------- UI constants ---------------------------- */

const TABS: Array<{ id: RoleTab; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'all', label: 'All Transactions', icon: Users },
  { id: 'student', label: 'Student', icon: GraduationCap },
  { id: 'school', label: 'School', icon: Building2 },
  { id: 'parent', label: 'Parent', icon: User },
  { id: 'agent', label: 'Agent', icon: Shield },
  { id: 'store', label: 'Store', icon: StoreIcon },
];

const ROLE_COLORS: Record<string, string> = {
  student: 'bg-blue-100 text-blue-800',
  school: 'bg-cyan-100 text-cyan-800',
  parent: 'bg-pink-100 text-pink-800',
  agent: 'bg-emerald-100 text-emerald-800',
  store: 'bg-amber-100 text-amber-800',
  admin: 'bg-purple-100 text-purple-800',
};

const inputCls =
  'w-full py-2 px-3 text-sm text-black bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500';
const buttonCls =
  'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed';
const cardCls = 'bg-white rounded-xl shadow-sm border border-gray-200';

const PRINT_CSS = `@media print {
  body * { visibility: hidden; }
  #receipt, #receipt * { visibility: visible; }
  #receipt { position: absolute; top: 0; left: 0; width: 100%; }
}`;

const RoleBadge = ({ role }: { role?: string }) => (
  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${ROLE_COLORS[role || ''] || 'bg-gray-100 text-gray-800'}`}>
    {role || 'User'}
  </span>
);

const StatusBadge = ({ status }: { status?: unknown }) => {
  const s = normalizeStatus(status);
  const [color, Icon, label] =
    s === 'successful' ? (['bg-green-100 text-green-800', CheckCircle, 'Successful'] as const)
      : s === 'pending' ? (['bg-yellow-100 text-yellow-800', Clock, 'Pending'] as const)
        : (['bg-red-100 text-red-800', XCircle, String(status)] as const);
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${color}`}>
      <Icon size={12} className="mr-1" />
      {label}
    </span>
  );
};

/* ------------------------------ Component ------------------------------ */

const Transactions: React.FC = () => {
  useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const roleParam = searchParams.get('role')?.toLowerCase() as RoleTab;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('transactions');

  const [pageRows, setPageRows] = useState<EnrichedTransaction[]>([]);
  const [fullList, setFullList] = useState<EnrichedTransaction[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [activeTab, setActiveTab] = useState<RoleTab>(TABS.some((t) => t.id === roleParam) ? roleParam : 'all');
  const [searchTerm, setSearchTerm] = useState(searchParams.get('user') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [selectedTxn, setSelectedTxn] = useState<EnrichedTransaction | null>(null);
  const [copiedRef, setCopiedRef] = useState('');

  const lookupsRef = useRef<Promise<Lookups> | null>(null);
  const requestIdRef = useRef(0);
  const getLookups = useCallback(() => (lookupsRef.current ??= buildLookups()), []);

  const isFiltered =
    activeTab !== 'all' || searchTerm.trim() !== '' || statusFilter !== 'all' ||
    typeFilter !== 'all' || fromDate !== '' || toDate !== '';

  // Normal browsing: fetch one page at a time
  useEffect(() => {
    if (isFiltered) return;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    Promise.all([getAdminTransactionsPage({ page: currentPage, limit: itemsPerPage }), getLookups()])
      .then(([res, lookups]) => {
        if (requestId !== requestIdRef.current) return;
        const result = normalizeResponse(res, currentPage, itemsPerPage);
        setPageRows(enrich(result.items, lookups));
        setPagination(result.pagination);
      })
      .catch((err) => {
        console.error('Error loading transactions:', err);
        if (requestId === requestIdRef.current) setError('Could not load transactions. Click Refresh to try again.');
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
  }, [isFiltered, currentPage, itemsPerPage, reloadKey, getLookups]);

  // Filtering: load every transaction once, so search covers all pages
  useEffect(() => {
    if (!isFiltered || fullList) return;
    let cancelled = false;
    setError('');
    Promise.all([fetchEveryTransaction(), getLookups()])
      .then(([items, lookups]) => {
        if (!cancelled) setFullList(enrich(items, lookups));
      })
      .catch((err) => {
        console.error('Error searching transactions:', err);
        if (!cancelled) setError('Could not search transactions. Click Refresh to try again.');
      });
    return () => {
      cancelled = true;
    };
  }, [isFiltered, fullList, reloadKey, getLookups]);

  const isBusy = !error && (isFiltered ? !fullList : loading);
  const source = useMemo(() => (isFiltered ? fullList ?? [] : pageRows), [isFiltered, fullList, pageRows]);

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return source.filter((tx) => {
      if (activeTab !== 'all' && tx.userRole !== activeTab) return false;
      if (query && !searchableText(tx).includes(query)) return false;
      if (statusFilter !== 'all' && normalizeStatus(tx.status) !== statusFilter) return false;
      if (typeFilter !== 'all' && !`${getTxType(tx)} ${getTxDirection(tx)}`.toLowerCase().includes(typeFilter)) return false;
      const time = new Date(tx.createdAt || tx.date || '').getTime();
      if (fromDate && !(time >= new Date(`${fromDate}T00:00:00`).getTime())) return false;
      if (toDate && !(time <= new Date(`${toDate}T23:59:59.999`).getTime())) return false;
      return true;
    });
  }, [source, activeTab, searchTerm, statusFilter, typeFilter, fromDate, toDate]);

  const total = isFiltered ? filtered.length : pagination.total;
  const totalPages = Math.max(1, isFiltered ? Math.ceil(total / itemsPerPage) : pagination.totalPages);
  const rows = isFiltered ? filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage) : filtered;
  const rangeStart = rows.length ? (currentPage - 1) * itemsPerPage + 1 : 0;
  const rangeEnd = rows.length ? rangeStart + rows.length - 1 : 0;
  const scope = isFiltered ? 'filtered' : 'page';

  const summarize = (status?: string) => {
    const list = status ? filtered.filter((t) => normalizeStatus(t.status) === status) : filtered;
    return { count: list.length, amount: list.reduce((sum, t) => sum + (t.amount || 0), 0) };
  };
  const cards = [
    { title: `Volume (${scope})`, data: summarize(), color: 'text-gray-900' },
    { title: 'Successful', data: summarize('successful'), color: 'text-green-700' },
    { title: 'Pending', data: summarize('pending'), color: 'text-yellow-700' },
    { title: 'Failed / Cancelled', data: summarize('failed'), color: 'text-red-700' },
  ];

  // Any filter change goes back to page 1
  const changeFilter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setCurrentPage(1);
  };

  const handleReset = () => {
    setActiveTab('all');
    setSearchTerm('');
    setStatusFilter('all');
    setTypeFilter('all');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
    setSearchParams({}, { replace: true });
  };

  const handleRefresh = () => {
    setError('');
    setFullList(null);
    setReloadKey((k) => k + 1);
  };

  const handleCopy = (ref?: string) => {
    if (!ref) return;
    navigator.clipboard.writeText(ref);
    setCopiedRef(ref);
    setTimeout(() => setCopiedRef(''), 2000);
  };

  const handleExport = () => {
    const escape = (value: unknown) => {
      let s = String(value ?? '');
      if (/^[=+\-@]/.test(s)) s = `'${s}`; // stops spreadsheets running it as a formula
      return `"${s.replace(/"/g, '""')}"`;
    };
    const data = [
      ['Reference', 'Date & Time', 'User Name', 'Role', 'Email', 'Type', 'Direction', 'Amount (NGN)', 'Charges (NGN)', 'Status', 'Description'],
      ...filtered.map((t) => [
        t.reference, t.displayDate, t.userName, t.userRole, t.userEmail, getTxType(t),
        getTxDirection(t), t.amount, t.charges || 0, t.status, t.description,
      ]),
    ];
    const csv = data.map((row) => row.map(escape).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `admin-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const firstPageButton = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, i) => firstPageButton + i);

  return (
    <div className="flex h-screen bg-gray-100">
      <AdminSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} activeMenu={activeMenu} setActiveMenu={setActiveMenu} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminHeader sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} activeMenu={activeMenu} />

        <main className="flex-1 overflow-y-auto bg-gray-50 p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Platform Transactions</h1>
                <p className="text-gray-600 text-sm">Monitor and audit all student, school, parent, agent, and store activity.</p>
              </div>
              <div className="flex gap-3">
                <button onClick={handleRefresh} disabled={isBusy} className={buttonCls}>
                  <RefreshCw size={16} className={isBusy ? 'animate-spin' : ''} /> Refresh
                </button>
                <button
                  onClick={handleExport}
                  disabled={isBusy || filtered.length === 0}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download size={16} /> Export to CSV ({filtered.length})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {cards.map((card) => (
                <div key={card.title} className={`${cardCls} p-5`}>
                  <p className="text-xs font-semibold text-gray-500">{card.title}</p>
                  <p className={`text-2xl font-bold mt-1 ${card.color}`}>{isBusy ? '...' : formatCurrency(card.data.amount)}</p>
                  <p className="text-xs text-gray-500 mt-2">{isBusy ? '...' : card.data.count} transactions</p>
                </div>
              ))}
            </div>

            <div className={`${cardCls} p-2 flex flex-wrap gap-2`}>
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => changeFilter(setActiveTab)(id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold ${activeTab === id ? 'bg-blue-600 text-white' : 'bg-gray-50 text-gray-700 hover:bg-gray-100'}`}
                >
                  <Icon size={16} />
                  {label}
                  <span className="px-2 rounded-full text-xs bg-gray-200 text-gray-800">
                    {id === 'all'
                      ? (isFiltered ? source.length : pagination.total)
                      : source.filter((t) => t.userRole === id).length}
                  </span>
                </button>
              ))}
            </div>

            <div className={`${cardCls} p-4 grid grid-cols-1 md:grid-cols-12 gap-3`}>
              <div className="md:col-span-3 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                <input
                  value={searchTerm}
                  onChange={(e) => changeFilter(setSearchTerm)(e.target.value)}
                  placeholder="Search ID, ref, user, email..."
                  className={`${inputCls} pl-9`}
                />
              </div>
              <select value={statusFilter} onChange={(e) => changeFilter(setStatusFilter)(e.target.value)} className={`${inputCls} md:col-span-2`}>
                <option value="all">All Statuses</option>
                <option value="successful">Successful</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
              <select value={typeFilter} onChange={(e) => changeFilter(setTypeFilter)(e.target.value)} className={`${inputCls} md:col-span-2`}>
                <option value="all">All Types</option>
                <option value="transfer">Transfer</option>
                <option value="withdraw">Withdrawal</option>
                <option value="fee">School Fee</option>
                <option value="credit">Credit / Deposit</option>
                <option value="debit">Debit</option>
              </select>
              <input type="date" title="From date" value={fromDate} max={toDate || undefined} onChange={(e) => changeFilter(setFromDate)(e.target.value)} className={`${inputCls} md:col-span-2`} />
              <input type="date" title="To date" value={toDate} min={fromDate || undefined} onChange={(e) => changeFilter(setToDate)(e.target.value)} className={`${inputCls} md:col-span-2`} />
              <button onClick={handleReset} disabled={!isFiltered} className={`${buttonCls} md:col-span-1`}>
                <RotateCcw size={14} /> Reset
              </button>
            </div>

            <div className={`${cardCls} overflow-hidden`}>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      {['Reference / ID', 'User / Account', 'Role', 'Type', 'Amount', 'Status', 'Date', 'Actions'].map((h) => (
                        <th key={h} className="px-6 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {isBusy || error || rows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-6 py-12 text-center text-sm text-gray-600">
                          {isBusy
                            ? 'Loading transactions...'
                            : error || (isFiltered ? 'No transactions match these filters. Click Reset to clear them.' : 'There are no transactions to show.')}
                        </td>
                      </tr>
                    ) : (
                      rows.map((tx) => {
                        const isCredit = getTxDirection(tx) === 'credit' || getTxType(tx).toLowerCase().includes('deposit');
                        return (
                          <tr key={tx._id} className="hover:bg-gray-50 whitespace-nowrap">
                            <td className="px-6 py-4">
                              <div className="font-mono text-xs text-blue-700 font-semibold flex items-center gap-1.5">
                                {tx.reference}
                                <button onClick={() => handleCopy(tx.reference)} title="Copy reference" className="text-gray-400 hover:text-gray-700">
                                  {copiedRef === tx.reference ? <CheckCircle size={12} /> : <Copy size={12} />}
                                </button>
                              </div>
                              <div className="text-xs text-gray-500 truncate max-w-xs">{String(tx.description || 'Transaction')}</div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm font-semibold text-gray-900">{tx.userName}</div>
                              <div className="text-xs text-gray-500">{tx.userEmail || 'No email'}</div>
                            </td>
                            <td className="px-6 py-4"><RoleBadge role={tx.userRole} /></td>
                            <td className="px-6 py-4 text-sm text-gray-700 capitalize">{getTxType(tx)}</td>
                            <td className="px-6 py-4">
                              <span className={`text-sm font-bold ${isCredit ? 'text-green-600' : 'text-gray-900'}`}>
                                {isCredit ? '+' : ''}{formatCurrency(tx.amount)}
                              </span>
                              {Boolean(tx.charges) && <div className="text-xs text-gray-400">Fee: {formatCurrency(tx.charges)}</div>}
                            </td>
                            <td className="px-6 py-4"><StatusBadge status={tx.status} /></td>
                            <td className="px-6 py-4 text-xs text-gray-500">
                              <Calendar size={12} className="inline mr-1" />
                              {tx.displayDate}
                            </td>
                            <td className="px-6 py-4">
                              <button onClick={() => setSelectedTxn(tx)} className="inline-flex items-center gap-1 text-blue-600 bg-blue-50 hover:bg-blue-100 text-xs font-semibold px-2.5 py-1.5 rounded-md">
                                <Eye size={14} /> Receipt
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-sm text-gray-700">
                  <span>Showing {rangeStart.toLocaleString()} to {rangeEnd.toLocaleString()} of {total.toLocaleString()} transactions</span>
                  <label className="text-xs text-gray-500">
                    Rows per page:{' '}
                    <select
                      value={itemsPerPage}
                      onChange={(e) => changeFilter(setItemsPerPage)(Number(e.target.value))}
                      className="border border-gray-300 rounded-md px-2 py-1 bg-white text-gray-700"
                    >
                      {[10, 50, 100].map((n) => <option key={n}>{n}</option>)}
                    </select>
                  </label>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1 || isBusy} className={buttonCls} aria-label="Previous page">
                      <ChevronLeft size={16} />
                    </button>
                    {pageNumbers.map((n) => (
                      <button
                        key={n}
                        onClick={() => setCurrentPage(n)}
                        disabled={isBusy}
                        className={`px-3 py-1 border rounded-md text-sm ${n === currentPage ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                      >
                        {n}
                      </button>
                    ))}
                    <button onClick={() => setCurrentPage(currentPage + 1)} disabled={currentPage >= totalPages || isBusy} className={buttonCls} aria-label="Next page">
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {selectedTxn && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <style>{PRINT_CSS}</style>
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-full overflow-y-auto">
                <div id="receipt" className="p-6 bg-white">
                  <div className="text-center pb-4 border-b border-dashed border-gray-200">
                    <img src="/xpay.jpeg" alt="XPAY Logo" className="h-14 mx-auto mb-3 rounded-xl" />
                    <h3 className="text-sm font-bold text-gray-500">Transaction Receipt</h3>
                    <p className="text-3xl font-extrabold text-blue-700 my-2">{formatCurrency(selectedTxn.amount)}</p>
                    <StatusBadge status={selectedTxn.status} />
                  </div>
                  <dl className="text-sm py-3 space-y-2">
                    {([
                      ['Reference', selectedTxn.reference],
                      ['User account', selectedTxn.userName],
                      ['Role', <RoleBadge role={selectedTxn.userRole} />],
                      ['Email', selectedTxn.userEmail || 'N/A'],
                      ['Type', getTxType(selectedTxn)],
                      ['Service fee', formatCurrency(selectedTxn.charges)],
                      ['Date & time', selectedTxn.displayDate],
                      ['Description', String(selectedTxn.description || 'No additional note provided.')],
                    ] as Array<[string, React.ReactNode]>).map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4">
                        <dt className="text-gray-500">{label}</dt>
                        <dd className="font-medium text-gray-900 text-right break-all">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="text-center text-xs text-gray-400 pt-3 border-t border-dashed border-gray-200">Official XPAY Digital Receipt</p>
                </div>

                <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-between gap-2">
                  <button onClick={() => handleCopy(selectedTxn.reference)} className={buttonCls}>
                    <Copy size={14} /> {copiedRef === selectedTxn.reference ? 'Copied' : 'Copy ref'}
                  </button>
                  <div className="flex gap-2">
                    <button onClick={() => window.print()} className={buttonCls}>
                      <Printer size={14} /> Print
                    </button>
                    <button onClick={() => setSelectedTxn(null)} className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700">
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Transactions;