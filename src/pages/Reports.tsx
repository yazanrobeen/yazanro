/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { GlassInput } from "../components/GlassInput";
import { UserRole } from "../types";
import { 
  Calendar, Users, DollarSign, Download, Printer, 
  Eye, FileText, Check, ShieldAlert, FileMinus,
  Trash2, Edit, Plus, Minus, Save, X, Sparkles, RefreshCw, AlertTriangle, TrendingUp, Activity
} from "lucide-react";

export const Reports: React.FC = () => {
  const { 
    sales, products, users, currentUser, settings, damagedItems, deleteSale, 
    updateSale, returnSale, customers, expenses, purchaseOrders, employeePayments, updateSettings,
    deletedTransactions, restoreTransaction, clearDeletedTransactions, permanentlyDeleteTransaction,
    checks, shippingOrders, suppliers, employees
  } = usePos();
  const { t, language } = useLanguage();

  // Role Protection check
  const isCashier = currentUser?.role === UserRole.CASHIER;

  // Summary Report states
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [printChoice, setPrintChoice] = useState<"thermal" | "a4">(settings.printMode);

  // Search Filter State variables
  const today = new Date();
  const weekAgo = new Date();
  weekAgo.setDate(today.getDate() - 7);

  const [dateFrom, setDateFrom] = useState(weekAgo.toISOString().slice(0, 10));
  const [dateTo, setDateTo] = useState(today.toISOString().slice(0, 10));
  const [showAllSales, setShowAllSales] = useState(false);
  const [cashierFilter, setCashierFilter] = useState("all");

  // Detailed selected invoice modal view
  const [viewingSale, setViewingSale] = useState<any | null>(null);

  // New edit state hook variables
  const [isEditing, setIsEditing] = useState(false);
  const [editItems, setEditItems] = useState<any[]>([]);
  const [editPaymentMethod, setEditPaymentMethod] = useState<any>("cash");
  const [editCustomerId, setEditCustomerId] = useState<string>("");
  const [editNotes, setEditNotes] = useState<string>("");
  const [editDiscount, setEditDiscount] = useState<number>(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showReturnConfirm, setShowReturnConfirm] = useState(false);
  const [isRecycleBinOpen, setIsRecycleBinOpen] = useState(false);
  const [recycleStatus, setRecycleStatus] = useState<{ success?: boolean; msg: string } | null>(null);
  const [activeReportTab, setActiveReportTab] = useState<"ledger" | "ai_analytics">("ledger");
  const [activeLedgerTab, setActiveLedgerTab] = useState<"all" | "sales" | "purchases" | "expenses" | "checks" | "shipping" | "employees">("all");
  
  // 🧠 AI SMART ANALYTICS STATE HOOKS
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiAnalysisResults, setAiAnalysisResults] = useState<any>(null);
  const [aiStepText, setAiStepText] = useState("");

  const startEditing = (sale: any) => {
    setIsEditing(true);
    setEditItems(sale.items.map((it: any) => ({ ...it })));
    setEditPaymentMethod(sale.paymentMethod);
    setEditCustomerId(sale.customerId || "c-1");
    setEditNotes(sale.notes || "");
    setEditDiscount(sale.discountAmount || 0);
  };

  const handleSaveEdit = () => {
    if (editItems.length === 0) {
      alert(language === "ar" ? "لا يمكن حفظ فاتورة فارغة بدون منتجات!" : "Cannot save an empty invoice!");
      return;
    }

    const recalculatedSubtotal = editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const recalculatedDiscountAmount = Number(editDiscount) || 0;
    const finalAfterDiscount = Math.max(0, recalculatedSubtotal - recalculatedDiscountAmount);
    const recalculatedTaxAmount = Number((finalAfterDiscount * (settings.taxRate / 100)).toFixed(2));
    const recalculatedTotal = Number((finalAfterDiscount + recalculatedTaxAmount).toFixed(2));

    const updatedSaleObj = {
      ...viewingSale,
      items: editItems,
      customerId: editCustomerId,
      paymentMethod: editPaymentMethod,
      notes: editNotes,
      subtotal: recalculatedSubtotal,
      discountAmount: recalculatedDiscountAmount,
      taxAmount: recalculatedTaxAmount,
      total: recalculatedTotal
    };

    updateSale(updatedSaleObj);
    setViewingSale(updatedSaleObj);
    setIsEditing(false);
  };

  const handleDeleteSale = (saleId: string) => {
    setShowDeleteConfirm(true);
  };

  if (isCashier) {
    return (
      <div id="reports-role-restriction-panel" className="min-h-[460px] flex items-center justify-center p-4">
        <GlassCard id="unauth-reports-popup" className="max-w-md w-full border-rose-300/30 text-center flex flex-col items-center gap-5 p-8 shadow-[8px_8px_20px_rgba(244,63,94,0.1)]">
          <div className="p-4 bg-rose-500/10 text-rose-500 rounded-2xl">
            <ShieldAlert className="w-12 h-12" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">⚠️ {t("userRestrictionNotice")}</h3>
            <p className="text-xs font-semibold text-slate-500/80 mt-2">عذراً، هذا البند مسموح فقط للمشرف العام والمدراء المعتمدين.</p>
          </div>
        </GlassCard>
      </div>
    );
  }

  // Filter core list
  const filteredSales = sales.filter((sale) => {
    if (showAllSales) return true;
    const saleDateStr = sale.date.slice(0, 10);
    const matchesDate = saleDateStr >= dateFrom && saleDateStr <= dateTo;
    const matchesCashier = cashierFilter === "all" || sale.cashier === cashierFilter;
    return matchesDate && matchesCashier;
  });

  // Date-filter checking helper
  const checkWithinDateRange = (itemDateStr?: string) => {
    if (showAllSales) return true;
    if (!itemDateStr) return false;
    const itemDate = itemDateStr.slice(0, 10);
    return itemDate >= dateFrom && itemDate <= dateTo;
  };

  const filteredPurchases = (purchaseOrders || []).filter(po => checkWithinDateRange(po.date));
  const filteredExpenses = (expenses || []).filter(e => checkWithinDateRange(e.date));
  const filteredEmployeePayments = (employeePayments || []).filter(ep => checkWithinDateRange(ep.date));
  const filteredChecks = (checks || []).filter(c => checkWithinDateRange(c.dueDate));
  const filteredShippingOrders = (shippingOrders || []).filter(so => checkWithinDateRange(so.date));

  // Unified Transaction item interface
  interface UnifiedTransaction {
    id: string;
    date: string;
    type: 'sale' | 'purchase' | 'expense' | 'check' | 'shipping' | 'employee_payment';
    typeLabelAr: string;
    typeLabelEn: string;
    titleAr: string;
    titleEn: string;
    amount: number;
    flow: 'IN' | 'OUT';
    paymentMethod: string;
    referenceCode: string;
    detailsAr: string;
    detailsEn: string;
    userOrPartner: string;
    rawData: any;
  }

  const getUnifiedTransactions = (): UnifiedTransaction[] => {
    const list: UnifiedTransaction[] = [];

    // 1. Sales
    filteredSales.forEach(s => {
      list.push({
        id: `sale-${s.id}`,
        date: s.date,
        type: 'sale',
        typeLabelAr: s.isReturned ? (language === 'ar' ? 'مرتجع مبيعات' : 'Returned Sale') : (language === 'ar' ? 'مبيعات 💵' : 'Sale 💵'),
        typeLabelEn: s.isReturned ? 'Returned Sale' : 'Sale',
        titleAr: s.isReturned ? `مرتجع فاتورة مبيعات #${s.invoiceNumber}` : `فاتورة مبيعات #${s.invoiceNumber}`,
        titleEn: s.isReturned ? `Returned Invoice #${s.invoiceNumber}` : `Sales Invoice #${s.invoiceNumber}`,
        amount: s.total,
        flow: s.isReturned ? 'OUT' : 'IN',
        paymentMethod: s.paymentMethod === 'cash' ? (language === 'ar' ? 'نقدي' : 'cash') : s.paymentMethod === 'card' ? (language === 'ar' ? 'بطاقة/شبكة' : 'card') : s.paymentMethod === 'multi' ? (language === 'ar' ? 'مشترك' : 'multi') : s.paymentMethod === 'check' ? (language === 'ar' ? 'شيك' : 'check') : s.paymentMethod,
        referenceCode: s.invoiceNumber,
        detailsAr: `${s.items.length} صنف | بائع: ${s.cashier}`,
        detailsEn: `${s.items.length} items | cashier: ${s.cashier}`,
        userOrPartner: customers?.find(c => c.id === s.customerId)?.name || (language === 'ar' ? 'زبون عام' : 'Walk-in Customer'),
        rawData: s
      });
    });

    // 2. Purchases
    filteredPurchases.forEach(po => {
      list.push({
        id: `purchase-${po.id}`,
        date: po.date,
        type: 'purchase',
        typeLabelAr: language === 'ar' ? 'مشتريات موردين 🚚' : 'Purchase Order 🚚',
        typeLabelEn: 'Purchase Order',
        titleAr: `شراء بضاعة من مورد: ${po.supplierName}`,
        titleEn: `Purchase Order from Supplier: ${po.supplierCompany || po.supplierName}`,
        amount: po.total,
        flow: 'OUT',
        paymentMethod: po.paymentSource === 'cashier' ? (language === 'ar' ? 'درج الكاشير' : 'cashier') : po.paymentSource === 'vault' ? (language === 'ar' ? 'الخزنة' : 'vault') : po.paymentSource === 'bank' ? (language === 'ar' ? 'البنك' : 'bank') : (po.paymentSource || 'نقدي'),
        referenceCode: po.id.slice(0, 8),
        detailsAr: `${po.items.length} صنف | المورد: ${po.supplierCompany || po.supplierName}`,
        detailsEn: `${po.items.length} items | supplier: ${po.supplierCompany || po.supplierName}`,
        userOrPartner: po.supplierName || (language === 'ar' ? 'مورد' : 'Supplier'),
        rawData: po
      });
    });

    // 3. Expenses
    filteredExpenses.forEach(e => {
      list.push({
        id: `expense-${e.id}`,
        date: e.date,
        type: 'expense',
        typeLabelAr: language === 'ar' ? 'مصروفات تشغيلية ⚙️' : 'Expense ⚙️',
        typeLabelEn: 'Expense',
        titleAr: `مصروف: ${e.title} (${e.category})`,
        titleEn: `Expense: ${e.title} (${e.category})`,
        amount: e.amount,
        flow: 'OUT',
        paymentMethod: e.paymentSource === 'cashier' ? (language === 'ar' ? 'درج الكاشير' : 'cashier') : e.paymentSource === 'vault' ? (language === 'ar' ? 'الخزنة' : 'vault') : e.paymentSource === 'bank' ? (language === 'ar' ? 'حساب بنك' : 'bank') : e.paymentSource === 'check' ? (language === 'ar' ? 'شيك بنكي' : 'check') : 'كاشير',
        referenceCode: e.id.slice(0, 8),
        detailsAr: e.notes || e.category,
        detailsEn: e.notes || e.category,
        userOrPartner: language === 'ar' ? 'مصروف تشغيلي' : 'Operational Expense',
        rawData: e
      });
    });

    // 4. Employee Payments
    filteredEmployeePayments.forEach(ep => {
      const typeAr = ep.type === 'salary' ? 'راتب شهري' : ep.type === 'advance' ? 'سلفة مالية' : ep.type === 'bonus' ? 'مكافأة' : 'خصم الموظف';
      list.push({
        id: `empl-pay-${ep.id}`,
        date: ep.date,
        type: 'employee_payment',
        typeLabelAr: language === 'ar' ? 'رواتب ومستحقات 👔' : 'Employee Pay 👔',
        typeLabelEn: 'Employee Payment',
        titleAr: `${typeAr}: ${ep.employeeName}`,
        titleEn: `${ep.type} payment for: ${ep.employeeName}`,
        amount: ep.amount,
        flow: ep.type === 'deduction' ? 'IN' : 'OUT',
        paymentMethod: ep.paymentSource === 'cashier' ? (language === 'ar' ? 'درج الكاشير' : 'cashier') : ep.paymentSource === 'vault' ? (language === 'ar' ? 'الخزنة' : 'vault') : ep.paymentSource === 'bank' ? (language === 'ar' ? 'بنك' : 'bank') : ep.paymentSource === 'check' ? (language === 'ar' ? 'شيك' : 'check') : 'درج الكاشير',
        referenceCode: ep.id.slice(0, 8),
        detailsAr: ep.notes || `مدفوعات موظف (${ep.type})`,
        detailsEn: ep.notes || `Employee pay (${ep.type})`,
        userOrPartner: ep.employeeName,
        rawData: ep
      });
    });

    // 5. Checks
    filteredChecks.forEach(c => {
      const isIncoming = c.type === "INCOMING";
      const partnerName = isIncoming
        ? (customers?.find(cust => cust.id === c.partnerId)?.name || (language === 'ar' ? "زبون" : "Customer"))
        : (suppliers?.find(sup => sup.id === c.partnerId)?.name || employees?.find(emp => emp.id === c.partnerId)?.name || (language === 'ar' ? "مورد/موظف" : "Supplier/Employee"));

      list.push({
        id: `check-${c.id}`,
        date: c.dueDate,
        type: 'check',
        typeLabelAr: isIncoming ? (language === 'ar' ? '📥 شيك وارد مستلم' : '📥 Received Cheque') : (language === 'ar' ? '📤 شيك صادر مدفوع' : '📤 Issued Cheque'),
        typeLabelEn: isIncoming ? 'Incoming Cheque' : 'Outgoing Cheque',
        titleAr: `${isIncoming ? 'استلام شيك وارد' : 'إصدار شيك صادر للمورد'} رقم ${c.checkNumber} | ${c.bankName}`,
        titleEn: `${isIncoming ? 'Received check' : 'Issued check'} #${c.checkNumber} | ${c.bankName}`,
        amount: c.amount,
        flow: isIncoming ? 'IN' : 'OUT',
        paymentMethod: language === "ar" ? `شيك بنكي (${c.status === "CLEARED" ? "تم الصرف" : "تحت التحصيل"})` : `Check (${c.status})`,
        referenceCode: c.checkNumber,
        detailsAr: `استحقاق: ${c.dueDate} | الحالة: ${c.status} ${c.targetAccount ? `(${c.targetAccount})` : ''}`,
        detailsEn: `Due date: ${c.dueDate} | State: ${c.status} ${c.targetAccount ? `(${c.targetAccount})` : ''}`,
        userOrPartner: partnerName,
        rawData: c
      });
    });

    // 6. Shipping Orders
    filteredShippingOrders.forEach(so => {
      list.push({
        id: `shipping-${so.trackingNumber}`,
        date: so.date,
        type: 'shipping',
        typeLabelAr: language === 'ar' ? 'تسوية شحن طرود 📦' : 'Shipping Settlement 📦',
        typeLabelEn: 'Shipping Settlement',
        titleAr: `تسوية طرد شحن | #${so.trackingNumber} (${so.customerName})`,
        titleEn: `Shipping delivery order #${so.trackingNumber} (${so.customerName})`,
        amount: so.parcelValue,
        flow: 'IN',
        paymentMethod: so.paymentCollectionType === 'cod' ? (language === 'ar' ? 'الدفع عند الاستلام COD' : 'COD') : (language === 'ar' ? 'تحويل بنكي prepaid' : 'Prepaid'),
        referenceCode: so.trackingNumber,
        detailsAr: `توصيل: ${so.status} | تسوية: ${so.paymentStatus} | شركة الشحن: ${so.shippingCompanyName || 'غير محدد'}`,
        detailsEn: `Status: ${so.status} | Payment: ${so.paymentStatus} | Courier: ${so.shippingCompanyName || 'N/A'}`,
        userOrPartner: so.shippingCompanyName || so.customerName,
        rawData: so
      });

      if (so.shippingCost > 0 && so.shippingCostBorneBy === 'shop') {
        list.push({
          id: `shipping-cost-${so.trackingNumber}`,
          date: so.date,
          type: 'shipping',
          typeLabelAr: language === 'ar' ? 'تكلفة ورسوم شحن 🚚' : 'Shipping expense 🚚',
          typeLabelEn: 'Shipping delivery expense',
          titleAr: `رسوم توصيل طرد شحن #${so.trackingNumber}`,
          titleEn: `Delivery cost for parcel #${so.trackingNumber}`,
          amount: so.shippingCost,
          flow: 'OUT',
          paymentMethod: language === 'ar' ? 'خصم شركة التوصيل' : 'courier cost',
          referenceCode: so.trackingNumber,
          detailsAr: `تكلفة توصيل طرد شحن طرد مستحقة لشركة الشحن`,
          detailsEn: `Delivery cost due to the shipping company`,
          userOrPartner: so.shippingCompanyName || 'شركة الشحن',
          rawData: so
        });
      }
    });

    return list.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  // Math metrics (with Returns awareness)
  const grossSalesVal = filteredSales.reduce((sum, s) => sum + s.total, 0);
  const returnedSalesVal = filteredSales.filter(s => s.isReturned).reduce((sum, s) => sum + s.total, 0);
  const netSalesVal = grossSalesVal - returnedSalesVal;
  
  const totalSalesVal = netSalesVal; // Keep compatibility
  const totalTaxesVal = filteredSales.filter(s => !s.isReturned).reduce((sum, s) => sum + s.taxAmount, 0);

  // Profit Margins (filteredSales active items cost comparisons, excluding returned items)
  let totalProfitsVal = 0;
  filteredSales.filter(s => !s.isReturned).forEach((sale) => {
    sale.items.forEach((item) => {
      const prod = products.find(p => p.id === item.productId);
      if (prod) {
        const costShare = prod.cost * item.quantity;
        const priceShare = item.price * item.quantity;
        const discountShare = sale.discountAmount * (priceShare / (sale.subtotal || 1));
        totalProfitsVal += (priceShare - costShare - discountShare);
      }
    });
  });

  // Calculate and deduct the cost of damaged items within this date range
  const filteredDamaged = (damagedItems || []).filter((item) => {
    const itemDate = item.date.slice(0, 10);
    return itemDate >= dateFrom && itemDate <= dateTo;
  });
  const totalDamagedCostVal = filteredDamaged.reduce((sum, item) => sum + (item.cost * item.quantity), 0);
  totalProfitsVal -= totalDamagedCostVal;

  // Export CSV
  const handleExportCsv = () => {
    const headers = "InvoiceCode,Cashier,Date,PaymentMethod,Subtotal,DiscountAmount,TaxAmount,TotalAmount\n";
    const body = filteredSales.map((s) => (
      `${s.invoiceNumber},"${s.cashier}","${s.date}",${s.paymentMethod},${s.subtotal},${s.discountAmount},${s.taxAmount},${s.total}`
    )).join("\n");

    const blob = new Blob([headers + body], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sales_report_${dateFrom}_to_${dateTo}.csv`;
    link.click();
  };

  // Browser list printing
  const handlePrintReport = () => {
    window.print();
  };

  // 🧠 SMART STRATEGY & AI PREDICTIVE ANALYTICS ENGINE
  const runSmartAiAnalysis = () => {
    setIsAiAnalyzing(true);
    setAiStepText(language === "ar" ? "قراءة مصفوفة المعاملات والفواتير وحساب المرتجعات..." : "Reading transactional invoices databases & returns logs...");
    
    setTimeout(() => {
      setAiStepText(language === "ar" ? "حساب معدلات بيع وحركة السلع وحجم الطلب المتوقع..." : "Evaluating stock movement values & customer purchase velocities...");
      
      setTimeout(() => {
        setAiStepText(language === "ar" ? "تدقيق ميزانية النفقات والصيانة بالموازنة بالمستحقات..." : "Auditing operational overheads vs. store net profit margins...");
        
        setTimeout(() => {
          // 1. Stockout Prediction: items with low stock relative to sales rates
          const predictedStockouts: any[] = [];
          const productSalesCount: Record<string, number> = {};
          
          sales.filter(s => !s.isReturned).forEach(s => {
            s.items.forEach(it => {
              productSalesCount[it.productId] = (productSalesCount[it.productId] || 0) + it.quantity;
            });
          });

          const distinctDates = Array.from(new Set(sales.map(s => s.date.slice(0, 10))));
          const activeDays = Math.max(1, distinctDates.length);

          products.forEach(prod => {
            const totalSold = productSalesCount[prod.id] || 0;
            const dailySalesRate = totalSold / activeDays;
            
            if (dailySalesRate > 0 && !prod.isBundle && prod.category !== "خدمات" && prod.category !== "Services") {
              const expectedDaysLeft = prod.stock / dailySalesRate;
              if (expectedDaysLeft <= 10) {
                predictedStockouts.push({
                  id: prod.id,
                  name: language === "ar" ? prod.nameAr : (prod.nameEn || prod.nameAr),
                  currentStock: prod.stock,
                  dailySalesRate: Number(dailySalesRate.toFixed(2)),
                  expectedDaysLeft: Math.max(0, Number(expectedDaysLeft.toFixed(1))),
                  recommendedOrderQty: Math.ceil(dailySalesRate * 30) // 30 days coverage suggestion
                });
              }
            }
          });

          predictedStockouts.sort((a, b) => a.expectedDaysLeft - b.expectedDaysLeft);

          // 2. Slow-Moving Capital: products in inventory with completely 0 sales
          const slowMovingProducts: any[] = [];
          products.forEach(prod => {
            const totalSold = productSalesCount[prod.id] || 0;
            if (totalSold === 0 && prod.stock > 0 && !prod.isBundle && prod.category !== "خدمات" && prod.category !== "Services") {
              slowMovingProducts.push({
                id: prod.id,
                name: language === "ar" ? prod.nameAr : (prod.nameEn || prod.nameAr),
                currentStock: prod.stock,
                tiedCapital: prod.cost * prod.stock
              });
            }
          });
          slowMovingProducts.sort((a, b) => b.tiedCapital - a.tiedCapital);

          // 3. Profitability Dynamics by Product Category
          const categorySalesCost: Record<string, { revenue: number, cost: number }> = {};
          sales.filter(s => !s.isReturned).forEach(s => {
            s.items.forEach(it => {
              const prod = products.find(p => p.id === it.productId);
              if (prod) {
                const cat = prod.category || (language === "ar" ? "غير مصنف" : "Uncategorized");
                if (!categorySalesCost[cat]) {
                  categorySalesCost[cat] = { revenue: 0, cost: 0 };
                }
                const priceShare = it.price * it.quantity;
                const costShare = prod.cost * it.quantity;
                const discountShare = s.discountAmount * (priceShare / (s.subtotal || 1));
                
                categorySalesCost[cat].revenue += priceShare;
                categorySalesCost[cat].cost += (costShare + discountShare);
              }
            });
          });

          const categoryRankings = Object.entries(categorySalesCost).map(([category, metrics]) => {
            const profit = metrics.revenue - metrics.cost;
            const margin = metrics.revenue > 0 ? (profit / metrics.revenue) * 100 : 0;
            return {
              category,
              revenue: metrics.revenue,
              profit,
              margin: Number(margin.toFixed(1))
            };
          }).sort((a, b) => b.profit - a.profit);

          // 4. Overhead Expenses analysis
          const totalExpensesVal = (expenses || []).reduce((sum, e) => sum + e.amount, 0);
          const overheadRatio = netSalesVal > 0 ? (totalExpensesVal / netSalesVal) * 100 : 0;

          // Guidelines lists
          const standardInsights: string[] = [];
          if (overheadRatio > 35) {
            standardInsights.push(
              language === "ar" 
                ? "⚠️ تنبيه الإنفاق الزائد: تم رصد زيادة في المصاريف التشغيلية لتتخطى 35% من صافي المبيعات. يُنصح بمجانسة الأسعار ومراجعة فواتير الصيانة والضرائب." 
                : "⚠️ Overhead Warning: Operational expenses exceed 35% of net revenues. We advise reviewing operational expenditures structural margins."
            );
          } else {
            standardInsights.push(
              language === "ar"
                ? "💸 السلامة والتدفقات المالية ممتازة: تقع نفقات التشغيل والتوريد الإجمالية في نطاق آمن ومثالي مقارنة بصافي دخل المبيعات النشطة."
                : "💸 Overhead state is excellent: expenditures metrics are strictly under control compared to net sales volumes."
            );
          }

          if (predictedStockouts.length > 0) {
            standardInsights.push(
              language === "ar"
                ? `📦 خطورة نفاد بضاعة: يُرجّح نفاد مخزون لعدد (${predictedStockouts.length}) منتجات بمعدل البيع الحالي خلال أقل من 10 أيام. يُنصح بإنشاء طلبيات POs عاجلة.`
                : `📦 Item Shortages Risk: Expected stockout for (${predictedStockouts.length}) core products in less than 10 days at current sales velocities.`
            );
          }

          if (slowMovingProducts.length > 0) {
            const tiedSum = slowMovingProducts.reduce((sum, p) => sum + p.tiedCapital, 0);
            standardInsights.push(
              language === "ar"
                ? `🏷️ كفاءة تدوير المنتجات الراكدة: هناك رأس مال مجمد مجموز قدره (${tiedSum.toFixed(2)} ${settings.currency}) في سلع لم تُبَع مطلقاً. نوصيك بطرح تخفيضات أو تجميعها في عروض باقات.`
                : `🏷️ Idle Capital warning: Your store has (${tiedSum.toFixed(2)} ${settings.currency}) tied up in totally unsold inventory. Offer discount bundles.`
            );
          }

          const results = {
            predictedStockouts: predictedStockouts.slice(0, 5),
            slowMovingProducts: slowMovingProducts.slice(0, 5),
            categoryRankings: categoryRankings.slice(0, 5),
            overheadRatio: Number(overheadRatio.toFixed(1)),
            totalExpensesVal,
            insights: standardInsights,
            timestamp: new Date().toLocaleTimeString()
          };

          setAiAnalysisResults(results);
          setIsAiAnalyzing(false);
        }, 800);
      }, 800);
    }, 800);
  };

  // Calculation helper for Daily/Periodic Summary Report
  const getSummaryReportData = () => {
    // 1. Sales
    const sPeriods = sales.filter((s) => {
      const d = s.date.slice(0, 10);
      return d >= dateFrom && d <= dateTo;
    });
    const totalSales = sPeriods.reduce((sum, s) => sum + s.total, 0);
    const totalTaxes = sPeriods.reduce((sum, s) => sum + s.taxAmount, 0);
    const totalSubtotal = sPeriods.reduce((sum, s) => sum + s.subtotal, 0);
    const totalDiscounts = sPeriods.reduce((sum, s) => sum + (s.discountAmount || 0), 0);
    
    const cashSales = sPeriods.reduce((sum, s) => {
      if (s.paymentMethod === "cash") return sum + s.total;
      if (s.paymentMethod === "multi") return sum + (s.cashAmountPaid || 0);
      return sum;
    }, 0);
    
    const cardSales = sPeriods.reduce((sum, s) => {
      if (s.paymentMethod === "card") return sum + s.total;
      if (s.paymentMethod === "multi") return sum + (s.cardAmountPaid || 0);
      return sum;
    }, 0);

    const invoicesCount = sPeriods.length;

    // 2. Expenses
    const ePeriods = (expenses || []).filter((e) => {
      const d = e.date.slice(0, 10);
      return d >= dateFrom && d <= dateTo;
    });
    const totalExpenses = ePeriods.reduce((sum, e) => sum + e.amount, 0);
    
    const expensesFromCashier = ePeriods.reduce((sum, e) => {
      return e.paymentSource === "cashier" ? sum + e.amount : sum;
    }, 0);
    const expensesFromVault = ePeriods.reduce((sum, e) => {
      return e.paymentSource === "vault" ? sum + e.amount : sum;
    }, 0);
    const expensesFromBank = ePeriods.reduce((sum, e) => {
      return e.paymentSource === "bank" ? sum + e.amount : sum;
    }, 0);

    // Aggregate expenses by category
    const expensesByCategory: Record<string, number> = {};
    ePeriods.forEach((e) => {
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + e.amount;
    });

    // 3. Purchases (Supplier POs)
    const pPeriods = (purchaseOrders || []).filter((p) => {
      const d = p.date.slice(0, 10);
      return d >= dateFrom && d <= dateTo;
    });
    const totalPurchases = pPeriods.reduce((sum, p) => sum + p.total, 0);
    const purchasesFromCashier = pPeriods.reduce((sum, p) => {
      if (p.paymentSource === "cashier" || p.paymentSource === "cash" || p.paymentSource === "cashPaid") return sum + p.total;
      if (p.paymentSource === "mixed" || p.paymentSource === "mixed_cash_vault") return sum + (p.cashPaid || 0);
      return sum;
    }, 0);
    const purchasesFromVault = pPeriods.reduce((sum, p) => {
      if (p.paymentSource === "vault") return sum + p.total;
      if (p.paymentSource === "mixed" || p.paymentSource === "mixed_cash_vault") return sum + (p.vaultPaid || 0);
      return sum;
    }, 0);
    const purchasesFromBank = pPeriods.reduce((sum, p) => {
      if (p.paymentSource === "bank" || p.paymentSource === "card") return sum + p.total;
      if (p.paymentSource === "mixed") return sum + (p.cardPaid || 0);
      return sum;
    }, 0);

    // 4. Employee Payments
    const empPeriods = (employeePayments || []).filter((ep) => {
      const d = ep.date.slice(0, 10);
      return d >= dateFrom && d <= dateTo;
    });
    const totalEmployeePayments = empPeriods.reduce((sum, ep) => sum + ep.amount, 0);
    const empPaymentsFromCashier = empPeriods.reduce((sum, ep) => {
      return ep.paymentSource === "cashier" ? sum + ep.amount : sum;
    }, 0);
    const empPaymentsFromVault = empPeriods.reduce((sum, ep) => {
      return ep.paymentSource === "vault" ? sum + ep.amount : sum;
    }, 0);
    const empPaymentsFromBank = empPeriods.reduce((sum, ep) => {
      return ep.paymentSource === "bank" ? sum + ep.amount : sum;
    }, 0);

    // 5. Damaged Items
    const dmgPeriods = (damagedItems || []).filter((d) => {
      const dateStr = d.date.slice(0, 10);
      return dateStr >= dateFrom && dateStr <= dateTo;
    });
    const totalDamagedCost = dmgPeriods.reduce((sum, d) => sum + d.totalCost, 0);

    // 6. Cash Drawer Balance
    const expectedCashInDrawer = cashSales - expensesFromCashier - purchasesFromCashier - empPaymentsFromCashier;
    
    // 7. Overall Net Balance
    const netOverallBalance = totalSales - totalExpenses - totalPurchases - totalEmployeePayments;

    return {
      salesCount: sPeriods.length,
      totalSales,
      totalTaxes,
      totalSubtotal,
      totalDiscounts,
      cashSales,
      cardSales,
      totalExpenses,
      expensesFromCashier,
      expensesFromVault,
      expensesFromBank,
      expensesByCategory,
      totalPurchases,
      purchasesFromCashier,
      purchasesFromVault,
      purchasesFromBank,
      totalEmployeePayments,
      empPaymentsFromCashier,
      empPaymentsFromVault,
      empPaymentsFromBank,
      totalDamagedCost,
      expectedCashInDrawer,
      netOverallBalance,
    };
  };

  const handlePrintSummary = (layoutMode: "thermal" | "a4") => {
    // 1. Set global printMode to layoutMode in settings
    updateSettings({
      ...settings,
      printMode: layoutMode
    });
    
    // 2. Trigger print which prints either thermal size or A4 size
    setTimeout(() => {
      window.print();
    }, 250);
  };

  return (
    <>
      <div className="flex flex-col gap-6 p-1 print:hidden">
      
      {/* Search Filters Dashboard Panel */}
      <GlassCard id="reports-search-filters-header" className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-800">{t("repTitle")}</h3>
            <span className="text-xs font-semibold text-slate-400">{t("repDayLimit")}</span>
          </div>

          <button
            id="reports-open-recycle-bin-btn"
            type="button"
            onClick={() => {
              setRecycleStatus(null);
              setIsRecycleBinOpen(true);
            }}
            className="flex items-center gap-2 px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-800 rounded-xl cursor-pointer transition-all shrink-0 self-start sm:self-auto"
          >
            <Trash2 className="w-4 h-4 text-slate-400" />
            <span>{language === "ar" ? "سلة المحذوفات والتراجع" : "Recycle Bin & Undo"}</span>
            {deletedTransactions.length > 0 && (
              <span className="inline-flex items-center justify-center px-2 py-0.5 text-[10px] font-black text-white bg-rose-500 rounded-full animate-bounce">
                {deletedTransactions.length}
              </span>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <GlassInput 
            id="report-filter-date-from"
            type="date"
            label={t("repDateFrom")}
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <GlassInput 
            id="report-filter-date-to"
            type="date"
            label={t("repDateTo")}
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />

          {/* Cashiers filter selection */}
          <div className="flex flex-col gap-1.5 text-xs font-bold text-slate-500 font-sans">
            <label className="px-1">{t("repCashierFilter")}</label>
            <select
              id="report-cashier-dropdown"
              value={cashierFilter}
              onChange={(e) => setCashierFilter(e.target.value)}
              className="w-full bg-white/50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none font-semibold text-slate-705 focus:bg-white focus:border-blue-400 font-bold"
            >
              <option value="all">{t("all")}</option>
              {Array.from(new Set(sales.map(s => s.cashier))).map(cashier => (
                <option key={cashier} value={cashier}>{cashier}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 p-2 pb-3.5 font-sans">
            <input type="checkbox" id="report-show-all" checked={showAllSales} onChange={(e) => setShowAllSales(e.target.checked)} className="accent-blue-600 w-4 h-4 cursor-pointer" />
            <label htmlFor="report-show-all" className="text-xs font-bold text-slate-705 cursor-pointer select-none">
              {language === "ar" ? "عرض الكل" : "Show All"}
            </label>
          </div>
        </div>

        {/* Actions Button Bar aligned nicely */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-205/20 w-full font-sans">
          <span className="text-[11px] font-bold text-slate-400 mr-auto rtl:ml-auto rtl:mr-0">
            {language === "ar" ? "خيارات التصدير والطباعة المتاحة:" : "Available export & print options:"}
          </span>
          <GlassButton 
            id="reports-export-csv" 
            onClick={handleExportCsv} 
            className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-705 border border-slate-200 rounded-xl min-w-[90px]"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV</span>
          </GlassButton>
          <GlassButton 
            id="reports-print-trigger" 
            onClick={handlePrintReport} 
            className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-705 border border-slate-200 rounded-xl min-w-[90px]"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>{t("all")}</span>
          </GlassButton>
          <GlassButton 
            id="reports-summary-trigger" 
            variant="success"
            onClick={() => {
              setPrintChoice(settings.printMode);
              setIsSummaryModalOpen(true);
            }} 
            className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-5 rounded-xl shadow-md text-white bg-emerald-600 hover:bg-emerald-750 font-bold"
          >
            <FileText className="w-4 h-4 text-white" />
            <span>{language === "ar" ? "ملخص مالي" : "Financial Summary"}</span>
          </GlassButton>
        </div>
      </GlassCard>

      {/* Highlights Financial boxes */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        
        <GlassCard id="report-stat-total-sales" className="flex items-center gap-4 relative overflow-hidden !py-4" hoverEffect={false}>
          <div className="p-3 bg-blue-500/10 text-blue-600 rounded-xl shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">{language === "ar" ? "صافي قيمة المبيعات" : "Net Sales Value"}</p>
            <p className="text-base font-black text-slate-900 mt-1 font-mono">{netSalesVal.toFixed(2)}</p>
            <p className="text-[9px] font-bold text-slate-400 mt-0.5">
              {language === "ar" ? `(إجالي: ${grossSalesVal.toFixed(2)})` : `(Gross: ${grossSalesVal.toFixed(2)})`}
            </p>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-400/5 rounded-full blur-xl animate-pulse" />
        </GlassCard>

        <GlassCard id="report-stat-total-returns" className="flex items-center gap-4 relative overflow-hidden !py-4" hoverEffect={false}>
          <div className="p-3 bg-rose-500/10 text-rose-600 rounded-xl shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">{language === "ar" ? "قيمة المبيعات المرتجعة" : "Returned Sales"}</p>
            <p className="text-base font-black text-rose-650 mt-1 font-mono">{returnedSalesVal.toFixed(2)}</p>
            <p className="text-[9px] font-bold text-rose-400 mt-0.5">
              ({filteredSales.filter(s => s.isReturned).length} {language === "ar" ? "فواتير مرتجعة" : "returned invoices"})
            </p>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-rose-400/5 rounded-full blur-xl" />
        </GlassCard>

        <GlassCard id="report-stat-total-profits" className="flex items-center gap-4 relative overflow-hidden !py-4" hoverEffect={false}>
          <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-xl shrink-0">
            <Check className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">{t("repTotalProfitsSum")}</p>
            <p className="text-base font-black text-slate-900 mt-0.5 font-mono">{Math.max(0, totalProfitsVal).toFixed(2)}</p>
            {totalDamagedCostVal > 0 && (
              <p className="text-[9px] font-black text-red-600 mt-1 block">
                *(خصم {totalDamagedCostVal.toFixed(2)} {settings.currency} تكاليف تالف)
              </p>
            )}
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-400/5 rounded-full blur-xl animate-pulse" />
        </GlassCard>

        <GlassCard id="report-stat-total-taxes" className="flex items-center gap-4 relative overflow-hidden !py-4" hoverEffect={false}>
          <div className="p-3 bg-indigo-500/10 text-indigo-600 rounded-xl shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">{t("repTotalTaxSum")}</p>
            <p className="text-base font-black text-slate-900 mt-1 font-mono">{totalTaxesVal.toFixed(2)}</p>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-400/5 rounded-full blur-xl" />
        </GlassCard>

        <GlassCard id="report-stat-sales-count" className="flex items-center gap-4 relative overflow-hidden !py-4" hoverEffect={false}>
          <div className="p-3 bg-violet-500/10 text-violet-600 rounded-xl shrink-0">
            <FileMinus className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">{t("repSalesCount")}</p>
            <p className="text-base font-black text-slate-900 mt-1 font-mono">{filteredSales.length}</p>
          </div>
          <div className="absolute top-0 right-0 w-16 h-16 bg-violet-400/5 rounded-full blur-xl" />
        </GlassCard>

      </div>

      {/* 🧭 Reports Section Navigation Tabs Switcher */}
      <div id="reports-tab-switcher-row" className="flex items-center gap-1.5 p-1 bg-slate-200/20 backdrop-blur-md rounded-2xl border border-slate-200/35 max-w-sm mt-4 mb-6 select-none">
        <button 
          id="tab-ledger-switch"
          onClick={() => setActiveReportTab("ledger")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl transition-all ${activeReportTab === "ledger" ? "bg-white text-slate-900 shadow-sm border border-slate-200/50" : "text-slate-500 hover:text-slate-800"}`}
        >
          <FileText className="w-3.5 h-3.5 text-blue-500" />
          <span>{language === "ar" ? "سجل الحركات" : "Transactions Ledger"}</span>
        </button>
        <button 
          id="tab-ai-switch"
          onClick={() => {
            setActiveReportTab("ai_analytics");
            if (!aiAnalysisResults && !isAiAnalyzing) {
              runSmartAiAnalysis();
            }
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl transition-all ${activeReportTab === "ai_analytics" ? "bg-white text-slate-900 shadow-sm border border-slate-200/50" : "text-slate-500 hover:text-slate-800"}`}
        >
          <Sparkles className="w-3.5 h-3.5 text-purple-500" />
          <span>{language === "ar" ? "التحليلات الذكية (AI)" : "Smart AI"}</span>
        </button>
      </div>

      {activeReportTab === "ledger" ? (
        <GlassCard id="report-sales-ledger-panel">
          {/* 📑 Dynamic Category Tabs Switcher (لسان تبويب لكل نوع حركة مالية) */}
          <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200/50 pb-4">
            <button
              onClick={() => setActiveLedgerTab("all")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "all"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Activity className={`w-3.5 h-3.5 ${activeLedgerTab === "all" ? "text-white" : "text-blue-500"}`} />
              <span>{language === "ar" ? "كل الحركات (الكل)" : "All Transactions"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "all" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {getUnifiedTransactions().length}
              </span>
            </button>

            <button
              onClick={() => setActiveLedgerTab("sales")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "sales"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <DollarSign className={`w-3.5 h-3.5 ${activeLedgerTab === "sales" ? "text-white" : "text-emerald-600"}`} />
              <span>{language === "ar" ? "المبيعات" : "Sales Invoices"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "sales" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {filteredSales.length}
              </span>
            </button>

            <button
              onClick={() => setActiveLedgerTab("purchases")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "purchases"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Plus className={`w-3.5 h-3.5 ${activeLedgerTab === "purchases" ? "text-white" : "text-indigo-500"}`} />
              <span>{language === "ar" ? "مشتريات الموردين" : "Supplier Purchases"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "purchases" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {filteredPurchases.length}
              </span>
            </button>

            <button
              onClick={() => setActiveLedgerTab("expenses")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "expenses"
                  ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Minus className={`w-3.5 h-3.5 ${activeLedgerTab === "expenses" ? "text-white" : "text-rose-500"}`} />
              <span>{language === "ar" ? "المصروفات التشغيلية" : "Expenses"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "expenses" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {filteredExpenses.length}
              </span>
            </button>

            <button
              onClick={() => setActiveLedgerTab("checks")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "checks"
                  ? "bg-amber-600 text-white shadow-md shadow-amber-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Check className={`w-3.5 h-3.5 ${activeLedgerTab === "checks" ? "text-white" : "text-amber-500"}`} />
              <span>{language === "ar" ? "الأوراق المالية والشيكات" : "Bank Cheques"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "checks" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {filteredChecks.length}
              </span>
            </button>

            <button
              onClick={() => setActiveLedgerTab("shipping")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "shipping"
                  ? "bg-teal-600 text-white shadow-md shadow-teal-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <TrendingUp className={`w-3.5 h-3.5 ${activeLedgerTab === "shipping" ? "text-white" : "text-teal-650"}`} />
              <span>{language === "ar" ? "تسويات التوصيل والشحن" : "Shipping Settlements"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "shipping" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {filteredShippingOrders.length}
              </span>
            </button>

            <button
              onClick={() => setActiveLedgerTab("employees")}
              className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
                activeLedgerTab === "employees"
                  ? "bg-violet-600 text-white shadow-md shadow-violet-500/20"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Users className={`w-3.5 h-3.5 ${activeLedgerTab === "employees" ? "text-white" : "text-violet-500"}`} />
              <span>{language === "ar" ? "سلف ورواتب الموظفين" : "Salaries & Advances"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeLedgerTab === "employees" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                {filteredEmployeePayments.length}
              </span>
            </button>
          </div>

          {/* 1) Tab "all" (الكل): عرض تدفق الحركات مالياً */}
          {activeLedgerTab === "all" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "تاريخ ووقت الحركة" : "Date & Time"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "نوع الحركة" : "Type"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "البيان وتفاصيل الجهة" : "Description & Party"}</th>
                    <th className="py-3 px-4 text-right font-mono">{language === "ar" ? "كود / مرجع" : "Ref"}</th>
                    <th className="py-3 px-4 text-right">{language === "ar" ? "طريقة الصرف والتمويل" : "Payment Method"}</th>
                    <th className="py-3 px-4 text-left rtl:text-left">{language === "ar" ? "القيمة والتدفق" : "Amount & Flow"}</th>
                  </tr>
                </thead>
                <tbody>
                  {getUnifiedTransactions().map((t, idx) => (
                    <tr key={t.id || idx} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-12">
                      <td className="py-3 px-4 font-mono text-slate-400">
                        {new Date(t.date).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-1 rounded text-[10px] font-black ${
                          t.type === "sale" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          t.type === "purchase" ? "bg-indigo-50 text-indigo-700 border border-indigo-200" :
                          t.type === "expense" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                          t.type === "check" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                          t.type === "shipping" ? "bg-teal-50 text-teal-700 border border-teal-200" :
                          "bg-violet-50 text-violet-700 border border-violet-200"
                        }`}>
                          {language === "ar" ? t.typeLabelAr : t.typeLabelEn}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        <div className="font-bold">{language === "ar" ? t.titleAr : t.titleEn}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{language === "ar" ? t.detailsAr : t.detailsEn}</div>
                      </td>
                      <td className="py-3 px-4 font-bold font-mono text-slate-500">
                        {t.referenceCode}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {t.paymentMethod}
                      </td>
                      <td className={`py-3 px-4 text-left rtl:text-left font-bold font-mono text-xs ${t.flow === "IN" ? "text-emerald-600" : "text-rose-650"}`}>
                        <span>{t.flow === "IN" ? "📥 +" : "📤 -"}</span>
                        <span>{t.amount.toFixed(2)} {settings.currency}</span>
                      </td>
                    </tr>
                  ))}
                  {getUnifiedTransactions().length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* الصندوق الإجمالي في اللسان الأول */}
              {getUnifiedTransactions().length > 0 && (() => {
                const items = getUnifiedTransactions();
                const totalIn = items.filter(it => it.flow === "IN").reduce((sum, it) => sum + it.amount, 0);
                const totalOut = items.filter(it => it.flow === "OUT").reduce((sum, it) => sum + it.amount, 0);
                const netBalance = totalIn - totalOut;
                return (
                  <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200/40 flex flex-col sm:flex-row gap-4 justify-between font-bold text-xs text-right rtl:text-right">
                    <div className="text-slate-650 flex gap-1.5 items-center">
                      <span>{language === "ar" ? "📊 إجمالي السحب المستلم (المقيد):" : "📊 Total Received:"}</span>
                      <span className="text-emerald-600 font-mono text-sm">+{totalIn.toFixed(2)} {settings.currency}</span>
                    </div>
                    <div className="text-slate-650 flex gap-1.5 items-center">
                      <span>{language === "ar" ? "💸 إجمالي المصروفات والمدفوعات:" : "💸 Total Disbursements:"}</span>
                      <span className="text-rose-600 font-mono text-sm">-{totalOut.toFixed(2)} {settings.currency}</span>
                    </div>
                    <div className="text-slate-900 border-t sm:border-y-0 sm:border-r pr-0 sm:pr-4 flex gap-1.5 items-center">
                      <span>{language === "ar" ? "📈 صافي الأثر المالي للدورة:" : "📈 Net Period Impact:"}</span>
                      <span className={`font-mono text-sm ${netBalance >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {netBalance >= 0 ? "+" : ""}{netBalance.toFixed(2)} {settings.currency}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* 2) Tab "sales" (المبيعات) */}
          {activeLedgerTab === "sales" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">Invoice No</th>
                    <th className="py-3 px-4 text-right ltr:text-left">Cashier</th>
                    <th className="py-3 px-4 text-right ltr:text-left">Date</th>
                    <th className="py-3 px-4 text-right">VAT Amount</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSales.map((sale) => (
                    <tr id={`report-sale-row-${sale.id}`} key={sale.id} className={`border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11 ${sale.isReturned ? "bg-rose-50/20 opacity-70" : ""}`}>
                      <td className="py-3 px-4 font-bold font-mono text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span>{sale.invoiceNumber}</span>
                          {sale.isReturned && (
                            <span className="text-[9px] font-extrabold text-rose-600 bg-rose-100/80 p-0.5 px-1.5 rounded">
                              {language === "ar" ? "مرتجع" : "Returned"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{sale.cashier}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{new Date(sale.date).toLocaleString()}</td>
                      <td className="py-3 px-4 text-right font-mono">{(sale.taxAmount).toFixed(2)}</td>
                      <td className={`py-3 px-4 text-right font-mono ${sale.isReturned ? "text-rose-600/70 line-through" : "text-blue-600"}`}>
                        {(sale.total).toFixed(2)} {settings.currency}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button 
                          id={`inspect-invoice-btn-${sale.id}`}
                          onClick={() => setViewingSale(sale)} 
                          className="p-1 px-3 bg-blue-500/10 hover:bg-blue-500/25 text-blue-600 rounded transition-all shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredSales.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 3) Tab "purchases" (المشتريات للموردين) */}
          {activeLedgerTab === "purchases" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "المورد ومستلم الطلب" : "Supplier"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "تاريخ الطلب" : "Order Date"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "السلع المشتراة" : "Items"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "قناة الدفع والخصم" : "Payment Source"}</th>
                    <th className="py-3 px-4 text-left rtl:text-left">{language === "ar" ? "مجموع وقيمة المشتريات" : "Total Amount"}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPurchases.map((po) => (
                    <tr key={po.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {po.supplierCompany || po.supplierName}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-400">{new Date(po.date).toLocaleDateString()}</td>
                      <td className="py-3 px-4 text-slate-650 font-normal">
                        {po.items.map(it => `${it.nameAr || it.nameEn} (x${it.quantity})`).join(", ")}
                      </td>
                      <td className="py-3 px-4">
                        <span className="p-1 px-2.5 bg-indigo-50 text-indigo-700 border border-indigo-150 rounded font-bold text-[10px]">
                          {po.paymentSource || "CASH"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-left rtl:text-left font-mono font-bold text-rose-650">
                        -{po.total.toFixed(2)} {settings.currency}
                      </td>
                    </tr>
                  ))}
                  {filteredPurchases.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 4) Tab "expenses" (المصروفات التشغيلية) */}
          {activeLedgerTab === "expenses" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "بند المصروف تشغيلياً" : "Expense Description"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "القسم الرئيسي" : "Category"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "التاريخ" : "Date"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "قناة الصرف المعتمدة" : "Paid From"}</th>
                    <th className="py-3 px-4 text-left rtl:text-left">{language === "ar" ? "المبلغ المدفوع" : "Amount"}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.map((e) => (
                    <tr key={e.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        <div>{e.title}</div>
                        {e.notes && <div className="text-[10px] text-slate-400 font-normal">{e.notes}</div>}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{e.category}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{new Date(e.date).toLocaleDateString()}</td>
                      <td className="py-3 px-4">
                        <span className="p-1 px-2.5 bg-rose-50 text-rose-700 border border-rose-150 rounded font-bold text-[10px]">
                          {e.paymentSource || "CASHIER"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-left rtl:text-left font-mono font-bold text-rose-650">
                        -{e.amount.toFixed(2)} {settings.currency}
                      </td>
                    </tr>
                  ))}
                  {filteredExpenses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 5) Tab "checks" (الشيكات البنكية) */}
          {activeLedgerTab === "checks" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "رقم الشيك / بنك السحب" : "Check No. & Bank"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "اتجاه ورابط الحركة" : "Type"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "تاريخ الاستحقاق والتحصيل" : "Maturity Date"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "الطرف الآخر ومستلم المستند" : "Partner / Beneficiary"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "حالة التسوية الفعلية" : "Current Status"}</th>
                    <th className="py-3 px-4 text-left rtl:text-left">{language === "ar" ? "قيمة الشيك الاسميّة" : "Check Amount"}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChecks.map((c) => {
                    const isIncoming = c.type === "INCOMING";
                    const partnerName = isIncoming
                      ? (customers?.find(cust => cust.id === c.partnerId)?.name || (language === 'ar' ? "زبون عام" : "Customer"))
                      : (suppliers?.find(sup => sup.id === c.partnerId)?.name || employees?.find(emp => emp.id === c.partnerId)?.name || (language === 'ar' ? "مورّد معتمد" : "Supplier/Employee"));

                    return (
                      <tr key={c.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11">
                        <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                          <div>#{c.checkNumber}</div>
                          <div className="text-[10px] text-slate-400 font-sans font-normal">{c.bankName}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`p-1 px-2.5 rounded-full font-bold text-[10px] ${isIncoming ? "bg-emerald-50 text-emerald-700 border border-emerald-150" : "bg-rose-50 text-rose-700 border border-rose-150"}`}>
                            {isIncoming ? (language === "ar" ? "📥 شيك وارد مستلم" : "📥 Received Check") : (language === "ar" ? "📤 شيك صادر مدفوع" : "📤 Issued Check")}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-400">{c.dueDate}</td>
                        <td className="py-3 px-4 text-slate-650 font-normal">{partnerName}</td>
                        <td className="py-3 px-4">
                          <span className={`p-1 px-2 text-[10px] rounded font-extrabold ${
                            c.status === "CLEARED" ? "bg-emerald-100 text-emerald-800" :
                            c.status === "REJECTED" ? "bg-red-100 text-red-800" :
                            "bg-yellow-100 text-yellow-800"
                          }`}>
                            {c.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-left rtl:text-left font-bold font-mono">
                          {c.amount.toFixed(2)} {settings.currency}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredChecks.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 6) Tab "shipping" (تسويات الشحن والتوصيل) */}
          {activeLedgerTab === "shipping" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "رقم التتبع والزبون" : "Tracking & Customer"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "التاريخ" : "Order Date"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "شركة الشحن" : "Courier"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "الدفع والتحصيل" : "Status & Pay"}</th>
                    <th className="py-3 px-4 text-right">{language === "ar" ? "قيمة الطرد" : "Parcel Value"}</th>
                    <th className="py-3 px-4 text-right">{language === "ar" ? "رسوم الشحن" : "Shipping Cost"}</th>
                    <th className="py-3 px-4 text-left rtl:text-left">{language === "ar" ? "الصافي المتوقع" : "Expected Net"}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShippingOrders.map((so) => (
                    <tr key={so.trackingNumber} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11">
                      <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                        <div>#{so.trackingNumber}</div>
                        <div className="text-[10px] text-slate-400 font-sans font-normal">{so.customerName}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-400">{new Date(so.date).toLocaleDateString()}</td>
                      <td className="py-3 px-4 text-slate-500">{so.shippingCompanyName || "N/A"}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[9px] font-black uppercase text-blue-700 bg-blue-50/80 p-0.5 px-1.5 rounded self-start">
                            {so.status}
                          </span>
                          <span className="text-[9px] text-slate-400">
                            {so.paymentStatus} / {so.reconciliationStatus}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono">{so.parcelValue.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right font-mono text-rose-650">
                        {so.shippingCostBorneBy === "shop" ? `-${so.shippingCost.toFixed(2)}` : "0.00"}
                      </td>
                      <td className="py-3 px-4 text-left rtl:text-left font-mono font-bold text-emerald-600">
                        {so.expectedNet.toFixed(2)} {settings.currency}
                      </td>
                    </tr>
                  ))}
                  {filteredShippingOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 7) Tab "employees" (الرواتب والسلف) */}
          {activeLedgerTab === "employees" && (
            <div className="overflow-x-auto w-full font-sans">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "اسم الموظف" : "Employee Name"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "تاريخ الصرف" : "Date Paid"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "النوع" : "Transaction Type"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "من حساب مالي" : "Paid Source"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "ملاحظات" : "Notes"}</th>
                    <th className="py-3 px-4 text-left rtl:text-left">{language === "ar" ? "المبلغ" : "Amount Paid"}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployeePayments.map((ep) => (
                    <tr key={ep.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold h-11">
                      <td className="py-3 px-4 font-bold text-slate-900">{ep.employeeName}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{new Date(ep.date).toLocaleDateString()}</td>
                      <td className="py-3 px-4">
                        <span className={`p-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          ep.type === "salary" ? "bg-indigo-50 text-indigo-700 border border-indigo-150" :
                          ep.type === "advance" ? "bg-amber-50 text-amber-700 border border-amber-150" :
                          ep.type === "bonus" ? "bg-emerald-50 text-emerald-700 border border-emerald-150" :
                          "bg-red-50 text-red-700 border border-red-150"
                        }`}>
                          {ep.type === "salary" ? (language === "ar" ? "💼 راتب أساسي" : "Salary") :
                           ep.type === "advance" ? (language === "ar" ? "💵 سلفة مالية" : "Advance") :
                           ep.type === "bonus" ? (language === "ar" ? "✨ مكافأة تشجيعية" : "Bonus") :
                           (language === "ar" ? "🛑 خصم مالي" : "Deduction")}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold">
                        <span className="p-1 px-2 bg-slate-100 text-slate-700 rounded text-[10px]">
                          {ep.paymentSource || "VAULT"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-normal">{ep.notes || "-"}</td>
                      <td className="py-3 px-4 text-left rtl:text-left font-mono font-bold text-rose-650">
                        {ep.type === "deduction" ? "+" : "-"}{ep.amount.toFixed(2)} {settings.currency}
                      </td>
                    </tr>
                  ))}
                  {filteredEmployeePayments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      ) : (
        <div id="ai-smart-analytics-container" className="flex flex-col gap-6">
          {/* Top Title/Action row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <span>{language === "ar" ? "مساعد الذكاء الاستراتيجي الاستباقي" : "Strategic AI Copilot Predictions"}</span>
              </h3>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                {language === "ar" 
                  ? "تحليلات تنبؤية فورية لنشاط متجرك مبنية على خوارزميات الذكاء الرياضي لدفع الكفاءة التشغيلية المتقدمة." 
                  : "Instant predictive computations for your retail business activity based on strategic mathematical forecasting."}
              </p>
            </div>
            
            <GlassButton 
              id="refresh-ai-analytics" 
              onClick={runSmartAiAnalysis} 
              disabled={isAiAnalyzing}
              className="flex items-center justify-center gap-1.5 text-xs font-bold px-4 py-2 bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAiAnalyzing ? "animate-spin" : ""}`} />
              <span>{language === "ar" ? "تحديث التحليلات الفورية" : "Refresh Deep Analytics"}</span>
            </GlassButton>
          </div>

          {isAiAnalyzing ? (
            <GlassCard className="flex flex-col items-center justify-center py-16 text-center gap-4">
              <div className="p-4 bg-purple-100 rounded-full animate-bounce">
                <Sparkles className="w-8 h-8 text-purple-600 animate-pulse" />
              </div>
              <h4 className="text-sm font-bold text-slate-800 animate-pulse">{aiStepText}</h4>
              <p className="text-xs text-slate-400 font-semibold">
                {language === "ar" ? "برجاء الانتظار قليلاً لتجميع المخزونات والسجلات وحساب المتوقع استباقياً..." : "Aggregating product lines, historic receipts, and compiling predictive reports..."}
              </p>
            </GlassCard>
          ) : aiAnalysisResults ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
              
              {/* Left col: Predictions and Alerts */}
              <div className="lg:col-span-2 flex flex-col gap-6">
                
                {/* 1. Predicted Stock shortages */}
                <GlassCard className="flex flex-col gap-4 border-amber-200/50">
                  <div className="flex items-center justify-between border-b pb-3">
                    <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500 animate-pulse" />
                      <span>{language === "ar" ? "مخاطر وتوقعات نفاد السلع (خلال 10 أيام)" : "Predicted Stockouts (Next 10 Days)"}</span>
                    </h4>
                    <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-100 font-extrabold p-1 px-2.5 rounded-full">
                      {aiAnalysisResults.predictedStockouts.length} {language === "ar" ? "تنبيهات عاجلة" : "alerts"}
                    </span>
                  </div>

                  {aiAnalysisResults.predictedStockouts.length === 0 ? (
                    <p className="text-xs text-slate-500 font-bold py-6 text-center">
                      {language === "ar" ? "✨ رائع! لم يتم اكتشاف مخاطر فورية لنفاد السلع الفعالة." : "✨ Excellent! No active predictive shortages detected."}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 font-bold">
                            <th className="pb-2 text-right ltr:text-left">{language === "ar" ? "اسم السلعة" : "Product name"}</th>
                            <th className="pb-2 text-center">{language === "ar" ? "المخزون الحالي" : "Stock"}</th>
                            <th className="pb-2 text-center">{language === "ar" ? "معدل السحب اليومي" : "Daily Velocity"}</th>
                            <th className="pb-2 text-center text-rose-600">{language === "ar" ? "النفاد المتوقع" : "Stock Runs Out"}</th>
                            <th className="pb-2 text-center text-purple-750">{language === "ar" ? "كمية الطلب الموصى بها" : "Suggested Reorder"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {aiAnalysisResults.predictedStockouts.map((st: any) => (
                            <tr key={st.id} className="border-b border-slate-100/40 hover:bg-slate-50/40 font-semibold h-11 text-slate-700">
                              <td className="py-2 text-right ltr:text-left font-bold text-slate-800">{st.name}</td>
                              <td className="py-2 text-center font-mono">{st.currentStock}</td>
                              <td className="py-2 text-center font-mono text-amber-600">{st.dailySalesRate}/يوم</td>
                              <td className="py-2 text-center font-bold text-rose-600 bg-rose-50/50 rounded-xl">
                                {st.expectedDaysLeft === 0 
                                  ? (language === "ar" ? "نفد اليوم!" : "Out today!")
                                  : (language === "ar" ? `خلال ${st.expectedDaysLeft} أيام` : `in ${st.expectedDaysLeft} days`)}
                              </td>
                              <td className="py-2 text-center font-mono font-black text-purple-700">+{st.recommendedOrderQty} وحدة</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </GlassCard>

                {/* 2. Slow moving items */}
                <GlassCard className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b pb-3">
                    <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-indigo-500" />
                      <span>{language === "ar" ? "رأس المال المجمد في سلع راكدة (0 مبيعات)" : "Tied Capital in Idle Items (0 Sales)"}</span>
                    </h4>
                    <span className="text-[10px] bg-slate-100 text-slate-600 font-extrabold p-1 px-2.5 rounded-full">
                      {aiAnalysisResults.slowMovingProducts.length} {language === "ar" ? "بدون حركة" : "idle products"}
                    </span>
                  </div>

                  {aiAnalysisResults.slowMovingProducts.length === 0 ? (
                    <p className="text-xs text-slate-500 font-bold py-6 text-center">
                      {language === "ar" ? "👌 حركة تدوير المخزونات وإيقاع المبيعات ممتازة في المتجر." : "👌 All items show active rotation velocities."}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 font-bold">
                            <th className="pb-2 text-right ltr:text-left">{language === "ar" ? "الصنف الراكد" : "Slow product"}</th>
                            <th className="pb-2 text-center">{language === "ar" ? "مخزون راكد" : "Unsold Qty"}</th>
                            <th className="pb-2 text-center text-amber-600">{language === "ar" ? "رأس المال المجمد" : "Unrealized Capital"}</th>
                            <th className="pb-2 text-center text-blue-600">{language === "ar" ? "إجراء ترويجي مقترح" : "Suggested Action"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {aiAnalysisResults.slowMovingProducts.map((p: any) => (
                            <tr key={p.id} className="border-b border-slate-100/40 hover:bg-slate-50/40 font-semibold h-11 text-slate-700">
                              <td className="py-2 text-right ltr:text-left font-bold text-slate-800">{p.name}</td>
                              <td className="py-2 text-center font-mono">{p.currentStock}</td>
                              <td className="py-2 text-center font-mono text-amber-600 font-bold">
                                {p.tiedCapital.toFixed(2)} {settings.currency}
                              </td>
                              <td className="py-2 text-center text-[10px] font-black text-blue-700 bg-blue-50/50 rounded-xl">
                                {language === "ar" ? "خصم -15% أو باقة مجمعة" : "Offer -15% or Bundle"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </GlassCard>

              </div>

              {/* Right Col: AI Business Copilot Recommendation list & Category Rankings */}
              <div className="flex flex-col gap-6">
                
                {/* 1. Smart Insight List */}
                <GlassCard className="flex flex-col gap-4 bg-gradient-to-br from-purple-500/[0.02] to-violet-500/[0.04]">
                  <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-2 border-b pb-3">
                    <Activity className="w-4 h-4 text-purple-600" />
                    <span>{language === "ar" ? "تقارير ونقاط الكفاءة التشغيلية" : "Operational Efficiency Report"}</span>
                  </h4>
                  
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-center bg-white/60 p-2.5 rounded-xl border border-slate-100 shadow-sm text-xs font-semibold">
                      <span className="font-bold text-slate-500">{language === "ar" ? "رأسمال المصاريف/المبيعات" : "Overhead-to-Revenue Ratio"}</span>
                      <span className={`font-black font-mono ${aiAnalysisResults.overheadRatio > 35 ? "text-rose-600" : "text-emerald-600"}`}>
                        {aiAnalysisResults.overheadRatio}%
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 mt-2">
                      {aiAnalysisResults.insights.map((ins: string, idx: number) => (
                        <div key={idx} className="p-3 bg-white/70 rounded-2xl border border-purple-100/50 shadow-sm text-[11px] font-semibold text-slate-700 leading-relaxed">
                          {ins}
                        </div>
                      ))}
                    </div>
                  </div>
                </GlassCard>

                {/* 2. Category rankings & margins */}
                <GlassCard className="flex flex-col gap-4">
                  <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-2 border-b pb-3">
                    <span>🏆 {language === "ar" ? "كفاءة وعوائد فئات المنتجات" : "Product Category Yields"}</span>
                  </h4>

                  {aiAnalysisResults.categoryRankings.length === 0 ? (
                    <p className="text-xs text-slate-400 font-bold py-6 text-center">
                      {language === "ar" ? "لا تتوفر مبيعات مصنفة لتقييم هوامش الربح للفئات." : "No classified category records available."}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {aiAnalysisResults.categoryRankings.map((cat: any, idx: number) => (
                        <div key={cat.category} className="flex flex-col gap-1 text-xs font-semibold">
                          <div className="flex justify-between items-center font-bold text-slate-700">
                            <span>{idx + 1}. {cat.category}</span>
                            <span className="font-mono text-emerald-600">+{cat.profit.toFixed(1)} {settings.currency}</span>
                          </div>
                          <div className="flex justify-between items-center text-[10px] text-slate-400 font-semibold">
                            <span>{language === "ar" ? `الربحية: ${cat.margin}%` : `Margin: ${cat.margin}%`}</span>
                            <span>{language === "ar" ? `المبيعات: ${cat.revenue.toFixed(1)}` : `Sales: ${cat.revenue.toFixed(1)}`}</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1 mt-1">
                            <div className="bg-purple-600 h-1 rounded-full animate-pulse" style={{ width: `${Math.min(100, Math.max(5, cat.margin))}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>

              </div>

            </div>
          ) : (
            <GlassCard className="flex flex-col items-center justify-center py-16 text-center gap-5">
              <div className="p-4 bg-purple-50 text-purple-600 rounded-full">
                <Sparkles className="w-10 h-10 animate-pulse" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800">{language === "ar" ? "منصة التحليلات وتنبؤات نفاد السلع الذكية" : "AI Heuristic Predictive Operations Dashboard"}</h4>
                <p className="text-xs text-slate-500 font-bold max-w-sm mt-1 mx-auto leading-relaxed">
                  {language === "ar" 
                    ? "يقوم مساعد التنبؤ في متجرك بمسح السلع المباعة، تدوير المبيعات، حساب التكاليف وهوامش الربح وتقديم مقترحات استباقية."
                    : "The prediction assistant scans items, profit margins, active purchase velocity and overhead indices to deliver advanced logistics advice."}
                </p>
              </div>
              <GlassButton 
                id="initialize-ai-analytics" 
                onClick={runSmartAiAnalysis} 
                variant="primary"
                className="font-bold text-xs bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 border-transparent shadow shadow-purple-600/20"
              >
                <span>{language === "ar" ? "تشغيل التحليل الفوري الآن" : "Run Smart AI Analysis Now"}</span>
              </GlassButton>
            </GlassCard>
          )}
        </div>
      )}
      </div>

      {/* Historical Detailed receipt inspector */}
      {viewingSale && (
        <div id="report-invoice-inspector-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm select-none">
          <div className="bg-white max-w-lg w-full rounded-2xl p-6 shadow-2xl flex flex-col gap-5 border">
            
            <div className="flex justify-between border-b pb-3 items-center">
              <h3 className="font-bold text-sm text-slate-800">
                {isEditing 
                  ? (language === "ar" ? "تعديل الفاتورة: " : "Edit Invoice: ") + viewingSale.invoiceNumber
                  : (language === "ar" ? "تفاصيل الفاتورة: " : "Preview Invoice: ") + viewingSale.invoiceNumber
                }
              </h3>
              <button 
                id="close-report-invoice-modal" 
                onClick={() => {
                  setViewingSale(null);
                  setIsEditing(false);
                }} 
                className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isEditing ? (
              /* --- Editing Form Layout --- */
              <div className="flex flex-col gap-4 overflow-y-auto max-h-[450px] pr-1">
                
                {/* Sale Items List */}
                <div className="flex flex-col gap-3.5 bg-slate-50/50 p-3 rounded-xl border border-slate-200/50">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    {language === "ar" ? "الأصناف والكميات" : "Items & Quantities"}
                  </span>
                  
                  {editItems.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 bg-white p-2.5 rounded-lg border border-slate-100 shadow-sm col-span-1">
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-slate-800 block truncate text-right ltr:text-left">
                          {language === "ar" ? it.nameAr : it.nameEn}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1 font-semibold text-[10px] text-slate-400">
                          <span>{language === "ar" ? "سعر القطعة:" : "Unit Price:"}</span>
                          <input 
                            type="number"
                            value={it.price}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              const updated = [...editItems];
                              updated[idx].price = val;
                              setEditItems(updated);
                            }}
                            className="w-16 bg-slate-50 border border-slate-200 rounded px-1 text-center font-bold text-slate-700 outline-none focus:border-blue-400 font-mono"
                          />
                          <span>{settings.currency}</span>
                        </div>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...editItems];
                            if (updated[idx].quantity > 1) {
                              updated[idx].quantity -= 1;
                              setEditItems(updated);
                            }
                          }}
                          className="p-1 hover:bg-white text-slate-600 rounded transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          value={it.quantity}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 1;
                            const updated = [...editItems];
                            updated[idx].quantity = Math.max(1, val);
                            setEditItems(updated);
                          }}
                          className="w-10 bg-transparent text-center font-bold text-xs text-slate-800 outline-none font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...editItems];
                            updated[idx].quantity += 1;
                            setEditItems(updated);
                          }}
                          className="p-1 hover:bg-white text-slate-600 rounded transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Remove Item */}
                      <button
                        type="button"
                        onClick={() => {
                          const updated = editItems.filter((_, i) => i !== idx);
                          setEditItems(updated);
                        }}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                        title={language === "ar" ? "إزالة الصنف" : "Remove item"}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {editItems.length === 0 && (
                    <div className="text-center py-4 text-xs font-bold text-slate-400">
                      {language === "ar" ? "سلة التعديل فارغة" : "No items left"}
                    </div>
                  )}
                </div>

                {/* Additional controls */}
                <div className="grid grid-cols-2 gap-3.5">
                  {/* Payment Method */}
                  <div className="flex flex-col gap-1 text-[11px] font-bold text-slate-500">
                    <label>{language === "ar" ? "طريقة الدفع" : "Payment Method"}</label>
                    <select
                      value={editPaymentMethod}
                      onChange={(e) => setEditPaymentMethod(e.target.value as any)}
                      className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-semibold text-slate-700 outline-none focus:border-blue-400 text-sm"
                    >
                      <option value="cash">{language === "ar" ? "نقداً (كاش)" : "Cash"}</option>
                      <option value="card">{language === "ar" ? "بطاقة (مدى/فيزا)" : "Card"}</option>
                      <option value="multi">{language === "ar" ? "دفع متعدد" : "Multi"}</option>
                    </select>
                  </div>

                  {/* Customer Selector */}
                  <div className="flex flex-col gap-1 text-[11px] font-bold text-slate-500">
                    <label>{language === "ar" ? "العميل" : "Customer"}</label>
                    <select
                      value={editCustomerId}
                      onChange={(e) => setEditCustomerId(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-semibold text-slate-700 outline-none focus:border-blue-400 text-sm"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {/* General Discount */}
                  <div className="flex flex-col gap-1 text-[11px] font-bold text-slate-500">
                    <label>{language === "ar" ? "قيمة الخصم الإضافي" : "Extra Discount Value"}</label>
                    <input
                      type="number"
                      value={editDiscount}
                      onChange={(e) => setEditDiscount(Number(e.target.value) || 0)}
                      className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-semibold text-slate-700 outline-none focus:border-blue-400 font-mono text-center text-sm"
                      placeholder="0.00"
                    />
                  </div>

                  {/* Bill Notes */}
                  <div className="flex flex-col gap-1 text-[11px] font-bold text-slate-500">
                    <label>{language === "ar" ? "ملاحظات الفاتورة" : "Invoice Notes"}</label>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-semibold text-slate-700 text-sm outline-none focus:border-blue-400"
                      placeholder="..."
                    />
                  </div>
                </div>

                {/* Real-time Math Estimator */}
                <div className="mt-2 bg-blue-50/55 border border-blue-100 rounded-xl p-3.5 text-xs text-slate-700 font-bold flex flex-col gap-1.5 leading-relaxed">
                  <div className="flex justify-between text-slate-500">
                    <span>{language === "ar" ? "المجموع الفرعي" : "Subtotal"}</span>
                    <span>
                      {editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2)} {settings.currency}
                    </span>
                  </div>
                  <div className="flex justify-between text-rose-500">
                    <span>{language === "ar" ? "الخصم" : "Discount"}</span>
                    <span>
                      -{Number(editDiscount).toFixed(2)} {settings.currency}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>{language === "ar" ? "ضريبة القيمة المضافة" : "VAT Amount"}</span>
                    <span>
                      {Math.max(
                        0,
                        (editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0) - Number(editDiscount)) * (settings.taxRate / 100)
                      ).toFixed(2)} {settings.currency}
                    </span>
                  </div>
                  <hr className="my-1.5 border-dashed border-blue-200" />
                  <div className="flex justify-between text-sm text-blue-800 font-black">
                    <span>{language === "ar" ? "الإجمالي المعدّل المتوقع" : "Recalculated Grand Total"}</span>
                    <span>
                      {(
                        Math.max(
                          0,
                          editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0) - Number(editDiscount)
                        ) * (1 + settings.taxRate / 100)
                      ).toFixed(2)} {settings.currency}
                    </span>
                  </div>
                </div>

              </div>
            ) : (
              /* --- Preview / Simulated Receipt Layout --- */
              <div 
                id="invoice-print-layout-surface"
                className={`
                  p-6 bg-white rounded-xl border border-slate-200/80 text-xs text-slate-800 overflow-y-auto max-h-[360px] print:max-h-none print:overflow-visible print:border-none print:p-0
                  ${settings.printMode === "thermal" ? "max-w-[400px] mx-auto text-xs" : "max-w-full text-sm"}
                `}
              >
                {settings.printMode === "a4" ? (
                  /* =======================================================
                     🏢 ELEGANT A4 TAX INVOICE LAYOUT (WIDESCREEN & PROFESSIONAL)
                     ======================================================= */
                  <div className="flex flex-col gap-6 text-slate-800">
                    
                    {/* Elegant Header Grid */}
                    <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5">
                      
                      {/* Left: Store Branding */}
                      <div className="flex items-start gap-4">
                        {settings.storeLogo ? (
                          <img src={settings.storeLogo} alt="Logo" className="w-20 h-20 object-contain rounded-xl border border-slate-200/60 shadow-sm" />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 border flex items-center justify-center font-bold text-slate-500 text-lg">
                            POS
                          </div>
                        )}
                        <div className="flex flex-col gap-1 text-right ltr:text-left">
                          <h2 className="text-xl font-black text-slate-900 leading-none">{settings.storeName}</h2>
                          <span className="text-xs text-slate-500 font-semibold">{settings.storeAddress}</span>
                          <span className="text-xs text-slate-500 font-mono">{t("custPhone")}: {settings.storePhone}</span>
                          <span className="text-xs text-slate-400 font-mono mt-1">الرقم الضريبي / Tax ID: 300123456700003</span>
                        </div>
                      </div>

                      {/* Right: Invoice Type & Reference */}
                      <div className="text-left rtl:text-right flex flex-col gap-1.5 items-end">
                        <div className="bg-slate-900 text-white px-4 py-1.5 rounded-lg text-xs font-black tracking-wide">
                          فاتورة ضريبية مبسطة / Simplified Tax Invoice
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 flex flex-col gap-1.5 items-end mt-2 font-mono">
                          <div><strong className="text-slate-800">Invoice No / رقم الفاتورة :</strong> {viewingSale.invoiceNumber}</div>
                          <div><strong className="text-slate-800">Date / التاريخ :</strong> {new Date(viewingSale.date).toLocaleString()}</div>
                          <div><strong className="text-slate-800">Cashier / الكاشير :</strong> {viewingSale.cashier}</div>
                          <div className="print:hidden"><strong className="text-slate-800">Payment / الدفع :</strong> {viewingSale.paymentMethod.toUpperCase()}</div>
                        </div>
                      </div>

                    </div>

                    {/* Customer Information Block */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 flex justify-between items-center text-right ltr:text-left">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">اسم العميل / Customer Name</span>
                        <span className="text-sm font-bold text-slate-800">
                          {customers.find(c => c.id === viewingSale.customerId)?.name || (language === "ar" ? "زبون عام" : "Walk-in Customer")}
                        </span>
                      </div>
                      {viewingSale.customerId && viewingSale.customerId !== "c-1" && (() => {
                        const cust = customers.find(c => c.id === viewingSale.customerId);
                        const points = cust?.loyaltyPoints || 0;
                        return (
                          <div className="flex gap-4 text-xs font-semibold text-slate-650 font-mono">
                            <div>
                              <strong>Phone / الهاتف :</strong> {cust?.phone || "-"}
                            </div>
                            <div>
                              <strong>Loyalty Points / نقاط الولاء :</strong> {points} {points > 0 && `(تعادل خصم: ${(points / 10).toFixed(2)} ${settings.currency})`}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Items Table */}
                    <div className="border border-slate-200 rounded-xl overflow-hidden mt-2">
                      <table className="w-full text-right rtl:text-right ltr:text-left text-xs">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                            <th className="py-2.5 px-3 text-center w-12">#</th>
                            <th className="py-2.5 px-3">{t("appName")}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "سعر القطعة" : "Unit Price"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "الكمية" : "Qty"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "الخصم" : "Discount"}</th>
                            <th className="py-2.5 px-3 text-left rtl:text-left">{language === "ar" ? "المجموع فرعي" : "Subtotal"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewingSale.items.map((it: any, idx: number) => (
                            <tr key={idx} className="border-b border-slate-150 hover:bg-slate-50/50 font-bold text-slate-800">
                              <td className="py-3 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                              <td className="py-3 px-3">
                                <span className="block font-sans">{language === "ar" ? it.nameAr : it.nameEn}</span>
                              </td>
                              <td className="py-3 px-3 text-center font-mono">{(it.price).toFixed(2)}</td>
                              <td className="py-3 px-3 text-center font-mono">{it.quantity}</td>
                              <td className="py-3 px-3 text-center font-mono text-red-500">-{(it.discount || 0).toFixed(2)}</td>
                              <td className="py-3 px-3 text-left rtl:text-left font-mono">{(it.price * it.quantity).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Summary Block and QR Code */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end mt-4">
                      
                      {/* Left: QR Code Wrapper */}
                      <div className="md:col-span-5 flex items-center gap-3 bg-slate-50 p-4 border border-dashed border-slate-200 rounded-xl">
                        <div className="w-20 h-20 bg-white border border-slate-200 p-1 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
                          <div className="grid grid-cols-5 gap-0.5 w-full h-full bg-slate-900 overflow-hidden rounded opacity-85">
                            {Array.from({ length: 25 }).map((_, idx) => (
                              <div key={idx} className={`w-full h-full ${Math.random() > 0.4 ? "bg-white" : "bg-black"}`} />
                            ))}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 justify-center text-right ltr:text-left">
                          <span className="text-[12px] font-black text-emerald-700 leading-normal">
                            شكرا لاختياركم الحاكوره
                          </span>
                          <span className="text-[9px] font-medium text-slate-400 leading-normal font-mono">
                            Thank you for choosing Alhakora
                          </span>
                        </div>
                      </div>

                      {/* Right: Calculation list */}
                      <div className="md:col-span-7 flex flex-col gap-2 font-mono text-xs text-right ltr:text-left">
                        <div className="flex justify-between border-b pb-1.5 border-slate-100 text-slate-500 font-semibold">
                          <span>Subtotal / المجموع الفرعي (غير شامل ضريبة)</span>
                          <span>{(viewingSale.subtotal).toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between border-b pb-1.5 border-slate-100 text-red-500 font-semibold">
                          <span>Discount / الخصم الخاص</span>
                          <span>{(viewingSale.discountAmount).toFixed(2)} - {settings.currency}</span>
                        </div>
                        {viewingSale.generalDiscount ? (
                          <div className="flex justify-between border-b pb-1.5 border-slate-100 text-rose-500 font-bold">
                            <span>General Discount / الخصم الإضافي</span>
                            <span>{(viewingSale.generalDiscount).toFixed(2)} - {settings.currency}</span>
                          </div>
                        ) : null}
                        {viewingSale.pointsToRedeem && viewingSale.pointsToRedeem > 0 ? (
                          <>
                            <div className="flex justify-between border-b pb-1.5 border-slate-100 text-amber-600 font-bold">
                              <span>Points Redeemed / النقاط المستبدلة</span>
                              <span>{viewingSale.pointsToRedeem} نقطة</span>
                            </div>
                            <div className="flex justify-between border-b pb-1.5 border-slate-100 text-amber-600 font-bold">
                              <span>Points Discount / قيمة خصم النقاط</span>
                              <span>{(viewingSale.pointsToRedeem / 10).toFixed(2)} - {settings.currency}</span>
                            </div>
                          </>
                        ) : null}
                        <div className="flex justify-between border-b pb-1.5 border-slate-100 text-slate-500 font-semibold">
                          <span>VAT ({settings.taxRate}%) / ضريبة القيمة المضافة</span>
                          <span>{(viewingSale.taxAmount).toFixed(2)} + {settings.currency}</span>
                        </div>
                        <div className="flex justify-between text-base font-black text-slate-950 bg-slate-100 px-3 py-2 rounded-lg">
                          <span>Total Invoice / إجمالي الفاتورة شامل الضريبة</span>
                          <span>{(viewingSale.total).toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                    </div>

                    {/* Legal Terms Notes footer */}
                    <div className="text-center text-[10px] text-slate-400 font-black border-t pt-4 mt-4 select-none">
                      <span>شكراً لزيارتكم! البضاعة المباعة لا ترد ولا تستبدل بعد ٧ أيام.</span>
                      <span className="block mt-1 font-mono">Thank you for cooperation! Goods can be exchanged within 7 days with receipt.</span>
                    </div>

                  </div>
                ) : (
                  /* =======================================================
                     📱 COMPACT THERMAL RECEIPT LAYOUT
                     ======================================================= */
                  <div className="font-mono text-xs font-bold text-slate-705 flex flex-col gap-1 text-slate-700">
                    <div className="text-center mb-4 flex flex-col items-center">
                      {settings.storeLogo ? (
                        <img src={settings.storeLogo} alt="Logo" className="w-16 h-16 object-contain mb-2 rounded-lg" />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-slate-100 border flex items-center justify-center font-bold text-slate-500 text-xs mb-1">POS</div>
                      )}
                      <span className="text-slate-900 text-sm font-black">{settings.storeName}</span>
                      <span className="text-[10px] text-slate-400 mt-1">{settings.storeAddress}</span>
                    </div>
                    <div className="border-t border-b border-dashed border-slate-300 py-2 my-2 flex flex-col gap-1 text-[10px] text-slate-500">
                      <div className="flex justify-between">
                        <span>INV: {viewingSale.invoiceNumber}</span>
                        <span className="print:hidden">Method: {viewingSale.paymentMethod.toUpperCase()}</span>
                      </div>
                      <div>Cashier: {viewingSale.cashier}</div>
                      <div>Customer: {customers.find(c => c.id === viewingSale.customerId)?.name || (language === "ar" ? "زبون عام" : "Walk-in Customer")}</div>
                      <div>Date: {new Date(viewingSale.date).toLocaleString()}</div>
                      {viewingSale.notes && <div className="text-[10px] italic text-slate-400">Notes: {viewingSale.notes}</div>}
                    </div>
                    <div className="flex flex-col gap-3 py-1">
                      {viewingSale.items.map((it: any, i: number) => (
                        <div key={i} className="flex justify-between">
                          <span className="w-1/2 text-slate-805 font-sans text-right ltr:text-left">{language === "ar" ? it.nameAr : it.nameEn}</span>
                          <span className="w-1/6 text-center">x{it.quantity}</span>
                          <span className="w-1/3 text-left">{(it.price * it.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-dashed border-slate-300 pt-3.5 mt-3 flex flex-col gap-1.5 text-left font-black">
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Subtotal</span>
                        <span>{(viewingSale.subtotal).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-rose-500">
                        <span>Discount</span>
                        <span>-{(viewingSale.discountAmount).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>VAT ({settings.taxRate}%)</span>
                        <span>+{(viewingSale.taxAmount).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm text-slate-900 border-t pt-2.5 mt-1.5">
                        <span>Total</span>
                        <span>{(viewingSale.total).toFixed(2)} {settings.currency}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Modal actions / options footer */}
            <div className="flex justify-between items-center border-t pt-4 gap-2 shrink-0">
              {isEditing ? (
                <>
                  <GlassButton 
                    id="cancel-edit-invoice-btn" 
                    onClick={() => setIsEditing(false)} 
                    className="text-xs font-bold border-slate-200 text-slate-600 px-4 py-2"
                  >
                    <span>{language === "ar" ? "تراجع" : "Cancel"}</span>
                  </GlassButton>
                  <GlassButton 
                    id="save-edit-invoice-btn" 
                    onClick={handleSaveEdit} 
                    variant="primary" 
                    className="flex items-center gap-1.5 font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 border-transparent"
                  >
                    <Save className="w-4 h-4" />
                    <span>{language === "ar" ? "حفظ التعديلات" : "Save Changes"}</span>
                  </GlassButton>
                </>
              ) : (
                <>
                  {/* Left row action: Editing & Deleting */}
                  <div className="flex items-center gap-2">
                    {viewingSale.isReturned ? (
                      <span className="text-xs font-black text-rose-600 bg-rose-50 border border-rose-200/55 p-1.5 px-3 rounded-xl">
                        {language === "ar" ? "⚠️ هذه الفاتورة تم إرجاعها مسبقاً" : "⚠️ This invoice has already been returned"}
                      </span>
                    ) : (
                      <>
                        <button 
                          id="edit-invoice-trigger-btn" 
                          onClick={() => startEditing(viewingSale)} 
                          className="flex items-center gap-1 px-3 py-2 font-bold text-xs text-amber-600 hover:text-amber-700 border border-amber-200/50 hover:bg-amber-50 rounded-xl transition-all"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>{language === "ar" ? "تعديل" : "Edit"}</span>
                        </button>
                        <button 
                          id="delete-invoice-trigger-btn" 
                          onClick={() => handleDeleteSale(viewingSale.id)} 
                          className="flex items-center gap-1 px-3 py-2 font-bold text-xs text-rose-600 hover:text-rose-700 border border-rose-200/50 hover:bg-rose-50 rounded-xl transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{language === "ar" ? "إلغاء الفاتورة" : "Void/Delete"}</span>
                        </button>
                        <button 
                          id="return-invoice-trigger-btn" 
                          onClick={() => setShowReturnConfirm(true)} 
                          className="flex items-center gap-1 px-3 py-2 font-bold text-xs text-purple-600 hover:text-purple-700 border border-purple-200/50 hover:bg-purple-50 rounded-xl transition-all shadow-sm"
                        >
                          <FileMinus className="w-3.5 h-3.5" />
                          <span>{language === "ar" ? "مرتجع مبيعات" : "Process Return"}</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Standard Print Button right-aligned */}
                  <GlassButton 
                    id="reprint-modal-invoice" 
                    onClick={handlePrintReport} 
                    variant="primary" 
                    className="flex items-center gap-1.5 font-bold text-xs px-4 py-2"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{t("posPrintReceipt")}</span>
                  </GlassButton>
                </>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Custom Confirmation Dialog for Void/Delete */}
      {showDeleteConfirm && viewingSale && (
        <div id="delete-sale-confirm-overlay" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md select-none">
          <div className="bg-white max-w-md w-full rounded-2xl p-6 shadow-2xl border border-rose-100 flex flex-col gap-5 text-center">
            <div className="mx-auto p-4 bg-rose-50 text-rose-600 rounded-full w-14 h-14 flex items-center justify-center">
              <Trash2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {language === "ar" ? "هل أنت متأكد من إلغاء الفاتورة؟" : "Confirm Invoice Deletion"}
              </h3>
              <p className="text-xs font-semibold text-slate-500 mt-2 leading-relaxed">
                {language === "ar" 
                  ? "هل أنت متأكد من رغبتك في حذف وإلغاء هذه الفاتورة بالكامل؟ سيتم إعادة الكميات المباعة إلى المخزون تلقائياً."
                  : "Are you sure you want to delete and void this invoice entirely? Sale items quantities will be restored to inventory stock."}
              </p>
            </div>
            <div className="flex gap-3 justify-center mt-2">
              <GlassButton 
                id="cancel-delete-confirm-btn"
                onClick={() => setShowDeleteConfirm(false)}
                className="text-xs font-bold border-slate-200 text-slate-600 px-5 py-2.5"
              >
                <span>{language === "ar" ? "تراجع" : "Cancel"}</span>
              </GlassButton>
              <GlassButton 
                id="execute-delete-confirm-btn"
                onClick={() => {
                  deleteSale(viewingSale.id);
                  setViewingSale(null);
                  setShowDeleteConfirm(false);
                }}
                variant="primary"
                className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 border-transparent"
              >
                <span>{language === "ar" ? "تأكيد الإلغاء والحذف" : "Confirm Void"}</span>
              </GlassButton>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Dialog for Return/Refund */}
      {showReturnConfirm && viewingSale && (
        <div id="return-sale-confirm-overlay" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md select-none">
          <div className="bg-white max-w-md w-full rounded-2xl p-6 shadow-2xl border border-purple-100 flex flex-col gap-5 text-center">
            <div className="mx-auto p-4 bg-purple-50 text-purple-600 rounded-full w-14 h-14 flex items-center justify-center">
              <FileMinus className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {language === "ar" ? "هل أنت متأكد من إرجاع الفاتورة؟" : "Confirm Invoice Sales Return"}
              </h3>
              <p className="text-xs font-semibold text-slate-500 mt-2 leading-relaxed">
                {language === "ar" 
                  ? "سيتم تسجيل هذه الفاتورة كـ 'مرتجع بالكامل'. سيتم إعادة السلع المباعة للمخازن تلقائياً، وإلغاء نقاط الولاء المكتسبة، مع الاحتفاظ ببيانات الفاتورة لأغراض التدقيق المالي ومقاصة الضرائب."
                  : "This invoice will be marked as 'Fully Returned'. All merchandise will reflect back in inventory, loyalty points voided, whilst keeping the log clear for auditing records."}
              </p>
            </div>
            <div className="flex gap-3 justify-center mt-2">
              <GlassButton 
                id="cancel-return-confirm-btn"
                onClick={() => setShowReturnConfirm(false)}
                className="text-xs font-bold border-slate-200 text-slate-600 px-5 py-2.5"
              >
                <span>{language === "ar" ? "تراجع" : "Cancel"}</span>
              </GlassButton>
              <GlassButton 
                id="execute-return-confirm-btn"
                onClick={() => {
                  returnSale(viewingSale.id);
                  setViewingSale(null);
                  setShowReturnConfirm(false);
                }}
                variant="primary"
                className="text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 border-transparent shadow-md"
              >
                <span>{language === "ar" ? "تأكيد إرجاع السلع" : "Confirm Sales Return"}</span>
              </GlassButton>
            </div>
          </div>
        </div>
      )}

      {/* 🧾 DAILY / PERIODIC FINANCIAL SUMMARY REPORT MODAL */}
      {isSummaryModalOpen && (
        <div id="mini-summary-report-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm select-none">
          <div className="bg-white max-w-2xl w-full rounded-2xl p-6 shadow-2xl flex flex-col gap-5 border">
            
            {/* Modal Header */}
            <div className="flex justify-between border-b pb-3 items-center">
              <h3 className="font-bold text-sm text-slate-800">
                {language === "ar" ? "طباعة الملخص المالي للفترة" : "Print Period Financial Summary"}
              </h3>
              <button 
                id="close-summary-report-modal" 
                onClick={() => setIsSummaryModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 print:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Print Sizing Selector (Toggles: Thermal 80mm vs A4 Paper) */}
            <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200/60 print:hidden">
              <span className="text-xs font-black text-slate-600">
                {language === "ar" ? "نمط وقالب الطباعة:" : "Print Format Style:"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPrintChoice("thermal")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    printChoice === "thermal" 
                      ? "bg-emerald-600 text-white shadow-sm" 
                      : "bg-white hover:bg-slate-100 text-slate-700 border"
                  }`}
                >
                  {language === "ar" ? "طابعة إيصالات حرارية (80مم)" : "Thermal Receipt (80mm)"}
                </button>
                <button
                  type="button"
                  onClick={() => setPrintChoice("a4")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    printChoice === "a4" 
                      ? "bg-emerald-600 text-white shadow-sm" 
                      : "bg-white hover:bg-slate-100 text-slate-700 border"
                  }`}
                >
                  {language === "ar" ? "ورقة تقرير معيارية (A4)" : "Standard Report (A4)"}
                </button>
              </div>
            </div>

            {/* The Report Body */}
            <div 
              id="invoice-print-layout-surface"
              className={`
                p-6 bg-white rounded-xl border border-slate-200/80 text-xs text-slate-800 overflow-y-auto max-h-[420px] print:max-h-none print:overflow-visible print:border-none print:p-0
                ${printChoice === "thermal" ? "max-w-[400px] mx-auto text-xs" : "max-w-full text-sm"}
              `}
            >
              {(() => {
                const sData = getSummaryReportData();
                const printedAtStr = new Date().toLocaleString(language === "ar" ? "ar-EG" : "en-US");

                if (printChoice === "thermal") {
                  /* =======================================================
                     📱 COMPACT THERMAL FINANCIAL SUMMARY REPORT
                     ======================================================= */
                  return (
                    <div className="font-mono text-xs font-bold text-slate-750 flex flex-col gap-1 text-right" dir="rtl">
                      {/* Brand Header */}
                      <div className="text-center mb-4 flex flex-col items-center">
                        <span className="text-slate-900 text-sm font-black">{settings.storeName}</span>
                        <span className="text-[11px] text-slate-500 font-bold mt-1">تقرير الملخص المالي للفترة</span>
                        <span className="text-[10px] text-slate-400 mt-1 font-mono">
                          من: {dateFrom} | إلى: {dateTo}
                        </span>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 1. Sales Row */}
                      <div className="flex flex-col gap-1 text-[11px]">
                        <span className="font-black text-slate-900 text-xs">◀ المقبوضات والمبيعات:</span>
                        <div className="flex justify-between pl-2">
                          <span>عدد فواتير المبيعات:</span>
                          <span className="font-mono">{sData.salesCount}</span>
                        </div>
                        <div className="flex justify-between pl-2">
                          <span>إجمالي المبيعات (شامل الضريبة):</span>
                          <span className="font-mono">{sData.totalSales.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-slate-500 text-[10px]">
                          <span>ضريبة القيمة المضافة المحصلة:</span>
                          <span className="font-mono font-bold">+{sData.totalTaxes.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>الدفع كاش (نقداً):</span>
                          <span className="font-mono">{sData.cashSales.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>الدفع بالبطاقة:</span>
                          <span className="font-mono">{sData.cardSales.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 2. Expenses Row */}
                      <div className="flex flex-col gap-1 text-[11px]">
                        <span className="font-black text-slate-900 text-xs">◀ المصروفات التشغيلية:</span>
                        <div className="flex justify-between pl-2">
                          <span>إجمالي المصاريف المسجلة:</span>
                          <span className="font-mono">{sData.totalExpenses.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>المصروفة من الكاشير (الكاش):</span>
                          <span className="font-mono">{sData.expensesFromCashier.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>المصروفة من الخزنة العامة:</span>
                          <span className="font-mono">{sData.expensesFromVault.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>المسددة من البنك:</span>
                          <span className="font-mono">{sData.expensesFromBank.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 3. Purchases Row */}
                      <div className="flex flex-col gap-1 text-[11px]">
                        <span className="font-black text-slate-900 text-xs">◀ المشتريات والتوريد:</span>
                        <div className="flex justify-between pl-2">
                          <span>إجمالي فواتير التوريد:</span>
                          <span className="font-mono">{sData.totalPurchases.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>المسددة من الكاشير (نقداً):</span>
                          <span className="font-mono">{sData.purchasesFromCashier.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>المسددة من الخزنة الرئيسية:</span>
                          <span className="font-mono">{sData.purchasesFromVault.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>مسددة من البنك ببطاقة الشركة:</span>
                          <span className="font-mono">{sData.purchasesFromBank.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 4. Employee Payments */}
                      <div className="flex flex-col gap-1 text-[11px]">
                        <span className="font-black text-slate-900 text-xs">◀ أجور الموظفين والرواتب:</span>
                        <div className="flex justify-between pl-2">
                          <span>إجمالي رواتب ومسحوبات للفترة:</span>
                          <span className="font-mono">{sData.totalEmployeePayments.toFixed(2)} {settings.currency}</span>
                        </div>
                        <div className="flex justify-between pl-2 text-[10px] text-slate-500">
                          <span>المسلمة من الكاشير كاش:</span>
                          <span className="font-mono">{sData.empPaymentsFromCashier.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 5. Damaged items */}
                      <div className="flex flex-col gap-1 text-[11px]">
                        <span className="font-black text-slate-900 text-xs">◀ التالف والفاقد (الخسائر المباشرة):</span>
                        <div className="flex justify-between pl-2">
                          <span>تكلفة التوالف المقدرة:</span>
                          <span className="font-mono text-amber-700">{sData.totalDamagedCost.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 6. Expected Drawer Balances */}
                      <div className="flex flex-col gap-1 bg-slate-50 p-2 rounded-lg text-[11px] border">
                        <span className="font-black text-slate-900">◀ حركة سيولة الكاشير المتوقعة:</span>
                        <div className="flex justify-between text-emerald-700">
                          <span>مبيعات كاش بالصندوق:</span>
                          <span className="font-mono font-bold">+{sData.cashSales.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-rose-700 text-[10px]">
                          <span>(-) مصاريف مدفوعة من الصندوق:</span>
                          <span className="font-mono">-{sData.expensesFromCashier.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-rose-700 text-[10px]">
                          <span>(-) مشتريات مسددة من الصندوق:</span>
                          <span className="font-mono">-{sData.purchasesFromCashier.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-rose-700 text-[10px]">
                          <span>(-) رواتب مسلمة من الصندوق:</span>
                          <span className="font-mono">-{sData.empPaymentsFromCashier.toFixed(2)}</span>
                        </div>
                        <hr className="my-1 border-dashed border-slate-300" />
                        <div className="flex justify-between font-black text-slate-900">
                          <span>صافي النقد المتوقع بالدرج:</span>
                          <span className="font-mono text-xs">{sData.expectedCashInDrawer.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* 7. Overall Business Profit Estimate */}
                      <div className="flex justify-between font-black text-slate-950 text-xs py-1">
                        <span>الرصيد الكلي المقدر للفترة:</span>
                        <span className={`font-mono ${sData.netOverallBalance >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                          {sData.netOverallBalance.toFixed(2)} {settings.currency}
                        </span>
                      </div>

                      <div className="border-t border-dashed border-slate-300 my-2" />

                      {/* Footer */}
                      <div className="text-center text-[9px] text-slate-400 font-bold mt-2">
                        <span>مستخرج من النظام بتاريخ: {printedAtStr}</span>
                        <span className="block mt-1">نظام الحاكورة للمشتل الذكي POS</span>
                      </div>
                    </div>
                  );
                } else {
                  /* =======================================================
                     🏢 PROFESSIONAL A4 PAGE FINANCIAL SUMMARY REPORT
                     ======================================================= */
                  return (
                    <div className="flex flex-col gap-6 text-slate-800 text-right" dir="rtl">
                      
                      {/* Elegant A4 Header Block */}
                      <div className="flex justify-between items-start border-b-2 border-slate-950 pb-5">
                        <div className="flex items-start gap-4">
                          {settings.storeLogo ? (
                            <img src={settings.storeLogo} alt="Logo" className="w-20 h-20 object-contain rounded-xl border" />
                          ) : (
                            <div className="w-16 h-16 rounded-xl bg-slate-100 border flex items-center justify-center font-bold text-slate-500 text-lg">
                              Alhakora
                            </div>
                          )}
                          <div className="flex flex-col gap-1">
                            <h2 className="text-xl font-black text-slate-900 leading-none">{settings.storeName}</h2>
                            <span className="text-xs text-slate-500 font-semibold">{settings.storeAddress}</span>
                            <span className="text-xs text-slate-500 font-mono font-bold">الهاتف: {settings.storePhone}</span>
                          </div>
                        </div>

                        <div className="text-left flex flex-col gap-1.5 items-end">
                          <div className="bg-slate-900 text-white px-4 py-1.5 rounded-lg text-xs font-black">
                            الملخص المالي والتقرير المالي للفترة / Financial Summary Report
                          </div>
                          <div className="text-xs font-semibold text-slate-500 font-mono mt-2 flex flex-col gap-1 items-end">
                            <div><strong>الفترة المدخلة:</strong> من {dateFrom} إلى {dateTo}</div>
                            <div><strong>تاريخ الاستخراج:</strong> {printedAtStr}</div>
                            <div><strong>مستخرج بواسطة:</strong> {currentUser?.fullName} ({currentUser?.role})</div>
                          </div>
                        </div>
                      </div>

                      {/* Summary comparative cards grid */}
                      <div className="grid grid-cols-4 gap-4">
                        <div className="bg-blue-50/60 border border-blue-150 rounded-xl p-3.5 text-center">
                          <span className="text-[10px] font-bold text-blue-800 block">إجمالي المقبوضات (المبيعات)</span>
                          <span className="text-lg font-black text-slate-900 mt-1 font-mono">{sData.totalSales.toFixed(2)}</span>
                          <span className="text-[9px] text-slate-400 block mt-0.5">عدد الفواتير: {sData.salesCount}</span>
                        </div>
                        <div className="bg-rose-50/60 border border-rose-150 rounded-xl p-3.5 text-center">
                          <span className="text-[10px] font-bold text-rose-800 block">إجمالي المصروفات</span>
                          <span className="text-lg font-black text-slate-900 mt-1 font-mono">{sData.totalExpenses.toFixed(2)}</span>
                          <span className="text-[9px] text-slate-400 block mt-0.5">شاملة الرواتب والعمليات</span>
                        </div>
                        <div className="bg-amber-50/60 border border-amber-150 rounded-xl p-3.5 text-center">
                          <span className="text-[10px] font-bold text-amber-800 block">إجمالي المشتريات (التوريد)</span>
                          <span className="text-lg font-black text-slate-900 mt-1 font-mono">{sData.totalPurchases.toFixed(2)}</span>
                          <span className="text-[9px] text-slate-400 block mt-0.5">البضائع المحشوة للمخزون</span>
                        </div>
                        <div className="bg-emerald-50/60 border border-emerald-150 rounded-xl p-3.5 text-center">
                          <span className="text-[10px] font-bold text-emerald-800 block">المحصل الكلي الصافي</span>
                          <span className={`text-lg font-black mt-1 font-mono ${sData.netOverallBalance >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                            {sData.netOverallBalance.toFixed(2)}
                          </span>
                          <span className="text-[9px] text-slate-400 block mt-0.5">{settings.currency}</span>
                        </div>
                      </div>

                      {/* Detailed grid breakdowns */}
                      <div className="grid grid-cols-2 gap-6 mt-2">
                        
                        {/* Column 1: Sales & Treasury Receipts */}
                        <div className="flex flex-col gap-3 bg-slate-50/60 border border-slate-200/50 rounded-xl p-4">
                          <h4 className="text-xs font-black text-slate-800 border-b pb-2 mb-1">١. مبيعات ومتحصلات المبيعات:</h4>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200">
                            <span>إجمالي المبيعات (غير شامل لضريبة القيمة المضافة)</span>
                            <span className="font-mono">{(sData.totalSales - sData.totalTaxes).toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200">
                            <span>جمعت ضريبة القيمة المضافة ({settings.taxRate}%)</span>
                            <span className="font-mono">+{sData.totalTaxes.toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200 text-slate-600">
                            <span>الدفع كاش (نقداً بالصندوق)</span>
                            <span className="font-mono">{sData.cashSales.toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200 text-slate-600">
                            <span>الدفع بالبطاقة الائتمانية والمدى</span>
                            <span className="font-mono">{sData.cardSales.toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="bg-white p-2.5 rounded-lg border flex justify-between items-center mt-2">
                            <span className="text-[11px] font-bold text-slate-800">قيمة الكاشير الإجمالية قبل المصروفات:</span>
                            <span className="font-mono text-sm font-black text-blue-600">{sData.cashSales.toFixed(2)} {settings.currency}</span>
                          </div>
                        </div>

                        {/* Column 2: Expense accounts */}
                        <div className="flex flex-col gap-3 bg-slate-50/60 border border-slate-200/50 rounded-xl p-4">
                          <h4 className="text-xs font-black text-slate-800 border-b pb-2 mb-1">٢. بنود المصروفات التشغيلية:</h4>
                          {Object.keys(sData.expensesByCategory).length > 0 ? (
                            Object.entries(sData.expensesByCategory).map(([cat, amt]) => (
                              <div key={cat} className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200">
                                <span>{cat || "عام"}</span>
                                <span className="font-mono">{amt.toFixed(2)} {settings.currency}</span>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-6 text-slate-400 text-xs font-semibold">لا يوجد مصروفات للفترة الحالية</div>
                          )}
                          <div className="bg-slate-100/80 p-2.5 rounded-lg border flex justify-between items-center mt-auto">
                            <span className="text-[11px] font-bold text-slate-700">إجمالي النفقات التشغيلية:</span>
                            <span className="font-mono text-sm font-black text-rose-600">{sData.totalExpenses.toFixed(2)} {settings.currency}</span>
                          </div>
                        </div>

                      </div>

                      {/* Supplier invoice & Employee Drawdowns */}
                      <div className="grid grid-cols-2 gap-6 mt-1">
                        
                        {/* Column 3: Purchases Breakdown */}
                        <div className="flex flex-col gap-3 bg-slate-50/60 border border-slate-200/50 rounded-xl p-4">
                          <h4 className="text-xs font-black text-slate-800 border-b pb-2 mb-1">٣. إمدادات ومشتريات الموردين:</h4>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200">
                            <span>البضائع المدفوعة كاش من الصندوق للفعالية</span>
                            <span className="font-mono">{sData.purchasesFromCashier.toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200">
                            <span>البضائع المسددة من الخزنة العامة</span>
                            <span className="font-mono">{sData.purchasesFromVault.toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200">
                            <span>عقود وبضائع بنكية / وعبر بطاقات البنك</span>
                            <span className="font-mono">{sData.purchasesFromBank.toFixed(2)} {settings.currency}</span>
                          </div>
                          <div className="bg-white p-2.5 rounded-lg border flex justify-between items-center mt-2">
                            <span className="text-[11px] font-bold text-slate-800">إجمالي الاستثمار البضائعي:</span>
                            <span className="font-mono text-sm font-black text-amber-700">{sData.totalPurchases.toFixed(2)} {settings.currency}</span>
                          </div>
                        </div>

                        {/* Column 4: Employee & Cash Reconciliation */}
                        <div className="flex flex-col gap-3 bg-slate-50/60 border border-slate-200/50 rounded-xl p-4">
                          <h4 className="text-xs font-black text-slate-800 border-b pb-2 mb-1">٤. نقدية ودرج الكاشير (المطابقة):</h4>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200 text-emerald-700">
                            <span>مبيعات الصندوق المستلمة (الكاش)</span>
                            <span className="font-mono font-bold">+{sData.cashSales.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200 text-rose-700">
                            <span>(-) مصاريف مدفوعة من سيولة الصندوق</span>
                            <span className="font-mono">-{sData.expensesFromCashier.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-250 text-rose-700">
                            <span>(-) مشتريات مدفوعة وعقود من الصندوق</span>
                            <span className="font-mono">-{sData.purchasesFromCashier.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs font-semibold py-1 border-b border-dashed border-slate-200 text-rose-700">
                            <span>(-) رواتب مسلمة نقداً من السيولة</span>
                            <span className="font-mono">-{sData.empPaymentsFromCashier.toFixed(2)}</span>
                          </div>
                          <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-lg flex justify-between items-center mt-2">
                            <span className="text-[11px] font-black text-emerald-800">السيولة النقدية المتوقع وجودها بالدرج:</span>
                            <span className="font-mono text-sm font-black text-emerald-700 font-bold">{sData.expectedCashInDrawer.toFixed(2)} {settings.currency}</span>
                          </div>
                        </div>

                      </div>

                      {/* Sign-off signatures blocks */}
                      <div className="grid grid-cols-3 gap-6 mt-10 border-t pt-8 text-center select-none print:mt-16">
                        <div className="flex flex-col gap-8">
                          <span className="text-xs font-bold text-slate-500">توقيع محاسب النشاط:</span>
                          <span className="text-xs text-slate-350 italic">__________________________</span>
                        </div>
                        <div className="flex flex-col gap-8">
                          <span className="text-xs font-bold text-slate-500">توقيع كاشير الوردية:</span>
                          <span className="text-xs text-slate-350 italic">__________________________</span>
                        </div>
                        <div className="flex flex-col gap-8">
                          <span className="text-xs font-bold text-slate-500">اعتماد الإدارة والمشرف:</span>
                          <span className="text-xs text-slate-350 italic">__________________________</span>
                        </div>
                      </div>

                    </div>
                  );
                }
              })()}
            </div>

            {/* Modal Actions Footer */}
            <div className="flex justify-between items-center border-t pt-4 gap-2 shrink-0 print:hidden">
              <GlassButton 
                id="close-summary-report-button" 
                onClick={() => setIsSummaryModalOpen(false)}
                className="text-xs font-bold border-slate-200 text-slate-600 px-4 py-2"
              >
                <span>{language === "ar" ? "أغلق النافذة" : "Close"}</span>
              </GlassButton>
              
              <div className="flex gap-2">
                <GlassButton 
                  id="print-summary-thermal-btn" 
                  onClick={() => handlePrintSummary("thermal")} 
                  variant="primary" 
                  className="flex items-center gap-1.5 font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 border-transparent shadow"
                >
                  <Printer className="w-4 h-4" />
                  <span>{language === "ar" ? "طباعة إيصال حراري" : "Print Cashier Thermal"}</span>
                </GlassButton>
                <GlassButton 
                  id="print-summary-a4-btn" 
                  onClick={() => handlePrintSummary("a4")} 
                  variant="primary" 
                  className="flex items-center gap-1.5 font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 border-transparent shadow"
                >
                  <Printer className="w-4 h-4" />
                  <span>{language === "ar" ? "طباعة ورق A4" : "Print A4 Paper"}</span>
                </GlassButton>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* 🗑️ MODAL: RECYCLE BIN & TRANSACTION UNDO MANAGER */}
      {isRecycleBinOpen && (
        <div id="recycle-bin-modal-overlay" className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto">
          <div id="recycle-bin-modal-panel" className="relative max-w-4xl w-full bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-hidden text-right leading-relaxed animate-scale-up">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-800">
                    {language === "ar" ? "سلة محذوفات العمليات المالية والتراجع" : "Deleted Financial Transactions Log (Recycle Bin)"}
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-400 mt-0.5 font-sans">
                    {language === "ar" ? "عرض واستعادة الحركات والعمليات الملغاة (شيكات، مبيعات، مصروفات، دفعات مالية)" : "Audit & restore canceled transactions (Cheques, sales, operational expense logs)"}
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setIsRecycleBinOpen(false)} 
                className="p-1 px-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-all cursor-pointer border-none bg-transparent"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Recycle Action Feedback Banner */}
            {recycleStatus && (
              <div className={`p-3 rounded-2xl border text-xs font-bold shrink-0 flex items-center gap-2.5 ${recycleStatus.success ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                {recycleStatus.success ? (
                  <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-650" />
                )}
                <span>{recycleStatus.msg}</span>
              </div>
            )}

            {/* Controls Filter row */}
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between shrink-0 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <span>{language === "ar" ? "فرز التصفية:" : "Filter:"}</span>
                <div className="flex flex-wrap gap-1">
                  {[
                    { key: "all", labelAr: "الكل", labelEn: "All" },
                    { key: "sale", labelAr: "فاتورة مبيعات", labelEn: "Sales" },
                    { key: "expense", labelAr: "مصروف", labelEn: "Expenses" },
                    { key: "cheque", labelAr: "شيك مالي", labelEn: "Checks" },
                    { key: "employee_payment", labelAr: "دفعة موظف", labelEn: "Salaries" },
                    { key: "supplier_payment", labelAr: "سند صرف مورد", labelEn: "Supplier Payments" }
                  ].map((filterOpt) => {
                    const activeFilter = localStorage.getItem("recycle_bin_filter") || "all";
                    const isSelected = activeFilter === filterOpt.key;
                    return (
                      <button
                        key={filterOpt.key}
                        onClick={() => {
                          localStorage.setItem("recycle_bin_filter", filterOpt.key);
                          setRecycleStatus(null);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-black rounded-lg cursor-pointer border transition-all ${
                          isSelected ? 'bg-slate-800 text-white border-slate-800 shadow' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {language === "ar" ? filterOpt.labelAr : filterOpt.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {deletedTransactions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(language === "ar" ? "⚠️ هل أنت متأكد من مسح سلة المهملات بالكامل وإفراغها نهائياً؟ هذا الإجراء لا يمكن التراجع عنه مطلقاً." : "Are you sure you want to permanently empty the recycle bin logs? This cannot be undone.")) {
                      clearDeletedTransactions();
                      setRecycleStatus({ success: true, msg: language === "ar" ? "تم إفراغ سلة المهملات بالكامل." : "Recycle bin fully cleared." });
                    }
                  }}
                  className="px-3 py-1.5 text-[11px] font-extrabold bg-red-50 text-red-600 hover:bg-red-105 rounded-lg cursor-pointer transition-all border-none"
                >
                  {language === "ar" ? "إفراغ السلة بالكامل" : "Empty Recycle Bin"}
                </button>
              )}
            </div>

            {/* Recycle List Area */}
            <div className="flex-1 overflow-y-auto pr-1">
              {(() => {
                const activeFilter = localStorage.getItem("recycle_bin_filter") || "all";
                const filteredBin = deletedTransactions.filter(item => {
                  if (activeFilter === "all") return true;
                  return item.type === activeFilter;
                });

                if (filteredBin.length === 0) {
                  return (
                    <div className="py-16 text-center">
                      <p className="text-sm font-black text-slate-400">
                        {language === "ar" ? "سلة المحذوفات فارغة حالياً ولا توجد أي عمليات معلقة." : "No transactions match selection in the recycle bin."}
                      </p>
                      <p className="text-[11px] text-slate-400/80 mt-1.5 font-sans">
                        {language === "ar" ? "تظهر هنا فقط العمليات التي يقوم المدير أو المشرف بحذفها لإمكانية التراجع عنها." : "Only manager/admin-deleted financial items populate here for instant restoration."}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="flex flex-col gap-3 text-right">
                    
                    {/* Table View (Desktop) */}
                    <div className="hidden md:block overflow-x-auto border border-slate-100 rounded-2xl shadow-sm">
                      <table className="w-full border-collapse text-right text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-150 text-slate-500 font-bold">
                            <th className="py-2.5 px-3">{language === "ar" ? "نوع العملية" : "Type"}</th>
                            <th className="py-2.5 px-3">{language === "ar" ? "التفاصيل والبيان" : "Particulars / Statement"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "الرقم المرجعي" : "Doc Code"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "المبلغ" : "Amount"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "تاريخ الحذف" : "Deletion Date"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "بواسطة" : "Deleted By"}</th>
                            <th className="py-2.5 px-3 text-center">{language === "ar" ? "خيارات التراجع" : "Options"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredBin.map((item) => (
                            <tr key={item.id} className="border-b last:border-0 hover:bg-slate-50/50 transition-colors">
                              <td className="py-3 px-3">
                                {(() => {
                                  switch(item.type) {
                                    case "cheque":
                                      return <span className="px-2 py-0.5 font-bold rounded-md text-[10px] bg-sky-50 text-sky-700">{language === "ar" ? "شيك مالي" : "Cheque"}</span>;
                                    case "sale":
                                      return <span className="px-2 py-0.5 font-bold rounded-md text-[10px] bg-emerald-50 text-emerald-700">{language === "ar" ? "فاتورة بيع" : "Sale"}</span>;
                                    case "expense":
                                      return <span className="px-2 py-0.5 font-bold rounded-md text-[10px] bg-amber-50 text-amber-700">{language === "ar" ? "مصروف عام" : "Expense"}</span>;
                                    case "employee_payment":
                                      return <span className="px-2 py-0.5 font-bold rounded-md text-[10px] bg-violet-50 text-violet-700">{language === "ar" ? "دفعة راتب" : "Salary"}</span>;
                                    case "supplier_payment":
                                      return <span className="px-2 py-0.5 font-bold rounded-md text-[10px] bg-rose-50 text-rose-700">{language === "ar" ? "سند صرف مورد" : "Supplier Pay"}</span>;
                                    default:
                                      return <span className="px-2 py-0.5 font-bold rounded-md text-[10px] bg-slate-50 text-slate-600">{item.type}</span>;
                                  }
                                })()}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-extrabold text-slate-800">{item.meta.titleAr || item.meta.notes || (language === "ar" ? "حركة مالية ملغاة" : "Cancelled operation")}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5 font-semibold">
                                  {language === "ar" ? `الطرف/البيان: ${item.meta.partnerName || "غير محدد"}` : `Partner/Statement: ${item.meta.partnerName || "N/A"}`}
                                  {item.meta.paymentSource && ` • ${language === "ar" ? `محفظة: ${item.meta.paymentSource}` : `Source: ${item.meta.paymentSource}`}`}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-black text-slate-600">
                                {item.meta.referenceCode || "-"}
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-black text-slate-900 bg-slate-50/30">
                                {Number(item.amount).toFixed(2)} {settings.currency}
                              </td>
                              <td className="py-3 px-3 text-center text-[10px] font-semibold text-slate-400">
                                {item.deletedAt.slice(0, 16).replace("T", " ")}
                              </td>
                              <td className="py-3 px-3 text-center text-[10px] font-bold text-slate-500">
                                {item.deletedBy || "-"}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = restoreTransaction(item.id);
                                      setRecycleStatus({ success: res.success, msg: language === "ar" ? res.messageAr : res.messageEn });
                                    }}
                                    className="px-2 py-1 text-[10px] font-extrabold bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-md transition-all cursor-pointer border-none"
                                  >
                                    {language === "ar" ? "استعادة الآن" : "Undo & Restore"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (confirm(language === "ar" ? "⚠️ هل أنت متأكد من الحذف النهائي؟ لا يمكن استرجاع هذه العملية لاحقاً." : "Are you sure you want to permanently delete this?")) {
                                        permanentlyDeleteTransaction(item.id);
                                        setRecycleStatus({ success: true, msg: language === "ar" ? "تم مسح المعاملة نهائياً من السجل العلمي للمحذوفات." : "Permanently wiped from catalog." });
                                      }
                                    }}
                                    className="p-1 hover:bg-rose-50 text-rose-500 rounded-md transition-all cursor-pointer border-none bg-transparent"
                                    title={language === "ar" ? "حذف نهائي" : "Delete permanently"}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-550" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Card View (Mobile) */}
                    <div className="grid grid-cols-1 gap-3 md:hidden">
                      {filteredBin.map((item) => (
                        <div key={item.id} className="p-4 border border-slate-150 rounded-2xl flex flex-col gap-3 relative hover:border-slate-300 transition-all bg-white">
                          <div className="flex justify-between items-start gap-2">
                            {(() => {
                              switch(item.type) {
                                case "cheque":
                                  return <span className="px-2 py-0.5 font-bold rounded-lg text-[9px] bg-sky-50 text-sky-700">{language === "ar" ? "شيك مالي" : "Cheque"}</span>;
                                case "sale":
                                  return <span className="px-2 py-0.5 font-bold rounded-lg text-[9px] bg-emerald-50 text-emerald-700">{language === "ar" ? "فاتورة بيع" : "Sale"}</span>;
                                case "expense":
                                  return <span className="px-2 py-0.5 font-bold rounded-lg text-[9px] bg-amber-50 text-amber-700">{language === "ar" ? "مصروف عام" : "Expense"}</span>;
                                case "employee_payment":
                                  return <span className="px-2 py-0.5 font-bold rounded-lg text-[9px] bg-violet-50 text-violet-700">{language === "ar" ? "دفعة راتب" : "Salary"}</span>;
                                case "supplier_payment":
                                  return <span className="px-2 py-0.5 font-bold rounded-lg text-[9px] bg-rose-50 text-rose-700">{language === "ar" ? "سند صرف مورد" : "Supplier Pay"}</span>;
                                default:
                                  return <span className="px-2 py-0.5 font-bold rounded-lg text-[9px] bg-slate-50 text-slate-600">{item.type}</span>;
                              }
                            })()}
                            
                            <span className="text-xs font-black font-mono text-slate-800">
                              {Number(item.amount).toFixed(2)} {settings.currency}
                            </span>
                          </div>

                          <div className="text-slate-800 text-right">
                            <p className="font-extrabold text-xs">{item.meta.titleAr || item.meta.notes || "حركة مالية معلقة"}</p>
                            <p className="text-[10px] text-slate-400 mt-1 font-semibold font-sans">
                              {language === "ar" ? `الطرف: ${item.meta.partnerName || "غير محدد"}` : `Partner: ${item.meta.partnerName || "N/A"}`}
                              {item.meta.referenceCode && ` • كود: ${item.meta.referenceCode}`}
                            </p>
                          </div>

                          <div className="flex border-t pt-2.5 items-center justify-between text-[10px] text-slate-400 font-bold shrink-0 font-sans">
                            <span>{item.deletedAt.slice(0, 16).replace("T", " ")}</span>
                            <span>بواسطة: {item.deletedBy || "-"}</span>
                          </div>

                          <div className="flex gap-2 border-t pt-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                const res = restoreTransaction(item.id);
                                setRecycleStatus({ success: res.success, msg: language === "ar" ? res.messageAr : res.messageEn });
                              }}
                              className="flex-1 py-2 text-xs font-black bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl transition-all cursor-pointer border-none"
                            >
                              {language === "ar" ? "استعادة الآن" : "Undo & Restore"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(language === "ar" ? "⚠️ هل أنت متأكد من مسح هذه المعاملة نهائياً؟" : "Confirm permanent wipe?")) {
                                  permanentlyDeleteTransaction(item.id);
                                  setRecycleStatus({ success: true, msg: language === "ar" ? "تم مسح المعاملة نهائياً." : "Permanently wiped." });
                                }
                              }}
                              className="px-3 hover:bg-rose-50 text-rose-600 rounded-xl transition-all cursor-pointer border border-rose-200 bg-transparent flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t pt-4 shrink-0">
              <span className="text-[11px] font-black text-slate-400 font-sans">
                {language === "ar" ? `عدد العمليات المحذوفة: ${deletedTransactions.length}` : `Total deleted logs: ${deletedTransactions.length}`}
              </span>
              <GlassButton 
                onClick={() => setIsRecycleBinOpen(false)}
                className="text-xs font-bold border-slate-200 text-slate-600 px-4 py-2"
              >
                <span>{language === "ar" ? "إغلاق النافذة" : "Close"}</span>
              </GlassButton>
            </div>

          </div>
        </div>
      )}

    </>
  );
};
