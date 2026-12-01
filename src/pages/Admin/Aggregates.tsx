import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  User,
  Users,
  X
} from 'lucide-react';
import AdminHeader from '../../components/AdminHeader';
import AdminSidebar from '../../components/Adminsidebar';
import AddAggregatorDrawer, { type CreateAggregatorPayload } from '../../components/aggregator/AddAggregatorDrawer';

// TODO: move to ../../types once the API contract is final
export interface Aggregator {
  _id: string;
  name: string;
  email: string;
  phone: string;
}

// TODO: remove dummy data once the endpoint is ready
const DUMMY_AGGREGATORS: Aggregator[] = [
  { _id: 'agg_001', name: 'Chinedu Okafor', email: 'chinedu.okafor@example.com', phone: '08031234567' },
  { _id: 'agg_002', name: 'Amina Bello', email: 'amina.bello@example.com', phone: '08059876543' },
  { _id: 'agg_003', name: 'Tunde Adeyemi', email: 'tunde.adeyemi@example.com', phone: '07012345678' },
  { _id: 'agg_004', name: 'Ngozi Eze', email: 'ngozi.eze@example.com', phone: '09087654321' },
  { _id: 'agg_005', name: 'Ibrahim Musa', email: 'ibrahim.musa@example.com', phone: '08123456789' },
  { _id: 'agg_006', name: 'Folake Williams', email: 'folake.williams@example.com', phone: '08098765432' },
  { _id: 'agg_007', name: 'Emeka Nwosu', email: 'emeka.nwosu@example.com', phone: '07034567890' },
  { _id: 'agg_008', name: 'Hauwa Sani', email: 'hauwa.sani@example.com', phone: '08145678901' },
  { _id: 'agg_009', name: 'Segun Balogun', email: 'segun.balogun@example.com', phone: '09011223344' },
  { _id: 'agg_010', name: 'Blessing Udo', email: 'blessing.udo@example.com', phone: '08056677889' },
  { _id: 'agg_011', name: 'Yusuf Danjuma', email: 'yusuf.danjuma@example.com', phone: '07088990011' },
  { _id: 'agg_012', name: 'Adaeze Obi', email: 'adaeze.obi@example.com', phone: '08167788990' }
];

const normalizeText = (value?: string) => (value || '').trim().toLowerCase();

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

