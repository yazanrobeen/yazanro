/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import { PosProvider, usePos } from "./contexts/PosContext";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { POS } from "./pages/POS";
import { Products } from "./pages/Products";
import { CustomersSuppliers } from "./pages/CustomersSuppliers";
import { Expenses } from "./pages/Expenses";
import { ChecksManagement } from "./pages/ChecksManagement";
import { Reports } from "./pages/Reports";
import { Settings } from "./pages/Settings";
import { UsersPage } from "./pages/UsersPage";
import { ShippingReconciliation } from "./pages/ShippingReconciliation";
import { CashAudit } from "./pages/CashAudit";
import { EmployeesPage } from "./pages/EmployeesPage";
import { GlassButton } from "./components/GlassButton";
import { GlassCard } from "./components/GlassCard";
import { motion } from "motion/react";
import { 
  LayoutDashboard, ShoppingCart, Package, Users, 
  Wallet, LineChart, Settings2, ShieldCheck, LogOut, 
  Clock, Menu, X, CheckCircle, Truck, Banknote, Edit2, Check, CreditCard,
  Wifi, WifiOff, RefreshCw, Trash2, AlertCircle, Database, Briefcase,
  Columns, Monitor, Bell, AlertTriangle
} from "lucide-react";

const POSAppContent: React.FC = () => {
  const { 
    currentUser, logout, settings, 
    isOnline, pendingSyncs, isSyncing, syncPendingData, deletePendingSync,
    updateUser, cartTotals, checks, updateCheck
  } = usePos();
  const { t, language, setLanguage, isRtl } = useLanguage();
  
  // Navigation states
  const [activePage, setActivePage] = useState<string>("pos"); // POS is default
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Notifications logic for checks due within 7 days
  const getChequeAlerts = () => {
    if (!checks) return [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(today.getDate() + 7);
    sevenDaysFromNow.setHours(23, 59, 59, 999);

    return checks.filter(c => {
      if (c.status === "CLEARED" || c.status === "REJECTED") return false;
      if (c.type === "INCOMING" && ["ENDORSED_TO_SUPPLIER", "ENDORSED_TO_EMPLOYEE"].includes(c.status)) return false;

      const dueDate = new Date(c.dueDate);
      return dueDate <= sevenDaysFromNow;
    }).map(c => {
      const dueDate = new Date(c.dueDate);
      dueDate.setHours(0, 0, 0, 0);
      const diffTime = dueDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return {
        ...c,
        daysRemaining: diffDays
      };
    });
  };

  const chequeAlerts = getChequeAlerts();

  // POS Sidebar show/hide state
  const [posSidebarHidden, setPosSidebarHidden] = useState(() => localStorage.getItem("pos_sidebar_hidden") === "true");

  // Sync Modal and Status Messages
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<{ type: "success" | "error" | ""; text: string }>({ type: "", text: "" });

  // Custom brand name state and edit modes
  const [brandName, setBrandName] = useState(() => {
    const saved = localStorage.getItem("pos_app_brand_name");
    if (!saved || saved === "نظام المشتل الذكي") {
      localStorage.setItem("pos_app_brand_name", "Alhakora System");
      return "Alhakora System";
    }
    return saved;
  });
  const [isEditingBrand, setIsEditingBrand] = useState(false);
  const [brandInput, setBrandInput] = useState(brandName);

  // User profile inline editing states
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [userInputName, setUserInputName] = useState(currentUser?.fullName || "");

  // Update Dynamic Clock every single second
  useEffect(() => {
    const tick = () => {
      const option: Intl.DateTimeFormatOptions = {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        day: "numeric",
        month: "short"
      };
      setCurrentTime(new Date().toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", option));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [language]);

  // Active page renderer mapping
  const renderActivePage = () => {
    switch (activePage) {
      case "dashboard":
        return <Dashboard />;
      case "pos":
        return <POS />;
      case "products":
        return <Products />;
      case "customers":
        return <CustomersSuppliers />;
      case "employees":
        return <EmployeesPage />;
      case "shipping":
        return <ShippingReconciliation />;
      case "expenses":
        return <Expenses />;
      case "cashaudit":
        return <CashAudit />;
      case "checks":
        return <ChecksManagement />;
      case "reports":
        return <Reports />;
      case "settings":
        return <Settings />;
      case "users":
        return <UsersPage />;
      default:
        return <POS />;
    }
  };

  // Sidebar link items
  const navItems = [
    { id: "pos", title: t("navPOS"), icon: ShoppingCart },
    { id: "dashboard", title: t("navDashboard"), icon: LayoutDashboard },
    { id: "shipping", title: language === "ar" ? "مطابقة تسوية الشحن" : "Shipping & Settlement", icon: Truck },
    { id: "products", title: t("navProducts"), icon: Package },
    { id: "customers", title: t("navCustomers"), icon: Users },
    { id: "employees", title: language === "ar" ? "الموظفون والرواتب" : "Employees & Salaries", icon: Briefcase },
    { id: "expenses", title: t("navExpenses"), icon: Wallet },
    { id: "checks", title: language === "ar" ? "إدارة الشيكات" : "Checks Management", icon: CreditCard },
    { id: "cashaudit", title: language === "ar" ? "جرد الخزينة والمطابقة" : "Cash & Bank Drawer Audit", icon: Banknote },
    { id: "reports", title: t("navReports"), icon: LineChart, adminOnly: true },
    { id: "settings", title: t("navSettings"), icon: Settings2, adminOnly: true },
    { id: "users", title: t("navUsers"), icon: ShieldCheck, adminOnly: true }
  ];

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key >= '1' && e.key <= '9') {
        const index = parseInt(e.key) - 1;
        const navItem = navItems[index];                
        if (navItem) {
          // Check if admin only and user is not admin
          if (navItem.adminOnly && currentUser?.role !== "admin") return;
          setActivePage(navItem.id);
          setSidebarOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navItems, currentUser]);

  // If not logged in, force Login screen
  if (!currentUser) {
    return <Login />;
  }

  // Apply dynamic theme classes
  const themeClasses = settings.theme === 'earthy' 
    ? "min-h-screen w-full bg-amber-50 text-stone-900 relative flex overflow-hidden font-sans"
    : settings.theme === 'acid'
    ? "min-h-screen w-full bg-slate-950 text-zinc-100 relative flex overflow-hidden font-sans border-t-4 border-[#A3FF00] dark"
    : settings.theme === 'dark'
    ? "min-h-screen w-full bg-[#0c0e0a] text-slate-100 relative flex overflow-hidden font-sans dark"
    : "min-h-screen w-full bg-gradient-to-br from-stone-50 via-slate-100 to-emerald-50/40 relative flex overflow-hidden font-sans text-slate-800";

  return (
    <div className={themeClasses}>
      
      {/* Botanical ambient leaves overlay and pattern background */}
      <div className="absolute inset-0 botanical-pattern pointer-events-none" />
      
      {/* Decorative ambient glowing radial warm/green backdrops */}
      <div className="absolute top-1/4 -left-36 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-36 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* 📱 SIDEBAR MOBILE SLIDEOUT DRAWERS OVERLAYS */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* 🗃️ MAIN SIDEBAR GRAPHICS */}
      <aside 
        id="app-navigation-sidebar"
        className={`
          fixed inset-y-0 z-40 w-64 
          bg-white/95 backdrop-blur-2xl 
          border-l border-slate-200/50 ltr:border-r ltr:border-l-0 rtl:border-l rtl:border-r-0
          flex flex-col justify-between 
          transition-all duration-300
          ${(activePage === "pos" && posSidebarHidden) 
            ? "lg:fixed lg:z-45" 
            : "lg:static lg:translate-x-0 lg:shadow-[4px_0_24px_rgba(45,106,79,0.04)]"
          }
          ${sidebarOpen 
            ? "translate-x-0 lg:translate-x-0" 
            : isRtl 
              ? "translate-x-full" + (activePage === "pos" && posSidebarHidden ? " lg:translate-x-full" : "")
              : "-translate-x-full" + (activePage === "pos" && posSidebarHidden ? " lg:-translate-x-full" : "")
          }
        `}
      >
        <div className="flex flex-col gap-6 p-5">
          {/* Sidebar Brand header logo */}
          <div className="flex items-center justify-between border-b border-slate-200/50 pb-5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold text-base shadow-[inset_-1px_-1px_3px_rgba(255,255,255,0.8),0_4px_10px_rgba(45,106,79,0.08)] animate-leaf-float select-none shrink-0">
                🌱
              </div>
              <div className="min-w-0 flex-1">
                {isEditingBrand ? (
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = brandInput.trim();
                      if (val) {
                        setBrandName(val);
                        localStorage.setItem("pos_app_brand_name", val);
                      }
                      setIsEditingBrand(false);
                    }}
                    className="flex items-center gap-1 mt-0.5"
                  >
                    <input
                      id="brand-header-edit-input"
                      type="text"
                      value={brandInput}
                      onChange={(e) => setBrandInput(e.target.value)}
                      className="px-1.5 py-0.5 text-xs font-black border border-blue-400 bg-white text-slate-950 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 w-full"
                      autoFocus
                      onBlur={() => {
                        // Small timeout to allow potential clicks, otherwise save and close
                        setTimeout(() => {
                          const val = brandInput.trim();
                          if (val) {
                            setBrandName(val);
                            localStorage.setItem("pos_app_brand_name", val);
                          }
                          setIsEditingBrand(false);
                        }, 250);
                      }}
                    />
                    <button 
                      type="submit" 
                      className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded shrink-0 cursor-pointer"
                      title="حفظ"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div 
                    id="brand-header-interactive"
                    className="group flex items-center gap-1 cursor-pointer min-w-0" 
                    onClick={() => { 
                      setIsEditingBrand(true); 
                      setBrandInput(brandName); 
                    }} 
                    title="اضغط لتعديل الاسم"
                  >
                    <span className="font-black text-sm tracking-tight block text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                      {brandName}
                    </span>
                    <Edit2 className="w-2.5 h-2.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                )}
                <span className="text-[10px] font-bold text-slate-400 block mt-0.5">Plant Shop POS</span>
              </div>
            </div>
            <button 
              id="sidebar-close-toggle"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation link elements list */}
          <nav className="flex flex-col gap-1.5 select-none text-xs">
            {navItems.map((item) => {
              // Hide general administrative pages if active user is cashier
              if (item.adminOnly && currentUser?.role === "cashier") return null;

              const Icon = item.icon;
              const isActive = activePage === item.id;

              return (
                <button
                  id={`nav-link-${item.id}`}
                  key={item.id}
                  onClick={() => {
                    setActivePage(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`
                    flex items-center gap-3.5 
                    px-4 py-3.5 
                    rounded-xl 
                    font-bold 
                    text-xs
                    text-right ltr:text-left
                    transition-all 
                    duration-205 
                    cursor-pointer
                    ${isActive 
                      ? "bg-blue-600 text-white shadow-[0_4px_12px_rgba(45,106,79,0.18)] scale-[1.01]" 
                      : "text-slate-600 hover:bg-slate-100 hover:text-blue-600"
                    }
                  `}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
                  <span className="truncate">{item.title}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer User detail pane */}
        <div className="p-5 border-t border-slate-200/40 bg-white/10 flex flex-col gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-slate-200/80 border flex items-center justify-center font-bold text-xs text-slate-700 shrink-0">
              {currentUser.fullName ? currentUser.fullName.slice(0, 1) : "?"}
            </div>
            <div className="truncate flex-1 min-w-0">
              {isEditingUser ? (
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = userInputName.trim();
                    if (val && currentUser) {
                      updateUser({
                        ...currentUser,
                        fullName: val
                      });
                    }
                    setIsEditingUser(false);
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    id="user-name-footer-edit-input"
                    type="text"
                    value={userInputName}
                    onChange={(e) => setUserInputName(e.target.value)}
                    className="px-1.5 py-0.5 text-xs font-bold border border-blue-400 bg-white text-slate-950 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 w-full"
                    autoFocus
                    onBlur={() => {
                      setTimeout(() => {
                        const val = userInputName.trim();
                        if (val && currentUser) {
                          updateUser({
                            ...currentUser,
                            fullName: val
                          });
                        }
                        setIsEditingUser(false);
                      }, 250);
                    }}
                  />
                </form>
              ) : (
                <div 
                  className="group flex items-center gap-1 cursor-pointer min-w-0" 
                  onClick={() => { 
                    setIsEditingUser(true); 
                    setUserInputName(currentUser.fullName); 
                  }} 
                  title={language === "ar" ? "اضغط لتعديل الاسم" : "Click to edit name"}
                >
                  <span className="font-bold text-xs block text-slate-800 group-hover:text-blue-600 transition-colors truncate">
                    {currentUser.fullName}
                  </span>
                  <Edit2 className="w-2.5 h-2.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
              )}
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mt-0.5">
                {currentUser.role === "admin" ? "General Admin" : "Cashier Seller"}
              </span>
            </div>
          </div>

          <GlassButton 
            id="sidebar-logout-btn"
            onClick={logout} 
            variant="secondary" 
            className="w-full flex items-center justify-center gap-2 text-xs font-bold !py-2 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t("navLogout")}</span>
          </GlassButton>
        </div>

      </aside>

      {/* 📊 CORE ACTIVE MAIN CLIENT WORKSPACE VIEW */}
      <main className="flex-1 flex flex-col h-screen overflow-y-auto relative print:p-0">
        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            @page {
              size: ${settings.printMode === "thermal" ? "auto" : "A4 portrait"};
              margin: ${settings.printMode === "thermal" ? "0mm" : "1cm"};
            }
          }
        ` }} />
        
        {/* TOP STATUS GLASS FLOW RAIL */}
        <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-4 bg-white/35 backdrop-blur-md border-b border-slate-200/30 print:hidden select-none">
          
          <div className="flex items-center gap-3">
            <button
              id="sidebar-drawer-menu-toggle"
              onClick={() => setSidebarOpen(true)}
              className={`p-1.5 hover:bg-white/60 rounded-lg text-slate-600 ${
                (activePage === "pos" && posSidebarHidden) ? "flex" : "lg:hidden"
              }`}
            >
              <Menu className="w-5.5 h-5.5" />
            </button>
            
            {/* Store custom dynamic brand tag titles */}
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">{settings.storeName}</span>
              <h2 className="text-base font-bold text-slate-800 mt-0.5">
                {t(`nav${activePage.charAt(0).toUpperCase() + activePage.slice(1)}`)}
              </h2>
            </div>

            {/* POS Sidebar Toggle Show/Hide on Desktop */}
            {activePage === "pos" && (
              <button
                id="pos-sidebar-toggle-desktop-btn"
                type="button"
                onClick={() => {
                  const val = !posSidebarHidden;
                  setPosSidebarHidden(val);
                  localStorage.setItem("pos_sidebar_hidden", String(val));
                }}
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 bg-white/60 hover:bg-white/95 border border-slate-200/50 rounded-lg text-xs font-bold text-slate-700 transition-all cursor-pointer shadow-xs ml-2 rtl:mr-2 rtl:ml-0"
                title={posSidebarHidden ? "إظهار الشريط الجانبي" : "إخفاء الشريط الجانبي"}
              >
                {posSidebarHidden ? (
                  <>
                    <Columns className="w-3.5 h-3.5 text-blue-600 rotate-180" />
                    <span>{language === "ar" ? "إظهار الشريط الجانبي" : "Show Sidebar"}</span>
                  </>
                ) : (
                  <>
                    <Monitor className="w-3.5 h-3.5 text-slate-500" />
                    <span>{language === "ar" ? "ملء الشاشة" : "Full Screen"}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Dynamic Beautiful Real-time Invoice Total displayed in the POS center header */}
          {activePage === "pos" && (
            <motion.div 
              key={cartTotals.total}
              initial={{ scale: 0.95, opacity: 0.8 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
              id="pos-header-grand-total-widget" 
              className="flex items-center gap-3 bg-emerald-50/20 border border-emerald-500/15 hover:border-emerald-500/35 px-4.5 py-1.5 rounded-2xl transition-all duration-300 shadow-[0_1px_3px_rgba(16,185,129,0.05),_inset_1px_1px_2px_rgba(255,255,255,0.8)]"
              title={language === "ar" ? "إجمالي الفاتورة المحدث تلقائياً" : "Live interactive cart total"}
            >
              <div className="flex flex-col text-right">
                <span className="text-[9px] font-black uppercase text-emerald-600/85 tracking-widest leading-none">
                  {language === "ar" ? "إجمالي الفاتورة" : "CART TOTAL"}
                </span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl md:text-3xl font-extrabold font-mono text-emerald-600 tracking-tight leading-none">
                    {(cartTotals.total).toFixed(2)}
                  </span>
                  <span className="text-xs font-bold text-emerald-500">{settings.currency}</span>
                </div>
              </div>
              <div className="bg-emerald-500 text-white p-2 rounded-xl shadow-md shadow-emerald-500/10 hover:rotate-6 transition-transform duration-300">
                <ShoppingCart className="w-4 h-4" />
              </div>
            </motion.div>
          )}

          {/* Clock timer, Connection status, Language switcher buttons */}
          <div className="flex items-center gap-4">
            
            {/* Live Connection & Sync Status Indicator */}
            <div id="connection-sync-badge-widget" className="flex items-center gap-2 select-none">
              <button
                id="connection-status-btn"
                onClick={() => {
                  setSyncStatusMsg({ type: "", text: "" });
                  setIsSyncModalOpen(true);
                }}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer
                  ${!isOnline 
                    ? "bg-amber-500/10 border-amber-300 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20" 
                    : pendingSyncs.length > 0 
                    ? "bg-blue-500/10 border-blue-200 text-blue-700 dark:text-blue-400 hover:bg-blue-500/20 animate-pulse" 
                    : "bg-emerald-500/10 border-emerald-200 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20"
                  }
                `}
                title={language === "ar" ? "اضغط لإدارة المزامنة والعمليات المعلقة" : "Click to manage offline sync queue"}
              >
                {isOnline ? (
                  <Wifi className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="hidden md:inline">
                  {isOnline 
                    ? (language === "ar" ? "متصل سحابياً" : "Online Sync") 
                    : (language === "ar" ? "العمل محلياً" : "Local (Offline)")
                  }
                </span>
                {pendingSyncs.length > 0 && (
                  <span className="bg-red-500 text-white rounded-full text-[10px] w-4.5 h-4.5 flex items-center justify-center font-bold">
                    {pendingSyncs.length}
                  </span>
                )}
              </button>
            </div>

            {/* Live UTC Clock */}
            <div id="live-dashboard-clock" className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white/40 border border-slate-200/50 rounded-lg text-slate-500 text-xs font-mono font-bold shadow-[inset_1px_1px_2px_rgba(0,0,0,0.02)]">
              <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span>{currentTime}</span>
            </div>

            {/* Cheque Alerts Notification Bell Widget */}
            <div className="relative">
              <button
                id="cheque-alerts-bell-btn"
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className={`flex items-center justify-center p-2 rounded-lg border text-xs font-bold transition-all cursor-pointer relative ${
                  chequeAlerts.length > 0
                    ? "bg-rose-500/10 border-rose-350 text-rose-600 hover:bg-rose-500/20"
                    : "bg-white/40 border-slate-200/50 text-slate-500 hover:bg-white/90"
                }`}
                title={language === "ar" ? "تنبيهات استحقاق الشيكات البنكية" : "Cheque Maturity Alerts"}
              >
                <Bell className={`w-4 h-4 shrink-0 ${chequeAlerts.length > 0 ? "animate-swing" : ""}`} />
                {chequeAlerts.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-red-650 text-white rounded-full text-[9px] w-4.5 h-4.5 flex items-center justify-center font-black shadow animate-pulse">
                    {chequeAlerts.length}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <div className={`absolute top-11 ${isRtl ? "left-0" : "right-[-120px] sm:right-0"} w-80 bg-white border border-slate-200 shadow-2xl rounded-2xl z-[90] p-4 font-sans text-slate-800 animate-scale-up`}>
                  <div className="flex justify-between items-center pb-2 border-b border-slate-100 mb-2">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-rose-500" />
                      <span>{language === "ar" ? "استحقاق الشيكات (7 أيام)" : "Cheques due (7 days)"}</span>
                    </span>
                    <button
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-slate-400 hover:text-slate-600 font-bold text-xs bg-slate-50 hover:bg-slate-100 rounded p-1 border-none cursor-pointer"
                    >
                      {language === "ar" ? "إغلاق" : "Close"}
                    </button>
                  </div>

                  <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                    {chequeAlerts.length === 0 ? (
                      <div className="text-center py-4 text-slate-400 text-xs font-bold">
                        {language === "ar" ? "🎉 لا توجد شيكات مستحقة خلال 7 أيام!" : "🎉 No cheques due soon!"}
                      </div>
                    ) : (
                      chequeAlerts.map(c => {
                        const isOverdue = c.daysRemaining < 0;
                        const isDueToday = c.daysRemaining === 0;

                        return (
                          <div
                            key={c.id}
                            onClick={() => {
                              setActivePage("checks");
                              setIsNotificationsOpen(false);
                            }}
                            className={`p-2.5 rounded-xl border text-right cursor-pointer flex flex-col gap-1 transition-all ${
                              isOverdue
                                ? "bg-rose-50/70 border-rose-100 hover:bg-rose-100/50"
                                : isDueToday
                                ? "bg-amber-50/70 border-amber-100 hover:bg-amber-100/50"
                                : "bg-slate-50/80 border-slate-100 hover:bg-slate-100"
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                                c.type === "INCOMING" 
                                  ? "bg-emerald-105 text-emerald-800" 
                                  : "bg-blue-105 text-blue-800"
                              }`}>
                                {c.type === "INCOMING"
                                  ? (language === "ar" ? "📥 شيك وارد" : "Incoming Check")
                                  : (language === "ar" ? "📤 شيك صادر" : "Issued Outgoing Check")
                                }
                              </span>
                              <span className="text-xs font-mono font-black text-slate-800">
                                {c.amount} {settings.currency}
                              </span>
                            </div>

                            <div className="text-[11px] font-bold text-slate-600">
                              {language === "ar" ? `رقم الشيك: ${c.checkNumber} | بنك: ${c.bankName}` : `Cheque: ${c.checkNumber} | Bank: ${c.bankName}`}
                            </div>

                            <div className="flex items-center justify-between text-[10px] mt-0.5">
                              <span className="text-slate-400 font-mono font-bold">
                                {c.dueDate}
                              </span>

                              {isOverdue ? (
                                <span className="text-red-600 font-bold flex items-center gap-0.5">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>{language === "ar" ? `متأخر منذ ${Math.abs(c.daysRemaining)} يوم` : `Overdue by ${Math.abs(c.daysRemaining)} days`}</span>
                                </span>
                              ) : isDueToday ? (
                                <span className="text-amber-700 font-extrabold">
                                  {language === "ar" ? "يستحق اليوم!" : "Due today!"}
                                </span>
                              ) : (
                                <span className="text-blue-600 font-semibold">
                                  {language === "ar" ? `يستحق خلال ${c.daysRemaining} يوم` : `Due in ${c.daysRemaining} days`}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  
                  {chequeAlerts.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-slate-100 text-center">
                      <button
                        onClick={() => {
                          setActivePage("checks");
                          setIsNotificationsOpen(false);
                        }}
                        className="text-[11px] font-extrabold text-blue-600 hover:text-blue-750 hover:underline border-none bg-none cursor-pointer"
                      >
                        {language === "ar" ? "انتقال إلى صفحة الشيكات 🔀" : "Go to Cheques Management 🔀"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Arabic / English click selector */}
            <div className="flex items-center bg-white/40 border border-slate-200/50 p-1 rounded-lg shadow-[inset_1px_1px_2px_rgba(0,0,0,0.02)] font-bold">
              <button
                id="header-lang-ar"
                onClick={() => setLanguage("ar")}
                className={`px-2.5 py-1 text-[10px] rounded cursor-pointer transition-all ${
                  language === "ar" ? "bg-slate-800 text-white font-bold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                العربية
              </button>
              <button
                id="header-lang-en"
                onClick={() => setLanguage("en")}
                className={`px-2.5 py-1 text-[10px] rounded cursor-pointer transition-all ${
                  language === "en" ? "bg-slate-800 text-white font-bold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                EN
              </button>
            </div>

          </div>

        </header>

        {/* ACTIVE MODULE CONTAINER WRAPPER PANEL WITH ANIMATED SLIDE ENTER */}
        <div className="p-6 flex-1 print:p-0">
          <motion.div
            id="active-route-motion-layout"
            key={activePage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="h-full print:p-0"
          >
            {renderActivePage()}
          </motion.div>
        </div>

      </main>

      {/* 🔄 OFFLINE TRANSACTION SYNC LOG MODAL */}
      {isSyncModalOpen && (
        <div id="offline-sync-details-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md select-none">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-2xl bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-850 dark:text-slate-200 max-h-[85vh]"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200/50 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                  <Database className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">
                    {language === "ar" ? "قائمة إدارة المزامنة والعمل أوفلاين" : "Offline Sync & Local Console"}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    {language === "ar" ? "مزامنة المعلقات يدوياً وتلقائياً لضمان استمرارية المبيعات" : "View and manage locally-cached transactions"}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsSyncModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-850 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Informational Banner */}
            <div className="p-4 bg-blue-50/45 dark:bg-blue-950/10 border-b border-blue-100/40 dark:border-blue-900/10 text-xs flex gap-2.5">
              <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-blue-950 dark:text-blue-300">
                  {language === "ar" ? "حماية متكاملة ضد انقطاع الشبكة" : "Active Offline Cache Sync"}
                </p>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed text-[11px]">
                  {language === "ar" 
                    ? "يقوم كاشير المشتل بحفظ فواتير المبيعات، سندات المصاريف وطلبيات الموردين في الذاكرة المحلية للجهاز فوراً دون إعاقة عملك، حتى لو انقطع الإنترنت أو لم يكن هناك حساب Google مسجل. بمجرد توفر الاتصال وحساب Google، اضغط زر المزامنة لنقلهم تلقائياً."
                    : "The greenhouse POS logs receipts, expenses, and supplier purchase orders directly inside offline memory. This preserves your sales flows when internet dropouts happen. Push them here when ready."
                  }
                </p>
              </div>
            </div>

            {/* Content body */}
            <div className="p-6 overflow-y-auto flex-1">
              
              {/* Network Health Check */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-slate-100/30 dark:bg-slate-950/20 mb-5">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className={`w-3 h-3 rounded-full ${isOnline ? "bg-emerald-500" : "bg-amber-500"} animate-pulse`} />
                  <div>
                    <span className="text-[10px] text-slate-400 block">{language === "ar" ? "حالة شبكة الجهاز الحالية" : "Network Device Status"}</span>
                    <span className="text-xs font-bold block text-slate-800 dark:text-slate-100 mt-0.5">
                      {isOnline 
                        ? (language === "ar" ? "🟢 متصل بالشبكة المحلية" : "🟢 Online Connected") 
                        : (language === "ar" ? "🟡 غير متصل - نمط العمل المحلي" : "🟡 Offline (Local Only Mode)")
                      }
                    </span>
                  </div>
                </div>

                <div className="text-right w-full sm:w-auto flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1">
                  <span className="text-[10px] text-slate-400">{language === "ar" ? "العمليات بالانتظار" : "Queued Operations"}</span>
                  <span className="text-xs font-black text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full">{pendingSyncs.length} {language === "ar" ? "عمليات معلقة" : "Pending"}</span>
                </div>
              </div>

              {/* Status Feedbacks */}
              {syncStatusMsg.text && (
                <div className={`p-4 mb-5 rounded-xl border text-xs flex gap-2.5 ${
                  syncStatusMsg.type === "success" 
                    ? "bg-emerald-500/10 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-400" 
                    : "bg-rose-500/10 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-400"
                }`}>
                  <div className="w-1.5 h-1.5 rounded-full bg-current shrink-0 mt-1.5" />
                  <div className="font-bold leading-relaxed">{syncStatusMsg.text}</div>
                </div>
              )}

              {/* List */}
              <div>
                <h4 className="font-bold text-[11px] text-slate-400 uppercase tracking-widest mb-3">
                  {language === "ar" ? "قائمة الانتظار المحلية" : "Offline Queued Transactions"}
                </h4>

                {pendingSyncs.length === 0 ? (
                  <div className="p-8 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl flex flex-col items-center justify-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-lg select-none">
                      ✓
                    </div>
                    <div>
                      <h5 className="font-bold text-xs text-slate-800 dark:text-slate-100">
                        {language === "ar" ? "جميع البيانات متطابقة ومزامنة!" : "All Data fully synced!"}
                      </h5>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {language === "ar" ? "ليست هناك أي فواتير معلقة بالانتظار محلياً." : "No offline checkouts remaining."}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {pendingSyncs.map((task) => {
                      let titleStr = "";
                      let valAmt = "";
                      if (task.actionType === "Sales") {
                        titleStr = task.data[2] || "فاتورة مبيعات";
                        valAmt = `${task.data[5]} ${settings.currency || "ILS"}`;
                      } else if (task.actionType === "Expenses") {
                        titleStr = task.data[3] || "أمر مصروف";
                        valAmt = `${task.data[4]} ${settings.currency || "ILS"}`;
                      } else if (task.actionType === "Purchases") {
                        titleStr = task.data[2] || "طلب مشتريات";
                        valAmt = `${task.data[3]} ${settings.currency || "ILS"}`;
                      }

                      return (
                        <div key={task.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 bg-slate-50/40 dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 transition-all">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`px-2 py-1 text-[9px] font-black rounded-lg shrink-0 ${
                              task.actionType === "Sales" 
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" 
                                : task.actionType === "Expenses"
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                : "bg-blue-500/10 text-blue-700 dark:text-blue-400"
                            }`}>
                              {task.actionType === "Sales" ? (language === "ar" ? "مبيعات" : "Sale") :
                               task.actionType === "Expenses" ? (language === "ar" ? "مصروف" : "Expense") :
                               (language === "ar" ? "مشتريات" : "Purchase")}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-xs text-slate-800 dark:text-slate-100 block truncate">{titleStr}</span>
                              <span className="text-[9px] text-slate-400 block mt-0.5">{new Date(task.dateAdded).toLocaleString()}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300">{valAmt}</span>
                            <button
                              onClick={() => {
                                deletePendingSync(task.id);
                                setSyncStatusMsg({ type: "success", text: language === "ar" ? "تم استبعاد المعلقة وإلغاء مزامنتها بنجاح" : "Queued transaction deleted" });
                              }}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded cursor-pointer transition-all"
                              title={language === "ar" ? "حذف نهائي" : "Remove"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>

            {/* Footer buttons */}
            <div className="px-6 py-4 border-t border-slate-200/50 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-[10px] text-slate-400">
                {language === "ar" ? "المزامنة تتطلب تسجيل الدخول المسبق بحساب جوجل في النظام" : "Requires active Google Sheets workspace connection"}
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <GlassButton
                  onClick={() => setIsSyncModalOpen(false)}
                  variant="secondary"
                  className="w-full sm:w-auto text-xs !py-1.5"
                >
                  {language === "ar" ? "إغلاق" : "Close"}
                </GlassButton>

                {pendingSyncs.length > 0 && (
                  <GlassButton
                    onClick={async () => {
                      setSyncStatusMsg({ type: "", text: "" });
                      const result = await syncPendingData();
                      if (result.success) {
                        setSyncStatusMsg({ 
                          type: "success", 
                          text: language === "ar" 
                            ? `✓ تم رفع ومزامنة جميع الحركات (${result.syncedCount}) لمستند جوجل شيتس بنجاح تام!`
                            : `✓ Successfully synced all ${result.syncedCount} movements online!`
                        });
                      } else {
                        setSyncStatusMsg({ 
                          type: "error", 
                          text: language === "ar" 
                            ? `⚠️ تظهر مشكلة بالمزامنة: ${result.error || "خطأ غير معروف في نقل البيانات."}`
                            : `⚠️ Sync failed: ${result.error || "Unknown synchronization error happened."}`
                        });
                      }
                    }}
                    variant="primary"
                    disabled={isSyncing}
                    className="w-full sm:w-auto text-xs font-bold !py-1.5 flex items-center justify-center gap-1.5 !bg-blue-600 hover:!bg-blue-700 !text-white border-none"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? "animate-spin" : ""}`} />
                    <span>{isSyncing ? (language === "ar" ? "جاري الرفع..." : "Syncing...") : (language === "ar" ? "مزامنة المعلقات يدوياً" : "Force Sync Queue")}</span>
                  </GlassButton>
                )}
              </div>
            </div>

          </motion.div>
        </div>
      )}

    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <PosProvider>
        <POSAppContent />
      </PosProvider>
    </LanguageProvider>
  );
}
