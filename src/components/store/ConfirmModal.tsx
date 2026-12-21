import { useEffect } from "react";
import { ghostBtn } from "../../utils/styles";

interface ConfirmModalProps {
    title: string;
    message: string;
    confirmLabel: string;
    loading: boolean;
    danger?: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export default function ConfirmModal({ title, message, confirmLabel, loading, onConfirm, onClose, danger = true }: ConfirmModalProps) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && !loading && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [loading, onClose]);

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            onClick={() => !loading && onClose()}
        >
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                aria-describedby="confirm-message"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
            >
                <h2 id="confirm-title" className="text-lg font-bold text-[#0f1535]">{title}</h2>
                <p id="confirm-message" className="mt-2 text-sm text-slate-500">{message}</p>
                <div className="mt-6 flex justify-end gap-2">
                    <button type="button" autoFocus onClick={onClose} disabled={loading} className={ghostBtn}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={`rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-[#0B1437] hover:bg-[#162052]"
                            }`}
                    >
                        {loading ? "Please wait…" : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}