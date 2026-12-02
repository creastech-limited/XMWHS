import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  importDidCdr,
  previewDidCdr,
  CdrAlreadyImportedError,
  getApiErrorMessage,
} from '../../services/api/userService';
import type { CdrImportResult, CdrImportPreview } from '../../types/store';
import ImportHistory from '../../components/store/ImportHistory';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' });

const btn =
  'inline-flex items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const btnPrimary = `${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;
const btnGhost = `${btn} border-gray-200 bg-white text-gray-700 hover:bg-gray-50`;

export default function CdrImportPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<CdrImportPreview | null>(null);
  const [result, setResult] = useState<CdrImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ importedAt: string } | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  const busy = loading || previewing;

  const reset = () => {
    setResult(null);
    setError(null);
    setDuplicate(null);
  };

  // clears only the selected file (keeps the summary visible)
  const resetFile = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    reset();
    setPreview(null);
    const f = e.target.files?.[0];
    if (!f) return setFile(null);

    if (!/\.(xlsx|csv)$/i.test(f.name)) {
      setFile(null);
      return setError('Only .xlsx or .csv files are accepted.');
    }
    if (f.size > MAX_FILE_SIZE) {
      setFile(null);
      return setError('File must be 10 MB or less.');
    }
    setFile(f);
  };

  // Step 2: dry run. Nothing is saved; opens the review modal.
  const startImport = async () => {
    if (!file) return;
    reset();
    setPreviewing(true);
    try {
      setPreview(await previewDidCdr(file));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setPreviewing(false);
    }
  };

  // Step 3: real import (from the modal's Confirm, or "Import again" after a duplicate warning)
  const upload = async (force = false) => {
    if (!file) return;
    reset();
    setLoading(true);
    try {
      setResult(await importDidCdr(file, force));
      setHistoryKey((k) => k + 1);
      resetFile();
    } catch (err) {
      if (err instanceof CdrAlreadyImportedError) {
        setDuplicate({ importedAt: err.importedAt }); // file stays selected
      } else {
        setError(getApiErrorMessage(err));
      }
    } finally {
      setLoading(false);
      setPreview(null); // close the modal whatever the outcome
    }
  };

  const closePreview = useCallback(() => setPreview(null), []);

  const clearFile = () => {
    resetFile();
    reset();
  };

  return (
    <div className="py-6 text-gray-800">
      <h1 className="text-2xl font-semibold">Import call records</h1>
      <p className="mb-5 mt-1 text-gray-500">
        Upload your CDR export. Only answered calls on your numbers are saved and billed.
      </p>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <label
          className={`relative flex flex-col items-center gap-1 rounded-lg border-2 border-dashed border-gray-200 px-4 py-8 text-center transition focus-within:border-blue-500 ${busy
            ? 'cursor-not-allowed opacity-60'
            : 'cursor-pointer hover:border-blue-500 hover:bg-blue-50/40'
            }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={onPick}
            disabled={busy}
            className="sr-only"
          />
          <span className="font-medium">{file ? 'Choose a different file' : 'Choose a file'}</span>
          <span className="text-sm text-gray-500">.xlsx or .csv, up to 10 MB</span>
        </label>

        {file && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
            <span className="truncate">
              {file.name}
              <span className="ml-2 text-gray-500">{formatSize(file.size)}</span>
            </span>
            {!busy && (
              <button className={btnGhost} onClick={clearFile}>
                Remove
              </button>
            )}
          </div>
        )}

        <div className="mt-4">
          <button className={btnPrimary} disabled={!file || busy} onClick={startImport}>
            {loading ? 'Importing…' : previewing ? 'Checking file…' : 'Preview'}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {duplicate && (
          <div
            role="alertdialog"
            className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800"
          >
            <p className="mb-3">
              This file was already imported on {new Date(duplicate.importedAt).toLocaleString()}.
              Calls already saved are never billed twice. Import it again?
            </p>
            <div className="flex gap-2">
              <button className={btnPrimary} disabled={loading} onClick={() => upload(true)}>
                Import again
              </button>
              <button className={btnGhost} onClick={() => setDuplicate(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {preview && (
        <PreviewModal
          data={preview}
          loading={loading}
          onConfirm={() => upload(false)}
          onCancel={closePreview}
        />
      )}

      {result && <ImportSummary data={result} onClose={() => setResult(null)} />}
      <ImportHistory refreshKey={historyKey} />
    </div>
  );
}

function PreviewModal({
  data,
  loading,
  onConfirm,
  onCancel,
}: {
  data: CdrImportPreview;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const noCalls = data.totals.calls === 0;
  const totalVat = data.agents.reduce((sum, a) => sum + a.invoice.vatAmount, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [loading, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={() => !loading && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 id="preview-title" className="text-lg font-semibold">
            Review before importing
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {data.fileName} · {data.totalRows} rows · nothing has been saved yet
          </p>
        </div>

        <div className="overflow-auto px-5 py-4">
          {noCalls ? (
            <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
              No billable calls were found in this file.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Agent</th>
                    <th className="px-4 py-2 text-right font-semibold">Calls</th>
                    <th className="px-4 py-2 text-right font-semibold">Subtotal</th>
                    <th className="px-4 py-2 text-right font-semibold">VAT rate</th>
                    <th className="px-4 py-2 text-right font-semibold">VAT amount</th>
                    <th className="px-4 py-2 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.agents.map((a) => (
                    <tr key={a.agentId} className="border-t border-gray-100">
                      <td className="px-4 py-2">
                        {a.name}
                        {a.companyName && (
                          <span className="ml-2 text-gray-500">{a.companyName}</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">{a.invoice.calls}</td>
                      <td className="px-4 py-2 text-right">{naira.format(a.invoice.subtotal)}</td>
                      <td className="px-4 py-2 text-right">{a.invoice.vatRate}%</td>
                      <td className="px-4 py-2 text-right">{naira.format(a.invoice.vatAmount)}</td>
                      <td className="px-4 py-2 text-right">{naira.format(a.invoice.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-gray-200 bg-gray-50 font-semibold">
                  <tr>
                    <td className="px-4 py-2">Total</td>
                    <td className="px-4 py-2 text-right">{data.totals.calls}</td>
                    <td className="px-4 py-2 text-right">{naira.format(data.totals.amount)}</td>
                    <td className="px-4 py-2 text-right">—</td>
                    <td className="px-4 py-2 text-right">{naira.format(totalVat)}</td>
                    <td className="px-4 py-2 text-right">{naira.format(data.totals.invoiceTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <p className="mt-3 text-xs text-gray-500">
            Skipped: {data.skipped.skippedNoAnswer} unanswered, {data.skipped.unmatched} to
            unmatched numbers
            {data.skipped.unpriced > 0 && `, ${data.skipped.unpriced} unpriced`}
            {data.skipped.unassigned > 0 && `, ${data.skipped.unassigned} unassigned`}.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-5 py-3">
          <button className={btnGhost} onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button className={btnPrimary} onClick={onConfirm} disabled={loading || noCalls}>
            {loading ? 'Importing…' : 'Confirm import'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ImportSummary({ data, onClose }: { data: CdrImportResult; onClose: () => void }) {
  const nothingNew = data.inserted === 0;

  const stats: { label: string; value: number; bad?: boolean }[] = [
    { label: 'Saved', value: data.inserted },
    { label: 'Already existed', value: data.duplicates },
    { label: 'Skipped (unanswered)', value: data.skippedNoAnswer },
    { label: 'Unmatched numbers', value: data.unmatched },
    { label: 'Unassigned', value: data.unassigned },
    { label: 'Unpriced', value: data.unpriced },
    { label: 'Failed', value: data.failed, bad: data.failed > 0 },
  ];

  return (
    <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm mb-20">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {nothingNew
              ? 'No new calls saved'
              : `${data.inserted} call${data.inserted === 1 ? '' : 's'} saved`}
          </h2>
          <p className="mb-4 text-sm text-gray-500">
            {data.fileName} · {data.totalRows} rows ·{' '}
            {new Date(data.periodStart).toLocaleDateString()} to{' '}
            {new Date(data.periodEnd).toLocaleDateString()}
          </p>
        </div>
        <button className={btnGhost} onClick={onClose}>
          Close
        </button>
      </div>

      {nothingNew && (
        <div className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Every answered call in this file was already in your records.
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-gray-200 px-3.5 py-3">
            <dt className="text-xs text-gray-500">{s.label}</dt>
            <dd className={`mt-0.5 text-2xl font-semibold ${s.bad ? 'text-red-600' : ''}`}>
              {s.value}
            </dd>
          </div>
        ))}
      </dl>

      {data.rowErrors.length > 0 && (
        <details className="mt-4 rounded-lg border border-gray-200">
          <summary className="cursor-pointer px-4 py-3 font-medium">
            {data.rowErrors.length} row errors
          </summary>
          <pre className="overflow-auto border-t border-gray-200 p-4 text-xs">
            {JSON.stringify(data.rowErrors, null, 2)}
          </pre>
        </details>
      )}

      {data.unmatchedNumbers.length > 0 && (
        <details className="mt-4 rounded-lg border border-gray-200">
          <summary className="cursor-pointer px-4 py-3 font-medium">
            Unmatched numbers ({data.unmatchedNumbers.length})
          </summary>
          <div className="max-h-80 overflow-auto border-t border-gray-200">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold">Number</th>
                  <th className="px-4 py-2 text-right font-semibold">Calls</th>
                </tr>
              </thead>
              <tbody>
                {data.unmatchedNumbers.map((n) => (
                  <tr key={n._id} className="border-t border-gray-100">
                    <td className="px-4 py-2">{n.number}</td>
                    <td className="px-4 py-2 text-right">{n.calls}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}