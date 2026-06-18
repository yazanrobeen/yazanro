import React, { useState, useEffect } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { GlassInput } from "../components/GlassInput";
import { Sale, Expense, CashAuditLog } from "../types";
import { 
  DollarSign, Search, Plus, Trash2, Calendar, 
  CreditCard, ShieldCheck, Sparkles, AlertTriangle, 
  CheckCircle, RefreshCw, Printer, Clock, FileText, ChevronDown 
} from "lucide-react";

export const CashAudit: React.FC = () => {
  const { sales, expenses, settings, currentUser, purchaseOrders, shippingOrders, checks, shippingCompanies } = usePos();
  const { language } = useLanguage();

  // Active view: "new_audit" or "history"
  const [activeTab, setActiveTab] = useState<"new_audit" | "history">("new_audit");

  // Date selectors
  const [periodType, setPeriodType] = useState<"day" | "week" | "custom">("day");
  const [dateFrom, setDateFrom] = useState<string>(() => {
    return new Date().toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState<string>(() => {
    return new Date().toISOString().slice(0, 10);
  });

  // Financial States
  const [openingBalance, setOpeningBalance] = useState<number>(() => {
    const saved = localStorage.getItem("pos_cash_opening_balance");
    return saved ? parseFloat(saved) : 100.0; // default 100
  });

  const [vaultStartingBalance, setVaultStartingBalance] = useState<number>(() => {
    const saved = localStorage.getItem("pos_vault_starting_balance");
    return saved ? parseFloat(saved) : 0.0;
  });

  const [bankStartingBalance, setBankStartingBalance] = useState<number>(() => {
    const saved = localStorage.getItem("pos_bank_starting_balance");
    return saved ? parseFloat(saved) : 0.0;
  });

  // Deduct Expenses from expected cash toggle
  const [deductExpenses, setDeductExpenses] = useState<boolean>(true);

  // Core actual counted fields
  const [countedCash, setCountedCash] = useState<string>("");
  const [countedCard, setCountedCard] = useState<string>("");
  const [auditNotes, setAuditNotes] = useState<string>("");

  // Remittance state
  const [remitAmount, setRemitAmount] = useState<string>("");
  const [remitSource, setRemitSource] = useState<"cashier" | "bank">("cashier");
  const [vaultTransfers, setVaultTransfers] = useState<{ id: string; date: string; amount: number; source: "cashier" | "bank"; cashierName: string; notes?: string }[]>(() => {
    const saved = localStorage.getItem("pos_vault_transfers");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error loading pos_vault_transfers", e);
      }
    }
    return [];
  });

  // History logs list
  const [historicalLogs, setHistoricalLogs] = useState<CashAuditLog[]>([]);

  // Detailed Modal view for a selected old log or current invoice receipt print
  const [selectedLogForPrint, setSelectedLogForPrint] = useState<CashAuditLog | null>(null);

  // Load history from local storage
  useEffect(() => {
    const saved = localStorage.getItem("pos_cash_audits");
    if (saved) {
      try {
        setHistoricalLogs(JSON.parse(saved));
      } catch (err) {
        console.error("Error parsing cas_audits", err);
      }
    }
  }, []);

  // Update dates if periodType changes
  useEffect(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (periodType === "day") {
      setDateFrom(todayStr);
      setDateTo(todayStr);
    } else if (periodType === "week") {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      setDateFrom(sevenDaysAgo.toISOString().slice(0, 10));
      setDateTo(todayStr);
    }
  }, [periodType]);

  // Persist default opening balance when edited by user
  const handleSaveOpening = (val: number) => {
    setOpeningBalance(val);
    localStorage.setItem("pos_cash_opening_balance", val.toString());
  };

  const handleSaveVaultstarting = (val: number) => {
    setVaultStartingBalance(val);
    localStorage.setItem("pos_vault_starting_balance", val.toString());
  };

  const handleSaveBankstarting = (val: number) => {
    setBankStartingBalance(val);
    localStorage.setItem("pos_bank_starting_balance", val.toString());
  };

  // Main processing helper to scan database sales
  const getPeriodMetrics = () => {
    // filter sales in date range
    const filteredSales = sales.filter((sale) => {
      const saleDate = sale.date.slice(0, 10);
      return saleDate >= dateFrom && saleDate <= dateTo;
    });

    // filter expenses in date range
    const filteredExpenses = expenses.filter((exp) => {
      const expDate = exp.date.slice(0, 10);
      return expDate >= dateFrom && expDate <= dateTo;
    });

    // filter supplier purchases in date range
    const filteredPurchases = (purchaseOrders || []).filter((po) => {
      const poDate = po.date.slice(0, 10);
      return poDate >= dateFrom && poDate <= dateTo;
    });

    // Summing cash & card takes
    let totalCashReceived = 0;
    let totalCardReceived = 0;
    let salesTotalSum = 0;

    filteredSales.forEach((s) => {
      salesTotalSum += s.total;
      if (s.paymentMethod === "cash") {
        totalCashReceived += s.total;
      } else if (s.paymentMethod === "card") {
        totalCardReceived += s.total;
      } else if (s.paymentMethod === "multi") {
        totalCashReceived += s.cashAmountPaid || 0;
        totalCardReceived += s.cardAmountPaid || 0;
      }
    });

    // Expenses splits in date range
    let expensesPaidByCashier = 0;
    let expensesPaidByVault = 0;
    let expensesPaidByBank = 0;
    filteredExpenses.forEach((e) => {
      if (e.paymentSource === "vault") {
        expensesPaidByVault += e.amount;
      } else if (e.paymentSource === "bank") {
        expensesPaidByBank += e.amount;
      } else {
        expensesPaidByCashier += e.amount; // default/backwards-compatible
      }
    });

    const totalExpensesSum = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

    // Sum supplier purchases payment splits
    let totalPurchasesPaidByCash = 0; // cashier
    let totalPurchasesPaidByCard = 0; // bank
    let totalPurchasesPaidByVault = 0; // vault
    filteredPurchases.forEach((po) => {
      if (po.paymentSource === "vault") {
        totalPurchasesPaidByVault += po.total;
      } else if (po.paymentSource === "card" || po.paymentSource === "bank") {
        totalPurchasesPaidByCard += po.total;
      } else if (po.paymentSource === "mixed") {
        totalPurchasesPaidByCash += po.cashPaid || 0;
        totalPurchasesPaidByCard += po.cardPaid || 0;
      } else { // "cash" or "cashier" or undefined
        totalPurchasesPaidByCash += po.total;
      }
    });

    // Vault transfers to/from in date range
    let transfersDrawerToVaultInRange = 0;
    let transfersBankToVaultInRange = 0;
    const filteredTransfers = (vaultTransfers || []).filter((tr) => {
      const trDate = tr.date.slice(0, 10);
      return trDate >= dateFrom && trDate <= dateTo;
    });
    filteredTransfers.forEach((tr) => {
      if (tr.source === "cashier") {
        transfersDrawerToVaultInRange += tr.amount;
      } else if (tr.source === "bank") {
        transfersBankToVaultInRange += tr.amount;
      }
    });

    // filter shipping orders settled/reconciled in date range
    const filteredShippingOrders = (shippingOrders || []).filter((so) => {
      if (!so.settlementDate) return false;
      const soDate = so.settlementDate.slice(0, 10);
      return soDate >= dateFrom && soDate <= dateTo;
    });

    // Summing shipping received amounts in range
    let shippingRecCashierRange = 0;
    let shippingRecVaultRange = 0;
    let shippingRecBankRange = 0;
    filteredShippingOrders.forEach((so) => {
      if (so.paymentStatus === "received" && so.receivedAmount !== undefined) {
        if (so.depositSource === "vault") {
          shippingRecVaultRange += so.receivedAmount;
        } else if (so.depositSource === "bank") {
          shippingRecBankRange += so.receivedAmount;
        } else {
          shippingRecCashierRange += so.receivedAmount;
        }
      }
    });

    // Also include MANUAL general company payments (not batch settlements to avoid double counting)
    if (shippingCompanies) {
      shippingCompanies.forEach(comp => {
        if (comp.payments) {
          comp.payments.forEach((p: any) => {
            if (!p.isBatchSettlement) {
              const pDate = p.date.slice(0, 10);
              if (pDate >= dateFrom && pDate <= dateTo) {
                if (p.depositSource === "vault") {
                  shippingRecVaultRange += p.amount;
                } else if (p.depositSource === "bank") {
                  shippingRecBankRange += p.amount;
                } else {
                  // defaults to cashier if it didn't have one before or if it is cashier
                  shippingRecCashierRange += p.amount;
                }
              }
            }
          });
        }
      });
    }

    // filtered cleared checks in date range
    const getCheckClearedAmountInPeriod = (type: "INCOMING" | "OUTGOING", target: "CASH" | "BANK" | "VAULT") => {
      return (checks || [])
        .filter(c => c.type === type && c.status === "CLEARED" && (c.targetAccount === target || (type === "OUTGOING" && target === "BANK" && !c.targetAccount)))
        .filter(c => {
          const clearedLog = (c.statusHistory || []).find(h => h.status === "CLEARED");
          if (!clearedLog) return false;
          const clearedDate = clearedLog.date.slice(0, 10);
          return clearedDate >= dateFrom && clearedDate <= dateTo;
        })
        .reduce((sum, c) => sum + c.amount, 0);
    };

    const checkClearedArInCASH = getCheckClearedAmountInPeriod("INCOMING", "CASH");
    const checkClearedOutInCASH = getCheckClearedAmountInPeriod("OUTGOING", "CASH");

    const checkClearedArInBANK = getCheckClearedAmountInPeriod("INCOMING", "BANK");
    const checkClearedOutInBANK = getCheckClearedAmountInPeriod("OUTGOING", "BANK");

    const checkClearedArInVAULT = getCheckClearedAmountInPeriod("INCOMING", "VAULT");
    const checkClearedOutInVAULT = getCheckClearedAmountInPeriod("OUTGOING", "VAULT");

    const expectedCashInDrawer = openingBalance + totalCashReceived + shippingRecCashierRange - (deductExpenses ? expensesPaidByCashier : 0) - totalPurchasesPaidByCash - transfersDrawerToVaultInRange + checkClearedArInCASH - checkClearedOutInCASH;
    const expectedCardInBank = totalCardReceived + shippingRecBankRange - (deductExpenses ? expensesPaidByBank : 0) - totalPurchasesPaidByCard - transfersBankToVaultInRange + checkClearedArInBANK - checkClearedOutInBANK;
    const expectedVaultBalance = transfersDrawerToVaultInRange + transfersBankToVaultInRange + shippingRecVaultRange - (deductExpenses ? expensesPaidByVault : 0) - totalPurchasesPaidByVault + checkClearedArInVAULT - checkClearedOutInVAULT;

    return {
      filteredSales,
      filteredExpenses,
      filteredPurchases,
      totalCashReceived,
      totalCardReceived,
      salesTotalSum,
      totalExpensesSum,
      totalPurchasesPaidByCash,
      totalPurchasesPaidByCard,
      totalPurchasesPaidByVault,
      expectedCashInDrawer,
      expectedCardInBank,
      expectedVaultBalance
    };
  };

  const metrics = getPeriodMetrics();

  // All-time system totals calculations for high visibility KPI cards
  let allTimeCashReceived = 0;
  let allTimeCardReceived = 0;
  sales.forEach((s) => {
    if (s.paymentMethod === "cash") {
      allTimeCashReceived += s.total;
    } else if (s.paymentMethod === "card") {
      allTimeCardReceived += s.total;
    } else if (s.paymentMethod === "multi") {
      allTimeCashReceived += s.cashAmountPaid || 0;
      allTimeCardReceived += s.cardAmountPaid || 0;
    }
  });

  // All-time vault transfers
  let allTimeTransfersDrawerToVault = 0;
  let allTimeTransfersBankToVault = 0;
  (vaultTransfers || []).forEach((tr) => {
    if (tr.source === "cashier") {
      allTimeTransfersDrawerToVault += tr.amount;
    } else if (tr.source === "bank") {
      allTimeTransfersBankToVault += tr.amount;
    }
  });

  // All-time expenses splits
  let allTimeExpensesCashier = 0;
  let allTimeExpensesVault = 0;
  let allTimeExpensesBank = 0;
  expenses.forEach((e) => {
    if (e.paymentSource === "vault") {
      allTimeExpensesVault += e.amount;
    } else if (e.paymentSource === "bank") {
      allTimeExpensesBank += e.amount;
    } else {
      allTimeExpensesCashier += e.amount;
    }
  });

  // All-time purchases splits
  let allTimePurchasesCashier = 0;
  let allTimePurchasesVault = 0;
  let allTimePurchasesBank = 0;
  (purchaseOrders || []).forEach((po) => {
    if (po.paymentSource === "vault") {
      allTimePurchasesVault += po.total;
    } else if (po.paymentSource === "bank" || po.paymentSource === "card") {
      allTimePurchasesBank += po.total;
    } else if (po.paymentSource === "mixed") {
      allTimePurchasesCashier += po.cashPaid || 0;
      allTimePurchasesBank += po.cardPaid || po.cardPaid === 0 ? po.cardPaid : 0;
    } else if (po.paymentSource === "mixed_cash_vault") {
      allTimePurchasesCashier += po.cashPaid || 0;
      allTimePurchasesVault += po.vaultPaid || 0;
    } else {
      allTimePurchasesCashier += po.total;
    }
  });

  // All-time shipping collections splits
  let allTimeShippingRecCashier = 0;
  let allTimeShippingRecVault = 0;
  let allTimeShippingRecBank = 0;
  (shippingOrders || []).forEach((so) => {
    if (so.paymentStatus === "received" && so.receivedAmount !== undefined) {
      if (so.depositSource === "vault") {
        allTimeShippingRecVault += so.receivedAmount;
      } else if (so.depositSource === "bank") {
        allTimeShippingRecBank += so.receivedAmount;
      } else {
        allTimeShippingRecCashier += so.receivedAmount;
      }
    }
  });

  // All-time manual company payments
  if (shippingCompanies) {
    shippingCompanies.forEach(comp => {
      if (comp.payments) {
        comp.payments.forEach((p: any) => {
          if (!p.isBatchSettlement) {
            if (p.depositSource === "vault") {
              allTimeShippingRecVault += p.amount;
            } else if (p.depositSource === "bank") {
              allTimeShippingRecBank += p.amount;
            } else {
              allTimeShippingRecCashier += p.amount;
            }
          }
        });
      }
    });
  }

  // All-time cleared checks splits
  const allTimeCheckClearedIncomingCASH = (checks || []).filter(c => c.type === "INCOMING" && c.status === "CLEARED" && c.targetAccount === "CASH").reduce((sum, c) => sum + c.amount, 0);
  const allTimeCheckClearedOutgoingCASH = (checks || []).filter(c => c.type === "OUTGOING" && c.status === "CLEARED" && c.targetAccount === "CASH").reduce((sum, c) => sum + c.amount, 0);

  const allTimeCheckClearedIncomingBANK = (checks || []).filter(c => c.type === "INCOMING" && c.status === "CLEARED" && c.targetAccount === "BANK").reduce((sum, c) => sum + c.amount, 0);
  const allTimeCheckClearedOutgoingBANK = (checks || []).filter(c => c.type === "OUTGOING" && c.status === "CLEARED" && (c.targetAccount === "BANK" || !c.targetAccount)).reduce((sum, c) => sum + c.amount, 0);

  const allTimeCheckClearedIncomingVAULT = (checks || []).filter(c => c.type === "INCOMING" && c.status === "CLEARED" && c.targetAccount === "VAULT").reduce((sum, c) => sum + c.amount, 0);
  const allTimeCheckClearedOutgoingVAULT = (checks || []).filter(c => c.type === "OUTGOING" && c.status === "CLEARED" && c.targetAccount === "VAULT").reduce((sum, c) => sum + c.amount, 0);

  const currentActualInDrawer_AllTime = openingBalance + allTimeCashReceived + allTimeShippingRecCashier - allTimeExpensesCashier - allTimePurchasesCashier - allTimeTransfersDrawerToVault + allTimeCheckClearedIncomingCASH - allTimeCheckClearedOutgoingCASH;
  const currentActualInBank_AllTime = bankStartingBalance + allTimeCardReceived + allTimeShippingRecBank - allTimeExpensesBank - allTimePurchasesBank - allTimeTransfersBankToVault + allTimeCheckClearedIncomingBANK - allTimeCheckClearedOutgoingBANK;
  const currentActualInVault_AllTime = vaultStartingBalance + allTimeTransfersDrawerToVault + allTimeTransfersBankToVault + allTimeShippingRecVault - allTimeExpensesVault - allTimePurchasesVault + allTimeCheckClearedIncomingVAULT - allTimeCheckClearedOutgoingVAULT;

  // Save audit logs to localStorage
  const handleSaveAudit = (e: React.FormEvent) => {
    e.preventDefault();

    const actualCash = parseFloat(countedCash);
    const actualCard = parseFloat(countedCard);

    if (isNaN(actualCash) || isNaN(actualCard)) {
      alert(language === "ar" ? "يرجى تعبئة خلايا المبالغ الفعلية للجرد لمتابعة التدقيق" : "Please fill counted cash & card inputs to execute auditing");
      return;
    }

    const cashDiff = actualCash - metrics.expectedCashInDrawer;
    const cardDiff = actualCard - metrics.expectedCardInBank;

    const newLog: CashAuditLog = {
      id: "audit-" + Date.now(),
      auditDate: new Date().toISOString(),
      periodType,
      dateFrom,
      dateTo,
      expectedCash: metrics.expectedCashInDrawer,
      expectedCard: metrics.expectedCardInBank,
      countedCash: actualCash,
      countedCard: actualCard,
      cashDiscrepancy: cashDiff,
      cardDiscrepancy: cardDiff,
      notes: auditNotes.trim() || undefined,
      cashierName: currentUser?.fullName || "كاشير عام"
    };

    const updated = [newLog, ...historicalLogs];
    setHistoricalLogs(updated);
    localStorage.setItem("pos_cash_audits", JSON.stringify(updated));

    // Clear count input states
    setCountedCash("");
    setCountedCard("");
    setAuditNotes("");

    alert(language === "ar" ? "✓ تم حفظ وترحيل سند الجرد المالي بنجاح في أرشيف الحسابات والرقابة" : "✓ Financial reconciliation audit logged and archived successfully in history ledger");
  };

  const handleDeleteAudit = (id: string) => {
    const confirmDelete = window.confirm(
      language === "ar" 
        ? "هل أنت متأكد من رغبتك في حذف هذا الجرد المؤرشف؟ هذا الإجراء لا يمكن التراجع عنه." 
        : "Are you sure you want to delete this recorded audit? This cannot be undone."
    );
    if (!confirmDelete) return;

    const filtered = historicalLogs.filter(log => log.id !== id);
    setHistoricalLogs(filtered);
    localStorage.setItem("pos_cash_audits", JSON.stringify(filtered));
  };

  const handleDeleteTransfer = (id: string) => {
    const confirmDelete = window.confirm(
      language === "ar"
        ? "⚠️ هل أنت متأكد من إلغاء وحذف عملية الترحيل هذه؟ سيتم إعادة المبلغ تلقائياً لمصدره."
        : "⚠️ Revert this transfer? The amount will automatically return to its source."
    );
    if (!confirmDelete) return;

    const target = vaultTransfers.find((v) => v.id === id);
    if (!target) return;

    const updated = vaultTransfers.filter((v) => v.id !== id);
    setVaultTransfers(updated);
    localStorage.setItem("pos_vault_transfers", JSON.stringify(updated));

    if (target.source === "cashier") {
      const restoredFloat = Math.max(0, openingBalance + target.amount);
      setOpeningBalance(restoredFloat);
      localStorage.setItem("pos_cash_opening_balance", restoredFloat.toString());
    }

    alert(language === "ar" ? "✅ تم إلغاء الترحيل وإرجاع القيمة بنجاح!" : "✅ Transfer reverted successfully!");
  };

  const handleExecuteRemit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(remitAmount) || 0;
    if (amountVal <= 0) {
      alert(language === "ar" ? "⚠️ الرجاء إدخال مبلغ صحيح أكبر من الصفر لترحيله!" : "⚠️ Please enter a valid remittance amount greater than zero!");
      return;
    }

    const currentExpectedCash = metrics.expectedCashInDrawer;
    const currentExpectedCard = metrics.expectedCardInBank;

    if (remitSource === "cashier") {
      if (amountVal > currentExpectedCash + 0.05) {
        const confirmOverdraft = window.confirm(
          language === "ar"
            ? `⚠️ المبلغ المراد ترحيله (${amountVal.toFixed(2)}) أكبر من الكاش المتوقع بالدرج (${currentExpectedCash.toFixed(2)})! هل تود الاستمرار بالترحيل؟`
            : `⚠️ Remit amount (${amountVal.toFixed(2)}) exceeds expected drawer cash (${currentExpectedCash.toFixed(2)})! Proceed anyway?`
        );
        if (!confirmOverdraft) return;
      }

      const remainingFloat = Math.max(0, currentExpectedCash - amountVal);

      // Create VaultTransfer record
      const transferRecord = {
        id: "tr-" + Date.now(),
        date: new Date().toISOString(),
        amount: amountVal,
        source: "cashier" as const,
        cashierName: currentUser?.fullName || "كاشير عام",
        notes: language === "ar" ? "ترحيل كاش من الدرج إلى الخزنة" : "Cash transfer from drawer to Vault"
      };

      const newTransfers = [transferRecord, ...vaultTransfers];
      setVaultTransfers(newTransfers);
      localStorage.setItem("pos_vault_transfers", JSON.stringify(newTransfers));

      // Save formal Audit Log for the history
      const remitLog: CashAuditLog = {
        id: "remit-" + Date.now(),
        auditDate: new Date().toISOString(),
        periodType,
        dateFrom,
        dateTo,
        expectedCash: currentExpectedCash,
        expectedCard: currentExpectedCard,
        countedCash: currentExpectedCash, 
        countedCard: currentExpectedCard,
        cashDiscrepancy: 0,
        cardDiscrepancy: 0,
        notes: language === "ar"
          ? `🔄 ترحيل وتصفية صندوق: ترحيل مبلغ ${amountVal.toFixed(2)} ${settings.currency} إلى الخزنة والاحتفاظ بـ ${remainingFloat.toFixed(2)} ${settings.currency} كسيولة في الدرج`
          : `🔄 Cash Remittance: Transferred ${amountVal.toFixed(2)} ${settings.currency} to vault, retaining ${remainingFloat.toFixed(2)} ${settings.currency} float`,
        cashierName: currentUser?.fullName || "كاشير عام"
      };

      const updated = [remitLog, ...historicalLogs];
      setHistoricalLogs(updated);
      localStorage.setItem("pos_cash_audits", JSON.stringify(updated));

      // Update Opening float to the remaining float!
      setOpeningBalance(remainingFloat);
      localStorage.setItem("pos_cash_opening_balance", remainingFloat.toString());

      setRemitAmount("");
      alert(language === "ar"
        ? `✅ تم ترحيل مبلغ ${amountVal.toFixed(2)} شيكل إلى الخزنة بنجاح! السيولة المتبقية للتأمين بالدرج تلقائياً: ${remainingFloat.toFixed(2)} شيكل.`
        : `✅ Remittance of ${amountVal.toFixed(2)} shk completed! Remainder float in drawer is custom set to ${remainingFloat.toFixed(2)} shk.`
      );

    } else {
      // From Bank account to Safe Vault
      if (amountVal > currentExpectedCard + 0.05) {
        const confirmOverdraft = window.confirm(
          language === "ar"
            ? `⚠️ المبلغ المراد ترحيله (${amountVal.toFixed(2)}) أكبر من المتوفر بالبنك (${currentExpectedCard.toFixed(2)})! هل تود الاستمرار بالترحيل؟`
            : `⚠️ Remit amount (${amountVal.toFixed(2)}) exceeds expected bank/network balance (${currentExpectedCard.toFixed(2)})! Proceed anyway?`
        );
        if (!confirmOverdraft) return;
      }

      // Create VaultTransfer record
      const transferRecord = {
        id: "tr-" + Date.now(),
        date: new Date().toISOString(),
        amount: amountVal,
        source: "bank" as const,
        cashierName: currentUser?.fullName || "كاشير عام",
        notes: language === "ar" ? "ترحيل من حساب البنك إلى الخزنة" : "Transfer from Bank Account to Vault"
      };

      const newTransfers = [transferRecord, ...vaultTransfers];
      setVaultTransfers(newTransfers);
      localStorage.setItem("pos_vault_transfers", JSON.stringify(newTransfers));

      // Save formal Audit Log for the history
      const remitLog: CashAuditLog = {
        id: "remit-bank-" + Date.now(),
        auditDate: new Date().toISOString(),
        periodType,
        dateFrom,
        dateTo,
        expectedCash: currentExpectedCash,
        expectedCard: currentExpectedCard,
        countedCash: currentExpectedCash, 
        countedCard: currentExpectedCard,
        cashDiscrepancy: 0,
        cardDiscrepancy: 0,
        notes: language === "ar"
          ? `🔄 ترحيل بنكي: ترحيل مبلغ ${amountVal.toFixed(2)} ${settings.currency} من البنك إلى الخزنة`
          : `🔄 Bank Remittance: Transferred ${amountVal.toFixed(2)} ${settings.currency} from bank to vault`,
        cashierName: currentUser?.fullName || "كاشير عام"
      };

      const updated = [remitLog, ...historicalLogs];
      setHistoricalLogs(updated);
      localStorage.setItem("pos_cash_audits", JSON.stringify(updated));

      setRemitAmount("");
      alert(language === "ar"
        ? `✅ تم ترحيل مبلغ ${amountVal.toFixed(2)} شيكل من البنك إلى الخزنة بنجاح!`
        : `✅ Remittance of ${amountVal.toFixed(2)} shk from bank to vault completed successfully!`
      );
    }
  };

  return (
    <div id="cash-audit-container" className="flex flex-col gap-6">
      
      {/* Upper Mode Switch Tabs */}
      <div className="flex border-b border-slate-200/40 pb-3 gap-4 select-none">
        <button
          id="btn-tab-new-audit"
          onClick={() => setActiveTab("new_audit")}
          className={`pb-2.5 px-4 text-sm font-extrabold cursor-pointer transition-all flex items-center gap-2 ${
            activeTab === "new_audit" 
              ? "border-b-2 border-slate-800 text-slate-800 scale-[1.01]" 
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          <RefreshCw className="w-4 h-4 text-blue-500 shrink-0" />
          <span>{language === "ar" ? "مطابقة وجرد الصندوق المالي" : "Live Cash Audit & Closeout"}</span>
        </button>
        <button
          id="btn-tab-audit-history"
          onClick={() => setActiveTab("history")}
          className={`pb-2.5 px-4 text-sm font-extrabold cursor-pointer transition-all flex items-center gap-2 ${
            activeTab === "history" 
              ? "border-b-2 border-slate-800 text-slate-800 scale-[1.01]" 
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{language === "ar" ? "سجل الجرودات المؤرشفة" : "Archived Audits Log"}</span>
        </button>
      </div>

      {/* 🚀 REAL-TIME SYSTEM CASH, VAULT & BANK/CARD BALANCES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Cash Drawer Balance */}
        <div className="bg-gradient-to-br from-emerald-50/50 to-teal-50/30 border border-emerald-500/20 rounded-2xl p-5 flex items-center justify-between shadow-xs">
          <div className="flex flex-col gap-1 text-right w-full">
            <span className="text-xs text-emerald-800 font-extrabold flex items-center justify-end gap-1.5 font-sans">
              <span>{language === "ar" ? "المبلغ الموجود الآن في درج كاشير المعرض" : "Expected Cashier Drawer Balance"}</span>
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            </span>
            <div className="flex items-baseline gap-1 mt-1 justify-end">
              <span className="text-xl md:text-2xl font-black font-mono text-emerald-950">
                {currentActualInDrawer_AllTime.toFixed(2)}
              </span>
              <span className="text-[10px] text-emerald-700 font-black font-sans uppercase">
                {settings.currency}
              </span>
            </div>
            <p className="text-[10px] text-emerald-600 font-bold block mt-1">
              {language === "ar" 
                ? "الحساب المالي: رصيد البداية + مبيعات نقداً + شيكات محصلة بالدرج - مصروفات كاش كاشير - مشتريات كاش كاشير - لم يتم ترحيلها بعد - شيكات صادرة مصدقة"
                : "Live math: Start float + cash sales + cleared cash checks - cashier expenses - cashier purchases - remittances"
              }
            </p>
          </div>
          <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-600 shadow-xs shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Safe Vault Balance */}
        <div className="bg-gradient-to-br from-indigo-50/50 to-purple-50/30 border border-indigo-500/20 rounded-2xl p-5 flex items-center justify-between shadow-xs">
          <div className="flex flex-col gap-1 text-right w-full">
            <span className="text-xs text-indigo-800 font-extrabold flex items-center justify-end gap-1.5 font-sans">
              <span>{language === "ar" ? "المبلغ المتوفر حالياً في صندوق الخزنة الرئيسي" : "Secure Safe Vault Balance"}</span>
              <span className="inline-block w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
            </span>
            <div className="flex items-baseline gap-1 mt-1 justify-end">
              <span className="text-xl md:text-2xl font-black font-mono text-indigo-950">
                {currentActualInVault_AllTime.toFixed(2)}
              </span>
              <span className="text-[10px] text-indigo-700 font-black font-sans uppercase">
                {settings.currency}
              </span>
            </div>
            <p className="text-[10px] text-indigo-600 font-bold block mt-1">
              {language === "ar" 
                ? "الحساب المالي: المبالغ المرحّلة من الكاشير والبنك + شيكات محصلة بالخزنة - المشتريات من الخزنة - مصروفات الخزنة"
                : "Live math: Remitted cashier & bank funds + cleared vault checks - vault purchases - vault expenses"
              }
            </p>
          </div>
          <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center text-indigo-600 shadow-xs shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Bank / Card Balance */}
        <div className="bg-gradient-to-br from-blue-50/50 to-indigo-50/30 border border-blue-500/15 rounded-2xl p-5 flex items-center justify-between shadow-xs">
          <div className="flex flex-col gap-1 text-right w-full">
            <span className="text-xs text-blue-800 font-extrabold flex items-center justify-end gap-1.5 font-sans">
              <span>{language === "ar" ? "المبلغ الموجود الآن في حساب البنك / الشبكة" : "Expected Bank & Card Balance"}</span>
              <span className="inline-block w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
            </span>
            <div className="flex items-baseline gap-1 mt-1 justify-end">
              <span className="text-xl md:text-2xl font-black font-mono text-blue-950">
                {currentActualInBank_AllTime.toFixed(2)}
              </span>
              <span className="text-[10px] text-blue-700 font-black font-sans uppercase">
                {settings.currency}
              </span>
            </div>
            <p className="text-[10px] text-blue-600 font-bold block mt-1">
              {language === "ar"
                ? "الحساب المالي: المبيعات بالشبكة والفيزا + شيكات محصلة بالبنك - المشتريات بالشبكة - المصروفات بالشبكة - ترحيلات البنك للخزنة - شيكات صادرة مصروفة من البنك"
                : "Live math: card/network sales + cleared bank checks - bank purchases - bank expenses - transferred to vault - cleared outgoing bank checks"
              }
            </p>
          </div>
          <div className="w-12 h-12 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-center text-blue-600 shadow-xs shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>
      </div>

      {activeTab === "new_audit" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT 4-COLUMNS PANEL: PARAMETERS & AUDITING INPUTS */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Parameters Control widget */}
            <GlassCard id="audit-parameters-panel" className="p-5 bg-white border border-slate-200">
              <div className="flex items-center gap-2 border-b pb-3.5 mb-4">
                <Calendar className="w-5 h-5 text-slate-500 shrink-0" />
                <h3 className="font-extrabold text-xs text-slate-850 uppercase">
                  {language === "ar" ? "محددات وفترة التصفية المالية" : "Reconciliation Filters"}
                </h3>
              </div>

              <div className="flex flex-col gap-4">
                {/* Fast presets buttons */}
                <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPeriodType("day")}
                    className={`py-1.5 text-[10px] font-black rounded-lg transition-all ${
                      periodType === "day" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {language === "ar" ? "آخر اليوم (EOD)" : "End of Day"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodType("week")}
                    className={`py-1.5 text-[10px] font-black rounded-lg transition-all ${
                      periodType === "week" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {language === "ar" ? "آخر الأسبوع" : "End of Week"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodType("custom")}
                    className={`py-1.5 text-[10px] font-black rounded-lg transition-all ${
                      periodType === "custom" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {language === "ar" ? "فترة مخصصة" : "Custom Range"}
                  </button>
                </div>

                {/* Custom Dates Inputs */}
                {periodType === "custom" && (
                  <div className="grid grid-cols-2 gap-3.5 animate-fade-in font-mono text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{language === "ar" ? "تاريخ البدء" : "From Date"}</label>
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:border-blue-400"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{language === "ar" ? "تاريخ الانتهاء" : "To Date"}</label>
                      <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:border-blue-400"
                      />
                    </div>
                  </div>
                )}

                {/* 💰 الأرصدة الافتتاحية للمنشأة ورأس المال التأسيسي */}
                <div className="bg-gradient-to-br from-indigo-50/75 to-blue-50/50 border border-indigo-500/20 rounded-2xl p-4 flex flex-col gap-3 text-right shadow-xs">
                  <div className="flex justify-between items-center border-b pb-2 mb-1">
                    <span className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>{language === "ar" ? "رأس المال والأرصدة الافتتاحية" : "Initial Capital & Start Balances"}</span>
                    </span>
                    <span className="text-[9px] bg-indigo-600 text-white font-extrabold px-2 py-0.5 rounded-full select-none">
                      {language === "ar" ? "تكوين رأس المال" : "Start Capital"}
                    </span>
                  </div>

                  <p className="text-[10px] text-slate-500 font-bold leading-relaxed">
                    {language === "ar"
                      ? "اضغط لتعديل رأس مال البداية الإجمالي (مثال: 20,000 شيكل) ومكان توزيعه في كاشير المعرض، وصندوق الخزنة، وحساب البنك."
                      : "Declare and allocate your startup capital (e.g., 20,000 Shk) between the cashier drawer, main safe vault, and bank."}
                  </p>

                  <div className="grid grid-cols-1 gap-2.5 mt-1">
                    {/* Drawer Start Cash */}
                    <div className="flex flex-col gap-1 text-right">
                      <label className="text-[10px] font-bold text-slate-500">
                        {language === "ar" ? "💸 رصيد البداية في كاشير المعرض" : "Drawer Starting Cash Float"}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          id="opening-drawer-balance-input"
                          className="w-full text-xs font-bold font-mono bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-right outline-none focus:border-indigo-500 text-slate-800"
                          placeholder="e.g. 1000"
                          value={openingBalance}
                          onChange={(e) => handleSaveOpening(parseFloat(e.target.value) || 0)}
                        />
                        <span className="absolute left-3 top-1.5 text-[9px] text-slate-400 font-black font-mono">
                          {settings.currency}
                        </span>
                      </div>
                    </div>

                    {/* Vault Start Cash */}
                    <div className="flex flex-col gap-1 text-right">
                      <label className="text-[10px] font-bold text-slate-500">
                        {language === "ar" ? "🏦 رصيد البداية في الخزنة الرئيسية" : "Vault Opening Balance"}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          id="opening-vault-balance-input"
                          className="w-full text-xs font-bold font-mono bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-right outline-none focus:border-indigo-500 text-slate-800"
                          placeholder="e.g. 15000"
                          value={vaultStartingBalance}
                          onChange={(e) => handleSaveVaultstarting(parseFloat(e.target.value) || 0)}
                        />
                        <span className="absolute left-3 top-1.5 text-[9px] text-slate-400 font-black font-mono">
                          {settings.currency}
                        </span>
                      </div>
                    </div>

                    {/* Bank Start Cash */}
                    <div className="flex flex-col gap-1 text-right">
                      <label className="text-[10px] font-bold text-slate-500">
                        {language === "ar" ? "💳 رصيد البداية في الحساب البنكي" : "Bank Account Starting Balance"}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          id="opening-bank-balance-input"
                          className="w-full text-xs font-bold font-mono bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-right outline-none focus:border-indigo-500 text-slate-800"
                          placeholder="e.g. 4000"
                          value={bankStartingBalance}
                          onChange={(e) => handleSaveBankstarting(parseFloat(e.target.value) || 0)}
                        />
                        <span className="absolute left-3 top-1.5 text-[9px] text-slate-400 font-black font-mono">
                          {settings.currency}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-1 bg-indigo-100/50 p-2 text-slate-700 rounded-xl border border-indigo-200 flex justify-between items-center text-[11px] font-bold">
                    <span>{language === "ar" ? "إجمالي رأس مال البداية:" : "Total Start Capital:"}</span>
                    <span className="font-extrabold text-indigo-700 font-mono text-xs">
                      {(openingBalance + vaultStartingBalance + bankStartingBalance).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} {settings.currency}
                    </span>
                  </div>
                </div>

                {/* Deduct expenses switch */}
                <label className="flex items-center gap-2.5 bg-slate-50 border border-slate-150 p-3 rounded-xl cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={deductExpenses}
                    onChange={(e) => setDeductExpenses(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-450"
                  />
                  <div className="flex flex-col text-right">
                    <span className="text-[11px] font-black text-slate-700">{language === "ar" ? "خصم المصروفات المدفوعة نقداً تلقائياً" : "Deduct cash expenses automatically"}</span>
                    <span className="text-[9px] text-slate-400 font-bold block mt-0.5">
                      {language === "ar" ? "مفيد لدقة حساب الكاش المتبقي عند الجرد بالدرج" : "Critical for exact in-drawer cash matching calculations"}
                    </span>
                  </div>
                </label>
              </div>
            </GlassCard>

            {/* LIVE COUNTING AUDIT INPUT FORM */}
            <GlassCard id="audit-counting-input-form" className="p-5 bg-white border border-slate-200">
              <div className="flex items-center gap-2 border-b pb-3.5 mb-4">
                <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0" />
                <h3 className="font-extrabold text-xs text-slate-850 uppercase">
                  {language === "ar" ? "نموذج تسجيل الجرد الفعلي الفعلي" : "Record Hand-Counted Ledger"}
                </h3>
              </div>

              <form onSubmit={handleSaveAudit} className="flex flex-col gap-4">
                {/* cash counted */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-extrabold text-slate-500 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{language === "ar" ? "مجموع المبالغ النقدية بالدرج فعلاً (Counted Cash)" : "Actual Counted Cash In Hand *"}</span>
                  </label>
                  <div className="relative">
                    <input
                      id="actual-counted-cash-field"
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder="0.00"
                      value={countedCash}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) {
                          setCountedCash(val);
                        }
                      }}
                      className="w-full text-sm font-black font-mono bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pb-3 text-slate-800 outline-none focus:border-blue-400 focus:bg-white focus:ring-1 focus:ring-blue-400 transition-all shadow-[inset_1px_1px_2px_rgba(0,0,0,0.02)] pl-14"
                    />
                    <span className="absolute left-3.5 top-3.5 font-sans font-bold text-slate-400 text-[10px] uppercase">
                      {settings.currency}
                    </span>
                  </div>
                </div>

                {/* card / bank counted */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-extrabold text-slate-500 flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>{language === "ar" ? "المبالغ المودعة بالبنك / حساب الشبكة (Bank / Card)" : "Actual Bank Account Ledger / Cards *"}</span>
                  </label>
                  <div className="relative">
                    <input
                      id="actual-counted-card-field"
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder="0.00"
                      value={countedCard}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) {
                          setCountedCard(val);
                        }
                      }}
                      className="w-full text-sm font-black font-mono bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pb-3 text-slate-800 outline-none focus:border-blue-400 focus:bg-white focus:ring-1 focus:ring-blue-400 transition-all shadow-[inset_1px_1px_2px_rgba(0,0,0,0.02)] pl-14"
                    />
                    <span className="absolute left-3.5 top-3.5 font-sans font-bold text-slate-400 text-[10px] uppercase">
                      {settings.currency}
                    </span>
                  </div>
                </div>

                {/* Audit remarks / description */}
                <div>
                  <GlassInput
                    id="audit-description-field"
                    label={language === "ar" ? "ملاحظات وتفسيرات جرد الخزينة" : "Audit Remarks / Explanations"}
                    placeholder={language === "ar" ? "مثال: تطابق تام، فروقات بسيطة بسبب طوابع الإرجاع..." : "e.g. perfect matching, simple change discrepancy..."}
                    value={auditNotes}
                    onChange={(e) => setAuditNotes(e.target.value)}
                  />
                </div>

                {/* Submitting */}
                <GlassButton
                  id="btn-submit-cash-audit"
                  type="submit"
                  variant="primary"
                  className="w-full h-11 text-xs font-bold gap-2 mt-2 hover:scale-[1.01]"
                >
                  <ShieldCheck className="w-4.5 h-4.5 shrink-0" />
                  <span>{language === "ar" ? "ترحيل واعتماد الجرد المالي للأرشيف" : "Deduct Drawer, Finalize & Archive Audit"}</span>
                </GlassButton>
              </form>
            </GlassCard>

            {/* 💸 AUTOMATED REMITTANCE & CLOSEOUT METHOD */}
            <GlassCard id="audit-remittance-panel" className="p-5 bg-gradient-to-br from-indigo-50/10 via-white to-blue-50/10 border border-slate-200">
              <div className="flex items-center gap-2 border-b pb-3.5 mb-4 font-sans text-right" dir="rtl">
                <RefreshCw className="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 className="font-extrabold text-xs text-slate-850 uppercase">
                  {language === "ar" ? "ترحيل النقود والمبيعات إلى الخزنة" : "Remit Funds to Safe Vault"}
                </h3>
              </div>

              <div className="flex flex-col gap-2 mb-4 text-xs font-sans text-right" dir="rtl">
                <div className="flex justify-between items-center text-slate-705 p-3 bg-indigo-50/40 border border-indigo-100 rounded-xl leading-relaxed">
                  <span className="font-bold">🔒 {language === "ar" ? "رصيد الخزنة الحالي المتوقع:" : "Expected Vault Balance:"}</span>
                  <span className="font-black font-mono text-indigo-750 text-sm">
                    {metrics.expectedVaultBalance.toFixed(2)} {settings.currency}
                  </span>
                </div>
              </div>

              <form onSubmit={handleExecuteRemit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5 font-sans text-right" dir="rtl">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase">
                    {language === "ar" ? "مصدر سحب الأموال للترحيل:" : "Remit Source Fund"}
                  </label>
                  <select
                    id="remit-source-selector"
                    value={remitSource}
                    onChange={(e) => setRemitSource(e.target.value as "cashier" | "bank")}
                    className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 outline-none focus:border-blue-400 transition-all cursor-pointer h-10"
                  >
                    <option value="cashier">💵 {language === "ar" ? `درج كاشير المعرض (${metrics.expectedCashInDrawer.toFixed(2)} ${settings.currency})` : `Cashier Drawer (${metrics.expectedCashInDrawer.toFixed(2)} ${settings.currency})`}</option>
                    <option value="bank">💳 {language === "ar" ? `حساب البنك / الشبكة (${metrics.expectedCardInBank.toFixed(2)} ${settings.currency})` : `Bank / Network (${metrics.expectedCardInBank.toFixed(2)} ${settings.currency})`}</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 text-right font-sans" dir="rtl">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase">
                    {language === "ar" ? "المبلغ المراد ترحيله إلى الخزنة العامة:" : "Transfer Amount To Safe"}
                  </label>
                  <div className="relative">
                    <input
                      id="remit-amount-field"
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder={language === "ar" ? "مثال: 1000" : "e.g. 1000"}
                      value={remitAmount}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) {
                          setRemitAmount(val);
                        }
                      }}
                      className="w-full text-sm font-black font-mono bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pb-3 text-slate-800 outline-none focus:border-blue-400 focus:bg-white focus:ring-1 focus:ring-blue-400 transition-all pl-14"
                    />
                    <span className="absolute left-3.5 top-3.5 font-sans font-bold text-slate-400 text-[10px] uppercase">
                      {settings.currency}
                    </span>
                  </div>
                </div>

                {/* Live automatic calculation helper */}
                {parseFloat(remitAmount) > 0 && (
                  <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3 text-[11px] font-semibold text-blue-900 flex flex-col gap-1.5 leading-relaxed text-right animate-fade-in-down font-sans" dir="rtl">
                    <div className="flex justify-between">
                      <span>📥 المبلغ المقرر ترحيله إلى الخزنة:</span>
                      <span className="font-black font-mono text-indigo-700">{parseFloat(remitAmount).toFixed(2)} {settings.currency}</span>
                    </div>
                    <div className="flex justify-between border-t border-dashed border-blue-250 pt-1.5 mt-0.5 text-slate-800">
                      <span>📦 الرصيد المتبقي بالجهة المحددة:</span>
                      <span className="font-black font-mono text-slate-900">
                        {Math.max(0, (remitSource === "cashier" ? metrics.expectedCashInDrawer : metrics.expectedCardInBank) - (parseFloat(remitAmount) || 0)).toFixed(2)} {settings.currency}
                      </span>
                    </div>
                    <div className="flex justify-between text-indigo-900 pt-1 border-t border-slate-150 mt-1">
                      <span>🔒 رصيد الخزنة الجديد المتوقع:</span>
                      <span className="font-black font-mono">
                        {(metrics.expectedVaultBalance + (parseFloat(remitAmount) || 0)).toFixed(2)} {settings.currency}
                      </span>
                    </div>
                  </div>
                )}

                <GlassButton
                  id="btn-execute-remit"
                  type="submit"
                  variant="primary"
                  className="w-full h-11 text-xs font-black gap-2 bg-indigo-600 hover:bg-indigo-700 text-white mt-1 hover:scale-[1.01]"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>{language === "ar" ? "تنفيذ الترحيل الفوري للخزنة" : "Execute Remittance to Vault"}</span>
                </GlassButton>
              </form>
            </GlassCard>

            {/* 🔒 SAFE VAULT REMITTANCE ACTIVITIES LEDGER */}
            <GlassCard id="vault-transfers-ledger" className="p-4 bg-white border border-slate-200 mt-4 text-right font-sans" dir="rtl">
              <div className="flex items-center justify-between border-b pb-2.5 mb-3">
                <span className="text-[10px] font-extrabold text-slate-400 block uppercase">
                  {language === "ar" ? "سجل ترحيلات الخزنة الأخيرة" : "Vault Transfers ledger"}
                </span>
                <span className="text-[9px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold font-mono">
                  {vaultTransfers.length} {language === "ar" ? "عملية" : "items"}
                </span>
              </div>

              {vaultTransfers.length === 0 ? (
                <div className="text-center py-5 text-slate-400 font-bold text-xs">
                  {language === "ar" ? "لا توجد عمليات ترحيل للخزنة حالياً." : "No current vault transfers recorded."}
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                  {vaultTransfers.slice(0, 5).map((tr) => (
                    <div key={tr.id} className="flex justify-between items-center p-2.5 bg-slate-50/70 border border-slate-150 rounded-xl hover:bg-slate-50 text-[11px] font-semibold font-sans">
                      <div className="flex flex-col text-right">
                        <span className="text-slate-800 font-extrabold text-xs">
                          {tr.source === "cashier" ? " 💸 ترحيل من درج الكاشير" : " 💳 ترحيل من حساب البنك"}
                        </span>
                        <span className="text-[9px] text-slate-400 font-bold font-mono mt-0.5">
                          {new Date(tr.date).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold font-mono text-indigo-750 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                          +{tr.amount.toFixed(2)} {settings.currency}
                        </span>
                        <button
                          onClick={() => handleDeleteTransfer(tr.id)}
                          className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded cursor-pointer transition-colors"
                          title={language === "ar" ? "إلغاء الترحيل وإرجاع المبلغ" : "Revert transfer"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

          </div>

          {/* RIGHT 8-COLUMNS PANEL: LIVE DISCREPANCIES & REAL-TIME RECONCILIATIONS VIEW */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* Realtime Discrepancy Board comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* CASHDRAWER STATUS BOX */}
              <GlassCard id="audit-cash-comparison-box" className="p-5 bg-white border border-slate-200 relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold text-slate-400 block uppercase">
                    {language === "ar" ? "صندوق النقد (الكاش بالدرج)" : "CASH DRAWER RECON"}
                  </span>
                  <DollarSign className="w-5 h-5 text-emerald-500 shrink-0" />
                </div>

                <div className="flex flex-col gap-2 font-mono">
                  <div className="flex justify-between text-xs font-bold text-slate-500">
                    <span>{language === "ar" ? "الكاش المقيد بالنظام:" : "Expected System Cash:"}</span>
                    <span>{metrics.expectedCashInDrawer.toFixed(2)} {settings.currency}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-800">
                    <span>{language === "ar" ? "الكاش الفعلي المدخل:" : "Counted Drawer Cash:"}</span>
                    <span className="font-extrabold text-slate-900">
                      {countedCash ? parseFloat(countedCash).toFixed(2) : "0.00"} {settings.currency}
                    </span>
                  </div>
                  
                  {/* Dynamic cash discrepancy meter */}
                  <div className="border-t border-dashed border-slate-200 pt-2.5 mt-1">
                    {countedCash ? (
                      (() => {
                        const diff = parseFloat(countedCash) - metrics.expectedCashInDrawer;
                        if (Math.abs(diff) < 0.05) {
                          return (
                            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 text-[10px] font-black py-1 px-3 rounded-lg flex items-center gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>تطابق تام! الفارق المالي صفر.</span>
                            </div>
                          );
                        } else if (diff < 0) {
                          return (
                            <div className="bg-rose-500/10 border border-slate-200 text-rose-700 text-[10px] font-black py-1 px-3 rounded-lg flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 animate-bounce" />
                              <span>عجز بالخزينة بقيمة {Math.abs(diff).toFixed(2)} {settings.currency}</span>
                            </div>
                          );
                        } else {
                          return (
                            <div className="bg-amber-500/10 border border-slate-200 text-amber-700 text-[10px] font-black py-1 px-3 rounded-lg flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>زيادة غير مبررة بقيمة {diff.toFixed(2)} {settings.currency}</span>
                            </div>
                          );
                        }
                      })()
                    ) : (
                      <span className="text-[9px] text-slate-400 block font-sans font-bold">
                        {language === "ar" ? "بانتظار إدخال الجرد الفعلي للكاش بالدرج للمقارنة والتحليل" : "Fill counted input above to trigger variance calculation"}
                      </span>
                    )}
                  </div>
                </div>
              </GlassCard>

              {/* CARD RECON STATUS BOX */}
              <GlassCard id="audit-card-comparison-box" className="p-5 bg-white border border-slate-200 relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-extrabold text-slate-400 block uppercase">
                    {language === "ar" ? "حساب البنك (البطاقات والحوالات)" : "BANK & NETWORK LEDGER"}
                  </span>
                  <CreditCard className="w-5 h-5 text-blue-500 shrink-0" />
                </div>

                <div className="flex flex-col gap-2 font-mono">
                  <div className="flex justify-between text-xs font-bold text-slate-500">
                    <span>{language === "ar" ? "الشبكة المقيدة بالنظام:" : "Expected System Cards:"}</span>
                    <span>{metrics.expectedCardInBank.toFixed(2)} {settings.currency}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-800">
                    <span>{language === "ar" ? "رصيد البنك والبطاقات المدخل:" : "Counted Card Balance:"}</span>
                    <span className="font-extrabold text-slate-900">
                      {countedCard ? parseFloat(countedCard).toFixed(2) : "0.00"} {settings.currency}
                    </span>
                  </div>
                  
                  {/* Dynamic bank discrepancy meter */}
                  <div className="border-t border-dashed border-slate-200 pt-2.5 mt-1">
                    {countedCard ? (
                      (() => {
                        const diff = parseFloat(countedCard) - metrics.expectedCardInBank;
                        if (Math.abs(diff) < 0.05) {
                          return (
                            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 text-[10px] font-black py-1 px-3 rounded-lg flex items-center gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>تطابق تام! الفارق البنكي صفر.</span>
                            </div>
                          );
                        } else if (diff < 0) {
                          return (
                            <div className="bg-rose-500/10 border border-slate-200 text-rose-700 text-[10px] font-black py-1 px-3 rounded-lg flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 animate-bounce" />
                              <span>عجز ببيان الشبكة بقيمة {Math.abs(diff).toFixed(2)} {settings.currency}</span>
                            </div>
                          );
                        } else {
                          return (
                            <div className="bg-amber-500/10 border border-slate-200 text-amber-700 text-[10px] font-black py-1 px-3 rounded-lg flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>رصيد بنكي زائد بقيمة {diff.toFixed(2)} {settings.currency}</span>
                            </div>
                          );
                        }
                      })()
                    ) : (
                      <span className="text-[9px] text-slate-400 block font-sans font-bold">
                        {language === "ar" ? "بانتظار إدخال بيان الإيداع والبطاقات بالبوابات للمطابقة" : "Fill card input above to trigger bank variance calculations"}
                      </span>
                    )}
                  </div>
                </div>
              </GlassCard>

            </div>

            {/* EXPANDED DETAILED SALES & RECENTLY LOGGED TRANSACTIONS SHEET */}
            <GlassCard id="audit-period-breakdown-details" className="p-5 bg-white border border-slate-200 flex-1 flex flex-col gap-4">
              <div className="flex justify-between items-center border-b pb-3.5">
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800">
                    {language === "ar" ? "تفاصيل الحركة المالية للفترة المفتوحة" : "Live Transaction Stream For Reconciliation"}
                  </h3>
                  <span className="text-[10px] text-slate-400 font-bold block mt-0.5">
                    {language === "ar" ? `تحليل الفواتير المسجلة من ${dateFrom} إلى ${dateTo}` : `Viewing parsed invoices from ${dateFrom} to ${dateTo}`}
                  </span>
                </div>
                <div className="flex gap-2 font-mono">
                  <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 font-extrabold text-[10px] px-2.5 py-1 rounded-lg">
                    {metrics.filteredSales.length} {language === "ar" ? "عمليات بيع" : "sales"}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 font-extrabold text-[10px] px-2.5 py-1 rounded-lg">
                    {metrics.filteredExpenses.length} {language === "ar" ? "مصروفات" : "exp"}
                  </span>
                </div>
              </div>

              {/* Transactions grid list split */}
              <div className="flex flex-col gap-4 max-h-[300px] overflow-y-auto">
                <div className="flex flex-col gap-1.5 select-none text-[10px]">
                  
                  {/* Sales list */}
                  <h4 className="font-extrabold text-xs text-slate-700 bg-slate-100/50 px-2 py-1.5 rounded mb-1 border-r-2 border-slate-800">
                    {language === "ar" ? "مبيعات الفترة" : "Invoices Stream"}
                  </h4>
                  {metrics.filteredSales.length > 0 ? (
                    metrics.filteredSales.map((s) => (
                      <div key={s.id} className="flex justify-between items-center p-2.5 border-b hover:bg-slate-50 text-slate-650 font-semibold font-mono">
                        <div>
                          <span className="text-slate-800 font-black block">{s.invoiceNumber}</span>
                          <span className="text-[9px] text-slate-400 font-bold block mt-0.5">{s.cashier} | {s.date.slice(11, 16)}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-900 font-extrabold block">{s.total.toFixed(2)} {settings.currency}</span>
                          <span className="text-[9px] text-indigo-650 bg-indigo-50 px-1 py-0.5 border border-indigo-100/40 rounded uppercase font-bold mt-1 inline-block">
                            {s.paymentMethod === "cash" ? "💸 نقد" : s.paymentMethod === "card" ? "💳 كرت" : "🧩 مشترك"}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-slate-400 font-bold">
                      {language === "ar" ? "لا توجد أي فواتير مسجلة في هذا النطاق" : "No invoices registered in this date range"}
                    </div>
                  )}

                  {/* Expenses list */}
                  <h4 className="font-extrabold text-xs text-slate-700 bg-slate-100/50 px-2 py-1.5 rounded mt-3 mb-1 border-r-2 border-amber-500">
                    {language === "ar" ? "مصروفات الفترة" : "Expenses Registered"}
                  </h4>
                  {metrics.filteredExpenses.length > 0 ? (
                    metrics.filteredExpenses.map((exp) => (
                      <div key={exp.id} className="flex justify-between items-center p-2.5 border-b hover:bg-slate-50 text-slate-650 font-semibold font-mono">
                        <div>
                          <span className="text-slate-800 font-black block">{exp.title}</span>
                          <span className="text-[9px] text-slate-400 font-bold block mt-0.5">{exp.date}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-red-700 font-extrabold block">-{exp.amount.toFixed(2)} {settings.currency}</span>
                          <span className="text-[9px] text-red-650 bg-red-50 px-1.5 py-0.5 border border-red-100/40 rounded uppercase font-extrabold mt-1 inline-block">
                            {language === "ar" ? "مصروف" : "Expense"}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-slate-400 font-bold">
                      {language === "ar" ? "لا توجد مصروفات مسجلة في هذا النطاق" : "No expenses registered in this date range"}
                    </div>
                  )}

                </div>
              </div>

            </GlassCard>

          </div>

        </div>
      ) : (
        /* DATABASE ARCHIVED HISTORIC LOGS LIST */
        <GlassCard id="historical-audit-logs-card" className="p-5 bg-white border border-slate-200">
          <div className="border-b pb-3 mb-4 flex justify-between items-center">
            <div>
              <h3 className="font-extrabold text-sm text-slate-800">
                {language === "ar" ? "أرشيف تصفية الصندوق ومطابقة الخزائن التاريخي" : "Archived Cash Auditor's Historical Logs"}
              </h3>
              <p className="text-[10px] text-slate-400 font-bold block mt-0.5">
                {language === "ar" ? "مخزن الحسابات المقفلة والمرسمة من قبل الإدارة والمحاسبين" : "Audited sessions list compiled and signed by general staff and managers"}
              </p>
            </div>
            <div className="text-[10px] font-black font-mono text-indigo-700 bg-indigo-50 px-3 py-1 rounded">
              {historicalLogs.length} {language === "ar" ? "جلسة جرد مؤرشفة" : "sessions archived"}
            </div>
          </div>

          <div className="overflow-x-auto w-full select-none">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "تاريخ الجرد والمؤلف" : "Reconciliation Date / Auditor"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "نطاق المبيعات" : "Audited Period"}</th>
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "الكاش المتوقع / الفعلي" : "Exp vs Counted Cash"}</th>
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "الشبكة المتوقع / الفعلي" : "Exp vs Counted Card"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "فارق الكاش" : "Cash Variance"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "فارق الشبكة" : "Card Variance"}</th>
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "الحالة والبيان" : "Status & Note"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "أمر" : "Cmd"}</th>
                </tr>
              </thead>
              <tbody>
                {historicalLogs.map((log) => {
                  const absoluteCashDiff = log.cashDiscrepancy;
                  const absoluteCardDiff = log.cardDiscrepancy;

                  return (
                    <tr key={log.id} className="border-b border-slate-200/20 hover:bg-slate-50/50 text-slate-700 font-semibold text-[11px] leading-relaxed font-mono">
                      <td className="py-3 px-3 text-right ltr:text-left font-bold text-slate-900 max-w-[150px] truncate">
                        <div className="flex flex-col font-sans">
                          <span className="font-bold font-mono text-slate-800 text-[10px] block">{new Date(log.auditDate).toLocaleString()}</span>
                          <span className="text-[9px] text-slate-400 font-bold flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-indigo-400" />
                            <span>بواسطة: {log.cashierName}</span>
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-600 block max-w-[130px] truncate mt-2">
                        {log.dateFrom === log.dateTo ? log.dateFrom : `${log.dateFrom} ⇄ ${log.dateTo}`}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500">
                        {log.expectedCash.toFixed(2)} / <strong className="text-slate-800">{log.countedCash.toFixed(2)}</strong>
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500">
                        {log.expectedCard.toFixed(2)} / <strong className="text-slate-800">{log.countedCard.toFixed(2)}</strong>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {Math.abs(absoluteCashDiff) < 0.05 ? (
                          <span className="text-emerald-700 font-extrabold bg-emerald-50 px-2 py-0.5 border border-emerald-100 rounded text-[10px]">
                            {language === "ar" ? "متطابق" : "Perfect"}
                          </span>
                        ) : absoluteCashDiff < 0 ? (
                          <span className="text-rose-700 font-black bg-rose-50 px-2 py-0.5 border border-rose-100 rounded text-[10px]" title="عجز">
                            {absoluteCashDiff.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-black bg-amber-50 px-2 py-0.5 border border-amber-100 rounded text-[10px]" title="زيادة">
                            +{absoluteCashDiff.toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {Math.abs(absoluteCardDiff) < 0.05 ? (
                          <span className="text-emerald-700 font-extrabold bg-emerald-50 px-2 py-0.5 border border-emerald-100 rounded text-[10px]">
                            {language === "ar" ? "متطابق" : "Perfect"}
                          </span>
                        ) : absoluteCardDiff < 0 ? (
                          <span className="text-rose-700 font-black bg-rose-50 px-2 py-0.5 border border-rose-100 rounded text-[10px]" title="عجز">
                            {absoluteCardDiff.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-black bg-amber-50 px-2 py-0.5 border border-amber-100 rounded text-[10px]" title="زيادة">
                            +{absoluteCardDiff.toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right max-w-[130px] truncate font-sans text-slate-500">
                        {log.notes || "-"}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center gap-1 px-1 justify-center">
                          <button
                            id={`btn-print-audit-${log.id}`}
                            onClick={() => setSelectedLogForPrint(log)}
                            className="p-1 px-2 text-indigo-650 bg-indigo-50/70 hover:bg-indigo-100 rounded transition-colors cursor-pointer"
                            title={language === "ar" ? "معاينة وطباعة التقرير" : "Print report"}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            id={`btn-delete-audit-${log.id}`}
                            onClick={() => handleDeleteAudit(log.id)}
                            className="p-1 px-2 text-rose-600 bg-rose-50/70 hover:bg-rose-100 rounded transition-colors cursor-pointer"
                            title={language === "ar" ? "حذف" : "Delete"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {historicalLogs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400 font-extrabold text-xs">
                      {language === "ar" ? "لا توجد أي جلسات جرد مؤرشفة مسبقاً" : "No historical cash drawer audit logs archived in this system yet"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}


      {/* 📃 DETAILED VIEW & PRINT MODAL OVERLAY FOR CASH RECON RECEIPT */}
      {selectedLogForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs select-none">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 border shadow-2xl relative font-sans leading-relaxed text-right">
            
            {/* Close trigger button */}
            <button
              onClick={() => setSelectedLogForPrint(null)}
              className="absolute top-4 left-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              ×
            </button>

            {/* Print body container */}
            <div id="print-area-cash-audit-receipt" className="flex flex-col gap-4 text-xs">
              
              {/* Header banner */}
              <div className="text-center font-bold pb-3 border-b border-dashed border-slate-300">
                <div className="w-10 h-10 rounded-xl bg-slate-100/80 border flex items-center justify-center font-black text-slate-655 text-xs mx-auto mb-1.5 uppercase font-mono">POS</div>
                <h2 className="text-sm font-black tracking-tight">{settings.storeName}</h2>
                <span className="text-[9px] font-bold text-slate-400 block mt-0.5">{settings.storeAddress}</span>
                <span className="inline-block mt-3 bg-slate-100 px-3 py-1 text-[8px] font-black text-slate-700 rounded-md">سند جرد وتسوية خزينة كاش / Draw Audit Roll</span>
              </div>

              {/* Sub-meta */}
              <div className="flex flex-col gap-1.5 font-mono text-[9px] bg-slate-50 border p-3 rounded-xl block leading-relaxed text-slate-550 border-slate-300/40">
                <div className="flex justify-between">
                  <span>سند رقم:</span>
                  <span className="font-extrabold text-slate-800">{selectedLogForPrint.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>تاريخ الجرد:</span>
                  <span className="font-extrabold text-slate-800">{new Date(selectedLogForPrint.auditDate).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>الفترة المشمولة بالجرد:</span>
                  <span className="font-extrabold text-slate-800">{selectedLogForPrint.dateFrom} ⇄ {selectedLogForPrint.dateTo}</span>
                </div>
                <div className="flex justify-between">
                  <span>المحاسب المسؤول:</span>
                  <span className="font-extrabold text-slate-800 font-sans">{selectedLogForPrint.cashierName}</span>
                </div>
              </div>

              {/* Breakdown Ledger values */}
              <div className="flex flex-col gap-2 font-mono text-[10px] text-slate-600 font-semibold mt-1">
                <div className="flex justify-between border-b pb-1">
                  <span>البيان المالي</span>
                  <span>النظامي المتوقع</span>
                  <span>الفعلي المحسوب</span>
                </div>
                
                {/* Cash in hand row */}
                <div className="flex justify-between text-slate-800">
                  <span>💵 نقد الكاش (بالصندوق):</span>
                  <span>{selectedLogForPrint.expectedCash.toFixed(2)} {settings.currency}</span>
                  <span className="font-black text-slate-900">{selectedLogForPrint.countedCash.toFixed(2)} {settings.currency}</span>
                </div>

                {/* Card deposits row */}
                <div className="flex justify-between text-slate-800">
                  <span>💳 حساب البنك (الشبكة):</span>
                  <span>{selectedLogForPrint.expectedCard.toFixed(2)} {settings.currency}</span>
                  <span className="font-black text-slate-900">{selectedLogForPrint.countedCard.toFixed(2)} {settings.currency}</span>
                </div>

                <div className="border-t border-dashed border-slate-300 pt-2.5 mt-2 flex flex-col gap-1.5 bg-slate-50 p-2.5 rounded-lg border">
                  
                  {/* cash deviation */}
                  <div className="flex justify-between font-bold text-[10px]">
                    <span className="text-slate-500 font-sans">فارق النقد بالكاش (D_Cash):</span>
                    {Math.abs(selectedLogForPrint.cashDiscrepancy) < 0.05 ? (
                      <span className="text-emerald-700 font-black">✓ متطابق تماماً</span>
                    ) : selectedLogForPrint.cashDiscrepancy < 0 ? (
                      <span className="text-rose-700 font-black">عجز بقيمة {selectedLogForPrint.cashDiscrepancy.toFixed(2)} {settings.currency}</span>
                    ) : (
                      <span className="text-amber-700 font-black">زيادة بقيمة +{selectedLogForPrint.cashDiscrepancy.toFixed(2)} {settings.currency}</span>
                    )}
                  </div>

                  {/* card deviation */}
                  <div className="flex justify-between font-bold text-[10px]">
                    <span className="text-slate-500 font-sans">فارق الشبكة والبنك (D_Bank):</span>
                    {Math.abs(selectedLogForPrint.cardDiscrepancy) < 0.05 ? (
                      <span className="text-emerald-700 font-black">✓ متطابق تماماً</span>
                    ) : selectedLogForPrint.cardDiscrepancy < 0 ? (
                      <span className="text-rose-700 font-black">عجز بقيمة {selectedLogForPrint.cardDiscrepancy.toFixed(2)} {settings.currency}</span>
                    ) : (
                      <span className="text-amber-700 font-black">زيادة بقيمة +{selectedLogForPrint.cardDiscrepancy.toFixed(2)} {settings.currency}</span>
                    )}
                  </div>

                </div>
              </div>

              {/* Remarks block */}
              {selectedLogForPrint.notes && (
                <div className="bg-slate-50/50 p-2.5 rounded-lg border text-[9px] text-slate-500 font-sans leading-relaxed">
                  <strong className="text-slate-700 block font-bold mb-1">ملاحظة الكاشير / التدقيق المالي:</strong>
                  {selectedLogForPrint.notes}
                </div>
              )}

              {/* Signatures */}
              <div className="grid grid-cols-2 text-center gap-4 mt-8 font-bold text-[9px] text-slate-450 uppercase border-t pt-4">
                <div>
                  <span className="block border-b border-slate-200 h-6"></span>
                  <span className="block mt-1">توقيع المحاسب المسؤول</span>
                </div>
                <div>
                  <span className="block border-b border-slate-200 h-6"></span>
                  <span className="block mt-1">توقيع منسق الحسابات والمدير</span>
                </div>
              </div>

            </div>

            {/* Print Trigger & cancel buttons */}
            <div className="flex gap-3 justify-end mt-6">
              <GlassButton
                id="btn-dismiss-audit-print"
                onClick={() => setSelectedLogForPrint(null)}
              >
                {language === "ar" ? "إغلاق" : "Close"}
              </GlassButton>
              <GlassButton
                id="btn-execute-audit-print"
                variant="primary"
                onClick={() => {
                  window.print();
                }}
                className="gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>{language === "ar" ? "طباعة السند" : "Print Roll"}</span>
              </GlassButton>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
