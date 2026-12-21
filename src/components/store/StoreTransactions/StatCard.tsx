export default function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
    return (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="text-2xl font-bold text-[#0b1230] mt-1.5">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{sub}</p>
        </div>
    );
}