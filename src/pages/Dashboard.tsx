/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { AlertPanel } from "../components/AlertPanel";
import { 
  TrendingUp, ShoppingBag, BarChart3, AlertTriangle, 
  DollarSign, ArrowUpRight, ShoppingCart, ShieldAlert, Truck, Database
} from "lucide-react";
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, 
  YAxis, Tooltip, CartesianGrid 
} from "recharts";

export const Dashboard: React.FC = () => {
  const { sales, expenses, products, settings, shippingOrders, shippingCompanies } = usePos();
  const { t, language } = useLanguage();

  const lastBackupStr = localStorage.getItem('last_backup_date');
  const lastBackupDate = lastBackupStr ? new Date(lastBackupStr).getTime() : 0;
  const needsBackup = (Date.now() - lastBackupDate) > 7 * 24 * 60 * 60 * 1000;

  const parseCurrency = (val: number) => {
    return `${val.toFixed(2)} ${settings.currency}`;
  };

  // --------------------------
  // Financial Math calculations
  // --------------------------
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  // --- Shipping Company financial computations ---
  // Helper to compute remaining outstanding balance at each company
  const getCompanyOutstanding = (companyId: string) => {
    const compOrders = (shippingOrders || []).filter(o => o.shippingCompanyId === companyId);
    
    // Total expected from successfully or active orders (exclude cancelled/fully returned/lost as they are not receivable)
    const totalExpected = compOrders.reduce((sum, o) => {
      if (o.status === "fully_returned" || o.status === "lost") {
        return sum;
      }
      return sum + o.expectedNet;
    }, 0);

    const comp = (shippingCompanies || []).find(c => c.id === companyId);
    const paymentsList = comp?.payments || [];
    const totalPaid = paymentsList.reduce((sum, p) => sum + p.amount, 0);
    return Math.max(0, totalExpected - totalPaid);
  };

  // Aggregate outstanding balance across ALL companies (to show on the dashboard)
  const totalShippingBalanceOutstanding = (shippingCompanies || []).reduce(
    (sum, comp) => sum + getCompanyOutstanding(comp.id),
    0
  );

  // Get all payments list recorded from shipping companies
  const allShippingPayments = (shippingCompanies || []).flatMap(c => 
    (c.payments || []).map(p => ({
      ...p,
      companyName: c.name,
      companyId: c.id
    }))
  );

  // Compute total shipping collections received
  let companyPaymentsToday = 0;
  let companyPaymentsMonth = 0;
  let companyPaymentsLifetime = 0;

  // 1. Add individual shipping order collections
  (shippingOrders || []).filter(o => o.paymentStatus === "RECEIVED" && o.settlementDate && o.receivedAmount !== undefined).forEach(o => {
    // @ts-ignore
    const receivedAmount = o.receivedAmount || 0;
    companyPaymentsLifetime += receivedAmount;
    if (o.settlementDate && o.settlementDate.slice(0, 7) === currentMonthStr) companyPaymentsMonth += receivedAmount;
    if (o.settlementDate && o.settlementDate.slice(0, 10) === todayStr) companyPaymentsToday += receivedAmount;
  });

  // 2. Add manual company payments that are not part of batch
  allShippingPayments.filter((p: any) => !p.isBatchSettlement).forEach(p => {
    companyPaymentsLifetime += p.amount;
    if (p.date.slice(0, 7) === currentMonthStr) companyPaymentsMonth += p.amount;
    if (p.date.slice(0, 10) === todayStr) companyPaymentsToday += p.amount;
  });

  // --- End of Shipping Calculations ---

  // Today's Sales (including POS direct sales + payments received from shipping companies today)
  const salesToday = sales
    .filter(s => s.date.slice(0, 10) === todayStr)
    .reduce((sum, s) => sum + s.total, 0) + companyPaymentsToday;

  // Month's Sales (including POS direct sales + payments received from shipping companies this month)
  const salesMonth = sales
    .filter(s => s.date.slice(0, 7) === currentMonthStr)
    .reduce((sum, s) => sum + s.total, 0) + companyPaymentsMonth;

  // Lifetime Sales (including POS direct sales + total payments received from shipping companies)
  const totalSales = sales.reduce((sum, s) => sum + s.total, 0) + companyPaymentsLifetime;

  // Total Expenses
  const totalExpenses = expenses.reduce((sum, s) => sum + s.amount, 0);

  // Today's expected profit margin: (SellPrice - CostPrice) * Qty of items sold today
  let profitToday = 0;
  sales
    .filter(s => s.date.slice(0, 10) === todayStr)
    .forEach((sale) => {
      sale.items.forEach((item) => {
        const prod = products.find(p => p.id === item.productId);
        if (prod) {
          const itemCostSum = prod.cost * item.quantity;
          const itemRevenueSum = item.price * item.quantity;
          // Apply proportional invoice discount if applicable
          const discountShare = sale.discountAmount * (itemRevenueSum / (sale.subtotal || 1));
          profitToday += (itemRevenueSum - itemCostSum - discountShare);
        }
      });
    });

  // Adding the shipping collections received today directly to the daily profit cash flow
  profitToday += companyPaymentsToday;

  // --------------------------
  // Chart Data compilation (recharts)
  // --------------------------
  // Look back last 7 days including today
  const last7Days = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - idx);
    return d.toISOString().slice(0, 10);
  }).reverse();

  const chartData = last7Days.map((dateStr) => {
    const dayLabel = new Date(dateStr).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { weekday: "short" });
    const daySales = sales
      .filter(s => s.date.slice(0, 10) === dateStr)
      .reduce((sum, s) => sum + s.total, 0);
    
    let dayShippingPayments = allShippingPayments
      .filter((p: any) => !p.isBatchSettlement && p.date.slice(0, 10) === dateStr)
      .reduce((sum, p) => sum + p.amount, 0);

    const dayOrderPayments = (shippingOrders || [])
      .filter(o => o.paymentStatus === "RECEIVED" && o.settlementDate && o.settlementDate.slice(0, 10) === dateStr && o.receivedAmount !== undefined)
      .reduce((sum, o) => sum + (o.receivedAmount || 0), 0);
      
    dayShippingPayments += dayOrderPayments;

    return {
      name: dayLabel,
      sales: Math.round((daySales + dayShippingPayments) * 100) / 100
    };
  });

  // Stock warning computation
  const lowStockProducts = products.filter(p => {
    if (p.isPortion && p.parentBulkId) {
      const parent = products.find(x => x.id === p.parentBulkId);
      if (parent) {
        return p.stock <= p.minStockAlert && parent.stock <= parent.minStockAlert;
      }
    }
    return p.stock <= p.minStockAlert;
  });

  return (
    <div className="flex flex-col gap-6 p-1">
      <AlertPanel />
      {/* Upper stats widgets grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        
        <GlassCard id="stat-card-today-sales" className="flex items-center gap-3 relative overflow-hidden !py-3.5 px-4">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-700 rounded-xl shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 leading-tight">
              {language === "ar" ? "مبيعات اليوم (شامل الشحن)" : t("statsSalesToday")}
            </p>
            <p className="text-base font-black text-slate-800 mt-1 font-mono">{parseCurrency(salesToday)}</p>
          </div>
          <div className="absolute top-0 right-0 w-12 h-12 bg-emerald-400/5 rounded-full blur-xl" />
        </GlassCard>

        <GlassCard id="stat-card-month-sales" className="flex items-center gap-3 relative overflow-hidden !py-3.5 px-4">
          <div className="p-2.5 bg-indigo-500/10 text-indigo-700 rounded-xl shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 leading-tight">
              {language === "ar" ? "مبيعات الشهر (شامل الشحن)" : t("statsSalesMonth")}
            </p>
            <p className="text-base font-black text-slate-800 mt-1 font-mono">{parseCurrency(salesMonth)}</p>
          </div>
          <div className="absolute top-0 right-0 w-12 h-12 bg-indigo-400/5 rounded-full blur-xl" />
        </GlassCard>

        <GlassCard id="stat-card-total-sales" className="flex items-center gap-3 relative overflow-hidden !py-3.5 px-4">
          <div className="p-2.5 bg-emerald-600/10 text-emerald-800 rounded-xl shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 leading-tight">
              {language === "ar" ? "إجمالي الإيرادات" : t("statsTotalSales")}
            </p>
            <p className="text-base font-black text-slate-800 mt-1 font-mono">{parseCurrency(totalSales)}</p>
          </div>
          <div className="absolute top-0 right-0 w-12 h-12 bg-emerald-400/5 rounded-full blur-xl" />
        </GlassCard>

        <GlassCard id="stat-card-profit-today" className="flex items-center gap-3 relative overflow-hidden !py-3.5 px-4">
          <div className="p-2.5 bg-stone-500/10 text-stone-700 rounded-xl shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 leading-tight">
              {language === "ar" ? "أرباح اليوم الفعيلة" : t("statsProfitToday")}
            </p>
            <p className="text-base font-black text-slate-800 mt-1 font-mono">{parseCurrency(Math.max(0, profitToday))}</p>
          </div>
          <div className="absolute top-0 right-0 w-12 h-12 bg-stone-400/5 rounded-full blur-xl" />
        </GlassCard>

        {/* 🚚 NEW CARD: SHIPPING RECEIVABLES (Money pending at delivery companies) */}
        <GlassCard id="stat-card-shipping-receivables" className="flex items-center gap-3 relative overflow-hidden !py-3.5 px-4 border border-amber-200/40 bg-gradient-to-br from-white/80 to-amber-50/20">
          <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold text-amber-700/90 leading-tight">
              {language === "ar" ? "مستحقات الشحن المعلقة" : "Shipping Receivables"}
            </p>
            <p className="text-base font-black text-amber-800 mt-1 font-mono">{parseCurrency(totalShippingBalanceOutstanding)}</p>
          </div>
          <div className="absolute top-0 right-0 w-12 h-12 bg-amber-400/5 rounded-full blur-xl" />
        </GlassCard>

        <GlassCard id="stat-card-expenses" className="flex items-center gap-3 relative overflow-hidden !py-3.5 px-4">
          <div className="p-2.5 bg-rose-500/10 text-rose-600 rounded-xl shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 leading-tight">{t("statsTotalExpenses")}</p>
            <p className="text-base font-black text-slate-800 mt-1 font-mono">{parseCurrency(totalExpenses)}</p>
          </div>
          <div className="absolute top-0 right-0 w-12 h-12 bg-rose-400/5 rounded-full blur-xl" />
        </GlassCard>

      </div>

      {/* Low stock alerts panel (Renders only if lower limits reached) */}
      {needsBackup && (
        <GlassCard className="border border-emerald-300 bg-emerald-50/50 mb-6 !p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-emerald-600" />
            <p className="text-xs font-bold text-slate-800">
              {language === "ar" ? "لم يتم إجراء نسخة احتياطية من فترة (أكثر من 7 أيام). يرجى أخذ نسخة جديدة لضمان سلامة بياناتك." : "Backup reminder: You haven't backed up your database in over 7 days."}
            </p>
          </div>
        </GlassCard>
      )}
      {lowStockProducts.length > 0 && (
        <div id="low-stock-panel-wrapper" className="bg-amber-500/10 border border-amber-500/20 backdrop-blur-md rounded-2xl p-5 flex flex-col gap-3 shadow-[4px_4px_12px_rgba(245,158,11,0.06)] animate-pulse">
          <div className="flex items-center gap-2 text-amber-800">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <span className="font-bold text-sm tracking-tight">{t("lowStockAlertTitle")}</span>
          </div>
          <p className="text-xs text-amber-700/80 font-semibold">{t("lowStockAlertDesc")}</p>
          <div className="flex flex-wrap gap-2.5 mt-1">
            {lowStockProducts.map(p => (
              <span id={`low-stock-badge-${p.id}`} key={p.id} className="bg-white/60 text-slate-800 font-bold text-xs px-3 py-1.5 rounded-lg border border-amber-500/20 flex items-center gap-1.5 shadow-[2px_2px_4px_rgba(0,0,0,0.02)]">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block shrink-0" />
                {language === "ar" ? p.nameAr : p.nameEn} 
                <span className="text-rose-600 font-mono">({p.stock})</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Main Body: Analytical chart vs Top Selling summary list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Recharts Analytics area */}
        <GlassCard id="main-analytics-chart-panel" className="lg:col-span-2 flex flex-col gap-5 min-h-[380px]">
          <div>
            <h3 className="text-base font-bold text-slate-800">{t("salesTrendsTitle")}</h3>
            <span className="text-xs font-semibold text-slate-400">7-Day Transaction Period</span>
          </div>
          <div className="flex-1 w-full" style={{ minHeight: "260px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "rgba(255, 255, 255, 0.9)", 
                    borderRadius: "12px", 
                    border: "1px solid #e2e8f0", 
                    boxShadow: "4px 4px 12px rgba(0,0,0,0.05)" 
                  }} 
                />
                <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#salesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Hot selling categories and stats */}
        <GlassCard id="top-selling-products-panel" className="flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">{t("topProductsTitle")}</h3>
            <span className="text-xs font-semibold text-slate-400">Current fast rotation inventory items</span>
          </div>
          
          <div className="flex flex-col gap-3.5 overflow-y-auto max-h-[300px] mt-2 pr-1">
            {products.slice(0, 5).map((p, idx) => (
              <div id={`top-product-row-${p.id}`} key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-white/40 border border-white/60 shadow-[3px_3px_6px_rgba(0,0,0,0.02)]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 font-bold flex items-center justify-center text-xs">
                    #{idx + 1}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-xs text-slate-800 truncate max-w-[140px]">
                      {language === "ar" ? p.nameAr : p.nameEn}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400 font-mono">{p.barcode}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-700">{parseCurrency(p.price)}</span>
                  <div className="text-[10px] font-bold text-emerald-600 mt-0.5 font-mono">
                    {p.stock} Units left
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

      </div>

      {/* Footer list: Live last sales transactions and shipping collections side-by-side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <GlassCard id="dashboard-recent-sales-table" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">{t("recentSalesTitle")}</h3>
              <span className="text-[10px] font-semibold text-slate-400">Real-time point of sale emissions</span>
            </div>
            <ShoppingCart className="w-4 h-4 text-slate-400" />
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                  <th className="py-2 px-3 text-right ltr:text-left"># Invoice</th>
                  <th className="py-2 px-3 text-right ltr:text-left">Cashier</th>
                  <th className="py-2 px-3 text-right ltr:text-left">Date</th>
                  <th className="py-2 px-3 text-right ltr:text-left">Payment</th>
                  <th className="py-2 px-3 text-right">Grand Total</th>
                </tr>
              </thead>
              <tbody>
                {sales.slice(0, 5).map((sale) => (
                  <tr id={`dashboard-invoice-row-${sale.id}`} key={sale.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-medium">
                    <td className="py-2.5 px-3 font-bold font-mono text-slate-900">{sale.invoiceNumber}</td>
                    <td className="py-2.5 px-3 truncate max-w-[80px]">{sale.cashier.split(" ")[0]}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-400">
                      {new Date(sale.date).toLocaleString(language === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        sale.paymentMethod === "cash" ? "bg-emerald-500/10 text-emerald-700" :
                        sale.paymentMethod === "card" ? "bg-blue-500/10 text-blue-700" : 
                        "bg-violet-500/10 text-violet-700"
                      }`}>
                        {t(`posPay${sale.paymentMethod.charAt(0).toUpperCase() + sale.paymentMethod.slice(1)}`)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">{parseCurrency(sale.total)}</td>
                  </tr>
                ))}
                {sales.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-bold">{t("noData")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>

        {/* 🚚 DYNAMIC SHIPPING COLLECTIONS LIVE LOG */}
        <GlassCard id="dashboard-recent-shipping-collections" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                {language === "ar" ? "آخر مستلمات ومقبوضات شركات الشحن" : "Recent Shipping Company Collections"}
              </h3>
              <span className="text-[10px] font-semibold text-slate-400">Recorded delivery company collections Log</span>
            </div>
            <Truck className="w-4 h-4 text-emerald-500" />
          </div>

          <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[260px] pr-1">
            {allShippingPayments.slice(0, 5).map((pay: any) => (
              <div 
                id={`sidebar-shipping-pay-row-${pay.id}`} 
                key={pay.id} 
                className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/20 hover:bg-emerald-50/40 border border-emerald-100/50 shadow-xs transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 font-bold flex items-center justify-center text-xs shrink-0">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="font-extrabold text-xs text-slate-800 truncate max-w-[170px]">
                      {pay.companyName}
                    </span>
                    <span className="text-[9px] font-semibold text-slate-400 leading-normal">
                      {new Date(pay.date).toLocaleString(language === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-black text-emerald-700 bg-emerald-100/65 border border-emerald-200/40 px-2 py-0.5 rounded-lg font-mono">
                    +{parseCurrency(pay.amount)}
                  </span>
                  <div className="text-[9px] text-slate-400 font-bold truncate max-w-[125px] mt-1">
                    {pay.notes || (language === "ar" ? "تحصيل رصيد مالي" : "Balance collection")}
                  </div>
                </div>
              </div>
            ))}
            
            {allShippingPayments.length === 0 && (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-2 border border-slate-100 border-dashed rounded-xl bg-slate-50/35">
                <p className="text-xs text-slate-400 font-bold">
                  {language === "ar" ? "لا توجد دفعات محصلة حتى الآن" : "No collected payments registered yet"}
                </p>
                <p className="text-[10px] text-slate-400/85">
                  {language === "ar" 
                    ? "عند إدخال أي مبالغ مستلمة في صفحة الشحن، ستنعكس وتظهر هنا تلقائياً" 
                    : "When you receive payments in the Shipping page, they will show up here"}
                </p>
              </div>
            )}
          </div>
        </GlassCard>

      </div>

    </div>
  );
};
