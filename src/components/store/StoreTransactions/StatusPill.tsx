import type { Status } from '../../../types/transaction';

const STATUS_STYLES: Record<Status, string> = {
    Completed: 'bg-green-50 text-green-700',
    Pending: 'bg-amber-50 text-amber-700',
    Failed: 'bg-red-50 text-red-700',
};

const STATUS_DOT: Record<Status, string> = {
    Completed: 'bg-green-500',
    Pending: 'bg-amber-500',
    Failed: 'bg-red-500',
};

export default function StatusPill({ status }: { status: Status }) {
    return (
        <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-md text-xs font-semibold ${STATUS_STYLES[status]}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[status]}`} />
            {status}
        </span>
    );
}