import { useEffect } from 'react';
import type { Transaction } from '../../../types/transaction';
import DrawerContent from './DrawerContent';

interface TransactionDrawerProps {
    tx: Transaction | null;
    open: boolean;
    onClose: () => void;
    onDownload: (tx: Transaction) => void;
    onDispute: (tx: Transaction) => void;
}

export default function TransactionDrawer({ tx, open, onClose, onDownload, onDispute }: TransactionDrawerProps) {
    useEffect(() => {
        if (!tx) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [tx, onClose]);

    if (!tx) return null;

    return (
        <div className="fixed inset-0 z-[999]" role="dialog" aria-modal="true" aria-label="Transaction details">
            <div
                onClick={onClose}
                className={`absolute inset-0 bg-[#0b1230]/30 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
            />
            <aside
                className={`absolute right-0 top-0 h-full w-full sm:w-[420px] bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
                    open ? 'translate-x-0' : 'translate-x-full'
                }`}
            >
                <DrawerContent
                    tx={tx}
                    onClose={onClose}
                    onDownload={() => onDownload(tx)}
                    onDispute={() => onDispute(tx)}
                />
            </aside>
        </div>
    );
}