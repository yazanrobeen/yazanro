import { Check, CheckStatusLog, InboundCheckStatus, OutboundCheckStatus } from "../types";

/**
 * Cheque Management System - Core Business Logic
 * 
 * Intermediary Accounts matching accounting rules:
 * - "Cheques Under Collection": Temporary asset account for inbound cheques.
 * - "Deferred Outbound Cheques": Temporary liability account for outbound cheques.
 */

interface JournalEntry {
  account: string;
  type: "DEBIT" | "CREDIT";
  amount: number;
  notes?: string;
}

// Emulate a generic ledger transaction to log entries 
const recordTransaction = (entries: JournalEntry[], description: string) => {
  // In a real DB, this would write to the `transactions` and `journal_entries` table.
  console.log(`[Journal] ${description}`);
  entries.forEach(e => {
    console.log(`  ${e.type} | ${e.account.padEnd(25)} | ${e.amount.toFixed(2)} | ${e.notes || ""}`);
  });
};

/**
 * 1. Receive Inbound Cheque
 * Triggered when a customer pays via cheque.
 */
export const receiveInboundCheque = (
  customerId: string,
  amount: number,
  bankName: string,
  checkNumber: string,
  dueDate: string
): Omit<Check, "id"> => {
  
  // Accounting Journal Entry:
  // DEBIT: Cheques Under Collection (Asset increases)
  // CREDIT: Customer Accounts Receivable (Asset decreases)
  recordTransaction([
    { account: "Cheques Under Collection", type: "DEBIT", amount },
    { account: `Customer AR (${customerId})`, type: "CREDIT", amount }
  ], `Received Cheque #${checkNumber} from Customer ${customerId}`);

  return {
    type: "INCOMING",
    partnerId: customerId,
    amount,
    bankName,
    checkNumber,
    dueDate,
    status: "PENDING",
    statusHistory: [{
      date: new Date().toISOString(),
      status: "PENDING",
      notes: "Received from Customer"
    }]
  };
};

/**
 * 2. Deposit Inbound Cheque to Bank (Under Collection)
 */
export const depositInboundCheque = (check: Check): Check => {
  // No formal accounting entry is strictly necessary unless tracking 'Cheques in Bank' 
  // as a separate sub-account from 'Cheques Under Collection'.
  return {
    ...check,
    status: "UNDER_COLLECTION",
    statusHistory: [...check.statusHistory, { date: new Date().toISOString(), status: "UNDER_COLLECTION" }]
  };
};

/**
 * 3. Clear (Cash) Inbound Cheque
 * Triggered manually when the amount clears into our bank, vault, or cash.
 */
export const clearInboundCheque = (
  check: Check,
  destinationType: "BANK" | "VAULT" | "CASH"
): Check => {
  
  // Accounting Journal Entry:
  // DEBIT: Bank/Vault/Cash (Asset increases - money arrived)
  // CREDIT: Cheques Under Collection (Asset decreases - intermediary cleared)
  recordTransaction([
    { account: `${destinationType} Account`, type: "DEBIT", amount: check.amount },
    { account: "Cheques Under Collection", type: "CREDIT", amount: check.amount }
  ], `Cleared Inbound Cheque #${check.checkNumber} into ${destinationType}`);

  return {
    ...check,
    status: "CLEARED",
    targetAccount: destinationType,
    statusHistory: [...check.statusHistory, { date: new Date().toISOString(), status: "CLEARED", notes: `Cleared into ${destinationType}` }]
  };
};

/**
 * 4. Reject Inbound Cheque
 * Triggered if the drawer bank bounces the cheque. Fees may apply.
 */
export const rejectInboundCheque = (check: Check, rejectionFee: number = 0): Check => {
  
  const entries: JournalEntry[] = [
    // Revert original cheque:
    // DEBIT: Customer Accounts Receivable (Asset increases - they owe us again)
    // CREDIT: Cheques Under Collection (Asset decreases)
    { account: `Customer AR (${check.partnerId})`, type: "DEBIT", amount: check.amount },
    { account: "Cheques Under Collection", type: "CREDIT", amount: check.amount }
  ];

  if (rejectionFee > 0) {
    // Pass the rejection fee to the customer:
    // DEBIT: Customer Accounts Receivable (Asset increases - they owe us the fee)
    // CREDIT: Bank Account (Asset decreases - the bank took the fee from us) OR Bank Fees Expense
    entries.push({ account: `Customer AR (${check.partnerId})`, type: "DEBIT", amount: rejectionFee, notes: "Rejection fee charge" });
    entries.push({ account: `Bank Fees Expense`, type: "CREDIT", amount: rejectionFee, notes: "Actually deducted from Bank secretly, credited as Expense offset or direct Bank credit" });
  }

  recordTransaction(entries, `Rejected Inbound Cheque #${check.checkNumber}`);

  return {
    ...check,
    status: "REJECTED",
    rejectionFee,
    statusHistory: [...check.statusHistory, { date: new Date().toISOString(), status: "REJECTED", notes: "Bounced by bank" }]
  };
};

