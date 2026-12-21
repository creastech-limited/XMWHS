import { avatarColor, initials } from '../../../utils/storeTransactions';

export default function AgentAvatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
    return (
        <div
            className={`${size === 'lg' ? 'h-10 w-10 text-sm' : 'h-8 w-8 text-xs'} shrink-0 rounded-lg ${avatarColor(name)} text-white font-bold flex items-center justify-center`}
        >
            {initials(name)}
        </div>
    );
}