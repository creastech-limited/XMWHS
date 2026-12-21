import type { ReactNode } from "react";

export function Field({ id, label, hint, children }: { id?: string; label: string; hint?: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-semibold text-slate-700">{label}</label>
            {children}
            {hint && <p className="text-xs text-slate-500">{hint}</p>}
        </div>
    );
}

export function IconWrap({ icon, children }: { icon: ReactNode; children: ReactNode }) {
    return (
        <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>
            {children}
        </div>
    );
}