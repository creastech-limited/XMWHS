import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface FilterSelectProps {
    icon: ReactNode;
    label: string;
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string }[];
}

export default function FilterSelect({ icon, label, value, onChange, options }: FilterSelectProps) {
    const active = value !== 'all';
    return (
        <label
            className={`relative inline-flex items-center gap-2 h-9 pl-3 pr-8 rounded-lg border text-sm cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-[#0b1230]/20 ${
                active ? 'bg-indigo-50 border-indigo-200 text-[#0b1230]' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
        >
            {icon}
            <span>{label}</span>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="appearance-none bg-transparent font-semibold text-slate-900 focus:outline-none cursor-pointer pr-1"
            >
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
        </label>
    );
}