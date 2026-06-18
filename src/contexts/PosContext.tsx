/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from "react";
import { 
  User, UserRole, Product, Customer, Supplier, SupplierPayment,
  Expense, ExpenseCategory, CartItem, Sale, AppSettings, PaymentMethod,
  PurchaseOrder, SuspendedInvoice, ShippingOrder, ShippingOrderStatus,
  ShippingPaymentStatus, ReconciliationStatus, ShippingOrderItem, ShippingCompany,
  DamagedItem, PendingSyncItem, Employee, EmployeePayment, Check, InboundCheckStatus,
  DeletedTransaction
} from "../types";
import { appendRowToSheet, getAccessToken } from "../lib/googleWorkspace";
import { db } from "../lib/firebase";
import { onSnapshot, collection, doc, setDoc, deleteDoc, writeBatch } from "firebase/firestore";


interface PosContextType {
  currentUser: User | null;
  users: User[];
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  expenses: Expense[];
  sales: Sale[];
  purchaseOrders: PurchaseOrder[];
  settings: AppSettings;
  cart: CartItem[];
  cartTotals: {
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    total: number;
  };
  cartDiscount: number; // system overall discount percentage
  setCartDiscount: (disc: number) => void;
  login: (username: string, pass: string) => boolean;
  logout: () => void;
  
  // Product handlers
  addProduct: (p: Omit<Product, "id">) => void;
  updateProduct: (p: Product) => void;
  deleteProduct: (id: string) => void;
  importProductsCsv: (csvContent: string) => void;
  renameCategory: (oldName: string, newName: string) => void;
  deleteCategory: (categoryName: string, deleteAssociatedProducts: boolean) => void;
  customCategories: string[];
  categoryPrefixes: Record<string, string>;
  updateCategoryPrefix: (categoryName: string, prefix: string) => void;
  addCategory: (categoryName: string) => void;
  
  // Customer handlers
  addCustomer: (c: Omit<Customer, "id">) => void;
  updateCustomer: (c: Customer) => void;
  deleteCustomer: (id: string) => void;
  
  // Supplier handlers
  addSupplier: (s: Omit<Supplier, "id">) => void;
  updateSupplier: (s: Supplier) => void;
  deleteSupplier: (id: string) => void;
  deleteSupplierPayment: (supplierId: string, paymentId: string) => void;
  addPurchaseOrder: (order: PurchaseOrder) => void;
  
  // Expense handlers
  addExpense: (e: Omit<Expense, "id">) => void;
  updateExpense: (e: Expense) => void;
  deleteExpense: (id: string) => void;
  
  expenseCategories: ExpenseCategory[];
  addExpenseCategory: (cat: Omit<ExpenseCategory, "id">) => void;
  updateExpenseCategory: (cat: ExpenseCategory) => void;
  deleteExpenseCategory: (id: string) => void;
  
  // Cart actions
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, quantity: number) => void;
  updateCartPrice: (productId: string, price: number) => void;
  updateCartDiscount: (productId: string, discount: number) => void;
  clearCart: () => void;
  checkout: (
    paymentMethod: PaymentMethod, 
    cashAmountPaid: number, 
    cardAmountPaid: number, 
    customerId?: string,
    customTotal?: number,
    generalDiscount?: number,
    notes?: string,
    pointsToRedeem?: number
  ) => Sale;
  deleteSale: (saleId: string) => void;
  updateSale: (updatedSale: Sale) => void;
  returnSale: (saleId: string) => void;
  
  // Suspended Invoices
  suspendedInvoices: SuspendedInvoice[];
  suspendInvoice: (notes?: string) => void;
  restoreSuspendedInvoice: (id: string) => void;
  deleteSuspendedInvoice: (id: string) => void;

  // Shipping & Reconciliation
  shippingOrders: ShippingOrder[];
  addShippingOrder: (order: ShippingOrder) => void;
  updateShippingOrder: (order: ShippingOrder) => void;
  deleteShippingOrder: (trackingNumber: string) => void;
  importShippingListFromCsv: (csvContent: string) => { matched: number; discrepancies: number; errors: string[] };

  // Shipping Companies
  shippingCompanies: ShippingCompany[];
  addShippingCompany: (sc: Omit<ShippingCompany, "id">) => void;
  updateShippingCompany: (sc: ShippingCompany) => void;
  deleteShippingCompany: (id: string) => void;

  // Core config
  updateSettings: (s: AppSettings) => void;
  cashBalance: number;
  bankBalance: number;
  updateBalances: (cash: number, bank: number) => void;
  
  // User credentials
  addUser: (u: Omit<User, "id"> & { password?: string }) => void;
  updateUser: (u: User) => void;
  deleteUser: (id: string) => void;

  // Damaged Goods System (توالف الأصناف)
  damagedItems: DamagedItem[];
  addDamagedItem: (item: Omit<DamagedItem, "id" | "date">) => void;
  deleteDamagedItem: (id: string) => void;

  // Check Management System
  checks: Check[];
  addCheck: (c: Omit<Check, "id" | "statusHistory">) => void;
  updateCheck: (c: Check) => void;
  deleteCheck: (id: string) => void;
  markCheckCleared: (id: string, targetAccount: "CASH" | "BANK" | "VAULT") => void;
  rejectCheck: (id: string, rejectionNotes: string) => void;
  transferCheck: (id: string, destinationInfo: string) => void;

  // Employees & Salaries Management
  employees: Employee[];
  addEmployee: (e: Omit<Employee, "id">) => void;
  updateEmployee: (e: Employee) => void;
  deleteEmployee: (id: string) => void;

  employeePayments: EmployeePayment[];
  addEmployeePayment: (p: Omit<EmployeePayment, "id" | "date">) => void;
  deleteEmployeePayment: (id: string) => void;

  // Undo/Recycle Bin System
  deletedTransactions: DeletedTransaction[];
  restoreTransaction: (id: string) => { success: boolean; messageAr: string; messageEn: string };
  clearDeletedTransactions: () => void;
  permanentlyDeleteTransaction: (id: string) => void;

  // Complete system reset
  resetSystemForTesting: () => void;

  // Offline Sync System
  isOnline: boolean;
  pendingSyncs: PendingSyncItem[];
  isSyncing: boolean;
  syncPendingData: () => Promise<{ success: boolean; syncedCount: number; error?: string }>;
  deletePendingSync: (id: string) => void;
}

const PosContext = createContext<PosContextType | undefined>(undefined);

