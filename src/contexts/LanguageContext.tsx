/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from "react";

export type Language = "ar" | "en";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  isRtl: boolean;
}

const translations: Record<Language, Record<string, string>> = {
  ar: {
    // Shared / general
    appName: "نظام المبيعات الذكي POS",
    welcome: "مرحباً بك",
    save: "حفظ",
    add: "إضافة",
    edit: "تعديل",
    delete: "حذف",
    cancel: "إلغاء",
    search: "بحث...",
    actions: "الإجراءات",
    all: "الكل",
    arabic: "العربية",
    english: "English",
    currency: "العملة",
    taxRate: "الضريبة (%)",
    notAvailable: "غير متوفر",
    success: "تم بنجاح",
    exportCsv: "تصدير CSV",
    importCsv: "استيراد CSV",
    lowStock: "مخزون منخفض!",
    alert: "تنبيه",
    confirmDelete: "هل أنت متأكد من الحذف؟",
    noData: "لا توجد بيانات متاحة",

    // Sidebar
    navDashboard: "لوحة التحكم",
    navPOS: "نقطة البيع (POS)",
    navProducts: "إدارة المنتجات",
    navCustomers: "العملاء",
    navSuppliers: "الموردين",
    navExpenses: "المصروفات",
    navReports: "التقارير",
    navSettings: "الإعدادات",
    navUsers: "المستخدمين والصلاحيات",
    navLogout: "تسجيل الخروج",

    // Login Screen
    loginTitle: "الدخول للنظام",
    loginSubtitle: "يرجى إدخال اسم المستخدم وكلمة المرور",
    username: "اسم المستخدم",
    password: "كلمة المرور",
    loginBtn: "دخول",
    loginError: "خطأ في اسم المستخدم أو كلمة المرور",
    demoCredentials: "حساب افتراضي: admin / password",

    // Dashboard
    statsSalesToday: "مبيعات اليوم",
    statsSalesMonth: "مبيعات الشهر",
    statsTotalSales: "إجمالي المبيعات",
    statsTotalExpenses: "إجمالي المصروفات",
    statsProfitToday: "أرباح اليوم المتوقعة",
    lowStockAlertTitle: "تنبيهات انخفاض الكميات",
    lowStockAlertDesc: "المنتجات التالية قاربت على النفاد، يرجى إعادة الطلب من الموردين:",
    salesTrendsTitle: "منحنى المبيعات اليومية والشهرية",
    topProductsTitle: "المنتجات الأكثر مبيعاً",
    recentSalesTitle: "آخر الفواتير الصادرة",

    // POS Screen
    posSearchPlaceholder: "ابحث بالاسم أو امسح الباركود...",
    posBarcodeMode: "وضع الباركود",
    posCartEmpty: "سلة المبيعات فارغة",
    posSubtotal: "المجموع الفرعي",
    posDiscount: "خصم إضافي",
    posTax: "الضريبة",
    posTotal: "الإجمالي",
    posPay: "دفع وإنشاء فاتورة",
    posClearCart: "تفريغ السلة",
    posItemAdded: "تمت إضافة المنتج",
    posSelectCustomer: "اختر العميل (افتراضي عابر)",
    posWalkInCustomer: "عميل عابر",
    posQuickBillPrint: "طباعة سريعة",
    posCheckoutTitle: "تنفيذ عملية الدفع والبيع",
    posPaymentMethod: "طريقة الدفع",
    posPayCash: "نقداً (كاش)",
    posPayCard: "شبكة (بطاقة مادية)",
    posPaySplit: "دفع متعدد (كاش + شبكة)",
    posAmountReceived: "المبلغ المستلم",
    posAmountCash: "المستلم نقداً",
    posAmountCard: "المستلم شبكة",
    posChangeDue: "المتبقي للمشتري (الفكة)",
    posReceiptPreview: "معاينة الفاتورة قبل الطباعة",
    posPrintReceipt: "إصدار وطباعة الفاتورة",
    posSavePdf: "حفظ كـ PDF",
    posStatusCompleted: "تم إكمال عملية البيع والطباعة بنجاح!",

    // Product Screen
    prodAddTitle: "إضافة منتج جديد",
    prodEditTitle: "تعديل بيانات المنتج",
    prodBarcode: "رقم الصنف",
    prodExternalBarcode: "الباركود (اختياري)",
    prodNameAr: "الاسم بالعربية",
    prodNameEn: "الاسم بالإنجليزية",
    prodCategory: "القسم / التصنيف",
    categoryManager: "إدارة الأقسام",
    categoryName: "اسم القسم",
    addCategoryTitle: "إضافة قسم جديد لوحده",
    addCategoryPromptPlaceholder: "مثال: ألعاب، الكترونيات، خدمات",
    addCategoryBtn: "إضافة قسم",
    productCount: "عدد المنتجات",
    renameCategoryTitle: "تعديل اسم القسم",
    deleteCategoryTitle: "حذف القسم",
    renameCategoryPrompt: "أدخل الاسم الجديد للقسم:",
    deleteCategoryPrompt: "كيف ترغب في معالجة المنتجات التابعة للقسم؟",
    deleteCategoryOptionMove: "نقل المنتجات إلى قسم 'أخرى' ثم حذف القسم",
    deleteCategoryOptionDelete: "حذف القسم وجميع المنتجات المرتبطة به نهائياً",
    actionConfirm: "تأكيد",
    prodPrice: "سعر البيع",
    prodCost: "تكلفة المنتج",
    prodStock: "الكمية المتاحة (المخزن)",
    prodMinStock: "حد التنبيه للمخزون",
    prodUploadLogo: "تحميل صورة منتج",
    prodUnderLimit: "تحت الحد المسموح!",
    prodImportExportTitle: "تصدير واستيراد المنتجات عبر Excel / CSV",
    prodCsvPatternNotice: "ملاحظة: تأكد من تطابق الأعمدة عند استيراد ملف CSV (الباركود، الاسم، السعر، التكلفة، المخزن).",

    // Customers & Suppliers
    custAddTitle: "إضافة عميل جديد",
    custEditTitle: "تعديل العميل",
    custName: "اسم العميل",
    custPhone: "رقم الجوال",
    custEmail: "البريد الإلكتروني",
    custAddress: "العنوان لخدمة التوصيل",
    suppAddTitle: "إضافة مورد جديد",
    suppEditTitle: "تعديل المورد",
    suppName: "اسم المورد المسؤول",
    suppCompany: "الشركة / المؤسسة الموردة",

    // Expenses
    expAddTitle: "إضافة مصروفات جديدة",
    expEditTitle: "تعديل مصروف",
    expTitle: "عنوان المصروف",
    expAmount: "المبلغ المصروف",
    expCategory: "بند / فئة المصروف",
    expNotes: "تفاصيل أو ملاحظات المصروف",
    expCategoryRent: "إيجار المحل",
    expCategoryUtilities: "كهرباء ومياه وانترنت",
    expCategorySalaries: "رواتب موظفين",
    expCategoryMarketing: "تسويق وإعلانات",
    expCategoryMisc: "مصاريف نثرية أخرى",

    // Reports
    repTitle: "لوحة التقارير والتحليلات الضريبية",
    repDayLimit: "عرض تقارير الفترة من تاريخ إلى تاريخ",
    repDateFrom: "من تاريخ",
    repDateTo: "إلى تاريخ",
    repCashierFilter: "تصفية حسب الكاشير",
    repTotalSalesSum: "مجموع الفواتير للفترة",
    repTotalProfitsSum: "صافي الأرباح المتوقع",
    repTotalTaxSum: "مجموع الضريبة المستحقة",
    repSalesCount: "عدد الفواتير الصادرة",
    repExportExcel: "حفظ وتصدير كشف المبيعات (CSV)",
    repPrintReport: "طباعة كشف المبيعات الحالي",

    // Settings
    setStoreDetails: "تفاصيل وهوية المتجر والصيدلية والمقهى",
    setStoreName: "اسم المتجر / النشاط التجاري",
    setStorePhone: "رقم هاتف المحل للتواصل",
    setStoreAddress: "عنوان المحل المطبوع على الفاتورة",
    setStoreLogoLabel: "تحميل شعار المحل للفواتير",
    setTaxDefaultRate: "نسبة الضريبة الافتراضية للنظام (%)",
    setPaperPrintMode: "قياس الفاتورة الافتراضي للطباعة",
    setPaperThermal: "إيصال حراري (Thermal 80mm)",
    setPaperA4: "فاتورة ضريبية رسمية (A4 Page)",
    setSaveAll: "حفظ كل الإعدادات وتطبيقها",

    // Users and Roles
    userTitle: "إدارة مستخدمي النظام والصلاحيات",
    userAdd: "إضافة مستخدم كاشير جديد",
    userEdit: "تعديل المستخدم",
    userRole: "الصلاحية / الدور",
    userRoleAdmin: "مشرف عام (Admin - كامل الصلاحيات)",
    userRoleCashier: "بائع كاشير (Cashier - POS ومبيعات فقط)",
    userRestrictionNotice: "تنبيه: مستخدم الكاشير لا يمكنه حذف منتجات، أو تعديل إعدادات المتجر الهامة، أو مشاهدة التقارير المالية والضريبية الحساسة.",
  },
  en: {
    // Shared / general
    appName: "Smart POS System",
    welcome: "Welcome",
    save: "Save",
    add: "Add New",
    edit: "Edit",
    delete: "Delete",
    cancel: "Cancel",
    search: "Search...",
    actions: "Actions",
    all: "All",
    arabic: "العربية",
    english: "English",
    currency: "Currency",
    taxRate: "Tax Rate (%)",
    notAvailable: "N/A",
    success: "Success",
    exportCsv: "Export CSV",
    importCsv: "Import CSV",
    lowStock: "Low Stock!",
    alert: "Alert",
    confirmDelete: "Are you sure you want to delete?",
    noData: "No data available",

    // Sidebar
    navDashboard: "Dashboard",
    navPOS: "Point of Sale (POS)",
    navProducts: "Products",
    navCustomers: "Customers",
    navSuppliers: "Suppliers",
    navExpenses: "Expenses",
    navReports: "Reports",
    navSettings: "Settings",
    navUsers: "Users & Roles",
    navLogout: "Logout",

    // Login Screen
    loginTitle: "System Login",
    loginSubtitle: "Please enter your username and password",
    username: "Username",
    password: "Password",
    loginBtn: "Login",
    loginError: "Incorrect username or password",
    demoCredentials: "Demo account: admin / password",

    // Dashboard
    statsSalesToday: "Today's Sales",
    statsSalesMonth: "Monthly Sales",
    statsTotalSales: "Total Sales",
    statsTotalExpenses: "Total Expenses",
    statsProfitToday: "Today's Expected Margin",
    lowStockAlertTitle: "Low Stock Notifications",
    lowStockAlertDesc: "The following items are running low. Please reorder from suppliers:",
    salesTrendsTitle: "Daily & Monthly Sales Trends",
    topProductsTitle: "Best Selling Products",
    recentSalesTitle: "Recent Invoices",

    // POS Screen
    posSearchPlaceholder: "Search by name or tap barcode...",
    posBarcodeMode: "Barcode Mode",
    posCartEmpty: "The sales cart is empty",
    posSubtotal: "Subtotal",
    posDiscount: "Discount Amount",
    posTax: "Tax Amount",
    posTotal: "Grand Total",
    posPay: "Pay & Print Invoice",
    posClearCart: "Clear Cart",
    posItemAdded: "Item added to cart",
    posSelectCustomer: "Select Customer (default: Walk-In)",
    posWalkInCustomer: "Walk-In Customer",
    posQuickBillPrint: "Quick Receipt",
    posCheckoutTitle: "Process Payment & Generate Invoice",
    posPaymentMethod: "Payment Method",
    posPayCash: "Cash",
    posPayCard: "Card Network",
    posPaySplit: "Split Payment (Cash + Card)",
    posAmountReceived: "Amount Received",
    posAmountCash: "Portion Paid Cash",
    posAmountCard: "Portion Paid Card",
    posChangeDue: "Change Due",
    posReceiptPreview: "Invoice Preview",
    posPrintReceipt: "Issue & Print receipt",
    posSavePdf: "Export SVG/PDF",
    posStatusCompleted: "Checkout and printing completed successfully!",

    // Product Screen
    prodAddTitle: "Add New Product",
    prodEditTitle: "Edit Product Details",
    prodBarcode: "Item Number",
    prodExternalBarcode: "Barcode (Optional)",
    prodNameAr: "Arabic Name",
    prodNameEn: "English Name",
    prodCategory: "Category",
    categoryManager: "Manage Categories",
    categoryName: "Category Name",
    addCategoryTitle: "Add Category Separately",
    addCategoryPromptPlaceholder: "e.g. Toys, Electronics",
    addCategoryBtn: "Add",
    productCount: "Products Count",
    renameCategoryTitle: "Rename Category",
    deleteCategoryTitle: "Delete Category",
    renameCategoryPrompt: "Enter new name for the category:",
    deleteCategoryPrompt: "How would you like to handle products in this category?",
    deleteCategoryOptionMove: "Move products to 'Other' category and delete category",
    deleteCategoryOptionDelete: "Delete category and all associated products permanently",
    actionConfirm: "Confirm",
    prodPrice: "Selling Price",
    prodCost: "Cost Price",
    prodStock: "In-Stock Quantity",
    prodMinStock: "Min Stock Level",
    prodUploadLogo: "Upload Product Image",
    prodUnderLimit: "Under limits!",
    prodImportExportTitle: "Import/Export Products (Excel/CSV format)",
    prodCsvPatternNotice: "Tip: Make sure columns match CSV heads (Barcode, Name, Price, Cost, Stock) before uploading.",

    // Customers & Suppliers
    custAddTitle: "Add New Customer",
    custEditTitle: "Edit Customer Info",
    custName: "Customer Name",
    custPhone: "Phone Number",
    custEmail: "Email Address",
    custAddress: "Location/Shipping Address",
    suppAddTitle: "Add New Supplier",
    suppEditTitle: "Edit Supplier Details",
    suppName: "Account Representative",
    suppCompany: "Supplier Company Name",

    // Expenses
    expAddTitle: "Record New Daily Expense",
    expEditTitle: "Modify Expense Ledger",
    expTitle: "Expense Item Title",
    expAmount: "Amount Paid",
    expCategory: "Expense Category",
    expNotes: "Description / Additional Details",
    expCategoryRent: "Rent & Real Estate",
    expCategoryUtilities: "Electricity, Water, internet",
    expCategorySalaries: "Employee Wages",
    expCategoryMarketing: "Marketing, ADS",
    expCategoryMisc: "Other Miscellaneous Expenses",

    // Reports
    repTitle: "Financial Analytics & Tax Reporting Board",
    repDayLimit: "Filter report entries within specific custom period",
    repDateFrom: "Start Date",
    repDateTo: "End Date",
    repCashierFilter: "Cashier Filter",
    repTotalSalesSum: "Sales Value (SAR)",
    repTotalProfitsSum: "Estimated Profit (SAR)",
    repTotalTaxSum: "Tax Liabilities",
    repSalesCount: "Invoices Generated",
    repExportExcel: "Save Ledger Report (CSV)",
    repPrintReport: "Print Sales Ledger Listing",

    // Settings
    setStoreDetails: "Business Details, Identity & Receipt Setup",
    setStoreName: "Business Registered Name",
    setStorePhone: "Business Registered Phone",
    setStoreAddress: "Business Address (Printed on invoices)",
    setStoreLogoLabel: "Business Logo (Receipt header image)",
    setTaxDefaultRate: "Default POS Tax Rate Percentage (%)",
    setPaperPrintMode: "Default Printing Paper Format",
    setPaperThermal: "Thermal Receipt (80mm width)",
    setPaperA4: "Tax Invoice Standard (A4 format)",
    setSaveAll: "Save All Business Configurations",

    // Users and Roles
    userTitle: "User Management & Action Permissions",
    userAdd: "Add New Cashier",
    userEdit: "Modify User Credentials",
    userRole: "System Security Level",
    userRoleAdmin: "Full Administrator (Full Actions Allowed)",
    userRoleCashier: "Cashier Assistant (Access POS Only)",
    userRestrictionNotice: "Notice: Cashier assistants can only access the POS interface. Deletions, business configurations, and sensitive financial logs are restricted.",
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("pos_lang");
    return (saved as Language) || "ar";
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("pos_lang", lang);
  };

  const isRtl = language === "ar";

  useEffect(() => {
    // Update HTML layout direction instantly to provide full responsive RTL alignment
    document.documentElement.dir = isRtl ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language, isRtl]);

  const t = (key: string): string => {
    const translationSet = translations[language] || translations["ar"];
    return translationSet[key] || translations["en"][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isRtl }}>
      <div className={isRtl ? "rtl-font" : "ltr-font"}>
        {children}
      </div>
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
};
