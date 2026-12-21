import type { Transaction } from '../types/transaction';

export const naira = (n: number) => `₦${n.toLocaleString()}`;

export const nairaExact = (n: number) =>
    `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export const formatMethod = (type: string) =>
    type ? titleCase(type.replace(/_(received|sent)$/, '').replace(/_/g, ' ').trim()) : 'Wallet Transfer';

export const formatTime = (d: Date) =>
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

export const formatDateTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${formatTime(d)}`;
};

export const dayLabel = (dateKey: string) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const base = date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        ...(date.getFullYear() !== today.getFullYear() ? { year: 'numeric' as const } : {}),
    });
    if (date.toDateString() === today.toDateString()) return `Today, ${base}`;
    if (date.toDateString() === yesterday.toDateString()) return `Yesterday, ${base}`;
    return `${date.toLocaleDateString('en-GB', { weekday: 'long' })}, ${base}`;
};

export const initials = (name: string) =>
    name
        .replace(/@.*/, '')
        .split(/[\s._-]+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || '?';

const AVATAR_COLORS = ['bg-indigo-600', 'bg-teal-600', 'bg-amber-600', 'bg-rose-600', 'bg-sky-600'];

export const avatarColor = (name: string) =>
    AVATAR_COLORS[name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

export const pageList = (current: number, total: number): (number | '…')[] => {
    const set = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
    const sorted = [...set].sort((a, b) => a - b);
    const out: (number | '…')[] = [];
    sorted.forEach((p, i) => {
        if (i > 0 && p - sorted[i - 1] > 1) out.push('…');
        out.push(p);
    });
    return out;
};

export const toCsv = (rows: Transaction[]) => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const header = ['Transaction ID', 'Reference', 'Date', 'Agent', 'Agent email', 'Customer', 'Customer email', 'Method', 'Type', 'Amount', 'Charges', 'Status'];
    const lines = rows.map((t) =>
        [t.id, t.reference ?? '', formatDateTime(t.createdAt), t.agent, t.agentEmail, t.customer, t.customerEmail, t.method, t.category, t.amount, t.charges, t.status]
            .map(esc)
            .join(','),
    );
    return [header.map(esc).join(','), ...lines].join('\n');
};