// Initial settings templates
const defaultSettings: AppSettings = {
  storeName: "مشتل البستان الأخضر لنباتات الزينة",
  storePhone: "+966 50 123 4567",
  storeAddress: "طريق الثمامة، حي النرجس، الرياض، المملكة العربية السعودية",
  taxRate: 15,
  currency: "ILS",
  printMode: "thermal",
  googleSheetId: "",
  theme: "classic",
  posViewStyle: "classic",
  enableMultiCurrency: true,
  enableCloudSync: false,
  cloudSyncCode: "",
  foreignCurrency: "USD",
  exchangeRate: 3.65,
  foreignCurrenciesList: [
    { code: "JOD", symbol: "JD", nameAr: "دينار أردني", rate: 5.15, enabled: true },
    { code: "USD", symbol: "$", nameAr: "دولار أمريكي", rate: 3.65, enabled: true },
    { code: "EUR", symbol: "€", nameAr: "يورو أوروبي", rate: 3.90, enabled: true }
  ]
};

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("pos_current_user");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse current user:", e);
      }
    }
    return null;
  });

  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem("pos_settings");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...defaultSettings, ...parsed };
      } catch (err) {
        console.error("Failed to parse settings:", err);
      }
    }
    return defaultSettings;
  });

  const [cashBalance, setCashBalance] = useState<number>(0);
  const [bankBalance, setBankBalance] = useState<number>(0);
  
  const updateBalances = (cash: number, bank: number) => {
    setCashBalance(cash);
    setBankBalance(bank);
    localStorage.setItem("pos_cash_balance", String(cash));
    localStorage.setItem("pos_bank_balance", String(bank));
  };
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDiscount, setCartDiscount] = useState<number>(0);
  const [damagedItems, setDamagedItems] = useState<DamagedItem[]>([]);
  const [deletedTransactions, setDeletedTransactions] = useState<DeletedTransaction[]>(() => {
    const saved = localStorage.getItem("pos_deleted_transactions");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse deleted transactions:", e);
      }
    }
    return [];
  });
  const [checks, setChecks] = useState<Check[]>(() => {
    const saved = localStorage.getItem("pos_checks");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse checks:", e);
      }
    }
    // Seed and persist initial checks
    const initialChecks: Check[] = [
      {
        id: "chk-1",
        type: "INCOMING",
        partnerId: "c-2",
        amount: 1500,
        bankName: "الراجحي (Al Rajhi)",
        checkNumber: "504938",
        dueDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: "PENDING",
        statusHistory: [
          { date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), status: "PENDING", notes: "تم استلام الشيك من العميل" }
        ],
        notes: "دفعة مبيعات منتجات حدائق"
      },
      {
        id: "chk-2",
        type: "INCOMING",
        partnerId: "c-3",
        amount: 3200,
        bankName: "الأهلي (SNB)",
        checkNumber: "884729",
        dueDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: "CLEARED",
        targetAccount: "BANK",
        statusHistory: [
          { date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), status: "PENDING", notes: "استلام دفعة" },
          { date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), status: "CLEARED", notes: "تم تحصيله وإيداعه بالحساب البنكي" }
        ],
        notes: "مبيعات خدمات لاندسكيب"
      },
      {
        id: "chk-3",
        type: "OUTGOING",
        partnerId: "s-1",
        amount: 5000,
        bankName: "البلاد (Al Bilad)",
        checkNumber: "100293",
        dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: "ISSUED",
        statusHistory: [
          { date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), status: "ISSUED", notes: "تم تسليم الشيك للمورد" }
        ],
        notes: "دفعة توريد شتلات عطرية ومراكن"
      }
    ];
    localStorage.setItem("pos_checks", JSON.stringify(initialChecks));
    return initialChecks;
  });
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeePayments, setEmployeePayments] = useState<EmployeePayment[]>([]);

  // Offline Sync State and Listeners
  const [pendingSyncs, setPendingSyncs] = useState<PendingSyncItem[]>(() => {
    const saved = localStorage.getItem("pos_pending_syncs");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse pending syncs:", e);
      }
    }
    return [];
  });
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== "undefined" ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
    };
  }, []);

  // Suspended invoices state
  const [suspendedInvoices, setSuspendedInvoices] = useState<SuspendedInvoice[]>(() => {
    const saved = localStorage.getItem("pos_suspended_invoices");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse suspended invoices:", e);
      }
    }
    return [];
  });

  // Shipping companies state
  const [shippingCompanies, setShippingCompanies] = useState<ShippingCompany[]>(() => {
    const saved = localStorage.getItem("pos_shipping_companies");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse shipping companies:", e);
      }
    }
    return [
      { id: "sc-1", name: "شركة سمسا إكسبريس (SMSA)", phone: "920009999", address: "الرياض، طريق الملك فهد", defaultCost: 28.00 },
      { id: "sc-2", name: "ارامكس (Aramex)", phone: "920027447", address: "الرياض، شارع الضباب", defaultCost: 32.00 },
      { id: "sc-3", name: "شركة زاجل السريعة", phone: "920000177", address: "الرياض، السلي", defaultCost: 18.00 },
      { id: "sc-4", name: "مندوب توصيل محلي (أبو فهد)", phone: "0501112223", address: "الرياض، شمال الرياض", defaultCost: 15.00 }
    ];
  });

  const addShippingCompany = (company: Omit<ShippingCompany, "id">) => {
    const newCompany = { ...company, id: "sc-" + Date.now() };
    const updated = [...shippingCompanies, newCompany];
    setShippingCompanies(updated);
    localStorage.setItem("pos_shipping_companies", JSON.stringify(updated));
  };

  const updateShippingCompany = (company: ShippingCompany) => {
    const updated = shippingCompanies.map(sc => sc.id === company.id ? company : sc);
    setShippingCompanies(updated);
    localStorage.setItem("pos_shipping_companies", JSON.stringify(updated));
  };

  const deleteShippingCompany = (id: string) => {
    const updated = shippingCompanies.filter(sc => sc.id !== id);
    setShippingCompanies(updated);
    localStorage.setItem("pos_shipping_companies", JSON.stringify(updated));
  };

  // Shipping orders state
  const [shippingOrders, setShippingOrders] = useState<ShippingOrder[]>(() => {
    const saved = localStorage.getItem("pos_shipping_orders");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse shipping orders:", e);
      }
    }
    // Seed with botanical-accurate shipping orders for demo/testing since it is a offline test app
    return [
      {
        trackingNumber: "TRK-987654-01",
        customerName: "أحمد بن فهد",
        customerPhone: "0551234567",
        customerAddress: "شارع التخصصي، الرياض",
        parcelValue: 350.00,
        shippingCost: 35.00,
        expectedNet: 315.00,
        status: ShippingOrderStatus.UNDER_DELIVERY,
        paymentStatus: ShippingPaymentStatus.NOT_COLLECTED,
        reconciliationStatus: ReconciliationStatus.PENDING,
        items: [
          { productId: "p-services-trim", nameAr: "خدمة تقليم الأشجار والحدائق", nameEn: "Tree Pruning & Gardening Service", quantity: 1, price: 120.00 }
        ],
        date: "2026-06-05T12:00:00Z",
        shippingCompanyId: "sc-2",
        shippingCompanyName: "ارامكس (Aramex)"
      },
      {
        trackingNumber: "TRK-246810-02",
        customerName: "سليمان العتيبي",
        customerPhone: "0569876543",
        customerAddress: "الدمام، حي الزهور",
        parcelValue: 180.00,
        shippingCost: 28.00,
        expectedNet: 152.00,
        status: ShippingOrderStatus.DELIVERED,
        paymentStatus: ShippingPaymentStatus.NOT_COLLECTED,
        reconciliationStatus: ReconciliationStatus.PENDING,
        items: [
          { productId: "p-1", nameAr: "نبتة جلد النمر", nameEn: "Snake Plant", quantity: 2, price: 90.00 }
        ],
        date: "2026-06-08T09:30:00Z",
        shippingCompanyId: "sc-1",
        shippingCompanyName: "شركة سمسا إكسبريس (SMSA)"
      },
      {
        trackingNumber: "TRK-135790-03",
        customerName: "منى القحطاني",
        customerPhone: "0501112222",
        customerAddress: "جدة، حي السلامة",
        parcelValue: 430.00,
        shippingCost: 40.00,
        expectedNet: 390.00,
        status: ShippingOrderStatus.UNDER_DELIVERY,
        paymentStatus: ShippingPaymentStatus.NOT_COLLECTED,
        reconciliationStatus: ReconciliationStatus.PENDING,
        items: [
          { productId: "p-3", nameAr: "تربة زراعية عضوية 50 لتر", nameEn: "Organic Soil 50L", quantity: 2, price: 215.00 }
        ],
        date: "2026-06-09T15:45:00Z",
        shippingCompanyId: "sc-3",
        shippingCompanyName: "شركة زاجل السريعة"
      }
    ];
  });
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem("pos_custom_categories");
    return saved ? JSON.parse(saved) : ["نباتات داخلية", "نباتات خارجية", "تربة وأسمدة", "مراكن وأحواض", "أدوات زراعية"];
  });

  const [categoryPrefixes, setCategoryPrefixes] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem("pos_category_prefixes");
    let parsed: Record<string, string> = {};
    if (saved) {
      try { parsed = JSON.parse(saved); } catch (_) {}
    }
    const defaults: Record<string, string> = {
      "نباتات داخلية": "1",
      "Indoor Plants": "1",
      "نباتات خارجية": "2",
      "Outdoor Plants": "2",
      "تربة وأسمدة": "3",
      "Soil & Fertilizers": "3",
      "مراكن وأحواض": "4",
      "Pots & Jars": "4",
      "أدوات زراعية": "5",
      "Agricultural Tools": "5",
      "بذور": "6",
      "Seeds": "6",
      "خدمات": "7",
      "Services": "7"
    };

    const merged = { ...defaults, ...parsed };
    let changed = false;

    // Auto-populate any custom customCategories with non-colliding prefixes on start
    customCategories.forEach(cat => {
      if (!merged[cat]) {
        const used = new Set(Object.values(merged));
        let candidate = 1;
        while (used.has(String(candidate))) {
          candidate++;
        }
        merged[cat] = String(candidate);
        changed = true;
      }
    });

    if (changed) {
      localStorage.setItem("pos_category_prefixes", JSON.stringify(merged));
    }

    return merged;
  });

  const updateCategoryPrefix = (categoryName: string, prefix: string) => {
    const updated = { ...categoryPrefixes, [categoryName]: prefix };
    setCategoryPrefixes(updated);
    localStorage.setItem("pos_category_prefixes", JSON.stringify(updated));
  };

  const updateCustomCategories = (updated: string[]) => {
    setCustomCategories(updated);
    localStorage.setItem("pos_custom_categories", JSON.stringify(updated));
  };

  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>(() => {
    const saved = localStorage.getItem("pos_expense_categories");
    if (saved) return JSON.parse(saved);
    return [
      { id: "expCategoryRent", nameAr: "إيجار أرض المشتل والمنشآت", nameEn: "Rent & Real Estate" },
      { id: "expCategoryUtilities", nameAr: "كهرباء ومياه وانترنت", nameEn: "Electricity, Water, internet" },
      { id: "expCategorySalaries", nameAr: "رواتب موظفين", nameEn: "Employee Wages" },
      { id: "expCategoryMarketing", nameAr: "تسويق وإعلانات", nameEn: "Marketing, ADS" },
      { id: "expCategoryMisc", nameAr: "مصاريف نثرية أخرى", nameEn: "Other Miscellaneous Expenses" }
    ];
  });

  const addExpenseCategory = (cat: Omit<ExpenseCategory, "id">) => {
    const newCat: ExpenseCategory = { ...cat, id: "exp-" + Date.now() };
    const updated = [...expenseCategories, newCat];
    setExpenseCategories(updated);
    localStorage.setItem("pos_expense_categories", JSON.stringify(updated));
  };

  const updateExpenseCategory = (cat: ExpenseCategory) => {
    const updated = expenseCategories.map(c => c.id === cat.id ? cat : c);
    setExpenseCategories(updated);
    localStorage.setItem("pos_expense_categories", JSON.stringify(updated));
  };

  const deleteExpenseCategory = (id: string) => {
    const updated = expenseCategories.filter(c => c.id !== id);
    setExpenseCategories(updated);
    localStorage.setItem("pos_expense_categories", JSON.stringify(updated));
  };

  // Initialize and seed SQLite database emulator
  useEffect(() => {
    // Legacy check: if user has old pharmacy / cafe settings in their browser, clear and reload to seed new botanical state
    const legacyCheck = localStorage.getItem("pos_settings");
    if (legacyCheck && legacyCheck.includes("صيدلية ومقهى")) {
      localStorage.removeItem("pos_settings");
      localStorage.removeItem("pos_products");
      localStorage.removeItem("pos_custom_categories");
      localStorage.removeItem("pos_suppliers");
      localStorage.removeItem("pos_sales");
      localStorage.removeItem("pos_expenses");
      localStorage.removeItem("pos_expense_categories");
      window.location.reload();
      return;
    }

    // 1. App settings
    const savedSettings = localStorage.getItem("pos_settings");
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings({ ...defaultSettings, ...parsed });
      } catch (err) {
        console.error("Failed to parse settings:", err);
        setSettings(defaultSettings);
      }
    } else {
      localStorage.setItem("pos_settings", JSON.stringify(defaultSettings));
    }

    // 2. Users
    const savedUsers = localStorage.getItem("pos_users");
    if (savedUsers) {
      try {
        setUsers(JSON.parse(savedUsers));
      } catch (err) {
        console.error("Failed to parse users:", err);
      }
    } else {
      const initialUsers: User[] = [
        { id: "u-1", username: "admin", password: "password", role: UserRole.ADMIN, fullName: "عبدالرحمن الحربي (المدير)" },
        { id: "u-2", username: "cashier", password: "password", role: UserRole.CASHIER, fullName: "خالد سعيد (الكاشير)" }
      ];
      setUsers(initialUsers);
      localStorage.setItem("pos_users", JSON.stringify(initialUsers));
    }

    // 3. Products
    const savedProducts = localStorage.getItem("pos_products");
    if (savedProducts) {
      try {
        const parsed = JSON.parse(savedProducts) as Product[];
        if (!parsed.some(p => p.id === "p-services-trim")) {
          const upgraded = [
            ...parsed.map(p => ({ ...p, unitType: p.unitType || "piece" })),
            { id: "p-services-trim", barcode: "SRV-TRIM-01", nameAr: "خدمة تقليم الأشجار والحدائق", nameEn: "Tree Pruning & Gardening Service", category: "خدمات", price: 120.00, cost: 0.00, stock: 9999, minStockAlert: 0, unitType: "piece", isService: true },
            { id: "p-services-consult", barcode: "SRV-CNSL-01", nameAr: "خدمة استشارية زراعية", nameEn: "Agricultural Advisory Service", category: "خدمات", price: 250.00, cost: 0.00, stock: 9999, minStockAlert: 0, unitType: "piece", isService: true }
          ];
          // Ensure "p-8-bulk" is present too if it wasn't there
          if (!upgraded.some(p => p.id === "p-8-bulk")) {
            upgraded.push(
              { id: "p-8-bulk", barcode: "628880123456", nameAr: "سماد سمبو كيس كبير 25 كيلو", nameEn: "Sympo Fertilizer 25kg Bulk Bag", category: "تربة وأسمدة", price: 150.00, cost: 75.00, stock: 10, minStockAlert: 2, unitType: "kg", isPortion: false },
              { id: "p-8-portion", barcode: "628880123411", nameAr: "سماد سمبو فرط 1 كيلو مجزأ", nameEn: "Sympo Fertilizer Retail 1kg Portion", category: "تربة وأسمدة", price: 8.00, cost: 3.00, stock: 50, minStockAlert: 5, unitType: "kg", isPortion: true, parentBulkId: "p-8-bulk", portionDeductionQty: 1 }
            );
          }
          setProducts(upgraded);
          localStorage.setItem("pos_products", JSON.stringify(upgraded));
        } else {
          setProducts(parsed);
        }
      } catch (err) {
        console.error("Failed to parse products:", err);
      }
    } else {
      const initialProducts: Product[] = [
        { id: "p-1", barcode: "628110123456", nameAr: "نبتة البوتس الذهبي في حوض خزفي", nameEn: "Golden Pothos in Ceramic Pot", category: "نباتات داخلية", price: 35.00, cost: 18.50, stock: 45, minStockAlert: 10, unitType: "piece" },
        { id: "p-2", barcode: "628220123456", nameAr: "شجرة الياسمين الهندي (الفتنة)", nameEn: "Plumeria / Frangipani Tree", category: "نباتات خارجية", price: 8.50, cost: 5.20, stock: 60, minStockAlert: 15, unitType: "piece" },
        { id: "p-3", barcode: "628330123456", nameAr: "تربة بتموس زراعي معقمة 10 لتر", nameEn: "Sterilized Peat Moss Soil 10L", category: "تربة وأسمدة", price: 6.00, cost: 2.10, stock: 4, minStockAlert: 8, unitType: "piece" }, // Low stock seeds!
        { id: "p-4", barcode: "628440123456", nameAr: "سماد سائل مغذي عام مركب NPK", nameEn: "NPK Liquid Fertilizer Nutrient", category: "تربة وأسمدة", price: 16.50, cost: 9.80, stock: 120, minStockAlert: 20, unitType: "liter" },
        { id: "p-5", barcode: "628550123456", nameAr: "مرش مياه يدوي ضغط سعة 2 لتر", nameEn: "2L Pressurized Water Sprayer", category: "أدوات زراعية", price: 12.00, cost: 6.00, stock: 35, minStockAlert: 10, unitType: "piece" },
        { id: "p-6", barcode: "628660123456", nameAr: "مركن بلاستيك ملون وسط", nameEn: "Medium Colored Plastic Pot", category: "مراكن وأحواض", price: 1.50, cost: 0.60, stock: 250, minStockAlert: 40, unitType: "piece" },
        { id: "p-7", barcode: "628770123456", nameAr: "نبتة جلد النمر (سنسفيرا) مقاومة", nameEn: "Sansevieria Snake Plant", category: "نباتات داخلية", price: 14.50, cost: 9.00, stock: 12, minStockAlert: 15, unitType: "piece" },
        { id: "p-8-bulk", barcode: "628880123456", nameAr: "سماد سمبو كيس كبير 25 كيلو", nameEn: "Sympo Fertilizer 25kg Bulk Bag", category: "تربة وأسمدة", price: 150.00, cost: 75.00, stock: 10, minStockAlert: 2, unitType: "kg", isPortion: false },
        { id: "p-8-portion", barcode: "628880123411", nameAr: "سماد سمبو فرط 1 كيلو مجزأ", nameEn: "Sympo Fertilizer Retail 1kg Portion", category: "تربة وأسمدة", price: 8.00, cost: 3.00, stock: 50, minStockAlert: 5, unitType: "kg", isPortion: true, parentBulkId: "p-8-bulk", portionDeductionQty: 1 },
        { id: "p-services-trim", barcode: "SRV-TRIM-01", nameAr: "خدمة تقليم الأشجار والحدائق", nameEn: "Tree Pruning & Gardening Service", category: "خدمات", price: 120.00, cost: 0.00, stock: 9999, minStockAlert: 0, unitType: "piece", isService: true },
        { id: "p-services-consult", barcode: "SRV-CNSL-01", nameAr: "خدمة استشارية زراعية", nameEn: "Agricultural Advisory Service", category: "خدمات", price: 250.00, cost: 0.00, stock: 9999, minStockAlert: 0, unitType: "piece", isService: true }
      ];
      setProducts(initialProducts);
      localStorage.setItem("pos_products", JSON.stringify(initialProducts));
    }

    // 4. Customers
    const savedCustomers = localStorage.getItem("pos_customers");
    if (savedCustomers) {
      try {
        setCustomers(JSON.parse(savedCustomers));
      } catch (err) {
        console.error("Failed to parse customers:", err);
      }
    } else {
      const initialCustomers: Customer[] = [
        { id: "c-1", name: "عميل عابر (Walk-in)", phone: "0500000000", email: "general@pos.com", address: "الرياض" },
        { id: "c-2", name: "مازن العتيبي", phone: "0554321098", email: "mazen@demo.sa", address: "الصحافة، الرياض" },
        { id: "c-3", name: "منى الدوسري", phone: "0561112223", email: "muna@demo.sa", address: "النرجس، الرياض" }
      ];
      setCustomers(initialCustomers);
      localStorage.setItem("pos_customers", JSON.stringify(initialCustomers));
    }

    // 5. Suppliers
    const savedSuppliers = localStorage.getItem("pos_suppliers");
    if (savedSuppliers) {
      try {
        setSuppliers(JSON.parse(savedSuppliers));
      } catch (err) {
        console.error("Failed to parse suppliers:", err);
      }
    } else {
      const initialSuppliers: Supplier[] = [
        { id: "s-1", name: "مؤسسة واحة النباتات لتجارة الزينة", phone: "0534567890", email: "dist@alwahaplants.sa", company: "الواحة الخضراء" },
        { id: "s-2", name: "شركة أقروميد للمستلزمات الزراعية", phone: "0114002020", email: "sales@agromed.sa", company: "أقروميد للتربة والمخصبات" }
      ];
      setSuppliers(initialSuppliers);
      localStorage.setItem("pos_suppliers", JSON.stringify(initialSuppliers));
    }

    // 6. Expenses
    const savedExpenses = localStorage.getItem("pos_expenses");
    if (savedExpenses) {
      try {
        setExpenses(JSON.parse(savedExpenses));
      } catch (err) {
        console.error("Failed to parse expenses:", err);
      }
    } else {
      const initialExpenses: Expense[] = [
        { id: "e-1", title: "إيجار أرض المشتل الربع سنوي", category: "expCategoryRent", amount: 12000, date: "2026-06-01", notes: "دفعة الربع الأول لمالك العقار" },
        { id: "e-2", title: "فاتورة ري مياه وخزانات شهر مايو", category: "expCategoryUtilities", amount: 480, date: "2026-06-05", notes: "مياه سقاية النباتات الرئيسية" }
      ];
      setExpenses(initialExpenses);
      localStorage.setItem("pos_expenses", JSON.stringify(initialExpenses));
    }

    // 7. Sales History
    const savedSales = localStorage.getItem("pos_sales");
    if (savedSales) {
      try {
        setSales(JSON.parse(savedSales));
      } catch (err) {
        console.error("Failed to parse sales:", err);
      }
    } else {
      const today = new Date();
      
      const makeDateStr = (offsetDays: number, hour: number) => {
        const d = new Date(today);
        d.setDate(today.getDate() - offsetDays);
        d.setHours(hour, 15, 0, 0);
        return d.toISOString();
      };

      const initialSales: Sale[] = [
        {
          id: "s-101",
          invoiceNumber: "INV-2026001",
          items: [
            { productId: "p-1", nameAr: "نبتة البوتس الذهبي في حوض خزفي", nameEn: "Golden Pothos in Ceramic Pot", price: 35.00, quantity: 2, discount: 0, taxRate: 15 }
          ],
          subtotal: 70.00,
          discountAmount: 0,
          taxAmount: 10.5,
          total: 80.5,
          paymentMethod: PaymentMethod.CASH,
          date: makeDateStr(4, 11),
          cashier: "عبدالرحمن الحربي (المدير)"
        },
        {
          id: "s-102",
          invoiceNumber: "INV-2026002",
          items: [
            { productId: "p-2", nameAr: "شجرة الياسمين الهندي (الفتنة)", nameEn: "Plumeria / Frangipani Tree", price: 8.50, quantity: 4, discount: 5, taxRate: 15 },
            { productId: "p-6", nameAr: "مركن بلاستيك ملون وسط", nameEn: "Medium Colored Plastic Pot", price: 1.50, quantity: 10, discount: 0, taxRate: 15 }
          ],
          subtotal: 49.00,
          discountAmount: 1.7,
          taxAmount: 7.095,
          total: 54.395,
          paymentMethod: PaymentMethod.CARD,
          date: makeDateStr(3, 14),
          cashier: "خالد سعيد (الكاشير)",
          customerId: "c-2"
        },
        {
          id: "s-103",
          invoiceNumber: "INV-2026003",
          items: [
            { productId: "p-1", nameAr: "نبتة البوتس الذهبي في حوض خزفي", nameEn: "Golden Pothos in Ceramic Pot", price: 35.00, quantity: 1, discount: 0, taxRate: 15 },
            { productId: "p-4", nameAr: "سماد سائل مغذي عام مركب NPK", nameEn: "NPK Liquid Fertilizer Nutrient", price: 16.50, quantity: 2, discount: 0, taxRate: 15 }
          ],
          subtotal: 68.00,
          discountAmount: 5.00,
          taxAmount: 9.45,
          total: 72.45,
          paymentMethod: PaymentMethod.CASH,
          date: makeDateStr(2, 20),
          cashier: "خالد سعيد (الكاشير)"
        },
        {
          id: "s-104",
          invoiceNumber: "INV-2026004",
          items: [
            { productId: "p-7", nameAr: "نبتة جلد النمر (سنسفيرا) مقاومة", nameEn: "Sansevieria Snake Plant", price: 14.50, quantity: 3, discount: 0, taxRate: 15 },
            { productId: "p-5", nameAr: "مرش مياه يدوي ضغط سعة 2 لتر", nameEn: "2L Pressurized Water Sprayer", price: 12.00, quantity: 1, discount: 0, taxRate: 15 }
          ],
          subtotal: 55.50,
          discountAmount: 0,
          taxAmount: 8.325,
          total: 63.825,
          paymentMethod: PaymentMethod.MULTI,
          cashAmountPaid: 20.00,
          cardAmountPaid: 43.825,
          date: makeDateStr(1, 10),
          cashier: "عبدالرحمن الحربي (المدير)"
        }
      ];
      setSales(initialSales);
      localStorage.setItem("pos_sales", JSON.stringify(initialSales));
    }

    // 8. Purchase Orders (Supplier orders)
    const savedPurchases = localStorage.getItem("pos_purchase_orders");
    if (savedPurchases) {
      try {
        setPurchaseOrders(JSON.parse(savedPurchases));
      } catch (err) {
        console.error("Failed to parse purchase orders:", err);
        setPurchaseOrders([]);
      }
    } else {
      setPurchaseOrders([]);
    }

    // 9. Damaged Items (توالف الأصناف)
    const savedDamaged = localStorage.getItem("pos_damaged_items");
    if (savedDamaged) {
      try {
        setDamagedItems(JSON.parse(savedDamaged));
      } catch (err) {
        console.error("Failed to parse damaged items:", err);
        setDamagedItems([]);
      }
    } else {
      setDamagedItems([]);
    }

    // 10. Employees
    const savedEmployees = localStorage.getItem("pos_employees");
    if (savedEmployees) {
      try {
        setEmployees(JSON.parse(savedEmployees));
      } catch (err) {
        console.error("Failed to parse employees:", err);
        setEmployees([]);
      }
    } else {
      const initialEmployees: Employee[] = [
        { id: "emp-1", name: "أحمد العتيبي", phone: "0551234567", email: "ahmed@example.com", role: "مهندس زراعي", baseSalary: 6000, hireDate: "2024-01-15", status: "active" },
        { id: "emp-2", name: "محمد فضل", phone: "0569876543", email: "mohammad@example.com", role: "كاشير ومحاسب", baseSalary: 4500, hireDate: "2024-03-01", status: "active" }
      ];
      setEmployees(initialEmployees);
      localStorage.setItem("pos_employees", JSON.stringify(initialEmployees));
    }

    // 11. Employee Payments
    const savedPayments = localStorage.getItem("pos_employee_payments");
    if (savedPayments) {
      try {
        setEmployeePayments(JSON.parse(savedPayments));
      } catch (err) {
        console.error("Failed to parse employee payments:", err);
        setEmployeePayments([]);
      }
    } else {
      setEmployeePayments([]);
    }
  }, []);

  // -------------------------------------------------------------
  // Real-time Firestore Cloud Synchronization Engine Helpers
  // -------------------------------------------------------------
  const writeToCloud = async (collectionName: string, docId: string, data: any) => {
    if (settings.enableCloudSync && settings.cloudSyncCode) {
      try {
        // Sanitize data to remove undefined fields
        const sanitizedData = JSON.parse(JSON.stringify(data));
        await setDoc(doc(db, "stores", settings.cloudSyncCode.trim(), collectionName, docId), sanitizedData);
      } catch (err) {
        console.error(`Failed to push to cloud sync: ${collectionName}/${docId}`, err);
      }
    }
  };

  const deleteFromCloud = async (collectionName: string, docId: string) => {
    if (settings.enableCloudSync && settings.cloudSyncCode) {
      try {
        await deleteDoc(doc(db, "stores", settings.cloudSyncCode.trim(), collectionName, docId));
      } catch (err) {
        console.error(`Failed to delete from cloud sync: ${collectionName}/${docId}`, err);
      }
    }
  };

  useEffect(() => {
    if (!settings.enableCloudSync || !settings.cloudSyncCode) {
      return;
    }

    const syncCode = settings.cloudSyncCode.trim();
    if (!syncCode) return;

    console.log("Initializing Real-time Cloud Sync with Firestore Code:", syncCode);

    // 1. Subscribe to Products
    const unsubProducts = onSnapshot(
      collection(db, "stores", syncCode, "products"),
      (snapshot) => {
        const prodList: Product[] = [];
        snapshot.forEach((doc) => {
          prodList.push(doc.data() as Product);
        });
        if (prodList.length > 0) {
          setProducts(prodList);
          localStorage.setItem("pos_products", JSON.stringify(prodList));
        }
      },
      (error) => {
        console.error("Firestore Products sync error:", error);
      }
    );

    // 2. Subscribe to Sales
    const unsubSales = onSnapshot(
      collection(db, "stores", syncCode, "sales"),
      (snapshot) => {
        const salesList: Sale[] = [];
        snapshot.forEach((doc) => {
          salesList.push(doc.data() as Sale);
        });
        // Sort sales by date descending
        salesList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        if (salesList.length > 0) {
          setSales(salesList);
          localStorage.setItem("pos_sales", JSON.stringify(salesList));
        }
      },
      (error) => {
        console.error("Firestore Sales sync error:", error);
      }
    );

    // 3. Subscribe to Expenses
    const unsubExpenses = onSnapshot(
      collection(db, "stores", syncCode, "expenses"),
      (snapshot) => {
        const expList: Expense[] = [];
        snapshot.forEach((doc) => {
          expList.push(doc.data() as Expense);
        });
        if (expList.length > 0) {
          setExpenses(expList);
          localStorage.setItem("pos_expenses", JSON.stringify(expList));
        }
      },
      (error) => {
        console.error("Firestore Expenses sync error:", error);
      }
    );

    // 4. Subscribe to Customers
    const unsubCustomers = onSnapshot(
      collection(db, "stores", syncCode, "customers"),
      (snapshot) => {
        const custList: Customer[] = [];
        snapshot.forEach((doc) => {
          custList.push(doc.data() as Customer);
        });
        if (custList.length > 0) {
          setCustomers(custList);
          localStorage.setItem("pos_customers", JSON.stringify(custList));
        }
      },
      (error) => {
        console.error("Firestore Customers sync error:", error);
      }
    );

    // 5. Subscribe to Suppliers
    const unsubSuppliers = onSnapshot(
      collection(db, "stores", syncCode, "suppliers"),
      (snapshot) => {
        const suppList: Supplier[] = [];
        snapshot.forEach((doc) => {
          suppList.push(doc.data() as Supplier);
        });
        if (suppList.length > 0) {
          setSuppliers(suppList);
          localStorage.setItem("pos_suppliers", JSON.stringify(suppList));
        }
      },
      (error) => {
        console.error("Firestore Suppliers sync error:", error);
      }
    );

    return () => {
      unsubProducts();
      unsubSales();
      unsubExpenses();
      unsubCustomers();
      unsubSuppliers();
    };
  }, [settings.enableCloudSync, settings.cloudSyncCode]);

  // Sync settings when modified
  const updateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    localStorage.setItem("pos_settings", JSON.stringify(newSettings));
  };

  // Undo/Recycle Bin System Helper to Record Deleted Transactions
  const addDeletedTransaction = (
    type: "cheque" | "sale" | "expense" | "employee_payment" | "supplier_payment",
    originalData: any,
    meta: {
      titleAr?: string;
      titleEn?: string;
      referenceCode?: string;
      partnerName?: string;
      date?: string;
      paymentSource?: string;
      notes?: string;
      extraId?: string;
    }
  ) => {
    const newRecord: DeletedTransaction = {
      id: "del-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
      type,
      deletedAt: new Date().toISOString(),
      amount: originalData.amount || originalData.total || 0,
      originalData,
      meta,
      deletedBy: currentUser ? currentUser.fullName : "المدير العام"
    };
    const updated = [newRecord, ...deletedTransactions];
    setDeletedTransactions(updated);
    localStorage.setItem("pos_deleted_transactions", JSON.stringify(updated));
  };

  const clearDeletedTransactions = () => {
    setDeletedTransactions([]);
    localStorage.setItem("pos_deleted_transactions", JSON.stringify([]));
  };

  const permanentlyDeleteTransaction = (id: string) => {
    const remaining = deletedTransactions.filter(r => r.id !== id);
    setDeletedTransactions(remaining);
    localStorage.setItem("pos_deleted_transactions", JSON.stringify(remaining));
  };

  const restoreTransaction = (id: string): { success: boolean; messageAr: string; messageEn: string } => {
    const record = deletedTransactions.find(r => r.id === id);
    if (!record) {
      return {
        success: false,
        messageAr: "العملية المطلوبة غير موجودة في سلة المهملات",
        messageEn: "Requested transaction not found in recycle bin"
      };
    }

    const { type, originalData, meta } = record;

    try {
      if (type === "cheque") {
        // Restore check
        const updated = [...checks, originalData];
        setChecks(updated);
        localStorage.setItem("pos_checks", JSON.stringify(updated));
      } 
      else if (type === "expense") {
        // Restore expense
        const updated = [...expenses, originalData];
        updateStoredExpenses(updated);
        writeToCloud("expenses", originalData.id, originalData);
      } 
      else if (type === "employee_payment") {
        // Restore employee payment
        const updatedPayments = [...employeePayments, originalData];
        setEmployeePayments(updatedPayments);
        localStorage.setItem("pos_employee_payments", JSON.stringify(updatedPayments));

        // Recreate companion expense
        const expenseId = `e-pay-${originalData.id}`;
        if (!expenses.some(exp => exp.id === expenseId)) {
          const assocExpense: Expense = {
            id: expenseId,
            title: `راتب/مكافأة: ${originalData.employeeName}`,
            category: "رواتب موظفين",
            amount: originalData.amount,
            date: originalData.date,
            paymentSource: originalData.paymentSource,
            notes: `دفعة للموظف ${originalData.employeeName} - معرف الدفعة: ${originalData.id}`
          };
          const updatedExpenses = [...expenses, assocExpense];
          updateStoredExpenses(updatedExpenses);
        }
      } 
      else if (type === "supplier_payment") {
        // Restore supplier payment
        const supplierId = meta.extraId;
        if (!supplierId) {
          return {
            success: false,
            messageAr: "فشل استرجاع السند: معرف المورد مفقود",
            messageEn: "Restore failed: Supplier ID is missing"
          };
        }
        const supplier = suppliers.find(s => s.id === supplierId);
        if (!supplier) {
          return {
            success: false,
            messageAr: "فشل استرجاع السند: المورد الملغي غير موجود حالياً بقاعدة البيانات",
            messageEn: "Restore failed: Supplier not found in the database"
          };
        }
        const updatedPayments = supplier.payments ? [...supplier.payments, originalData] : [originalData];
        const updatedS = { ...supplier, payments: updatedPayments };
        updateSupplier(updatedS);
      } 
      else if (type === "sale") {
        // Restore sale / invoice
        // Re-deduct product stocks
        let updatedProducts = [...products];
        originalData.items.forEach((item: any) => {
          const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
          if (prodIndex > -1) {
            const prod = updatedProducts[prodIndex];
            const currentStock = prod.stock;
            updatedProducts[prodIndex] = {
              ...prod,
              stock: Number((currentStock - item.quantity).toFixed(3))
            };

            // Portion bulk stock deduction
            if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
              const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
              if (parentIndex > -1) {
                const parent = updatedProducts[parentIndex];
                const parentCurrentStock = parent.stock;
                const parentSubtraction = prod.portionDeductionQty * item.quantity;
                updatedProducts[parentIndex] = {
                  ...parent,
                  stock: Number((parentCurrentStock - parentSubtraction).toFixed(3))
                };
              }
            }
          }
        });
        updateStoredProducts(updatedProducts);

        // Sync products to cloud
        originalData.items.forEach((item: any) => {
          const prod = updatedProducts.find(p => p.id === item.productId);
          if (prod) {
            writeToCloud("products", prod.id, prod);
            if (prod.isPortion && prod.parentBulkId) {
              const parent = updatedProducts.find(p => p.id === prod.parentBulkId);
              if (parent) {
                writeToCloud("products", parent.id, parent);
              }
            }
          }
        });

        // Restore loyalty points
        if (originalData.customerId && originalData.customerId !== "c-1") {
          const activeCust = customers.find(c => c.id === originalData.customerId);
          if (activeCust) {
            const earnedPoints = Math.floor(originalData.total / 10);
            const previousPoints = activeCust.loyaltyPoints || 0;
            const newPoints = previousPoints + earnedPoints;
            const updatedCusts = customers.map(cust => cust.id === originalData.customerId ? { ...cust, loyaltyPoints: newPoints } : cust);
            setCustomers(updatedCusts);
            localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));
            const updatedCustObj = updatedCusts.find(cust => cust.id === originalData.customerId);
            if (updatedCustObj) {
              writeToCloud("customers", originalData.customerId, updatedCustObj);
            }
          }
        }

        const updatedSales = [...sales, originalData];
        setSales(updatedSales);
        localStorage.setItem("pos_sales", JSON.stringify(updatedSales));
        writeToCloud("sales", originalData.id, originalData);
      }

      // Remove from bin
      const remainingBin = deletedTransactions.filter(r => r.id !== id);
      setDeletedTransactions(remainingBin);
      localStorage.setItem("pos_deleted_transactions", JSON.stringify(remainingBin));

      return {
        success: true,
        messageAr: "تم استرداد العملية بنجاح وإعادة الموازنة المالية وقيم المخازن ونقاط الولاء!",
        messageEn: "Transaction successfully restored, resetting financial ledger, catalogs, and customer points!"
      };
    } catch (e: any) {
      console.error("Restoring transaction error:", e);
      return {
        success: false,
        messageAr: `فشل استرجاع العملية: ${e.message}`,
        messageEn: `Failed restoring transaction: ${e.message}`
      };
    }
  };

  // Complete system reset for testing
  const resetSystemForTesting = () => {
    // 1. Clear sales & state
    setSales([]);
    localStorage.setItem("pos_sales", JSON.stringify([]));

    // 2. Clear purchase orders & state
    setPurchaseOrders([]);
    localStorage.setItem("pos_purchase_orders", JSON.stringify([]));

    // 3. Clear expenses & state
    setExpenses([]);
    localStorage.setItem("pos_expenses", JSON.stringify([]));

    // 4. Clear suspended invoices & state
    setSuspendedInvoices([]);
    localStorage.setItem("pos_suspended_invoices", JSON.stringify([]));

    // 5. Clear shipping orders & state
    setShippingOrders([]);
    localStorage.setItem("pos_shipping_orders", JSON.stringify([]));

    // 6. Clear damaged items
    setDamagedItems([]);
    localStorage.setItem("pos_damaged_items", JSON.stringify([]));

    // 7. Clear Cash Audit details
    localStorage.setItem("pos_vault_transfers", JSON.stringify([]));
    localStorage.setItem("pos_cash_opening_balance", "0");
    localStorage.setItem("pos_cash_audits", JSON.stringify([]));

    setEmployees([]);
    localStorage.setItem("pos_employees", JSON.stringify([]));
    setEmployeePayments([]);
    localStorage.setItem("pos_employee_payments", JSON.stringify([]));

    // 8. Robustly reset products and their stocks to 0
    const defaultSeededProducts: Product[] = [
      { id: "p-1", barcode: "628110123456", nameAr: "نبتة البوتس الذهبي في حوض خزفي", nameEn: "Golden Pothos in Ceramic Pot", category: "نباتات داخلية", price: 35.00, cost: 18.50, stock: 0, minStockAlert: 10, unitType: "piece" },
      { id: "p-2", barcode: "628220123456", nameAr: "شجرة الياسمين الهندي (الفتنة)", nameEn: "Plumeria / Frangipani Tree", category: "نباتات خارجية", price: 8.50, cost: 5.20, stock: 0, minStockAlert: 15, unitType: "piece" },
      { id: "p-3", barcode: "628330123456", nameAr: "تربة بتموس زراعي معقمة 10 لتر", nameEn: "Sterilized Peat Moss Soil 10L", category: "تربة وأسمدة", price: 6.00, cost: 2.10, stock: 0, minStockAlert: 8, unitType: "piece" },
      { id: "p-4", barcode: "628440123456", nameAr: "سماد سائل مغذي عام مركب NPK", nameEn: "NPK Liquid Fertilizer Nutrient", category: "تربة وأسمدة", price: 16.50, cost: 9.80, stock: 0, minStockAlert: 20, unitType: "liter" },
      { id: "p-5", barcode: "628550123456", nameAr: "مرش مياه يدوي ضغط سعة 2 لتر", nameEn: "2L Pressurized Water Sprayer", category: "أدوات زراعية", price: 12.00, cost: 6.00, stock: 0, minStockAlert: 10, unitType: "piece" },
      { id: "p-6", barcode: "628660123456", nameAr: "مركن بلاستيك ملون وسط", nameEn: "Medium Colored Plastic Pot", category: "مراكن وأحواض", price: 1.50, cost: 0.60, stock: 0, minStockAlert: 40, unitType: "piece" },
      { id: "p-7", barcode: "628770123456", nameAr: "نبتة جلد النمر (سنسفيرا) مقاومة", nameEn: "Sansevieria Snake Plant", category: "نباتات داخلية", price: 14.50, cost: 9.00, stock: 0, minStockAlert: 15, unitType: "piece" },
      { id: "p-8-bulk", barcode: "628880123456", nameAr: "سماد سمبو كيس كبير 25 كيلو", nameEn: "Sympo Fertilizer 25kg Bulk Bag", category: "تربة وأسمدة", price: 150.00, cost: 75.00, stock: 0, minStockAlert: 2, unitType: "kg", isPortion: false },
      { id: "p-8-portion", barcode: "628880123411", nameAr: "سماد سمبو فرط 1 كيلو مجزأ", nameEn: "Sympo Fertilizer Retail 1kg Portion", category: "تربة وأسمدة", price: 8.00, cost: 3.00, stock: 0, minStockAlert: 5, unitType: "kg", isPortion: true, parentBulkId: "p-8-bulk", portionDeductionQty: 1 },
      { id: "p-services-trim", barcode: "SRV-TRIM-01", nameAr: "خدمة تقليم الأشجار والحدائق", nameEn: "Tree Pruning & Gardening Service", category: "خدمات", price: 120.00, cost: 0.00, stock: 9999, minStockAlert: 0, unitType: "piece", isService: true },
      { id: "p-services-consult", barcode: "SRV-CNSL-01", nameAr: "خدمة استشارية زراعية", nameEn: "Agricultural Advisory Service", category: "خدمات", price: 250.00, cost: 0.00, stock: 9999, minStockAlert: 0, unitType: "piece", isService: true }
    ];

    // Load active products in memory to preserve user custom products (with 0 stock), but fall back to the complete seeded list
    let loadedProducts: Product[] = [];
    const savedText = localStorage.getItem("pos_products");
    if (savedText) {
      try {
        loadedProducts = JSON.parse(savedText);
      } catch (err) {
        loadedProducts = [];
      }
    }

    let productsToSet = defaultSeededProducts;
    if (loadedProducts && loadedProducts.length > 0) {
      // Map over loaded ones, resetting stock, and ensure all standard default ones are present
      const processedLoadedList = loadedProducts.map((prod) => ({
        ...prod,
        stock: prod.isService ? 9999 : 0
      }));

      // Ensure service products exist in the processed loaded list
      if (!processedLoadedList.some(p => p.id === "p-services-trim")) {
        processedLoadedList.push(defaultSeededProducts.find(p => p.id === "p-services-trim")!);
      }
      if (!processedLoadedList.some(p => p.id === "p-services-consult")) {
        processedLoadedList.push(defaultSeededProducts.find(p => p.id === "p-services-consult")!);
      }
      if (!processedLoadedList.some(p => p.id === "p-8-bulk")) {
        processedLoadedList.push(defaultSeededProducts.find(p => p.id === "p-8-bulk")!);
      }
      if (!processedLoadedList.some(p => p.id === "p-8-portion")) {
        processedLoadedList.push(defaultSeededProducts.find(p => p.id === "p-8-portion")!);
      }

      // Ensure standard default products like p-1, etc. exist as well
      defaultSeededProducts.forEach((defaultProd) => {
        if (!processedLoadedList.some(p => p.id === defaultProd.id)) {
          processedLoadedList.push(defaultProd);
        }
      });

      productsToSet = processedLoadedList;
    }

    setProducts(productsToSet);
    localStorage.setItem("pos_products", JSON.stringify(productsToSet));
  };

  // Login handler
  const login = (username: string, pass: string): boolean => {
    // Check customized users list first
    const foundUser = users.find(u => u.username === username);
    if (foundUser) {
      const userPass = foundUser.password || "password";
      if (pass === userPass) {
        setCurrentUser(foundUser);
        localStorage.setItem("pos_current_user", JSON.stringify(foundUser));
        return true;
      }
    }

    // Standard verification for the local standalone desktop deployment
    if (username === "admin" && pass === "password") {
      const userObj: User = { id: "u-1", username: "admin", password: "password", role: UserRole.ADMIN, fullName: "عبدالرحمن الحربي (المدير)" };
      setCurrentUser(userObj);
      localStorage.setItem("pos_current_user", JSON.stringify(userObj));
      return true;
    } else if (username === "cashier" && pass === "password") {
      const userObj: User = { id: "u-2", username: "cashier", password: "password", role: UserRole.CASHIER, fullName: "خالد سعيد (الكاشير)" };
      setCurrentUser(userObj);
      localStorage.setItem("pos_current_user", JSON.stringify(userObj));
      return true;
    }
    
    return false;
  };

  // Logout
  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem("pos_current_user");
  };

  // ----------------------
  // Product CRUD
  // ----------------------
  const updateStoredProducts = (updatedPrs: Product[]) => {
    setProducts(updatedPrs);
    localStorage.setItem("pos_products", JSON.stringify(updatedPrs));
  };

  const addProduct = (p: Omit<Product, "id">) => {
    const newProd: Product = { ...p, id: "p-" + Date.now() };
    const updated = [...products, newProd];
    updateStoredProducts(updated);
    writeToCloud("products", newProd.id, newProd);
  };

  const updateProduct = (p: Product) => {
    const updated = products.map(prod => prod.id === p.id ? p : prod);
    updateStoredProducts(updated);
    writeToCloud("products", p.id, p);
  };

  const deleteProduct = (id: string) => {
    // Restrict standard cashiers
    if (currentUser?.role === UserRole.CASHIER) {
      alert("⚠️ غير مصرح للكاشير بحذف المنتجات");
      return;
    }
    const updated = products.filter(prod => prod.id !== id);
    updateStoredProducts(updated);
    deleteFromCloud("products", id);
  };

  const renameCategory = (oldName: string, newName: string) => {
    if (currentUser?.role === UserRole.CASHIER) {
      alert("⚠️ غير مصرح للكاشير بتعديل الأقسام");
      return;
    }
    const updated = products.map(prod => {
      if (prod.category === oldName) {
        return { ...prod, category: newName };
      }
      return prod;
    });
    updateStoredProducts(updated);

    // Update custom categories
    const updatedCustom = customCategories.map(cat => cat === oldName ? newName : cat);
    updateCustomCategories(Array.from(new Set(updatedCustom)));

    // Rename prefix key
    const prefixVal = categoryPrefixes[oldName];
    if (prefixVal) {
      const updatedPrefs = { ...categoryPrefixes };
      delete updatedPrefs[oldName];
      updatedPrefs[newName] = prefixVal;
      setCategoryPrefixes(updatedPrefs);
      localStorage.setItem("pos_category_prefixes", JSON.stringify(updatedPrefs));
    }
  };

  const deleteCategory = (categoryName: string, deleteAssociatedProducts: boolean) => {
    if (currentUser?.role === UserRole.CASHIER) {
      alert("⚠️ غير مصرح للكاشير بحذف الأقسام");
      return;
    }
    let updated: Product[];
    if (deleteAssociatedProducts) {
      updated = products.filter(prod => prod.category !== categoryName);
    } else {
      updated = products.map(prod => {
        if (prod.category === categoryName) {
          return { ...prod, category: "أخرى" };
        }
        return prod;
      });
    }
    updateStoredProducts(updated);

    // Update custom categories
    const updatedCustom = customCategories.filter(cat => cat !== categoryName);
    updateCustomCategories(updatedCustom);

    // Delete prefix key to avoid pollution
    const updatedPrefs = { ...categoryPrefixes };
    delete updatedPrefs[categoryName];
    setCategoryPrefixes(updatedPrefs);
    localStorage.setItem("pos_category_prefixes", JSON.stringify(updatedPrefs));
  };

  const addCategory = (categoryName: string) => {
    if (currentUser?.role === UserRole.CASHIER) {
      alert("⚠️ غير مصرح للكاشير بإضافة الأقسام");
      return;
    }
    const cleanName = categoryName.trim();
    if (!cleanName) return;

    const allExisting = new Set<string>([
      ...customCategories.map(c => c.toLowerCase()),
      ...products.map(p => p.category.toLowerCase())
    ]);

    if (allExisting.has(cleanName.toLowerCase())) {
      alert("⚠️ القسم موجود بالفعل");
      return;
    }

    const updated = [...customCategories, cleanName];
    updateCustomCategories(updated);

    // Assign next unused prefix automatically
    const used = new Set(Object.values(categoryPrefixes));
    let candidate = 1;
    while (used.has(String(candidate))) {
      candidate++;
    }
    const updatedPrefs = { ...categoryPrefixes, [cleanName]: String(candidate) };
    setCategoryPrefixes(updatedPrefs);
    localStorage.setItem("pos_category_prefixes", JSON.stringify(updatedPrefs));
  };

  const importProductsCsv = (csvStr: string) => {
    try {
      const lines = csvStr.split("\n").filter(line => line.trim().length > 0);
      if (lines.length <= 1) return;
      
      const newParsedProducts: Product[] = [];
      const contentLines = lines.slice(1); // skip headers
      let skippedCount = 0;

      const cleanStringValue = (val: string): string => {
        if (!val) return "";
        let clean = val.trim();
        if (clean.startsWith('"') && clean.endsWith('"')) {
          clean = clean.slice(1, -1);
        } else if (clean.startsWith("'") && clean.endsWith("'")) {
          clean = clean.slice(1, -1);
        }
        return clean.trim();
      };

      contentLines.forEach((line) => {
        const cols = line.split(",").map(c => c.trim());
        if (cols.length >= 5) {
          const incomingBarcode = cleanStringValue(cols[0]) || ("BAR-" + Math.floor(Math.random() * 899999 + 100000));
          
          // Ensure barcode is totally unique
          const isDuplicate = products.some(p => p.barcode === incomingBarcode) || 
                              newParsedProducts.some(p => p.barcode === incomingBarcode);
          
          if (isDuplicate) {
            skippedCount++;
            return; // Skip duplicate barcode
          }

          newParsedProducts.push({
            id: "p-" + Math.random().toString(36).substr(2, 9),
            barcode: incomingBarcode,
            nameAr: cleanStringValue(cols[1]) || "منتج مستورد",
            nameEn: cleanStringValue(cols[2]) || "Imported Product",
            category: cleanStringValue(cols[3]) || "أخرى",
            price: parseFloat(cols[4]) || 1.0,
            cost: parseFloat(cols[5]) || 0.5,
            stock: parseInt(cols[6]) || 50,
            minStockAlert: parseInt(cols[7]) || 5
          });
        }
      });

      if (newParsedProducts.length > 0) {
        const merged = [...products, ...newParsedProducts];
        updateStoredProducts(merged);
      }

      if (skippedCount > 0) {
        alert(`تنبيه: تم استيراد المنتجات بنجاح، وتم تخطي ${skippedCount} منتجات مكررة لضمان عدم وجود باركود مكرر.`);
      }
    } catch (e) {
      console.error("CSV import error:", e);
    }
  };

  // ----------------------
  // Customer CRUD
  // ----------------------
  const updateStoredCustomers = (updatedCusts: Customer[]) => {
    setCustomers(updatedCusts);
    localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));
  };

  const addCustomer = (c: Omit<Customer, "id">) => {
    const newCust: Customer = { ...c, id: "c-" + Date.now() };
    const updated = [...customers, newCust];
    updateStoredCustomers(updated);
    writeToCloud("customers", newCust.id, newCust);
  };

  const updateCustomer = (c: Customer) => {
    const updated = customers.map(cust => cust.id === c.id ? c : cust);
    updateStoredCustomers(updated);
    writeToCloud("customers", c.id, c);
  };

  const deleteCustomer = (id: string) => {
    const updated = customers.filter(cust => cust.id !== id);
    updateStoredCustomers(updated);
    deleteFromCloud("customers", id);
  };

  // ----------------------
  // Supplier CRUD
  // ----------------------
  const updateStoredSuppliers = (updatedSupps: Supplier[]) => {
    setSuppliers(updatedSupps);
    localStorage.setItem("pos_suppliers", JSON.stringify(updatedSupps));
  };

  const addSupplier = (s: Omit<Supplier, "id">) => {
    const newSupp: Supplier = { ...s, id: "s-" + Date.now() };
    const updated = [...suppliers, newSupp];
    updateStoredSuppliers(updated);
    writeToCloud("suppliers", newSupp.id, newSupp);
  };

  const updateSupplier = (s: Supplier) => {
    const updated = suppliers.map(supp => supp.id === s.id ? s : supp);
    updateStoredSuppliers(updated);
    writeToCloud("suppliers", s.id, s);
  };

  const deleteSupplier = (id: string) => {
    const updated = suppliers.filter(supp => supp.id !== id);
    updateStoredSuppliers(updated);
    deleteFromCloud("suppliers", id);
  };

  const deleteSupplierPayment = (supplierId: string, paymentId: string) => {
    const supplier = suppliers.find(s => s.id === supplierId);
    if (!supplier) return;

    const payment = (supplier.payments || []).find(p => p.id === paymentId);
    if (payment) {
      addDeletedTransaction("supplier_payment", payment, {
        titleAr: `مسح دفعة حساب / سند صرف للمورد: ${supplier.name}`,
        titleEn: payment.paymentSource,
        referenceCode: payment.id,
        partnerName: supplier.name,
        date: payment.date,
        paymentSource: payment.paymentSource,
        notes: payment.notes || "",
        extraId: supplier.id
      });
    }

    const updatedPayments = (supplier.payments || []).filter(p => p.id !== paymentId);
    const updatedS = { ...supplier, payments: updatedPayments };
    updateSupplier(updatedS);
  };

  const addPurchaseOrder = (order: PurchaseOrder) => {
    const updatedProducts = [...products];

    const processedItems = order.items.map(item => {
      if (item.productId) {
        // Existing product
        const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
        if (prodIndex > -1) {
          const currentProd = updatedProducts[prodIndex];
          updatedProducts[prodIndex] = {
            ...currentProd,
            stock: currentProd.stock + Number(item.quantity),
            cost: Number(item.cost),
            price: Number(item.price),
            supplierId: order.supplierId
          };
          return {
            ...item,
            productId: currentProd.id
          };
        }
        return item;
      } else {
        // Brand new product: generate a unique ID
        const generatedId = "p-" + Date.now() + "-" + Math.floor(Math.random() * 10000);
        const newProduct: Product = {
          id: generatedId,
          barcode: item.barcode || ("BAR-" + Math.floor(Math.random() * 899999 + 100000)),
          nameAr: item.nameAr,
          nameEn: item.nameEn || "",
          category: item.category || "أخرى",
          price: Number(item.price) || 0,
          cost: Number(item.cost) || 0,
          stock: Number(item.quantity) || 0,
          minStockAlert: 5,
          supplierId: order.supplierId
        };
        updatedProducts.push(newProduct);
        return {
          ...item,
          productId: generatedId
        };
      }
    });

    // Save updated products and recalculate
    updateStoredProducts(updatedProducts);

    // Save the finalized purchase order
    const finalizedOrder: PurchaseOrder = {
      ...order,
      items: processedItems
    };

    const updatedOrders = [finalizedOrder, ...purchaseOrders];
    setPurchaseOrders(updatedOrders);
    localStorage.setItem("pos_purchase_orders", JSON.stringify(updatedOrders));
    syncToGoogleSheets("Purchases", [finalizedOrder.id, finalizedOrder.date, finalizedOrder.supplierName, finalizedOrder.total, finalizedOrder.notes || ""]);
  };

  // ----------------------
  // Expense CRUD
  // ----------------------
  const updateStoredExpenses = (updatedExps: Expense[]) => {
    setExpenses(updatedExps);
    localStorage.setItem("pos_expenses", JSON.stringify(updatedExps));
  };

  const queueSyncTask = (sheetName: string, data: any[]) => {
    const newTask: PendingSyncItem = {
      id: "sync-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      sheetName,
      data,
      dateAdded: new Date().toISOString(),
      actionType: sheetName as any
    };
    setPendingSyncs((prev) => {
      const updated = [...prev, newTask];
      localStorage.setItem("pos_pending_syncs", JSON.stringify(updated));
      return updated;
    });
  };

  const syncToGoogleSheets = async (sheetName: string, data: any[]) => {
    if (!settings.googleSheetId) return;

    const token = typeof getAccessToken === "function" ? getAccessToken() : null;
    if (!isOnline || !token) {
      console.log(`Device offline or unauthenticated. Queued sheet write for fallback sync: ${sheetName}`);
      queueSyncTask(sheetName, data);
      return;
    }

    try {
      await appendRowToSheet(settings.googleSheetId, sheetName, data);
    } catch (e) {
      console.error("Failed to append row, queuing for backdrop offline sync:", e);
      queueSyncTask(sheetName, data);
    }
  };

  const syncPendingData = async (): Promise<{ success: boolean; syncedCount: number; error?: string }> => {
    if (!settings.googleSheetId) {
      return { success: false, syncedCount: 0, error: "لم يتم تكوين معرف مستند Google Sheet في الإعدادات." };
    }
    const token = typeof getAccessToken === "function" ? getAccessToken() : null;
    if (!token) {
      return { success: false, syncedCount: 0, error: "يرجى تسجيل الدخول باستخدام حساب Google أولاً لبدء المزامنة." };
    }
    if (!isOnline) {
      return { success: false, syncedCount: 0, error: "الجهاز غير متصل بالإنترنت حالياً." };
    }
    if (pendingSyncs.length === 0) {
      return { success: true, syncedCount: 0 };
    }

    setIsSyncing(true);
    let syncedCount = 0;
    const remainingTasks = [...pendingSyncs];
    const failedTasks: PendingSyncItem[] = [];

    for (const task of remainingTasks) {
      try {
        await appendRowToSheet(settings.googleSheetId, task.sheetName, task.data);
        syncedCount++;
      } catch (err) {
        console.error(`Failed to sync task ${task.id}:`, err);
        failedTasks.push(task);
      }
    }

    setPendingSyncs(failedTasks);
    localStorage.setItem("pos_pending_syncs", JSON.stringify(failedTasks));
    setIsSyncing(false);

    return {
      success: failedTasks.length === 0,
      syncedCount,
      error: failedTasks.length > 0 ? "فشلت مزامنة بعض العمليات من القائمة المتراكمة." : undefined
    };
  };

  const deletePendingSync = (id: string) => {
    const updated = pendingSyncs.filter((t) => t.id !== id);
    setPendingSyncs(updated);
    localStorage.setItem("pos_pending_syncs", JSON.stringify(updated));
  };

  const addExpense = (e: Omit<Expense, "id">) => {
    const newExp: Expense = { ...e, id: "e-" + Date.now() };
    const updated = [...expenses, newExp];
    updateStoredExpenses(updated);
    syncToGoogleSheets("Expenses", [newExp.id, newExp.date, newExp.category, newExp.title, newExp.amount, newExp.notes || ""]);
    writeToCloud("expenses", newExp.id, newExp);
  };

  const updateExpense = (e: Expense) => {
    const updated = expenses.map(exp => exp.id === e.id ? e : exp);
    updateStoredExpenses(updated);
    writeToCloud("expenses", e.id, e);
  };

  const deleteExpense = (id: string) => {
    const expense = expenses.find(exp => exp.id === id);
    if (expense) {
      addDeletedTransaction("expense", expense, {
        titleAr: expense.title,
        titleEn: expense.category,
        referenceCode: expense.id,
        partnerName: expense.category,
        date: expense.date,
        paymentSource: expense.paymentSource || "cashier",
        notes: expense.notes || ""
      });
    }
    const updated = expenses.filter(exp => exp.id !== id);
    updateStoredExpenses(updated);
    deleteFromCloud("expenses", id);
  };

  // ----------------------
  // Damaged Goods CRUD (توالف الأصناف)
  // ----------------------
  const addDamagedItem = (item: Omit<DamagedItem, "id" | "date">) => {
    const newDmg: DamagedItem = {
      ...item,
      id: "dmg-" + Date.now(),
      date: new Date().toISOString(),
      cashierName: currentUser ? currentUser.fullName : "كاشير النظام"
    };

    const updatedDamaged = [newDmg, ...damagedItems];
    setDamagedItems(updatedDamaged);
    localStorage.setItem("pos_damaged_items", JSON.stringify(updatedDamaged));

    // Deduct stock levels correctly (supporting parent-portion bulk relation if applicable)
    setProducts((prevProducts) => {
      const updatedProducts = [...prevProducts];
      const prodIndex = updatedProducts.findIndex((p) => p.id === item.productId);
      if (prodIndex > -1) {
        const prod = updatedProducts[prodIndex];
        
        if (!prod.isService) {
          updatedProducts[prodIndex] = {
            ...prod,
            stock: Number(Math.max(0, prod.stock - item.quantity).toFixed(3))
          };

          // portion stock tracking
          if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
            const parentIndex = updatedProducts.findIndex((p) => p.id === prod.parentBulkId);
            if (parentIndex > -1) {
              const parentProd = updatedProducts[parentIndex];
              updatedProducts[parentIndex] = {
                ...parentProd,
                stock: Number(Math.max(0, parentProd.stock - (prod.portionDeductionQty * item.quantity)).toFixed(3))
              };
            }
          }
        }
      }
      localStorage.setItem("pos_products", JSON.stringify(updatedProducts));
      return updatedProducts;
    });
  };

  const deleteDamagedItem = (id: string) => {
    const target = damagedItems.find((d) => d.id === id);
    if (target) {
      setProducts((prevProducts) => {
        const updatedProducts = [...prevProducts];
        const prodIndex = updatedProducts.findIndex((p) => p.id === target.productId);
        if (prodIndex > -1) {
          const prod = updatedProducts[prodIndex];
          if (!prod.isService) {
            updatedProducts[prodIndex] = {
              ...prod,
              stock: Number((prod.stock + target.quantity).toFixed(3))
            };

            if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
              const parentIndex = updatedProducts.findIndex((p) => p.id === prod.parentBulkId);
              if (parentIndex > -1) {
                const parentProd = updatedProducts[parentIndex];
                updatedProducts[parentIndex] = {
                  ...parentProd,
                  stock: Number((parentProd.stock + (prod.portionDeductionQty * target.quantity)).toFixed(3))
                };
              }
            }
          }
        }
        localStorage.setItem("pos_products", JSON.stringify(updatedProducts));
        return updatedProducts;
      });
    }

    const updatedDamaged = damagedItems.filter((d) => d.id !== id);
    setDamagedItems(updatedDamaged);
    localStorage.setItem("pos_damaged_items", JSON.stringify(updatedDamaged));
  };

  // ----------------------
  // Check Management CRUD
  // ----------------------
  const addCheck = (check: Omit<Check, "id" | "statusHistory">) => {
    const newCheck: Check = { 
        ...check, 
        id: "chk-" + Date.now(),
        statusHistory: [{ date: new Date().toISOString(), status: check.status, notes: "تم تسجيل الشيك" }] 
    };
    const updated = [...checks, newCheck];
    setChecks(updated);
    localStorage.setItem("pos_checks", JSON.stringify(updated));
  };
  const updateCheck = (check: Check) => {
    const updated = checks.map(c => c.id === check.id ? check : c);
    setChecks(updated);
    localStorage.setItem("pos_checks", JSON.stringify(updated));
  };
  const deleteCheck = (id: string) => {
    const check = checks.find(c => c.id === id);
    if (check) {
      addDeletedTransaction("cheque", check, {
        referenceCode: check.checkNumber,
        partnerName: check.bankName,
        date: check.dueDate,
        notes: check.notes || ""
      });
    }
    const updated = checks.filter(c => c.id !== id);
    setChecks(updated);
    localStorage.setItem("pos_checks", JSON.stringify(updated));
  };

  const markCheckCleared = (id: string, targetAccount: "CASH" | "BANK" | "VAULT") => {
    const check = checks.find(c => c.id === id);
    if (!check) return;

    const updated = checks.map(c => {
        if (c.id === id) {
            return {
                ...c,
                status: "CLEARED",
                targetAccount,
                statusHistory: [...c.statusHistory, { date: new Date().toISOString(), status: "CLEARED", notes: `تم التحصيل في ${targetAccount}` }]
            } as Check;
        }
        return c;
    });
    setChecks(updated);
    localStorage.setItem("pos_checks", JSON.stringify(updated));
    
    // For INCOMING cheques, clearing means adding money to the target account.
    // For OUTGOING cheques, clearing means the money is deducted from the target account (usually BANK).
    const amountMultiplier = check.type === "INCOMING" ? 1 : -1;

    if (targetAccount === 'CASH') {
        const newCash = cashBalance + (check.amount * amountMultiplier);
        setCashBalance(newCash);
        localStorage.setItem("pos_cash_balance", String(newCash));
    } else if (targetAccount === 'BANK') {
        const newBank = bankBalance + (check.amount * amountMultiplier);
        setBankBalance(newBank);
        localStorage.setItem("pos_bank_balance", String(newBank));
    }
  };

  const rejectCheck = (id: string, rejectionNotes: string) => {
    const check = checks.find(c => c.id === id);
    if (!check) return;

    const updated = checks.map(c => {
        if (c.id === id) {
            return {
                ...c,
                status: "REJECTED",
                rejectionNotes,
                statusHistory: [...c.statusHistory, { date: new Date().toISOString(), status: "REJECTED", notes: rejectionNotes }]
            } as Check;
        }
        return c;
    });
    setChecks(updated);
    localStorage.setItem("pos_checks", JSON.stringify(updated));
  };

  const transferCheck = (id: string, destinationInfo: string, partnerId?: string, partnerType?: "SUPPLIER" | "EMPLOYEE") => {
    const check = checks.find(c => c.id === id);
    if (!check) return;

    let targetStatus: InboundCheckStatus = "ENDORSED_TO_OTHER";
    if (destinationInfo.includes("مورد") || destinationInfo.includes("Supplier")) targetStatus = "ENDORSED_TO_SUPPLIER";
    if (destinationInfo.includes("موظف") || destinationInfo.includes("Employee")) targetStatus = "ENDORSED_TO_EMPLOYEE";

    const updated = checks.map(c => {
        if (c.id === id) {
            return {
                ...c,
                status: targetStatus,
                notes: c.notes ? `${c.notes} | تم التظهير: ${destinationInfo}` : `تم التظهير: ${destinationInfo}`,
                statusHistory: [...c.statusHistory, { date: new Date().toISOString(), status: targetStatus, notes: `تم التظهير / الدفع إلى: ${destinationInfo}` }]
            } as Check;
        }
        return c;
    });
    setChecks(updated);
    localStorage.setItem("pos_checks", JSON.stringify(updated));

    if (partnerId && partnerType === "SUPPLIER") {
        const supplier = suppliers.find(s => s.id === partnerId);
        if (supplier) {
            const newPayment: SupplierPayment = {
                id: "pay-" + Date.now(),
                amount: check.amount,
                date: new Date().toISOString(),
                paymentSource: "check",
                notes: `تظهير شيك رقم: ${check.checkNumber}`
            };
            updateSupplier({
                ...supplier,
                payments: [...(supplier.payments || []), newPayment]
            });
        }
    }
  };

  // ----------------------
  // Employees & Salaries CRUD
  // ----------------------
  const addEmployee = (e: Omit<Employee, "id">) => {
    const newEmp: Employee = { ...e, id: "emp-" + Date.now() };
    const updated = [...employees, newEmp];
    setEmployees(updated);
    localStorage.setItem("pos_employees", JSON.stringify(updated));
    syncToGoogleSheets("Employees", [newEmp.id, newEmp.name, newEmp.phone, newEmp.email || "", newEmp.role, newEmp.baseSalary, newEmp.hireDate, newEmp.status]);
  };

  const updateEmployee = (e: Employee) => {
    const updated = employees.map(emp => emp.id === e.id ? e : emp);
    setEmployees(updated);
    localStorage.setItem("pos_employees", JSON.stringify(updated));
    syncToGoogleSheets("Employees", [e.id, e.name, e.phone, e.email || "", e.role, e.baseSalary, e.hireDate, e.status]);
  };

  const deleteEmployee = (id: string) => {
    const updated = employees.filter(emp => emp.id !== id);
    setEmployees(updated);
    localStorage.setItem("pos_employees", JSON.stringify(updated));
  };

  const addEmployeePayment = (p: Omit<EmployeePayment, "id" | "date">) => {
    const paymentId = "pay-" + Date.now();
    const paymentDate = new Date().toISOString();
    const newPay: EmployeePayment = { 
      ...p, 
      id: paymentId,
      date: paymentDate
    };
    
    const updatedPayments = [newPay, ...employeePayments];
    setEmployeePayments(updatedPayments);
    localStorage.setItem("pos_employee_payments", JSON.stringify(updatedPayments));
    
    syncToGoogleSheets("EmployeePayments", [
      newPay.id, 
      newPay.employeeId, 
      newPay.employeeName, 
      newPay.amount, 
      newPay.type, 
      newPay.paymentSource, 
      newPay.date, 
      newPay.notes || ""
    ]);

    const expenseTitle = `دفع موظف: ${newPay.employeeName} (${
      newPay.type === "salary" ? "راتب شهري" :
      newPay.type === "advance" ? "سلفة" :
      newPay.type === "bonus" ? "مكافأة" : "خصم مالي"
    }) ${newPay.notes ? `- ${newPay.notes}` : ""}`;
    
    const newExpense: Expense = {
      id: `e-pay-${paymentId}`,
      title: expenseTitle,
      category: "رواتب موظفين",
      amount: newPay.amount,
      date: paymentDate,
      paymentSource: newPay.paymentSource,
      notes: `دفعة للموظف ${newPay.employeeName} - معرف الدفعة: ${paymentId}`
    };

    const updatedExpenses = [newExpense, ...expenses];
    updateStoredExpenses(updatedExpenses);
    syncToGoogleSheets("Expenses", [newExpense.id, newExpense.date, newExpense.category, newExpense.title, newExpense.amount, newExpense.notes || ""]);
  };

  const deleteEmployeePayment = (id: string) => {
    const payment = employeePayments.find(p => p.id === id);
    if (payment) {
      addDeletedTransaction("employee_payment", payment, {
        titleAr: `مسح دفعة راتب/سلفة للموظف: ${payment.employeeName}`,
        titleEn: payment.type,
        referenceCode: payment.id,
        partnerName: payment.employeeName,
        date: payment.date,
        paymentSource: payment.paymentSource,
        notes: payment.notes || ""
      });
    }
    const updatedPayments = employeePayments.filter(pay => pay.id !== id);
    setEmployeePayments(updatedPayments);
    localStorage.setItem("pos_employee_payments", JSON.stringify(updatedPayments));

    const updatedExpenses = expenses.filter(exp => exp.id !== `e-pay-${id}`);
    updateStoredExpenses(updatedExpenses);
  };

  // ----------------------
  // Users CRUD
  // ----------------------
  const addUser = (u: Omit<User, "id"> & { password?: string }) => {
    const newUser: User = { 
      id: "u-" + Date.now(), 
      username: u.username, 
      role: u.role, 
      fullName: u.fullName,
      password: u.password || "password"
    };
    const updated = [...users, newUser];
    setUsers(updated);
    localStorage.setItem("pos_users", JSON.stringify(updated));
  };

  const updateUser = (u: User) => {
    const updated = users.map(usr => usr.id === u.id ? { ...usr, ...u } : usr);
    setUsers(updated);
    localStorage.setItem("pos_users", JSON.stringify(updated));
    // If we edited current logged in user details, update them
    if (currentUser?.id === u.id) {
      const mergedUser = { ...currentUser, ...u };
      setCurrentUser(mergedUser);
      localStorage.setItem("pos_current_user", JSON.stringify(mergedUser));
    }
  };

  const deleteUser = (id: string) => {
    if (id === "u-1") {
      alert("⚠️ لا يمكن إزالة حساب المشرف الرئيسي!");
      return;
    }
    const updated = users.filter(usr => usr.id !== id);
    setUsers(updated);
    localStorage.setItem("pos_users", JSON.stringify(updated));
  };

  // ----------------------
  // CART ACTIONS & CHECKOUT
  // ----------------------
  const addToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          product,
          quantity,
          customDiscount: 0,
          customTaxRate: settings.taxRate
        }
      ];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  };

  const updateCartQty = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const updateCartPrice = (productId: string, price: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, customPrice: price } : item
      )
    );
  };

  const updateCartDiscount = (productId: string, discount: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, customDiscount: Math.min(100, Math.max(0, discount)) } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
    setCartDiscount(0);
  };

  // Compile cart totals
  const getCartTotals = () => {
    let subtotal = 0;
    cart.forEach((item) => {
      const price = item.customPrice !== undefined ? item.customPrice : item.product.price;
      const itemSubtotal = price * item.quantity;
      const itemDiscountAmount = (itemSubtotal * item.customDiscount) / 100;
      subtotal += (itemSubtotal - itemDiscountAmount);
    });

    const discountAmount = (subtotal * cartDiscount) / 100;
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = (taxableAmount * settings.taxRate) / 100;
    const total = taxableAmount + taxAmount;

    return {
      subtotal,
      discountAmount,
      taxAmount,
      total
    };
  };

  const cartTotals = getCartTotals();

  const checkout = (
    paymentMethod: PaymentMethod,
    cashAmountPaid: number,
    cardAmountPaid: number,
    customerId?: string,
    customTotal?: number,
    generalDiscount?: number,
    notes?: string,
    pointsToRedeem?: number
  ): Sale => {
    if (cart.length === 0) {
      throw new Error("سلة البيع فارغة");
    }

    const { subtotal, discountAmount, taxAmount, total: standardTotal } = cartTotals;
    const finalTotal = customTotal !== undefined && customTotal >= 0 ? customTotal : standardTotal;
    const invoiceNumber = "INV-" + Date.now().toString().slice(-7);
    const finalCustId = customerId || "c-1";

    // Build the finalized bill object
    const saleItems = cart.map((item) => ({
      productId: item.id,
      nameAr: item.product.nameAr,
      nameEn: item.product.nameEn,
      price: item.customPrice !== undefined ? item.customPrice : item.product.price,
      quantity: item.quantity,
      discount: item.customDiscount,
      taxRate: item.customTaxRate
    }));

    const newSale: Sale = {
      id: "sale-" + Date.now(),
      invoiceNumber,
      items: saleItems,
      subtotal,
      discountAmount,
      taxAmount,
      total: finalTotal,
      paymentMethod,
      cashAmountPaid: paymentMethod === PaymentMethod.CASH ? finalTotal : (paymentMethod === PaymentMethod.MULTI ? cashAmountPaid : 0),
      cardAmountPaid: paymentMethod === PaymentMethod.CARD ? finalTotal : (paymentMethod === PaymentMethod.MULTI ? cardAmountPaid : 0),
      date: new Date().toISOString(),
      cashier: currentUser ? currentUser.fullName : "كاشير النظام",
      customerId: finalCustId, // generic walk-in by default
      generalDiscount: generalDiscount || 0,
      notes: notes || "",
      pointsToRedeem: pointsToRedeem || 0
    };

    // خصم مستويات المخزون (التحقق أولاً هل الصنف المختار حزمة مركبة أم منتج فردي لضمان الدقة)
    let updatedProducts = [...products];
    cart.forEach((item) => {
      // 🛎️ إذا كان الصنف عبارة عن خدمة، فلا نقوم بخصم أي مخزون له
      if (item.product.isService) {
        return;
      }
      
      // التحقق من نوع المنتج المختار: حزمة مركبة (Bundle) أم منتج فردي (Individual Product)
      if (item.product.isBundle) {
        // 🧩 الحالة الأولى: حزمة مركبة (Bundle) -> نقوم بخصم كميات المنتجات الفرعية المكونة للحزمة
        if (item.product.bundleComponents) {
          item.product.bundleComponents.forEach((comp) => {
            const compIndex = updatedProducts.findIndex(p => p.id === comp.productId);
            if (compIndex > -1) {
              const currentStock = updatedProducts[compIndex].stock;
              const totalDeduction = comp.quantity * item.quantity;
              
              // حفظ كائن المكون للتحقق من التجزئة لاحقاً
              const compProduct = updatedProducts[compIndex];
              
              updatedProducts[compIndex] = {
                ...updatedProducts[compIndex],
                stock: Number(Math.max(0, currentStock - totalDeduction).toFixed(3))
              };

              // إذا كانت السلعة المكونة للحزمة بحد ذاتها منتجاً مجزأً (Portion)، نخصم المقدار من منتجها الرئيسي
              if (compProduct.isPortion && compProduct.parentBulkId && compProduct.portionDeductionQty) {
                const parentIndex = updatedProducts.findIndex(p => p.id === compProduct.parentBulkId);
                if (parentIndex > -1) {
                  const parentCurrentStock = updatedProducts[parentIndex].stock;
                  const parentDeduction = compProduct.portionDeductionQty * totalDeduction;
                  updatedProducts[parentIndex] = {
                    ...updatedProducts[parentIndex],
                    stock: Number(Math.max(0, parentCurrentStock - parentDeduction).toFixed(3))
                  };
                }
              }
            }
          });
        }
        
        // نقوم أيضاً بتحديث مخزون عداد الحزمة ذاتها (كمؤشر مخزون ظاهري للحزمة نفسها)
        const bundleIndex = updatedProducts.findIndex(p => p.id === item.id);
        if (bundleIndex > -1) {
          const currentStock = updatedProducts[bundleIndex].stock;
          updatedProducts[bundleIndex] = {
            ...updatedProducts[bundleIndex],
            stock: Number(Math.max(0, currentStock - item.quantity).toFixed(3))
          };
        }
      } else {
        // 📦 الحالة الثانية: منتج فردي (Individual Product) -> نقوم بخصم مخزون السلعة الفردية مباشرة
        const prodIndex = updatedProducts.findIndex(p => p.id === item.id);
        if (prodIndex > -1) {
          const currentStock = updatedProducts[prodIndex].stock;
          updatedProducts[prodIndex] = {
            ...updatedProducts[prodIndex],
            stock: Number(Math.max(0, currentStock - item.quantity).toFixed(3))
          };
        }

        // 🔍 التحقق الإضافي للتجزئة: هل هذا منتج مجزأ (Portion) من منتج رئيسي آخر؟
        if (item.product.isPortion && item.product.parentBulkId && item.product.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === item.product.parentBulkId);
          if (parentIndex > -1) {
            const parentCurrentStock = updatedProducts[parentIndex].stock;
            const parentDeduction = item.product.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...updatedProducts[parentIndex],
              stock: Number(Math.max(0, parentCurrentStock - parentDeduction).toFixed(3))
            };
          }
        }
      }
    });

    // Update state and persistent cache
    updateStoredProducts(updatedProducts);

    // Update Customer loyalty points if valid customer is selected and is not general walk-in c-1
    if (finalCustId !== "c-1") {
      const activeCust = customers.find(c => c.id === finalCustId);
      if (activeCust) {
        // Earn/Redeem calculation
        const earnedPoints = Math.floor(finalTotal / 10);
        const redeemedPoints = pointsToRedeem || 0;
        const previousPoints = activeCust.loyaltyPoints || 0;
        const newPoints = Math.max(0, previousPoints - redeemedPoints + earnedPoints);
        
        // Save using customer list state mechanics
        const updatedCusts = customers.map(cust => cust.id === finalCustId ? { ...cust, loyaltyPoints: newPoints } : cust);
        setCustomers(updatedCusts);
        localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));
        
        const updatedCustObj = updatedCusts.find(cust => cust.id === finalCustId);
        if (updatedCustObj) {
          writeToCloud("customers", finalCustId, updatedCustObj);
        }
      }
    }
    
    const updatedSales = [newSale, ...sales];
    setSales(updatedSales);
    localStorage.setItem("pos_sales", JSON.stringify(updatedSales));
    syncToGoogleSheets("Sales", [newSale.id, newSale.date, newSale.invoiceNumber, newSale.paymentMethod, newSale.cashier, newSale.total]);

    // Firestore Sync
    writeToCloud("sales", newSale.id, newSale);
    cart.forEach(item => {
      const prod = updatedProducts.find(p => p.id === item.productId);
      if (prod) {
        writeToCloud("products", prod.id, prod);
        if (prod.isPortion && prod.parentBulkId) {
          const parent = updatedProducts.find(p => p.id === prod.parentBulkId);
          if (parent) {
            writeToCloud("products", parent.id, parent);
          }
        }
      }
    });

    // Reset checkout cart
    clearCart();

    return newSale;
  };

  const deleteSale = (saleId: string) => {
    const sale = sales.find(s => s.id === saleId);
    if (!sale) return;

    // Record to deleted transactions bin
    const customer = customers.find(c => c.id === sale.customerId);
    addDeletedTransaction("sale", sale, {
      referenceCode: sale.invoiceNumber,
      partnerName: customer ? customer.name : "زبون نقدي",
      date: sale.date,
      paymentSource: sale.paymentMethod,
      notes: sale.notes || ""
    });

    let updatedProducts = [...products];

    // Revert/Replenish the stock back to products
    sale.items.forEach((item) => {
      const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
      if (prodIndex > -1) {
        const prod = updatedProducts[prodIndex];
        const currentStock = prod.stock;
        updatedProducts[prodIndex] = {
          ...prod,
          stock: Number((currentStock + item.quantity).toFixed(3))
        };

        // If it was a portion item, restore the parent product's stock too
        if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
          if (parentIndex > -1) {
            const parent = updatedProducts[parentIndex];
            const parentCurrentStock = parent.stock;
            const parentAddition = prod.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...parent,
              stock: Number((parentCurrentStock + parentAddition).toFixed(3))
            };
          }
        }
      }
    });

    updateStoredProducts(updatedProducts);

    // Sync reverted products to Firestore
    sale.items.forEach((item) => {
      const prod = updatedProducts.find(p => p.id === item.productId);
      if (prod) {
        writeToCloud("products", prod.id, prod);
        if (prod.isPortion && prod.parentBulkId) {
          const parent = updatedProducts.find(p => p.id === prod.parentBulkId);
          if (parent) {
            writeToCloud("products", parent.id, parent);
          }
        }
      }
    });

    // Revert customer loyalty points if valid customer and not walk-in c-1
    if (sale.customerId && sale.customerId !== "c-1") {
      const activeCust = customers.find(c => c.id === sale.customerId);
      if (activeCust) {
        const earnedPoints = Math.floor(sale.total / 10);
        const previousPoints = activeCust.loyaltyPoints || 0;
        const newPoints = Math.max(0, previousPoints - earnedPoints);
        
        const updatedCusts = customers.map(cust => cust.id === sale.customerId ? { ...cust, loyaltyPoints: newPoints } : cust);
        setCustomers(updatedCusts);
        localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));

        const updatedCustObj = updatedCusts.find(cust => cust.id === sale.customerId);
        if (updatedCustObj) {
          writeToCloud("customers", sale.customerId, updatedCustObj);
        }
      }
    }

    const updatedSales = sales.filter(s => s.id !== saleId);
    setSales(updatedSales);
    localStorage.setItem("pos_sales", JSON.stringify(updatedSales));

    // Firestore Sync deletion
    deleteFromCloud("sales", saleId);
  };

  const returnSale = (saleId: string) => {
    const sale = sales.find(s => s.id === saleId);
    if (!sale || sale.isReturned) return;

    let updatedProducts = [...products];

    // Revert products stock in local state
    sale.items.forEach((item) => {
      const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
      if (prodIndex > -1) {
        const prod = updatedProducts[prodIndex];
        const currentStock = prod.stock;
        updatedProducts[prodIndex] = {
          ...prod,
          stock: Number((currentStock + item.quantity).toFixed(3))
        };

        if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
          if (parentIndex > -1) {
            const parent = updatedProducts[parentIndex];
            const parentCurrentStock = parent.stock;
            const parentAddition = prod.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...parent,
              stock: Number((parentCurrentStock + parentAddition).toFixed(3))
            };
          }
        }
      }
    });

    updateStoredProducts(updatedProducts);

    // Sync reverted products to Firestore
    sale.items.forEach((item) => {
      const prod = updatedProducts.find(p => p.id === item.productId);
      if (prod) {
        writeToCloud("products", prod.id, prod);
        if (prod.isPortion && prod.parentBulkId) {
          const parent = updatedProducts.find(p => p.id === prod.parentBulkId);
          if (parent) {
            writeToCloud("products", parent.id, parent);
          }
        }
      }
    });

    // Revert customer loyalty points if valid customer and not walk-in c-1
    if (sale.customerId && sale.customerId !== "c-1") {
      const activeCust = customers.find(c => c.id === sale.customerId);
      if (activeCust) {
        const earnedPoints = Math.floor(sale.total / 10);
        const previousPoints = activeCust.loyaltyPoints || 0;
        const newPoints = Math.max(0, previousPoints - earnedPoints);
        
        const updatedCusts = customers.map(cust => cust.id === sale.customerId ? { ...cust, loyaltyPoints: newPoints } : cust);
        setCustomers(updatedCusts);
        localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));

        const updatedCustObj = updatedCusts.find(cust => cust.id === sale.customerId);
        if (updatedCustObj) {
          writeToCloud("customers", sale.customerId, updatedCustObj);
        }
      }
    }

    // Flag the invoice sale as returned instead of deleting it!
    const updatedSales = sales.map(s => s.id === saleId ? { ...s, isReturned: true, returnedDate: new Date().toISOString() } : s);
    setSales(updatedSales);
    localStorage.setItem("pos_sales", JSON.stringify(updatedSales));

    // Save/sync returned invoice to cloud
    const updatedSaleObj = updatedSales.find(s => s.id === saleId);
    if (updatedSaleObj) {
      writeToCloud("sales", saleId, updatedSaleObj);
    }
  };

  const updateSale = (updatedSale: Sale) => {
    const oldSale = sales.find(s => s.id === updatedSale.id);
    if (!oldSale) return;

    let updatedProducts = [...products];

    // 1. Revert OLD sale stock
    oldSale.items.forEach((item) => {
      const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
      if (prodIndex > -1) {
        const prod = updatedProducts[prodIndex];
        const currentStock = prod.stock;
        updatedProducts[prodIndex] = {
          ...prod,
          stock: Number((currentStock + item.quantity).toFixed(3))
        };

        if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
          if (parentIndex > -1) {
            const parent = updatedProducts[parentIndex];
            const parentCurrentStock = parent.stock;
            const parentAddition = prod.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...parent,
              stock: Number((parentCurrentStock + parentAddition).toFixed(3))
            };
          }
        }
      }
    });

    // 2. Apply NEW sale stock deduction
    updatedSale.items.forEach((item) => {
      const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
      if (prodIndex > -1) {
        const prod = updatedProducts[prodIndex];
        const currentStock = prod.stock;
        updatedProducts[prodIndex] = {
          ...prod,
          stock: Number(Math.max(0, currentStock - item.quantity).toFixed(3))
        };

        if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
          if (parentIndex > -1) {
            const parent = updatedProducts[parentIndex];
            const parentCurrentStock = parent.stock;
            const parentDeduction = prod.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...parent,
              stock: Number(Math.max(0, parentCurrentStock - parentDeduction).toFixed(3))
            };
          }
        }
      }
    });

    updateStoredProducts(updatedProducts);

    // 3. Revert and re-apply customer loyalty points
    if (oldSale.customerId && oldSale.customerId !== "c-1") {
      const activeCust = customers.find(c => c.id === oldSale.customerId);
      if (activeCust) {
        const oldEarnedPoints = Math.floor(oldSale.total / 10);
        const previousPoints = activeCust.loyaltyPoints || 0;
        let pTemp = Math.max(0, previousPoints - oldEarnedPoints);

        if (updatedSale.customerId === oldSale.customerId) {
          const newEarnedPoints = Math.floor(updatedSale.total / 10);
          pTemp += newEarnedPoints;
          const updatedCusts = customers.map(cust => cust.id === oldSale.customerId ? { ...cust, loyaltyPoints: pTemp } : cust);
          setCustomers(updatedCusts);
          localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));
        } else {
          const updatedCustsTemp = customers.map(cust => cust.id === oldSale.customerId ? { ...cust, loyaltyPoints: pTemp } : cust);
          
          if (updatedSale.customerId && updatedSale.customerId !== "c-1") {
            const newCust = updatedCustsTemp.find(c => c.id === updatedSale.customerId);
            if (newCust) {
              const newEarnedPoints = Math.floor(updatedSale.total / 10);
              const ncPoints = (newCust.loyaltyPoints || 0) + newEarnedPoints;
              const updatedCusts = updatedCustsTemp.map(cust => cust.id === updatedSale.customerId ? { ...cust, loyaltyPoints: ncPoints } : cust);
              setCustomers(updatedCusts);
              localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));
            } else {
              setCustomers(updatedCustsTemp);
              localStorage.setItem("pos_customers", JSON.stringify(updatedCustsTemp));
            }
          } else {
            setCustomers(updatedCustsTemp);
            localStorage.setItem("pos_customers", JSON.stringify(updatedCustsTemp));
          }
        }
      }
    } else if (updatedSale.customerId && updatedSale.customerId !== "c-1") {
      const activeCust = customers.find(c => c.id === updatedSale.customerId);
      if (activeCust) {
        const newEarnedPoints = Math.floor(updatedSale.total / 10);
        const ncPoints = (activeCust.loyaltyPoints || 0) + newEarnedPoints;
        const updatedCusts = customers.map(cust => cust.id === updatedSale.customerId ? { ...cust, loyaltyPoints: ncPoints } : cust);
        setCustomers(updatedCusts);
        localStorage.setItem("pos_customers", JSON.stringify(updatedCusts));
      }
    }

    // 4. Update the sale in the list
    const updatedSales = sales.map(s => s.id === updatedSale.id ? updatedSale : s);
    setSales(updatedSales);
    localStorage.setItem("pos_sales", JSON.stringify(updatedSales));

    // Cloud syncing
    writeToCloud("sales", updatedSale.id, updatedSale);

    // Sync changed product inventories
    updatedProducts.forEach((prod) => {
      const inOld = oldSale.items.some(item => item.productId === prod.id);
      const inNew = updatedSale.items.some(item => item.productId === prod.id);
      if (inOld || inNew) {
        writeToCloud("products", prod.id, prod);
        if (prod.isPortion && prod.parentBulkId) {
          const parent = updatedProducts.find(p => p.id === prod.parentBulkId);
          if (parent) {
            writeToCloud("products", parent.id, parent);
          }
        }
      }
    });

    // Sync updated customer profiles
    const newestCustsStr = localStorage.getItem("pos_customers");
    if (newestCustsStr) {
      try {
        const newestCusts = JSON.parse(newestCustsStr) as Customer[];
        if (oldSale.customerId && oldSale.customerId !== "c-1") {
          const matchCust = newestCusts.find(c => c.id === oldSale.customerId);
          if (matchCust) {
            writeToCloud("customers", oldSale.customerId, matchCust);
          }
        }
        if (updatedSale.customerId && updatedSale.customerId !== "c-1" && updatedSale.customerId !== oldSale.customerId) {
          const matchCust = newestCusts.find(c => c.id === updatedSale.customerId);
          if (matchCust) {
            writeToCloud("customers", updatedSale.customerId, matchCust);
          }
        }
      } catch (err) {
        console.error("Failed to parse newest customers in updateSale sync:", err);
      }
    }
  };

  // ==========================================
  // Suspended Invoices Management (تعليق الفواتير)
  // ==========================================
  const suspendInvoice = (notes?: string) => {
    if (cart.length === 0) {
      throw new Error("سلة البيع فارغة، لا يمكن تعليق فاتورة فارغة");
    }
    const newSuspended: SuspendedInvoice = {
      id: "susp-" + Date.now(),
      notes: notes || "",
      cart: [...cart],
      cartDiscount,
      customerId: undefined,
      date: new Date().toISOString()
    };
    const updated = [newSuspended, ...suspendedInvoices];
    setSuspendedInvoices(updated);
    localStorage.setItem("pos_suspended_invoices", JSON.stringify(updated));
    clearCart();
    setCartDiscount(0);
  };

  const restoreSuspendedInvoice = (id: string) => {
    const target = suspendedInvoices.find(s => s.id === id);
    if (!target) return;
    setCart(target.cart);
    setCartDiscount(target.cartDiscount);
    // Remove the suspended invoice from list once restored to active cart
    const updated = suspendedInvoices.filter(s => s.id !== id);
    setSuspendedInvoices(updated);
    localStorage.setItem("pos_suspended_invoices", JSON.stringify(updated));
  };

  const deleteSuspendedInvoice = (id: string) => {
    const updated = suspendedInvoices.filter(s => s.id !== id);
    setSuspendedInvoices(updated);
    localStorage.setItem("pos_suspended_invoices", JSON.stringify(updated));
  };


  // ==========================================
  // Shipping & Financial Reconciliation (إدارة الشحن والتسويات)
  // ==========================================
  const deductStockForShippingOrder = (items: ShippingOrderItem[], productsList: Product[]): Product[] => {
    let updatedProducts = [...productsList];
    items.forEach((item) => {
      const prod = updatedProducts.find(p => p.id === item.productId);
      if (!prod) return;

      if (prod.isService) {
        return;
      }

      if (prod.isBundle) {
        if (prod.bundleComponents) {
          prod.bundleComponents.forEach((comp) => {
            const compIndex = updatedProducts.findIndex(p => p.id === comp.productId);
            if (compIndex > -1) {
              const currentStock = updatedProducts[compIndex].stock;
              const totalDeduction = comp.quantity * item.quantity;
              const compProduct = updatedProducts[compIndex];

              updatedProducts[compIndex] = {
                ...updatedProducts[compIndex],
                stock: Number(Math.max(0, currentStock - totalDeduction).toFixed(3))
              };

              if (compProduct.isPortion && compProduct.parentBulkId && compProduct.portionDeductionQty) {
                const parentIndex = updatedProducts.findIndex(p => p.id === compProduct.parentBulkId);
                if (parentIndex > -1) {
                  const parentCurrentStock = updatedProducts[parentIndex].stock;
                  const parentDeduction = compProduct.portionDeductionQty * totalDeduction;
                  updatedProducts[parentIndex] = {
                    ...updatedProducts[parentIndex],
                    stock: Number(Math.max(0, parentCurrentStock - parentDeduction).toFixed(3))
                  };
                }
              }
            }
          });
        }

        const bundleIndex = updatedProducts.findIndex(p => p.id === prod.id);
        if (bundleIndex > -1) {
          const currentStock = updatedProducts[bundleIndex].stock;
          updatedProducts[bundleIndex] = {
            ...updatedProducts[bundleIndex],
            stock: Number(Math.max(0, currentStock - item.quantity).toFixed(3))
          };
        }
      } else {
        const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
        if (prodIndex > -1) {
          const currentStock = updatedProducts[prodIndex].stock;
          updatedProducts[prodIndex] = {
            ...updatedProducts[prodIndex],
            stock: Number(Math.max(0, currentStock - item.quantity).toFixed(3))
          };
        }

        if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
          if (parentIndex > -1) {
            const parentCurrentStock = updatedProducts[parentIndex].stock;
            const parentDeduction = prod.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...updatedProducts[parentIndex],
              stock: Number(Math.max(0, parentCurrentStock - parentDeduction).toFixed(3))
            };
          }
        }
      }
    });
    return updatedProducts;
  };

  const replenishStockForShippingOrder = (items: ShippingOrderItem[], productsList: Product[]): Product[] => {
    let updatedProducts = [...productsList];
    items.forEach((item) => {
      const prod = updatedProducts.find(p => p.id === item.productId);
      if (!prod) {
        const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
        if (prodIndex > -1) {
          updatedProducts[prodIndex] = {
            ...updatedProducts[prodIndex],
            stock: Number((updatedProducts[prodIndex].stock + item.quantity).toFixed(3))
          };
        }
        return;
      }

      if (prod.isService) {
        return;
      }

      if (prod.isBundle) {
        if (prod.bundleComponents) {
          prod.bundleComponents.forEach((comp) => {
            const compIndex = updatedProducts.findIndex(p => p.id === comp.productId);
            if (compIndex > -1) {
              const currentStock = updatedProducts[compIndex].stock;
              const totalReplenishment = comp.quantity * item.quantity;
              const compProduct = updatedProducts[compIndex];

              updatedProducts[compIndex] = {
                ...updatedProducts[compIndex],
                stock: Number((currentStock + totalReplenishment).toFixed(3))
              };

              if (compProduct.isPortion && compProduct.parentBulkId && compProduct.portionDeductionQty) {
                const parentIndex = updatedProducts.findIndex(p => p.id === compProduct.parentBulkId);
                if (parentIndex > -1) {
                  const parentCurrentStock = updatedProducts[parentIndex].stock;
                  const parentReplenishment = compProduct.portionDeductionQty * totalReplenishment;
                  updatedProducts[parentIndex] = {
                    ...updatedProducts[parentIndex],
                    stock: Number((parentCurrentStock + parentReplenishment).toFixed(3))
                  };
                }
              }
            }
          });
        }

        const bundleIndex = updatedProducts.findIndex(p => p.id === prod.id);
        if (bundleIndex > -1) {
          const currentStock = updatedProducts[bundleIndex].stock;
          updatedProducts[bundleIndex] = {
            ...updatedProducts[bundleIndex],
            stock: Number((currentStock + item.quantity).toFixed(3))
          };
        }
      } else {
        const prodIndex = updatedProducts.findIndex(p => p.id === item.productId);
        if (prodIndex > -1) {
          const currentStock = updatedProducts[prodIndex].stock;
          updatedProducts[prodIndex] = {
            ...updatedProducts[prodIndex],
            stock: Number((currentStock + item.quantity).toFixed(3))
          };
        }

        if (prod.isPortion && prod.parentBulkId && prod.portionDeductionQty) {
          const parentIndex = updatedProducts.findIndex(p => p.id === prod.parentBulkId);
          if (parentIndex > -1) {
            const parentCurrentStock = updatedProducts[parentIndex].stock;
            const parentReplenishment = prod.portionDeductionQty * item.quantity;
            updatedProducts[parentIndex] = {
              ...updatedProducts[parentIndex],
              stock: Number((parentCurrentStock + parentReplenishment).toFixed(3))
            };
          }
        }
      }
    });
    return updatedProducts;
  };

  const addShippingOrder = (order: ShippingOrder) => {
    const updated = [order, ...shippingOrders];
    setShippingOrders(updated);
    localStorage.setItem("pos_shipping_orders", JSON.stringify(updated));

    // Deduct stock levels correctly
    if (order.items && order.items.length > 0) {
      const updatedProducts = deductStockForShippingOrder(order.items, products);
      setProducts(updatedProducts);
      localStorage.setItem("pos_products", JSON.stringify(updatedProducts));
    }
  };

  const updateShippingOrder = (order: ShippingOrder) => {
    // Determine the expectedNet dynamically based on the paymentCollectionType and delivery status:
    // If status is FULLY_RETURNED or LOST, expectedNet is 0 from the company perspective
    let expectedNet = order.expectedNet;
    if (order.status === ShippingOrderStatus.FULLY_RETURNED || order.status === ShippingOrderStatus.LOST) {
      expectedNet = 0;
    } else {
      if (order.paymentCollectionType === "bank_transfer_goods_only") {
        // Customer paid goods directly to shop. Customer pays driver only for shipping. Courier owes us 0.
        expectedNet = 0;
      } else if (order.paymentCollectionType === "bank_transfer_goods_and_shipping") {
        // Customer paid goods + shipping prepaid to shop. Driver collects 0 from customer.
        // We owe the courier the shipping fees. Thus, expected net from courier is negative shippingCost.
        expectedNet = -order.shippingCost;
      } else {
        // Standard COD option
        expectedNet = order.shippingCostBorneBy === "shop" 
          ? order.parcelValue - order.shippingCost 
          : order.parcelValue;
      }
    }

    // Determine discrepancy and reconciliationStatus dynamically:
    let discrepancy = order.discrepancy || 0;
    let reconciliationStatus = order.reconciliationStatus;

    if (order.status === ShippingOrderStatus.FULLY_RETURNED || order.status === ShippingOrderStatus.LOST) {
      discrepancy = 0;
      reconciliationStatus = ReconciliationStatus.SUCCESS;
    } else if (order.receivedAmount !== undefined) {
      discrepancy = order.receivedAmount - expectedNet;
      reconciliationStatus = Math.abs(discrepancy) < 0.05 
        ? ReconciliationStatus.SUCCESS 
        : ReconciliationStatus.DISCREPANCY;
    } else {
      discrepancy = 0;
      reconciliationStatus = ReconciliationStatus.PENDING;
    }

    const resolvedOrder: ShippingOrder = {
      ...order,
      expectedNet,
      discrepancy,
      reconciliationStatus,
    };

    // Handle inventory replenishment and expenses if status changes to FULLY_RETURNED manually
    const prevOrder = shippingOrders.find(o => o.trackingNumber === order.trackingNumber);
    if (prevOrder && prevOrder.status !== ShippingOrderStatus.FULLY_RETURNED && resolvedOrder.status === ShippingOrderStatus.FULLY_RETURNED) {
      // Replenish stock correctly using our advanced replenish helper (handles bundles and portions)
      if (resolvedOrder.items && resolvedOrder.items.length > 0) {
        const updatedProducts = replenishStockForShippingOrder(resolvedOrder.items, products);
        setProducts(updatedProducts);
        localStorage.setItem("pos_products", JSON.stringify(updatedProducts));
      }

      // Record shipping cost as expense if not already done
      if (!resolvedOrder.expenseRecorded && resolvedOrder.shippingCost > 0) {
        const expenseTitle = `خسارة توصيل شحنة مرتجعة: ${resolvedOrder.trackingNumber}`;
        const newExp: Expense = {
          id: "exp-" + Date.now() + "-" + Math.random().toString(36).slice(-4),
          title: expenseTitle,
          category: "مصاريف نثرية أخرى",
          amount: resolvedOrder.shippingCost,
          date: new Date().toISOString(),
          notes: `نظام تسوية الشحن - العميل: ${resolvedOrder.customerName}`
        };
        setExpenses(prevExpenses => {
          const updatedExpenses = [...prevExpenses, newExp];
          localStorage.setItem("pos_expenses", JSON.stringify(updatedExpenses));
          return updatedExpenses;
        });
        resolvedOrder.expenseRecorded = true;
      }
    }

    const updated = shippingOrders.map(o => o.trackingNumber === order.trackingNumber ? resolvedOrder : o);
    setShippingOrders(updated);
    localStorage.setItem("pos_shipping_orders", JSON.stringify(updated));
  };

  const deleteShippingOrder = (trackingNumber: string) => {
    const updated = shippingOrders.filter(o => o.trackingNumber !== trackingNumber);
    setShippingOrders(updated);
    localStorage.setItem("pos_shipping_orders", JSON.stringify(updated));
  };

  const importShippingListFromCsv = (csvContent: string) => {
    let matched = 0;
    let discrepancies = 0;
    const errors: string[] = [];

    // Parse CSV rows
    const lines = csvContent.split("\n");
    if (lines.length <= 1) {
      return { matched, discrepancies, errors: ["الملف المرفوع فارغ أو غير صالح"] };
    }

    const updatedShipments = [...shippingOrders];
    const newExpensesToCommit: Expense[] = [];
    const allReturnedItems: ShippingOrderItem[] = [];

    let currentExpenses = [...expenses];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      // Split by comma respecting quotes
      const cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(s => s.replace(/^"|"$/g, "").trim());
      if (cols.length < 2) continue;

      const trackingNo = cols[0];
      const statusRaw = cols[1]?.toLowerCase() || "";
      const receivedAmtStr = cols[2] || "0";
      const settlementNotes = cols[3] || "";

      if (!trackingNo) continue;

      const targetIdx = updatedShipments.findIndex(s => s.trackingNumber.trim() === trackingNo.trim());
      if (targetIdx === -1) {
        errors.push(`رقم التتبع "${trackingNo}" غير موجود في قاعدة بيانات البرنامج.`);
        continue;
      }

      const order = updatedShipments[targetIdx];
      const receivedAmount = parseFloat(receivedAmtStr) || 0;

      let finalStatus = order.status;
      let finalPaymentStatus = order.paymentStatus;
      let finalReconciliationStatus = order.reconciliationStatus;
      let finalExpectedNet = order.expectedNet;

      let orderStatusInput = ShippingOrderStatus.UNDER_DELIVERY;
      if (statusRaw.includes("تسليم") || statusRaw.includes("deliver") || statusRaw.includes("مغلق") || statusRaw.includes("success") || statusRaw.includes("تم التسليم")) {
        orderStatusInput = ShippingOrderStatus.DELIVERED;
      } else if (statusRaw.includes("مرتجع") || statusRaw.includes("return")) {
        orderStatusInput = ShippingOrderStatus.FULLY_RETURNED;
      } else if (statusRaw.includes("مفقود") || statusRaw.includes("lost") || statusRaw.includes("تالف") || statusRaw.includes("damage")) {
        orderStatusInput = ShippingOrderStatus.LOST;
      }

      if (orderStatusInput === ShippingOrderStatus.DELIVERED) {
        if (Math.abs(receivedAmount - order.expectedNet) < 0.05) {
          finalStatus = ShippingOrderStatus.DELIVERED;
          finalPaymentStatus = ShippingPaymentStatus.RECEIVED;
          finalReconciliationStatus = ReconciliationStatus.SUCCESS;
          matched++;
        } else {
          finalStatus = ShippingOrderStatus.DELIVERED;
          finalPaymentStatus = ShippingPaymentStatus.PROCESSING;
          finalReconciliationStatus = ReconciliationStatus.DISCREPANCY;
          discrepancies++;
        }
      } else if (orderStatusInput === ShippingOrderStatus.FULLY_RETURNED || orderStatusInput === ShippingOrderStatus.LOST) {
        finalStatus = orderStatusInput;
        finalExpectedNet = 0;
        finalPaymentStatus = ShippingPaymentStatus.RECEIVED;
        finalReconciliationStatus = ReconciliationStatus.SUCCESS;
        matched++;

        if (!order.expenseRecorded && order.shippingCost > 0) {
          const expenseTitle = `خسارة توصيل شحنة مرتجعة: ${order.trackingNumber}`;
          const newExp: Expense = {
            id: "exp-" + Date.now() + "-" + Math.random().toString(36).slice(-4),
            title: expenseTitle,
            category: "مصاريف نثرية أخرى",
            amount: order.shippingCost,
            date: new Date().toISOString(),
            notes: `نظام تسوية الشحن - العميل: ${order.customerName}`
          };
          newExpensesToCommit.push(newExp);
          order.expenseRecorded = true;
        }

        const wasAlreadyReturned = order.status === ShippingOrderStatus.FULLY_RETURNED;
        if (orderStatusInput === ShippingOrderStatus.FULLY_RETURNED && !wasAlreadyReturned) {
          if (order.items && order.items.length > 0) {
            allReturnedItems.push(...order.items);
          }
        }
      }

      updatedShipments[targetIdx] = {
        ...order,
        status: finalStatus,
        paymentStatus: finalPaymentStatus,
        reconciliationStatus: finalReconciliationStatus,
        receivedAmount,
        discrepancy: receivedAmount - finalExpectedNet,
        settlementDate: new Date().toISOString(),
        notes: settlementNotes || order.notes,
        expenseRecorded: order.expenseRecorded
      };
    }

    setShippingOrders(updatedShipments);
    localStorage.setItem("pos_shipping_orders", JSON.stringify(updatedShipments));

    if (newExpensesToCommit.length > 0) {
      const updatedExpenses = [...currentExpenses, ...newExpensesToCommit];
      setExpenses(updatedExpenses);
      localStorage.setItem("pos_expenses", JSON.stringify(updatedExpenses));
    }

    if (allReturnedItems.length > 0) {
      const updatedProducts = replenishStockForShippingOrder(allReturnedItems, products);
      setProducts(updatedProducts);
      localStorage.setItem("pos_products", JSON.stringify(updatedProducts));
    }

    return { matched, discrepancies, errors };
  };

  return (
    <PosContext.Provider value={{
      currentUser, users, products, customers, suppliers, expenses, sales, purchaseOrders, settings, cart, cartTotals, cartDiscount, setCartDiscount,
      login, logout,
      addProduct, updateProduct, deleteProduct, importProductsCsv, renameCategory, deleteCategory,
      customCategories, categoryPrefixes, updateCategoryPrefix, addCategory,
      addCustomer, updateCustomer, deleteCustomer,
      addSupplier, updateSupplier, deleteSupplier, deleteSupplierPayment, addPurchaseOrder,
      addExpense, updateExpense, deleteExpense,
      expenseCategories, addExpenseCategory, updateExpenseCategory, deleteExpenseCategory,
      addToCart, removeFromCart, updateCartQty, updateCartPrice, updateCartDiscount, clearCart, checkout,
      deleteSale, updateSale, returnSale,
      suspendedInvoices, suspendInvoice, restoreSuspendedInvoice, deleteSuspendedInvoice,
      shippingOrders, addShippingOrder, updateShippingOrder, deleteShippingOrder, importShippingListFromCsv,
      shippingCompanies, addShippingCompany, updateShippingCompany, deleteShippingCompany,
      updateSettings, addUser, updateUser, deleteUser,
      damagedItems, addDamagedItem, deleteDamagedItem,
      checks, addCheck, updateCheck, deleteCheck, markCheckCleared, rejectCheck, transferCheck,
      employees, addEmployee, updateEmployee, deleteEmployee,
      employeePayments, addEmployeePayment, deleteEmployeePayment,
      deletedTransactions, restoreTransaction, clearDeletedTransactions, permanentlyDeleteTransaction,
      resetSystemForTesting,
      isOnline, pendingSyncs, isSyncing, syncPendingData, deletePendingSync,
      cashBalance, bankBalance, updateBalances
    }}>
      {children}
    </PosContext.Provider>
  );
};

export const usePos = () => {
  const context = useContext(PosContext);
  if (!context) {
    throw new Error("usePos must be used within a PosProvider");
  }
  return context;
};