/**
 * 5. Endorse Inbound Cheque (Tazheer)
 * Passing the cheque to a supplier or employee.
 */
export const endorseCheque = (
  check: Check,
  toPartnerId: string,
  personType: "SUPPLIER" | "EMPLOYEE"
): Check => {
  
  const targetAccount = personType === "SUPPLIER" ? `Supplier AP (${toPartnerId})` : `Employee Payable (${toPartnerId})`;
  const statusStr: InboundCheckStatus = personType === "SUPPLIER" ? "ENDORSED_TO_SUPPLIER" : "ENDORSED_TO_EMPLOYEE";

  // Accounting Journal Entry:
  // DEBIT: Supplier AP or Employee Payable (Liability decreases - we paid our debt)
  // CREDIT: Cheques Under Collection (Asset decreases - we surrendered the cheque)
  recordTransaction([
    { account: targetAccount, type: "DEBIT", amount: check.amount },
    { account: "Cheques Under Collection", type: "CREDIT", amount: check.amount }
  ], `Endorsed Cheque #${check.checkNumber} to ${personType} ${toPartnerId}`);

  return {
    ...check,
    status: statusStr,
    transferredToPartnerId: toPartnerId,
    statusHistory: [...check.statusHistory, { date: new Date().toISOString(), status: statusStr, notes: `Endorsed to ${toPartnerId}` }]
  };
};

/**
 * 6. Issue Outbound Cheque
 * Paying an expense, supplier, or employee via our own cheque.
 * MUST enforce: Cheque Number, Due Date, and Drawer Bank.
 */
export const issueOutboundCheque = (
  beneficiaryAccount: string, // e.g., "Supplier AP (123)", "Rent Expense"
  amount: number,
  bankName: string,
  checkNumber: string,
  dueDate: string
): Omit<Check, "id"> => {

  if (!checkNumber || !dueDate || !bankName) {
    throw new Error("Validation Failed: Cheque Number, Due Date, and Bank Name are REQUIRED for outbound cheques.");
  }

  // Accounting Journal Entry:
  // DEBIT: Supplier AP / Expense / Employee Payable (Liability decreases or Expense increases)
  // CREDIT: Deferred Outbound Cheques (Liability increases - intermediary account)
  recordTransaction([
    { account: beneficiaryAccount, type: "DEBIT", amount },
    { account: "Deferred Outbound Cheques", type: "CREDIT", amount }
  ], `Issued Outbound Cheque #${checkNumber} to ${beneficiaryAccount}`);

  return {
    type: "OUTGOING",
    amount,
    bankName,
    checkNumber,
    dueDate,
    status: "ISSUED",
    statusHistory: [{
      date: new Date().toISOString(),
      status: "ISSUED",
      notes: `Issued to ${beneficiaryAccount}`
    }]
  };
};

/**
 * 7. Clear Outbound Cheque
 * Triggered manually when the payee cashes our cheque from our bank.
 */
export const clearOutboundCheque = (check: Check): Check => {
  // Accounting Journal Entry:
  // DEBIT: Deferred Outbound Cheques (Liability decreases - intermediary cleared)
  // CREDIT: Bank Account (Asset decreases - real money left our bank)
  recordTransaction([
    { account: "Deferred Outbound Cheques", type: "DEBIT", amount: check.amount },
    { account: "Bank Account", type: "CREDIT", amount: check.amount }
  ], `Cleared Outbound Cheque #${check.checkNumber}`);

  return {
    ...check,
    status: "CLEARED",
    targetAccount: "BANK",
    statusHistory: [...check.statusHistory, { date: new Date().toISOString(), status: "CLEARED", notes: "Cashed from our bank" }]
  };
};

/**
 * 8. Query: Get Cheques Due Today (or overdue)
 * Assumes ISO strings for dates (e.g. YYYY-MM-DD)
 */
export const getChequesDueToday = (allChecks: Check[]): Check[] => {
  const todayStr = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const todayTime = new Date(todayStr).getTime();

  return allChecks.filter(c => {
    // Only pending actionable statuses
    const actionable = c.status === "PENDING" || c.status === "UNDER_COLLECTION" || c.status === "ISSUED";
    if (!actionable) return false;

    // Check if due date is today or in the past
    const checkDueStr = c.dueDate.split("T")[0];
    const checkDueTime = new Date(checkDueStr).getTime();
    return checkDueTime <= todayTime;
  });
};
