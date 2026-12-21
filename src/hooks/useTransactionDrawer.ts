import { useCallback, useEffect, useRef, useState } from 'react';
import type { Transaction } from '../types/transaction';

// Keeps the transaction mounted for 300ms after closing so the slide-out can play.
export function useTransactionDrawer() {
    const [activeTx, setActiveTx] = useState<Transaction | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const openDrawer = useCallback((tx: Transaction) => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        setActiveTx(tx);
        requestAnimationFrame(() => requestAnimationFrame(() => setDrawerOpen(true)));
    }, []);

    const closeDrawer = useCallback(() => {
        setDrawerOpen(false);
        if (closeTimer.current) clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setActiveTx(null), 300);
    }, []);

    // Don't fire the timer after the page unmounts
    useEffect(() => () => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
    }, []);

    return { activeTx, drawerOpen, openDrawer, closeDrawer };
}