const AggregatorPage = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('aggregators');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aggregators, setAggregators] = useState<Aggregator[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedAggregator, setSelectedAggregator] = useState<Aggregator | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // TODO: replace with the real API call, e.g. getAllAggregators()
  const fetchAggregators = useCallback(async () => {
    try {
      setError(null);
      await new Promise((resolve) => setTimeout(resolve, 500)); // simulate network
      setAggregators(DUMMY_AGGREGATORS);
    } catch (fetchError) {
      console.error('Error fetching aggregators:', fetchError);
      setAggregators([]);
      setError('Unable to load aggregators right now.');
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      try {
        if (!isMounted) return;
        setLoading(true);
        await fetchAggregators();
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initialize();

    return () => {
      isMounted = false;
    };
  }, [fetchAggregators]);

  // Auto-dismiss the success banner
  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const filteredAggregators = useMemo(() => {
    const query = normalizeText(searchTerm);
    if (!query) return aggregators;

    return aggregators.filter(
      (aggregator) =>
        normalizeText(aggregator.name).includes(query) ||
        normalizeText(aggregator.email).includes(query) ||
        normalizeText(aggregator.phone).includes(query)
    );
  }, [aggregators, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredAggregators.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentAggregators = filteredAggregators.slice(startIndex, startIndex + itemsPerPage);

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      await fetchAggregators();
    } finally {
      setRefreshing(false);
    }
  };

  // TODO: replace with the create-aggregator API call, then refetch or use the response
  const handleCreateAggregator = async ({ name, email, phone }: CreateAggregatorPayload) => {
    await new Promise((resolve) => setTimeout(resolve, 700)); // simulate network
    const created: Aggregator = {
      _id: `agg_${Date.now()}`,
      name,
      email,
      phone
    };
    setAggregators((prev) => [created, ...prev]);
    setSearchTerm('');
    setCurrentPage(1);
    setSuccessMessage(`${name} was added as an aggregator.`);
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-gray-100">
        <AdminSidebar
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          activeMenu={activeMenu}
          setActiveMenu={setActiveMenu}
        />
        <div className="flex-1 flex flex-col">
          <AdminHeader sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} activeMenu={activeMenu} />
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-100 mb-4">
                <RefreshCw className="w-6 h-6 text-blue-600 animate-spin" />
              </div>
              <p className="text-gray-700 font-medium">Loading aggregators...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <AdminSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeMenu={activeMenu}
        setActiveMenu={setActiveMenu}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminHeader sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} activeMenu={activeMenu} />

        <main className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto">
            {/* Page header */}
            <div className="mb-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">Aggregators</h1>
                    <p className="text-gray-600 text-sm mt-1">
                      View and manage all aggregators (sales people)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-all"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Add Aggregator
                  </button>
                </div>
              </div>
            </div>

            {successMessage && (
              <div className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-700 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                {successMessage}
              </div>
            )}

            {/* Search */}
            <div className="bg-white rounded-lg shadow p-4 mb-6">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, email or phone number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
                />
              </div>
              <p className="text-sm text-gray-600 mt-3">
                Showing {filteredAggregators.length} of {aggregators.length} aggregators
              </p>
            </div>

            {error && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                {error}
              </div>
            )}

            {/* Table */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
              {currentAggregators.length > 0 ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                            Name
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                            Email
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                            Phone Number
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {currentAggregators.map((aggregator) => (
                          <tr key={aggregator._id} className="hover:bg-gray-50 transition">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                                  {getInitials(aggregator.name) || <User className="w-4 h-4" />}
                                </div>
                                <p className="font-medium text-gray-900">{aggregator.name}</p>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600">{aggregator.email}</td>
                            <td className="px-6 py-4 text-sm text-gray-600">{aggregator.phone}</td>
                            <td className="px-6 py-4">
                              <button
                                type="button"
                                onClick={() => setSelectedAggregator(aggregator)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors text-sm"
                                title="View aggregator info"
                              >
                                <Eye className="w-4 h-4" />
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 bg-gray-50 border-t border-gray-200">
                    <div className="flex items-center space-x-4">
                      <div className="text-sm text-gray-700">
                        Showing <span className="font-semibold">{filteredAggregators.length > 0 ? startIndex + 1 : 0}</span> to{' '}
                        <span className="font-semibold">{Math.min(startIndex + itemsPerPage, filteredAggregators.length)}</span> of{' '}
                        <span className="font-semibold">{filteredAggregators.length}</span> aggregators
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-gray-500">Rows per page:</span>
                        <select
                          value={itemsPerPage}
                          onChange={(e) => {
                            setItemsPerPage(Number(e.target.value));
                            setCurrentPage(1);
                          }}
                          className="border border-gray-300 rounded-md text-xs px-2 py-1 bg-white text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value={10}>10</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                        </select>
                      </div>
                    </div>

                    {totalPages > 1 && (
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="px-3 py-1 border text-gray-700 border-gray-300 rounded-md text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition"
                        >
                          <ChevronLeft size={16} />
                        </button>

                        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                          let pageNum = i + 1;
                          if (totalPages > 5) {
                            if (currentPage > 3) {
                              pageNum = currentPage - 3 + i;
                            }
                            if (currentPage > totalPages - 2) {
                              pageNum = totalPages - 4 + i;
                            }
                          }
                          return pageNum <= totalPages ? (
                            <button
                              key={pageNum}
                              type="button"
                              onClick={() => setCurrentPage(pageNum)}
                              className={`px-3 py-1 border rounded-md text-sm transition ${
                                currentPage === pageNum
                                  ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                                  : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                              }`}
                            >
                              {pageNum}
                            </button>
                          ) : null;
                        })}

                        <button
                          type="button"
                          onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                          disabled={currentPage === totalPages}
                          className="px-3 py-1 text-gray-700 border border-gray-300 rounded-md text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-12 text-center">
                  <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 font-medium">
                    {searchTerm ? 'No aggregators match your search' : 'No aggregators found'}
                  </p>
                  <p className="text-gray-500 text-sm mt-2">
                    {searchTerm
                      ? 'Try adjusting your search'
                      : 'Use "Add Aggregator" to create the first one'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Add aggregator side slide */}
      <AddAggregatorDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleCreateAggregator}
      />

      {/* View info modal */}
      {selectedAggregator && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Aggregator Details</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  #{selectedAggregator._id.slice(-8)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAggregator(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors"
                aria-label="Close details"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-lg font-semibold">
                  {getInitials(selectedAggregator.name) || <User className="w-6 h-6" />}
                </div>
                <p className="text-lg font-semibold text-gray-900">{selectedAggregator.name}</p>
              </div>

              <div className="rounded-lg bg-gray-50 p-4 flex items-center gap-3">
                <Mail className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-0.5">Email</p>
                  <p className="text-sm text-gray-900 break-all">{selectedAggregator.email}</p>
                </div>
              </div>

              <div className="rounded-lg bg-gray-50 p-4 flex items-center gap-3">
                <Phone className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-0.5">Phone Number</p>
                  <p className="text-sm text-gray-900">{selectedAggregator.phone}</p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAggregator(null)}
                className="px-5 py-2.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AggregatorPage;