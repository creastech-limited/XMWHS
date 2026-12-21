import type { StoreAgent } from "../types";
import type { DidRef } from "../types/agent";

export const todayLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const agentLabel = (a: StoreAgent) =>
    a.fullName || `${a.firstName} ${a.lastName}`.trim() || a.email || a.id;

export const labelOf = (ref: DidRef | null | undefined): string | null => {
    if (!ref) return null;
    if (typeof ref === "string") return ref;
    return ref.name ?? ref.fullName ?? ref.email ?? ref._id ?? null;
};

export const shortId = (id: string) => (id ? `…${id.slice(-6)}` : "");

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const formatDate = (iso?: string | null, withTime = false) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return withTime
        ? d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
        : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

// ISO timestamp -> yyyy-mm-dd for <input type="date">.
export const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");