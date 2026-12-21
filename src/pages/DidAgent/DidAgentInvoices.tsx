import { useCallback, useEffect, useState } from "react";
import { MoreHorizontal, X } from "lucide-react";
import {
  getMyDidInvoices,
  getMyDidInvoiceById,
  startDidInvoicePayment,
  verifyDidInvoicePayment,
  getMyDidDashboard,
} from "../../services/api/userService";
import { usePayInvoice } from "../../hooks/usePayInvoice";
import type { DidMeInvoice, DidMeInvoiceDetail } from "../../types/agent";
import { formatDate, formatMoney, formatRate } from "../../utils/format";
import { presetRange } from "../../utils/dateRange";

const COLUMNS = [
  "Invoice #",
  "Period",
  "Calls",
  "Amount",
  "Status",
  "Invoice date",
  "View Invoice",
  "Actions",
];

const ghostBtn =
  "rounded-lg px-4 py-2 text-sm font-semibold text-[#0f1535] transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:opacity-50";

const payBtn =
  "whitespace-nowrap rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100";

const verifyBtn =
  "whitespace-nowrap rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#0f1535] transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:opacity-60";

const statusClasses: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  paid: "bg-emerald-50 text-emerald-700",
};

type FeedbackMsg = { type: "success" | "error"; text: string };

