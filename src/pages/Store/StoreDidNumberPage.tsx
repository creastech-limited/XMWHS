import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type FormEvent,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
} from "react";
import {
    CalendarDays,
    ChevronDown,
    Eye,
    MoreHorizontal,
    Pencil,
    Phone,
    Plus,
    Search,
    Trash2,
    UserMinus,
    UserPlus,
    X,
} from "lucide-react";
import {
    deleteDidNumber,
    getApiErrorMessage,
    getDidClients,
    getDidNumberById,
    getDidNumbers,
    unassignDidNumber,
    updateDidNumber,
    type UpdateDidPayload,
} from "../../services";
import type { DidNumber, DidRef } from "../../types/agent";
import type { StoreAgent } from "../../types";
import { agentLabel, capitalize, formatDate, toDateInput, shortId, labelOf } from "../../utils/storeDidNumber";
import { ghostBtn, plainInputClass, primaryBtn, inputClass, statusStyles, fallbackStatus, menuItemBase, pageBtn } from "../../utils/styles";
import { AssignAgentModal } from "../../components/store/AssignAgentModal";
import { Field } from "../../components/store/FormFields";
import AddDidDrawer from "../../components/store/AddDidDrawer";
import ConfirmModal from "../../components/store/ConfirmModal";


function StatusPill({ status }: { status: string }) {
    const style = statusStyles[status?.toLowerCase()] ?? fallbackStatus;
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${style.pill}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
            {capitalize(status || "unknown")}
        </span>
    );
}

/* ------------------------------------------------------------------ */
/* Details modal                                                       */
/* ------------------------------------------------------------------ */

