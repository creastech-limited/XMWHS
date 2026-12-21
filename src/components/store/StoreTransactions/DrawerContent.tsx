import { AlertTriangle, Check, Clock, Download, X } from 'lucide-react';
import type { Transaction } from '../../../types/transaction';
import { formatDateTime, naira, nairaExact } from '../../../utils/storeTransactions';
import StatusPill from './StatusPill';
import AgentAvatar from './AgentAvatar';
import CopyButton from './CopyButton';
import { DetailRow, DrawerSection } from './DrawerParts';

interface DrawerContentProps {
    tx: Transaction;
    onClose: () => void;
    onDownload: () => void;
    onDispute: () => void;
}

export default function DrawerContent({ tx, onClose, onDownload, onDispute }: DrawerContentProps) {
    const debit = tx.category === 'debit';
    const net = debit ? tx.amount + tx.charges : tx.amount - tx.charges;

    const second =
        tx.status === 'Completed'
            ? {
                  title: 'Settled to wallet',
                  meta: `${formatDateTime(tx.updatedAt || tx.createdAt)}${
                      tx.balanceAfter !== undefined ? ` · New balance ${naira(tx.balanceAfter)}` : ''
                  }`,
                  state: 'done' as const,
              }
            : tx.status === 'Pending'
              ? { title: 'Awaiting confirmation', meta: 'This will update once the payment clears', state: 'pending' as const }
              : {
                    title: 'Payment failed',
                    meta: tx.errorCode ? `Error code: ${tx.errorCode}` : 'This payment did not go through',
                    state: 'failed' as const,
                };

    const steps = [
        {
            title: debit ? 'Payment sent' : 'Payment received',
            meta: `${formatDateTime(tx.createdAt)} · From ${tx.customer}`,
            state: 'done' as const,
        },
        second,
    ];

    return (
        <>
            {/* Header */}
            <div className="px-5 pt-5 pb-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Transaction</p>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-2xl font-bold text-[#0b1230]">{nairaExact(tx.amount)}</span>
                        <StatusPill status={tx.status} />
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="h-8 w-8 shrink-0 flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto">
                <DrawerSection title="Payment">
                    <DetailRow label="Transaction ID">
                        <span className="font-mono text-xs truncate max-w-[210px]">{tx.id}</span>
                        <CopyButton value={tx.id} />
                    </DetailRow>
                    {tx.reference && (
                        <DetailRow label="Reference">
                            <span className="font-mono text-xs truncate max-w-[210px]">{tx.reference}</span>
                            <CopyButton value={tx.reference} />
                        </DetailRow>
                    )}
                    <DetailRow label="Amount charged">{nairaExact(tx.amount)}</DetailRow>
                    <DetailRow label="Charges">{tx.charges ? `−${nairaExact(tx.charges)}` : nairaExact(0)}</DetailRow>
                    <DetailRow label={debit ? 'Total debited' : 'Net to wallet'}>
                        <span className={`font-bold ${debit ? 'text-red-600' : 'text-green-600'}`}>
                            {debit ? '−' : ''}
                            {nairaExact(net)}
                        </span>
                    </DetailRow>
                    <DetailRow label="Method">{tx.method}</DetailRow>
                    {tx.description && <DetailRow label="Note">{tx.description}</DetailRow>}
                </DrawerSection>

                <DrawerSection title="Parties">
                    <DetailRow label="Agent">
                        <AgentAvatar name={tx.agent} />
                        <span className="ml-2">{tx.agent}</span>
                    </DetailRow>
                    {tx.agentEmail && (
                        <DetailRow label="Email">
                            <span className="truncate max-w-[240px]">{tx.agentEmail}</span>
                        </DetailRow>
                    )}
                    {tx.agentPhone && <DetailRow label="Phone">{tx.agentPhone}</DetailRow>}
                    <DetailRow label="Customer">{tx.customer}</DetailRow>
                    {tx.customerEmail && tx.customerEmail !== tx.customer && (
                        <DetailRow label="Customer email">
                            <span className="truncate max-w-[220px]">{tx.customerEmail}</span>
                        </DetailRow>
                    )}
                    {tx.customerPhone && <DetailRow label="Customer phone">{tx.customerPhone}</DetailRow>}
                </DrawerSection>

                <DrawerSection title="Timeline">
                    <ol className="space-y-0">
                        {steps.map((step, i) => (
                            <li key={step.title} className="relative flex gap-3 pb-5 last:pb-0">
                                {i < steps.length - 1 && <span className="absolute left-[11px] top-6 bottom-0 w-px bg-slate-200" />}
                                <span
                                    className={`relative z-10 h-6 w-6 shrink-0 rounded-full flex items-center justify-center text-white ${
                                        step.state === 'done' ? 'bg-green-500' : step.state === 'pending' ? 'bg-amber-500' : 'bg-red-500'
                                    }`}
                                >
                                    {step.state === 'done' ? (
                                        <Check className="w-3.5 h-3.5" />
                                    ) : step.state === 'pending' ? (
                                        <Clock className="w-3.5 h-3.5" />
                                    ) : (
                                        <X className="w-3.5 h-3.5" />
                                    )}
                                </span>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                                    <p className="text-xs text-slate-500 mt-0.5">{step.meta}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </DrawerSection>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200 grid grid-cols-2 gap-3">
                <button
                    type="button"
                    onClick={onDispute}
                    className="inline-flex items-center justify-center gap-2 h-10 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                    <AlertTriangle className="w-4 h-4" />
                    Raise dispute
                </button>
                <button
                    type="button"
                    onClick={onDownload}
                    className="inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-[#0b1230] text-sm font-semibold text-white hover:bg-[#1a2352]"
                >
                    <Download className="w-4 h-4" />
                    Download receipt
                </button>
            </div>
        </>
    );
}