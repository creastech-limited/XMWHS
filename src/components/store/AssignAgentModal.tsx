import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, X } from "lucide-react";
import { assignDidNumber, getApiErrorMessage } from "../../services/api/userService";
import type { DidNumber } from "../../types/agent";
import type { StoreAgent } from "../../types";
import { Field } from "./FormFields";
import { todayLocal, agentLabel } from "../../utils/storeDidNumber";
import { ghostBtn, plainInputClass, primaryBtn } from "../../utils/styles";

interface AssignAgentModalProps {
    row: DidNumber | null;
    agents: StoreAgent[];
    agentsLoading: boolean;
    agentsError: string;
    onRetryAgents: () => void;
    onClose: () => void;
    onAssigned: (row: DidNumber, agent: StoreAgent) => void;
}

export function AssignAgentModal({ row, agents, agentsLoading, agentsError, onRetryAgents, onClose, onAssigned }: AssignAgentModalProps) {
    const [agentId, setAgentId] = useState("");
    const [from, setFrom] = useState(todayLocal());
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const id = row?._id;

    // Start with a clean form each time the modal opens for a number.
    useEffect(() => {
        if (!id) return;
        setAgentId("");
        setFrom(todayLocal());
        setError("");
        setSubmitting(false);
    }, [id]);

    useEffect(() => {
        if (!row) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [row, submitting, onClose]);

    if (!row) return null;

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const agent = agents.find((a) => a.id === agentId);
        if (!agent) return setError("Select an agent.");
        setError("");
        setSubmitting(true);
        try {
            await assignDidNumber(row._id, { agentId: agent.id, from });
            onAssigned(row, agent);
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            onClick={() => !submitting && onClose()}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="assign-title"
                onSubmit={handleSubmit}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2 id="assign-title" className="text-lg font-bold text-[#0f1535]">
                            Assign agent
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Give <span className="font-semibold tabular-nums text-[#0f1535]">{row.number}</span> to an agent.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
                    >
                        <X size={20} />
                    </button>
                </header>

                <div className="space-y-5 overflow-y-auto px-6 py-5">
                    <Field id="assign-agent" label="Agent">
                        <div className="relative">
                            <select
                                id="assign-agent"
                                value={agentId}
                                onChange={(e) => setAgentId(e.target.value)}
                                required
                                disabled={agentsLoading || agents.length === 0}
                                className={`${plainInputClass} appearance-none pr-10`}
                            >
                                <option value="">{agentsLoading ? "Loading agents…" : "Select an agent"}</option>
                                {agents.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {agentLabel(a)}
                                        {a.email ? ` (${a.email})` : ""}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        </div>
                        {!agentsLoading && agentsError && (
                            <p className="text-xs text-red-600">
                                Couldn’t load agents. {agentsError}{" "}
                                <button type="button" onClick={onRetryAgents} className="font-semibold underline">
                                    Try again
                                </button>
                            </p>
                        )}
                        {!agentsLoading && !agentsError && agents.length === 0 && (
                            <p className="text-xs text-slate-500">No agents found for this store yet.</p>
                        )}
                    </Field>

                    <Field id="assign-from" label="Assigned from" hint="The date this agent starts using the number.">
                        <input
                            id="assign-from"
                            type="date"
                            value={from}
                            onChange={(e) => setFrom(e.target.value)}
                            required
                            className={plainInputClass}
                        />
                    </Field>

                    {error && (
                        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                            {error}
                        </p>
                    )}
                </div>

                <footer className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
                    <button type="button" onClick={onClose} disabled={submitting} className={ghostBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={submitting || agentsLoading || agents.length === 0} className={primaryBtn}>
                        {submitting ? "Assigning…" : "Assign number"}
                    </button>
                </footer>
            </form>
        </div>
    );
}