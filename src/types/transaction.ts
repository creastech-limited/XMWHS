export type Status = 'Completed' | 'Pending' | 'Failed';

export type Transaction = {
    id: string;
    displayId: string;
    reference?: string;
    status: Status;
    category: 'credit' | 'debit' | '';
    method: string;
    amount: number;
    charges: number;
    balanceBefore?: number;
    balanceAfter?: number;
    agent: string;
    agentEmail: string;
    agentPhone?: string;
    customer: string;
    customerEmail: string;
    customerPhone?: string;
    description?: string;
    errorCode?: string;
    createdAt: string;
    updatedAt?: string;
    timestamp: number;
    dateKey: string; // YYYY-MM-DD (local)
};

export type AppUser = {
    _id: string;
    name: string;
    email: string;
    role: string;
    senderEmail?: string;
    senderWalletId?: string;
    status?: string;
    createdAt?: string;
    updatedAt?: string;
};

export type Wallet = { email?: string; firstName?: string; lastName?: string; phone?: string };