export const inputBase =
    "w-full rounded-xl border border-slate-200 bg-white py-3 pr-3 text-sm text-[#0f1535] " +
    "placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 " +
    "disabled:opacity-60";
export const inputClass = `${inputBase} pl-10`;
export const plainInputClass = `${inputBase} pl-3`;

export const primaryBtn =
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B1437] px-5 py-3 text-sm font-semibold text-white " +
    "transition-colors hover:bg-[#162052] focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 " +
    "disabled:cursor-not-allowed disabled:opacity-60";

export const ghostBtn =
    "whitespace-nowrap rounded-xl px-4 py-3 text-sm font-semibold text-[#0f1535] transition-colors hover:bg-slate-100 " +
    "focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-60";

export const statusStyles: Record<string, { pill: string; dot: string }> = {
    active: { pill: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    available: { pill: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    assigned: { pill: "bg-indigo-50 text-indigo-700", dot: "bg-indigo-500" },
    expired: { pill: "bg-red-50 text-red-700", dot: "bg-red-500" },
};
export const fallbackStatus = { pill: "bg-slate-100 text-slate-600", dot: "bg-slate-400" };

export const menuItemBase =
    "flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium hover:bg-slate-50 " +
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500";

export const pageBtn =
    "rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-[#0f1535] " +
    "hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";