import type { ReactNode } from 'react';

export function DrawerSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="px-5 py-5 border-b border-slate-200 last:border-b-0">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-3">{title}</h4>
            <dl className="space-y-2.5">{children}</dl>
        </section>
    );
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-4 text-sm">
            <dt className="text-slate-500 shrink-0">{label}</dt>
            <dd className="text-slate-900 font-medium text-right min-w-0 flex items-center justify-end gap-1">{children}</dd>
        </div>
    );
}