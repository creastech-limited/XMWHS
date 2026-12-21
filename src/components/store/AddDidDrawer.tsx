import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import { ChevronDown, Hash, Phone, Plus, Trash2, X } from "lucide-react";
import { createDidNumbers, getApiErrorMessage } from "../../services";
import type { DidNumber, SkippedDidNumber } from "../../types/agent";
import { formatDate } from "../../utils/storeDidNumber";
import { ghostBtn, inputClass, plainInputClass, primaryBtn } from "../../utils/styles";
import { Field, IconWrap } from "./FormFields";

interface AddDidDrawerProps {
    open: boolean;
    onClose: () => void;
    onCreated: (docs: DidNumber[]) => void;
}

const MAX_ROWS = 50;

interface NumberRow {
    key: string;
    number: string;
    vezetiRef: string;
    didCreationDate: string;
    didExpiryDate: string;
    notes: string;
}

let rowSeq = 0;
const newRow = (seed: Partial<NumberRow> = {}): NumberRow => ({
    key: `row-${++rowSeq}`,
    number: "",
    vezetiRef: "",
    didCreationDate: "",
    didExpiryDate: "",
    notes: "",
    ...seed,
});

const cleanNumber = (n: string) => n.replace(/[\s-]/g, "");

export default function AddDidDrawer({ open, onClose, onCreated }: AddDidDrawerProps) {
    const [initialRow] = useState(() => newRow());
    const [rows, setRows] = useState<NumberRow[]>([initialRow]);
    const [openKey, setOpenKey] = useState(initialRow.key);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [outcome, setOutcome] = useState<{ added: number; skipped: SkippedDidNumber[] } | null>(null);
    const firstInput = useRef<HTMLInputElement>(null);

    const filledCount = rows.filter((r) => cleanNumber(r.number)).length;

    const updateRow = (key: string, patch: Partial<NumberRow>) =>
        setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

    const removeRow = (key: string) => {
        if (rows.length <= 1) return;
        const next = rows.filter((r) => r.key !== key);
        setRows(next);
        if (openKey === key) setOpenKey(next[next.length - 1].key);
    };

    // New number: expand it, collapse the rest, and carry the dates over from the previous one.
    const addRow = () => {
        if (rows.length >= MAX_ROWS) return;
        const last = rows[rows.length - 1];
        const row = newRow({ didCreationDate: last.didCreationDate, didExpiryDate: last.didExpiryDate });
        setRows((prev) => [...prev, row]);
        setOpenKey(row.key);
    };

    // Pasting a list (one per line, or comma-separated) creates one card per number.
    const handlePaste = (key: string) => (e: ClipboardEvent<HTMLInputElement>) => {
        const tokens = e.clipboardData
            .getData("text")
            .split(/[\r\n,;]+/)
            .map((t) => t.trim())
            .filter(Boolean);
        if (tokens.length < 2) return;
        e.preventDefault();
        setRows((prev) => {
            const i = prev.findIndex((r) => r.key === key);
            if (i === -1) return prev;
            const base = prev[i];
            const next = [...prev];
            next[i] = { ...base, number: tokens[0] };
            next.splice(
                i + 1,
                0,
                ...tokens.slice(1).map((t) =>
                    newRow({ number: t, didCreationDate: base.didCreationDate, didExpiryDate: base.didExpiryDate })
                )
            );
            return next.slice(0, MAX_ROWS);
        });
    };

    // Clear messages when the drawer closes.
    useEffect(() => {
        if (!open) {
            setError("");
            setOutcome(null);
        }
    }, [open]);

    // Focus the first field and close on Escape.
    useEffect(() => {
        if (!open) return;
        const t = setTimeout(() => firstInput.current?.focus(), 300);
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
        window.addEventListener("keydown", onKey);
        return () => {
            clearTimeout(t);
            window.removeEventListener("keydown", onKey);
        };
    }, [open, submitting, onClose]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError("");
        setOutcome(null);

        // Show the problem and open the card it belongs to (collapsed cards can't show it themselves).
        const fail = (key: string, message: string) => {
            setOpenKey(key);
            setError(message);
        };

        const cleaned = rows.map((r) => ({ ...r, number: cleanNumber(r.number) })).filter((r) => r.number);
        if (cleaned.length === 0) return setError("Enter at least one number.");

        for (const r of cleaned) {
            if (!/^\d{6,15}$/.test(r.number)) return fail(r.key, `${r.number} doesn't look like a valid number.`);
            if (!r.didCreationDate || !r.didExpiryDate)
                return fail(r.key, `Set the creation and expiry dates for ${r.number}.`);
            if (r.didExpiryDate < r.didCreationDate)
                return fail(r.key, `The expiry date for ${r.number} can't be before its creation date.`);
        }

        const seen = new Set<string>();
        const dupes = new Set<string>();
        cleaned.forEach((r) => (seen.has(r.number) ? dupes.add(r.number) : seen.add(r.number)));
        if (dupes.size) return setError(`These numbers are listed more than once: ${[...dupes].join(", ")}`);

        setSubmitting(true);
        try {
            const result = await createDidNumbers(
                cleaned.map((r) => ({
                    number: r.number,
                    didCreationDate: r.didCreationDate,
                    didExpiryDate: r.didExpiryDate,
                    ...(r.vezetiRef.trim() ? { vezetiRef: r.vezetiRef.trim() } : {}),
                    ...(r.notes.trim() ? { notes: r.notes.trim() } : {}),
                }))
            );

            if (result.created.length) onCreated(result.created);

            if (result.skipped.length === 0) {
                const fresh = newRow();
                setRows([fresh]);
                setOpenKey(fresh.key);
                onClose();
            } else {
                // Keep only the numbers that weren't added (with all their details) so they can be fixed and retried.
                const skippedSet = new Set(result.skipped.map((s) => s.number));
                const remaining = cleaned.filter((r) => skippedSet.has(r.number));
                setRows(remaining);
                setOpenKey(remaining[0].key);
                setOutcome({ added: result.created.length, skipped: result.skipped });
            }
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <div
                onClick={() => !submitting && onClose()}
                aria-hidden="true"
                className={`fixed inset-0 z-[60] bg-black/30 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none ${open ? "opacity-100" : "pointer-events-none opacity-0"
                    }`}
            />
            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="did-drawer-title"
                aria-hidden={!open}
                className={`fixed inset-y-0 right-0 z-[70] flex w-full max-w-md flex-col bg-white shadow-2xl transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none ${open ? "visible translate-x-0" : "invisible translate-x-full"
                    }`}
            >
                <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2 id="did-drawer-title" className="text-lg font-bold text-[#0f1535]">
                            Add DID numbers
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">Each number has its own dates and notes.</p>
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

                <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
                    <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
                        {rows.map((row, i) => {
                            const isOpen = row.key === openKey;
                            const panelId = `did-row-${row.key}`;
                            return (
                                <div key={row.key} className="rounded-xl border border-slate-200">
                                    <div className="flex items-center gap-2 px-3 py-2.5">
                                        <button
                                            type="button"
                                            onClick={() => setOpenKey(isOpen ? "" : row.key)}
                                            aria-expanded={isOpen}
                                            aria-controls={panelId}
                                            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
                                        >
                                            <ChevronDown
                                                size={16}
                                                className={`flex-shrink-0 text-slate-400 transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                                            />
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-semibold tabular-nums text-[#0f1535]">
                                                    {cleanNumber(row.number) || `Number ${i + 1}`}
                                                </span>
                                                {!isOpen && row.didExpiryDate && (
                                                    <span className="block text-xs text-slate-500">Expires {formatDate(row.didExpiryDate)}</span>
                                                )}
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => removeRow(row.key)}
                                            disabled={rows.length === 1}
                                            aria-label={`Remove number ${i + 1}`}
                                            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-slate-100 hover:text-red-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:pointer-events-none disabled:opacity-30"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>

                                    {isOpen && (
                                        <div id={panelId} className="space-y-4 border-t border-slate-100 px-4 py-4">
                                            <div className="grid grid-cols-[1fr_8.5rem] gap-3">
                                                <Field id={`${panelId}-number`} label="Number">
                                                    <IconWrap icon={<Phone size={16} />}>
                                                        <input
                                                            id={`${panelId}-number`}
                                                            ref={i === 0 ? firstInput : undefined}
                                                            autoFocus={i > 0}
                                                            value={row.number}
                                                            onChange={(e) => updateRow(row.key, { number: e.target.value })}
                                                            onPaste={handlePaste(row.key)}
                                                            placeholder="2018880180"
                                                            inputMode="tel"
                                                            maxLength={10}
                                                            autoComplete="off"
                                                            required
                                                            className={inputClass}
                                                        />
                                                    </IconWrap>
                                                </Field>
                                                <Field id={`${panelId}-ref`} label="Provider">
                                                    <IconWrap icon={<Hash size={16} />}>
                                                        <input
                                                            id={`${panelId}-ref`}
                                                            value={row.vezetiRef}
                                                            onChange={(e) => updateRow(row.key, { vezetiRef: e.target.value })}
                                                            placeholder="VZ-0180"
                                                            className={inputClass}
                                                            required
                                                        />
                                                    </IconWrap>
                                                </Field>
                                            </div>

                                            <div className="grid grid-cols-2 gap-3">
                                                <Field id={`${panelId}-created`} label="Creation date">
                                                    <input
                                                        id={`${panelId}-created`}
                                                        type="date"
                                                        value={row.didCreationDate}
                                                        onChange={(e) => updateRow(row.key, { didCreationDate: e.target.value })}
                                                        className={plainInputClass}
                                                        required
                                                    />
                                                </Field>
                                                <Field id={`${panelId}-expiry`} label="Expiry date">
                                                    <input
                                                        id={`${panelId}-expiry`}
                                                        type="date"
                                                        value={row.didExpiryDate}
                                                        min={row.didCreationDate || undefined}
                                                        onChange={(e) => updateRow(row.key, { didExpiryDate: e.target.value })}
                                                        className={plainInputClass}
                                                        required
                                                    />
                                                </Field>
                                            </div>

                                            <Field id={`${panelId}-notes`} label="Notes (optional)">
                                                <textarea
                                                    id={`${panelId}-notes`}
                                                    value={row.notes}
                                                    onChange={(e) => updateRow(row.key, { notes: e.target.value })}
                                                    rows={2}
                                                    placeholder="e.g. Creastech main line"
                                                    className={`${plainInputClass} resize-none`}
                                                />
                                            </Field>
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        <div className="flex items-center justify-between gap-3 pt-1">
                            <button
                                type="button"
                                onClick={addRow}
                                disabled={rows.length >= MAX_ROWS}
                                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:opacity-50"
                            >
                                <Plus size={16} />
                                Add another number
                            </button>
                        </div>
                        <p className="text-xs text-slate-500">
                            Tip: paste a list (one per line, or comma-separated) into a number field to create a card for each. Each number must be unique.
                        </p>

                        {outcome && (
                            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                                <p className="font-semibold">
                                    {outcome.added} added, {outcome.skipped.length} not added.
                                </p>
                                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                                    {outcome.skipped.map((s) => (
                                        <li key={s.number}>
                                            <span className="font-mono">{s.number}</span>: {s.reason}
                                        </li>
                                    ))}
                                </ul>
                                <p className="mt-1.5 text-xs">Only the numbers that weren't added are left in the form.</p>
                            </div>
                        )}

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
                            {submitting ? "Adding…" : filledCount > 1 ? `Add ${filledCount} numbers` : "Add number"}
                        </button>
                    </footer>
                </form>
            </aside>
        </>
    );
}