function Detail({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
    return (
        <div className={wide ? "sm:col-span-2" : undefined}>
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd className="mt-1 break-words text-sm text-[#0f1535]">{children}</dd>
        </div>
    );
}

interface DidDetailsModalProps {
    row: DidNumber | null;
    onClose: () => void;
    nameOf: (ref: DidRef | null | undefined) => string | null;
}

function DidDetailsModal({ row, onClose, nameOf }: DidDetailsModalProps) {
    const [detail, setDetail] = useState<DidNumber | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const closeRef = useRef<HTMLButtonElement>(null);
    const id = row?._id;

    // Show what the list already has right away, then refresh from GET /api/did/store/numbers/:id.
    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setDetail(null);
        setError("");
        setLoading(true);
        getDidNumberById(id)
            .then((d) => !cancelled && setDetail(d))
            .catch((err) => !cancelled && setError(getApiErrorMessage(err)))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [id]);

    useEffect(() => {
        if (!row) return;
        closeRef.current?.focus();
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [row, onClose]);

    if (!row) return null;

    const d: DidNumber = detail ? { ...row, ...detail } : row;
    const assignee = nameOf(d.assignedTo);
    const history = d.assignmentHistory ?? [];

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="did-details-title"
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[#0B1437]/5 text-[#0B1437]">
                            <Phone size={20} />
                        </span>
                        <div>
                            <h2 id="did-details-title" className="text-lg font-bold tabular-nums text-[#0f1535]">
                                {d.number}
                            </h2>
                            <div className="mt-1 flex items-center gap-2">
                                <StatusPill status={d.status} />
                                {loading && <span className="text-xs text-slate-400">Updating…</span>}
                            </div>
                        </div>
                    </div>
                    <button
                        ref={closeRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
                    >
                        <X size={20} />
                    </button>
                </header>

                <div className="space-y-5 overflow-y-auto px-6 py-5">
                    {error && (
                        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                            Couldn’t refresh these details, so this is what the list had. {error}
                        </p>
                    )}

                    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                        <Detail label="Creation date">
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarDays size={14} className="text-slate-400" />
                                {formatDate(d.didCreationDate)}
                            </span>
                        </Detail>
                        <Detail label="Expiry date">
                            <span className="inline-flex items-center gap-1.5">
                                <CalendarDays size={14} className="text-slate-400" />
                                {formatDate(d.didExpiryDate)}
                            </span>
                        </Detail>
                        <Detail label="Vezeti ref">{d.vezetiRef || "—"}</Detail>
                        <Detail label="Source">{d.source ? capitalize(d.source) : "—"}</Detail>
                        <Detail label="Assigned to">{assignee ?? <span className="text-slate-400">Unassigned</span>}</Detail>
                        <Detail label="Assigned at">{formatDate(d.assignedAt, true)}</Detail>
                        <Detail label="Added on">{formatDate(d.createdAt, true)}</Detail>
                        <Detail label="ID">
                            <span className="font-mono text-xs">{d._id}</span>
                        </Detail>
                        <Detail label="Notes" wide>
                            {d.notes || <span className="text-slate-400">No notes</span>}
                        </Detail>
                        <Detail label={`Assignment history (${history.length})`} wide>
                            {history.length === 0 ? (
                                <span className="text-slate-400">Never assigned</span>
                            ) : (
                                <ol className="list-decimal space-y-0.5 pl-5">
                                    {history.map((h) => {
                                        const agent = typeof h.agentId === "object" ? h.agentId : null;
                                        const name =
                                            agent?.name ||
                                            [agent?.firstName, agent?.lastName].filter(Boolean).join(" ") ||
                                            nameOf(h.agentId) ||
                                            "Unknown";

                                        return (
                                            <li key={h._id}>
                                                {name}
                                                <span className="ml-2 text-xs text-slate-400">
                                                    {formatDate(h.from)} – {h.to ? formatDate(h.to) : "Present"}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ol>
                            )}
                        </Detail>
                    </dl>
                </div>

                <footer className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-6 py-4">
                    <button type="button" onClick={onClose} className={primaryBtn}>
                        Close
                    </button>
                </footer>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Edit number modal                                                   */
/* ------------------------------------------------------------------ */

const STATUS_OPTIONS = ["active", "inactive", "expired", "suspended"];

interface EditDidModalProps {
    row: DidNumber | null;
    onClose: () => void;
    onSaved: (row: DidNumber, patch: UpdateDidPayload) => void;
}

function EditDidModal({ row, onClose, onSaved }: EditDidModalProps) {
    const [form, setForm] = useState<UpdateDidPayload>({
        status: "active",
        didCreationDate: "",
        didExpiryDate: "",
        notes: "",
        vezetiRef: "",
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const id = row?._id;

    // Prefill whenever the modal opens for a number.
    useEffect(() => {
        if (!row) return;
        setForm({
            status: row.status || "active",
            didCreationDate: toDateInput(row.didCreationDate),
            didExpiryDate: toDateInput(row.didExpiryDate),
            notes: row.notes ?? "",
            vezetiRef: row.vezetiRef ?? "",
        });
        setError("");
        setSubmitting(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    useEffect(() => {
        if (!row) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [row, submitting, onClose]);

    if (!row) return null;

    const set = <K extends keyof UpdateDidPayload>(key: K, value: UpdateDidPayload[K]) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (form.didExpiryDate < form.didCreationDate) return setError("The expiry date can't be before the creation date.");
        setError("");
        setSubmitting(true);
        try {
            const payload: UpdateDidPayload = {
                ...form,
                notes: form.notes.trim(),
                vezetiRef: form.vezetiRef.trim(),
            };
            await updateDidNumber(row._id, payload);
            onSaved(row, payload);
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            onClick={() => !submitting && onClose()}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-did-title"
                onSubmit={handleSubmit}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2 id="edit-did-title" className="text-lg font-bold text-[#0f1535]">
                            Edit number
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Update the details for <span className="font-semibold tabular-nums text-[#0f1535]">{row.number}</span>.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
                    >
                        <X size={20} />
                    </button>
                </header>

                <div className="space-y-5 overflow-y-auto px-6 py-5">
                    <div className="grid grid-cols-2 gap-3">
                        <Field id="edit-status" label="Status">
                            <div className="relative">
                                <select
                                    id="edit-status"
                                    value={form.status}
                                    onChange={(e) => set("status", e.target.value)}
                                    className={`${plainInputClass} appearance-none pr-10`}
                                >
                                    {Array.from(new Set([form.status, ...STATUS_OPTIONS])).map((s) => (
                                        <option key={s} value={s}>
                                            {capitalize(s)}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            </div>
                        </Field>
                        <Field id="edit-vezeti" label="Vezeti ref">
                            <input
                                id="edit-vezeti"
                                value={form.vezetiRef}
                                onChange={(e) => set("vezetiRef", e.target.value)}
                                placeholder="VZ-0180"
                                className={plainInputClass}
                            />
                        </Field>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <Field id="edit-created" label="Creation date">
                            <input
                                id="edit-created"
                                type="date"
                                value={form.didCreationDate}
                                onChange={(e) => set("didCreationDate", e.target.value)}
                                required
                                className={plainInputClass}
                            />
                        </Field>
                        <Field id="edit-expiry" label="Expiry date">
                            <input
                                id="edit-expiry"
                                type="date"
                                value={form.didExpiryDate}
                                min={form.didCreationDate || undefined}
                                onChange={(e) => set("didExpiryDate", e.target.value)}
                                required
                                className={plainInputClass}
                            />
                        </Field>
                    </div>

                    <Field id="edit-notes" label="Notes (optional)">
                        <textarea
                            id="edit-notes"
                            value={form.notes}
                            onChange={(e) => set("notes", e.target.value)}
                            rows={3}
                            className={`${plainInputClass} resize-none`}
                        />
                    </Field>

                    {error && (
                        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                            {error}
                        </p>
                    )}
                </div>

                <footer className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
                    <button type="button" onClick={onClose} disabled={submitting} className={ghostBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={submitting} className={primaryBtn}>
                        {submitting ? "Saving…" : "Save changes"}
                    </button>
                </footer>
            </form>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 10;
const COLUMNS = ["ID", "Number", "Assigned to", "Status", "Actions"];

export default function StoreDidNumberPage() {
    const [rows, setRows] = useState<DidNumber[]>([]);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [selected, setSelected] = useState<DidNumber | null>(null);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [agents, setAgents] = useState<StoreAgent[]>([]);
    const [agentsLoading, setAgentsLoading] = useState(false);
    const [agentsError, setAgentsError] = useState("");

    const [assignTarget, setAssignTarget] = useState<DidNumber | null>(null);
    const [editTarget, setEditTarget] = useState<DidNumber | null>(null);
    const [menuRow, setMenuRow] = useState<DidNumber | null>(null);
    const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
    // const [unassigningId, setUnassigningId] = useState<string | null>(null);
    // const [deletingId, setDeletingId] = useState<string | null>(null);

    const pageRef = useRef(1);
    const requestRef = useRef(0);

    const [confirm, setConfirm] = useState<{ type: "unassign" | "delete"; row: DidNumber } | null>(null);
    const [confirming, setConfirming] = useState(false);
    const closeConfirm = useCallback(() => setConfirm(null), []);

    // silent = refresh after an action, without the skeleton or error screen
    const fetchPage = useCallback(async (silent = false) => {
        const request = ++requestRef.current;
        if (!silent) {
            setLoading(true);
            setError("");
        }
        try {
            const res = await getDidNumbers(pageRef.current, PAGE_SIZE);
            if (request !== requestRef.current) return;
            const pages = Math.max(1, res.pagination.totalPages);
            setTotal(res.pagination.total);
            setTotalPages(pages);
            // e.g. the last number on the last page was deleted
            if (pageRef.current > pages) {
                setPage(pages);
                return;
            }
            setRows(res.data);
            setError("");
        } catch (err) {
            if (request === requestRef.current && !silent) setError(getApiErrorMessage(err));
        } finally {
            if (request === requestRef.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        pageRef.current = page;
        fetchPage();
    }, [page, fetchPage]);

    const changePage = (next: number) => {
        setQuery("");
        setStatusFilter("all");
        setMenuRow(null);
        setPage(next);
    };

    const closeDrawer = useCallback(() => setDrawerOpen(false), []);
    const closeDetails = useCallback(() => setSelected(null), []);
    const closeAssign = useCallback(() => setAssignTarget(null), []);
    const closeEdit = useCallback(() => setEditTarget(null), []);
    const closeMenu = useCallback(() => setMenuRow(null), []);

    const loadAgents = useCallback(async () => {
        setAgentsLoading(true);
        setAgentsError("");
        try {
            setAgents(await getDidClients());
        } catch (err) {
            setAgentsError(getApiErrorMessage(err));
        } finally {
            setAgentsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAgents();
    }, [loadAgents]);

    const agentNames = useMemo(() => new Map(agents.map((a) => [a.id, agentLabel(a)])), [agents]);

    const nameOf = useCallback(
        (ref: DidRef | null | undefined): string | null => {
            if (!ref) return null;
            const id = typeof ref === "string" ? ref : ref._id;
            return agentNames.get(id) ?? labelOf(ref);
        },
        [agentNames]
    );

    const assigneeText = (ref: DidRef | null | undefined) => {
        const label = nameOf(ref);
        if (!label) return null;
        return typeof ref === "string" && !agentNames.has(ref) ? shortId(label) : label;
    };

    const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, row: DidNumber) => {
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        setMenuPos({
            top: Math.min(rect.bottom + 4, window.innerHeight - 220),
            left: Math.max(8, Math.min(rect.right - 192, window.innerWidth - 200)),
        });
        setMenuRow(row);
    };

    useEffect(() => {
        if (!menuRow) return;
        window.addEventListener("scroll", closeMenu, true);
        window.addEventListener("resize", closeMenu);
        return () => {
            window.removeEventListener("scroll", closeMenu, true);
            window.removeEventListener("resize", closeMenu);
        };
    }, [menuRow, closeMenu]);

    const handleAssigned = async (row: DidNumber, agent: StoreAgent) => {
        setAssignTarget(null);
        setNotice({ type: "success", text: `${row.number} assigned to ${agentLabel(agent)}.` });
        setRows((prev) => prev.map((r) => (r._id === row._id ? { ...r, assignedTo: agent.id } : r)));
        await fetchPage(true);
    };

    const handleConfirm = async () => {
        if (!confirm) return;
        const { type, row } = confirm;
        setConfirming(true);
        try {
            if (type === "delete") await deleteDidNumber(row._id);
            else await unassignDidNumber(row._id);
            setNotice({ type: "success", text: `${row.number} ${type === "delete" ? "deleted" : "unassigned"}.` });
            await fetchPage(true);
        } catch (err) {
            setNotice({ type: "error", text: `Couldn't ${type} ${row.number}. ${getApiErrorMessage(err)}` });
        } finally {
            setConfirming(false);
            setConfirm(null);
        }
    };

    const handleEdited = async (row: DidNumber, patch: UpdateDidPayload) => {
        setEditTarget(null);
        setNotice({ type: "success", text: `${row.number} updated.` });
        setRows((prev) => prev.map((r) => (r._id === row._id ? { ...r, ...patch } : r)));
        await fetchPage(true);
    };

    const handleCreated = (docs: DidNumber[]) => {
        setNotice({ type: "success", text: `${docs.length} ${docs.length === 1 ? "number" : "numbers"} added.` });
        setQuery("");
        setStatusFilter("all");
        if (pageRef.current === 1) fetchPage(true);
        else setPage(1);
    };

    const counts: Record<string, number> = { all: rows.length };
    rows.forEach((r) => {
        counts[r.status] = (counts[r.status] ?? 0) + 1;
    });
    const filters = Array.from(new Set(["all", ...rows.map((r) => r.status).filter(Boolean)]));

    const q = query.trim().toLowerCase();
    const visibleRows = rows.filter((r) => {
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (!q) return true;
        return [r.number, r._id, r.vezetiRef, nameOf(r.assignedTo)]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q));
    });

    const start = (page - 1) * PAGE_SIZE;

    const runMenu = (action: (row: DidNumber) => void) => () => {
        if (!menuRow) return;
        closeMenu();
        action(menuRow);
    };

    return (
        <div>
            <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-[#0f1535]">DID numbers</h1>
                    <p className="mt-1 text-slate-500">The numbers registered to your store and who they’re assigned to.</p>
                </div>
                <button type="button" onClick={() => setDrawerOpen(true)} className={primaryBtn}>
                    <Plus size={18} />
                    Add DID numbers
                </button>
            </header>

            {notice && (
                <div
                    role={notice.type === "error" ? "alert" : "status"}
                    className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${notice.type === "error"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                        }`}
                >
                    <span>{notice.text}</span>
                    <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="rounded-md p-1">
                        <X size={16} />
                    </button>
                </div>
            )}

            <section className="mb-20 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="relative w-full lg:max-w-md">
                        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search this page"
                            aria-label="Search DID numbers on this page"
                            className={`${inputClass} bg-slate-50`}
                        />
                    </div>
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Filter this page by status">
                        {filters.map((key) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={statusFilter === key}
                                onClick={() => setStatusFilter(key)}
                                className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${statusFilter === key ? "bg-[#0B1437] text-white" : "text-slate-600 hover:bg-slate-100"
                                    }`}
                            >
                                {capitalize(key)} <span className="ml-1 opacity-60">{counts[key] ?? 0}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-sm">
                        <thead>
                            <tr className="border-y border-slate-100 bg-slate-50/60 text-left font-semibold text-slate-500">
                                {COLUMNS.map((c) => (
                                    <th key={c} className={`whitespace-nowrap px-6 py-3.5 ${c === "Actions" ? "text-right" : ""}`}>
                                        {c}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={COLUMNS.length} className="px-6 py-12 text-center text-slate-500">
                                        Loading numbers…
                                    </td>
                                </tr>
                            ) : error ? (
                                <tr>
                                    <td colSpan={COLUMNS.length} className="px-6 py-12 text-center text-slate-500">
                                        <p className="mb-3">Couldn’t load DID numbers. {error}</p>
                                        <button type="button" onClick={() => fetchPage()} className={ghostBtn}>
                                            Try again
                                        </button>
                                    </td>
                                </tr>
                            ) : visibleRows.length === 0 ? (
                                <tr>
                                    <td colSpan={COLUMNS.length} className="px-6 py-12 text-center text-slate-500">
                                        {total === 0
                                            ? "No DID numbers yet. Add the first one to get started."
                                            : "No numbers on this page match your search or filter."}
                                    </td>
                                </tr>
                            ) : (
                                visibleRows.map((row) => (
                                    <tr key={row._id} className="hover:bg-slate-50/60">
                                        <td className="px-6 py-4 font-mono text-xs text-slate-500" title={row._id}>
                                            {shortId(row._id)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <button
                                                type="button"
                                                onClick={() => setSelected(row)}
                                                className="group flex items-center gap-3 text-left"
                                                aria-label={`View details for ${row.number}`}
                                            >
                                                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1437]/5 text-[#0B1437]">
                                                    <Phone size={18} />
                                                </span>
                                                <span className="font-semibold tabular-nums text-[#0f1535] group-hover:underline">
                                                    {row.number}
                                                </span>
                                            </button>
                                        </td>
                                        <td className="px-6 py-4">
                                            {assigneeText(row.assignedTo) ?? <span className="text-slate-400">Unassigned</span>}
                                        </td>
                                        <td className="px-6 py-4">
                                            <StatusPill status={row.status} />
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button
                                                type="button"
                                                onClick={(e) => openMenu(e, row)}
                                                // disabled={unassigningId === row._id || deletingId === row._id}
                                                aria-label={`Open actions for ${row.number}`}
                                                aria-haspopup="menu"
                                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
                                            >
                                                <MoreHorizontal size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {!error && total > 0 && (
                    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row">
                        <p className="text-sm text-slate-500">
                            {loading ? "Loading…" : `Showing ${start + 1} to ${start + rows.length} of ${total}`}
                        </p>
                        <nav className="flex items-center gap-2" aria-label="Pagination">
                            <button type="button" onClick={() => changePage(page - 1)} disabled={loading || page <= 1} className={pageBtn}>
                                Previous
                            </button>
                            <span className="px-2 text-sm text-slate-500">
                                Page {page} of {totalPages}
                            </span>
                            <button type="button" onClick={() => changePage(page + 1)} disabled={loading || page >= totalPages} className={pageBtn}>
                                Next
                            </button>
                        </nav>
                    </div>
                )}

                {confirm && (
                    <ConfirmModal
                        title={confirm.type === "delete" ? "Delete number?" : "Unassign agent?"}
                        message={
                            confirm.type === "delete"
                                ? `${confirm.row.number} will be deleted.${confirm.row.assignedTo ? ` It's currently assigned to ${nameOf(confirm.row.assignedTo)}.` : ""
                                } This can't be undone.`
                                : `${confirm.row.number} will be unassigned from ${nameOf(confirm.row.assignedTo) ?? "the current agent"}.`
                        }
                        confirmLabel={confirm.type === "delete" ? "Delete" : "Unassign"}
                        loading={confirming}
                        onConfirm={handleConfirm}
                        onClose={closeConfirm}
                    />
                )}
            </section>

            <AddDidDrawer open={drawerOpen} onClose={closeDrawer} onCreated={handleCreated} />
            <DidDetailsModal row={selected} onClose={closeDetails} nameOf={nameOf} />
            <EditDidModal row={editTarget} onClose={closeEdit} onSaved={handleEdited} />
            <AssignAgentModal
                row={assignTarget}
                agents={agents}
                agentsLoading={agentsLoading}
                agentsError={agentsError}
                onRetryAgents={loadAgents}
                onClose={closeAssign}
                onAssigned={handleAssigned}
            />

            {menuRow && (
                <>
                    <div className="fixed inset-0 z-[55]" onClick={closeMenu} />
                    <div
                        role="menu"
                        className="fixed z-[56] w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl"
                        style={{ top: menuPos.top, left: menuPos.left }}
                    >
                        <button role="menuitem" type="button" onClick={runMenu(setSelected)} className={`${menuItemBase} text-slate-700`}>
                            <Eye size={16} /> View details
                        </button>
                        <button role="menuitem" type="button" onClick={runMenu(setEditTarget)} className={`${menuItemBase} text-slate-700`}>
                            <Pencil size={16} /> Edit number
                        </button>
                        {menuRow.assignedTo ? (
                            <button role="menuitem" type="button" onClick={runMenu((row) => setConfirm({ type: "unassign", row }))} className={`${menuItemBase} text-red-600`}>
                                <UserMinus size={16} /> Unassign agent
                            </button>
                        ) : (
                            <button role="menuitem" type="button" onClick={runMenu(setAssignTarget)} className={`${menuItemBase} text-blue-600`}>
                                <UserPlus size={16} /> Assign agent
                            </button>
                        )}
                        <div className="my-1 border-t border-slate-100" />
                        <button role="menuitem" type="button" onClick={runMenu((row) => setConfirm({ type: "delete", row }))} className={`${menuItemBase} text-red-600`}>
                            <Trash2 size={16} /> Delete number
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}