const StatusPill = ({ status }: { status: string }) => (
  <span
    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClasses[status] ?? "bg-slate-100 text-slate-600"
      }`}
  >
    {status}
  </span>
);

const Field = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div>
    <div className="text-xs text-slate-500">{label}</div>
    <div className="font-semibold text-[#0f1535]">{value}</div>
  </div>
);

/* ---------- Invoice modal ---------- */

const InvoiceModal = ({
  invoiceId,
  onClose,
  onPay,
  onVerify,
}: {
  invoiceId: string;
  onClose: () => void;
  onPay: (invoice: DidMeInvoiceDetail) => void;
  onVerify: (invoice: DidMeInvoiceDetail) => void;
}) => {
  const [invoice, setInvoice] = useState<DidMeInvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);

        const today = presetRange("today");

        const [res, dash] = await Promise.all([
          getMyDidInvoiceById(invoiceId),
          // If this fails, the invoice still loads and the rate shows "—".
          getMyDidDashboard({ from: today.from, to: today.to }).catch(() => null),
        ]);

        if (!cancelled) {
          setInvoice(res);
          setRate(dash?.rate?.ratePerMinute ?? null);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.response?.data?.message || "Failed to load invoice");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#0f1535]">Invoice details</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
          >
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <span key={i} className="block h-3 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {invoice && (
          <>
            <div className="mb-6 flex items-center gap-3">
              <h2 className="text-xl font-bold text-[#0f1535]">{invoice.invoiceNumber}</h2>
              <StatusPill status={invoice.status} />
            </div>

            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="Period"
                value={`${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}`}
              />
              <Field label="Invoice date" value={formatDate(invoice.invoiceDate)} />
              <Field label="Paid at" value={formatDate(invoice.paidAt)} />
              <Field label="Total calls" value={invoice.callCount} />
              {/* <Field label="Billed duration" value={formatDuration(invoice.billedSeconds)} /> */}
              <Field label="Total amount" value={formatMoney(invoice.totalAmount)} />
            </div>

            <h4 className="mb-2 text-sm font-semibold text-[#0f1535]">Breakdown by DID</h4>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] table-fixed border-collapse text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60 text-left text-sm font-semibold text-slate-500">
                    <th className="w-1/4 whitespace-nowrap px-4 py-3">Number</th>
                    <th className="w-1/4 whitespace-nowrap px-4 py-3">Calls</th>
                    {/* <th className="whitespace-nowrap px-4 py-3">Billed min</th> */}
                    <th className="w-1/4 whitespace-nowrap px-4 py-3">Rate/min</th>
                    <th className="w-1/4 whitespace-nowrap px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.byDid.map((d) => (
                    <tr key={d.didNumberId} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-semibold tabular-nums text-[#0f1535]">{d.number}</td>
                      <td className="px-4 py-3 text-[#0f1535]">{d.calls}</td>
                      {/* <td className="px-4 py-3 text-[#0f1535]">{d.billedMinutes}</td> */}
                      <td className="px-4 py-3 text-[#0f1535]">{rate == null ? "—" : formatRate(rate)}</td>
                      <td className="px-4 py-3 text-right text-[#0f1535]">{formatMoney(d.clientCharge)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {invoice.subtotal != null && (
                    <tr className="border-t border-slate-100">
                      <td colSpan={3} className="px-4 py-3 font-medium text-slate-500">
                        Subtotal
                      </td>
                      <td className="px-4 py-3 text-right text-[#0f1535]">
                        {formatMoney(invoice.subtotal)}
                      </td>
                    </tr>
                  )}
                  {invoice.vatAmount != null && (
                    <tr>
                      <td colSpan={3} className="px-4 py-3 font-medium text-slate-500">
                        VAT ({invoice.vatRate}%)
                      </td>
                      <td className="px-4 py-3 text-right text-[#0f1535]">
                        {formatMoney(invoice.vatAmount)}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-100">
                    <td colSpan={3} className="px-4 py-3 font-bold text-[#0f1535]">
                      Total
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0f1535]">
                      {formatMoney(invoice.totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {invoice.status === "pending" && (
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" className={verifyBtn} onClick={() => onVerify(invoice)}>
                  Reverify payment
                </button>
                <button type="button" className={payBtn} onClick={() => onPay(invoice)}>
                  Make Payment
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

/* ---------- Verify payment modal ---------- */

const VerifyModal = ({
  invoiceNumber,
  verifying,
  error,
  onClose,
  onSubmit,
}: {
  invoiceNumber: string;
  verifying: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (reference: string) => void;
}) => {
  const [reference, setReference] = useState("");

  useEffect(() => {
    // Capture phase + stopPropagation so Escape closes only this modal,
    // not the invoice modal underneath it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (!verifying) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, verifying]);

  const trimmed = reference.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmed && !verifying) onSubmit(trimmed);
  };

  return (
    <div
      onClick={() => !verifying && onClose()}
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 p-4"
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#0f1535]">Reverify payment</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={verifying}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mb-4 text-sm text-slate-500">
          Enter the transaction reference from your payment receipt to check the payment for{" "}
          <span className="font-semibold text-[#0f1535]">{invoiceNumber}</span>.
        </p>

        <label htmlFor="payment-reference" className="mb-1.5 block text-sm font-semibold text-[#0f1535]">
          Transaction reference
        </label>
        <input
          id="payment-reference"
          type="text"
          autoFocus
          autoComplete="off"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          disabled={verifying}
          className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-[#0f1535] placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:bg-slate-50"
        />

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={verifying} className={ghostBtn}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!trimmed || verifying}
            className={`${payBtn} disabled:opacity-60`}
          >
            {verifying ? "Verifying…" : "Verify payment"}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ---------- Page ---------- */

const DidAgentInvoices = () => {
  const [invoices, setInvoices] = useState<DidMeInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [menu, setMenu] = useState<{ id: string; top: number; right: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [verifyTarget, setVerifyTarget] = useState<DidMeInvoice | DidMeInvoiceDetail | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<FeedbackMsg | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setInvoices(await getMyDidInvoices());
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (menu?.id === id) return setMenu(null);
    const rect = e.currentTarget.getBoundingClientRect();
    setMenu({ id, top: rect.bottom + 4, right: window.innerWidth - rect.right });
  };

  const { pay, payingId, payError } = usePayInvoice(
    startDidInvoicePayment,
    "/did/invoices/callback"
  );
  const handleMakePayment = (invoice: DidMeInvoice | DidMeInvoiceDetail) => pay(invoice._id);

  const handleVerify = (invoice: DidMeInvoice | DidMeInvoiceDetail) => {
    setVerifyError(null);
    setVerifyMsg(null);
    setVerifyTarget(invoice);
  };

  const closeVerify = useCallback(() => {
    setVerifyTarget(null);
    setVerifyError(null);
  }, []);

  const submitVerify = async (reference: string) => {
    if (!verifyTarget) return;
    try {
      setVerifying(true);
      setVerifyError(null);
      await verifyDidInvoicePayment(verifyTarget._id, reference);
      setVerifyMsg({
        type: "success",
        text: `Payment for ${verifyTarget.invoiceNumber} has been verified.`,
      });
      setVerifyTarget(null);
      setSelectedId(null); // close the invoice modal if it was open
      await load(); // refresh statuses
    } catch (err: any) {
      // Keep the modal open so the reference can be corrected.
      setVerifyError(err?.response?.data?.message || "Verification failed. Check the reference and try again.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="p-2">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-[#0B1437]">Invoices</h2>
        <p className="mt-1 text-sm text-slate-500">Your invoices and payment status.</p>
      </div>

      {payError && <p className="mb-4 text-sm text-red-600">{payError}</p>}
      {verifyMsg && (
        <p
          role="status"
          className={`mb-4 text-sm ${verifyMsg.type === "success" ? "text-emerald-600" : "text-red-600"
            }`}
        >
          {verifyMsg.text}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/60 text-left text-sm font-semibold text-slate-500">
                {COLUMNS.map((c) => (
                  <th
                    key={c}
                    className={`whitespace-nowrap px-6 py-3.5 ${c === "Actions" ? "text-right" : ""}`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading &&
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    {COLUMNS.map((c) => (
                      <td key={c} className="px-6 py-5">
                        <span className="block h-3 animate-pulse rounded bg-slate-100" />
                      </td>
                    ))}
                  </tr>
                ))}

              {!loading && error && (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-6 py-12 text-center text-slate-500">
                    <p className="mb-3">Couldn’t load invoices. {error}</p>
                    <button type="button" onClick={load} className={`${ghostBtn} border border-slate-200`}>
                      Try again
                    </button>
                  </td>
                </tr>
              )}

              {!loading && !error && invoices.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-6 py-12 text-center text-slate-500">
                    No invoices yet.
                  </td>
                </tr>
              )}

              {!loading &&
                !error &&
                invoices.map((inv) => (
                  <tr key={inv._id} className="transition-colors hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-[#0f1535]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-[#0f1535]">
                      {formatDate(inv.periodStart)} – {formatDate(inv.periodEnd)}
                    </td>
                    <td className="px-6 py-4 text-[#0f1535]">{inv.callCount}</td>
                    {/* <td className="whitespace-nowrap px-6 py-4 text-[#0f1535]">
                      {formatDuration(inv.billedSeconds)}
                    </td> */}
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-[#0f1535]">
                      {formatMoney(inv.totalAmount)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusPill status={inv.status} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-[#0f1535]">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="px-6 py-4">
                      <button
                        type="button"
                        onClick={(e) => openMenu(e, inv._id)}
                        aria-label={`Open actions for ${inv.invoiceNumber}`}
                        aria-haspopup="menu"
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {inv.status === "pending" && (
                        <div className="flex justify-end gap-2">
                          {/* <button
                            type="button"
                            className={verifyBtn}
                            onClick={() => handleVerify(inv)}
                          >
                            Reverify
                          </button> */}
                          <button
                            type="button"
                            className={`${payBtn} disabled:opacity-60`}
                            disabled={payingId === inv._id}
                            onClick={() => handleMakePayment(inv)}
                          >
                            {payingId === inv._id ? "Redirecting…" : "Make Payment"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {menu && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{ top: menu.top, right: menu.right }}
          className="fixed z-[900] min-w-[160px] overflow-hidden rounded-xl border border-slate-100 bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setSelectedId(menu.id);
              setMenu(null);
            }}
            className="block w-full px-4 py-2.5 text-left text-sm text-[#0f1535] transition-colors hover:bg-slate-50"
          >
            View invoice
          </button>
        </div>
      )}

      {selectedId && (
        <InvoiceModal
          invoiceId={selectedId}
          onClose={() => setSelectedId(null)}
          onPay={handleMakePayment}
          onVerify={handleVerify}
        />
      )}

      {verifyTarget && (
        <VerifyModal
          invoiceNumber={verifyTarget.invoiceNumber}
          verifying={verifying}
          error={verifyError}
          onClose={closeVerify}
          onSubmit={submitVerify}
        />
      )}
    </div>
  );
};

export default DidAgentInvoices;