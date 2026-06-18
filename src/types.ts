/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum UserRole {
  ADMIN = "admin",
  CASHIER = "cashier"
}

export interface User {
  id: string;
  username: string;
  password?: string;
  role: UserRole;
  fullName: string;
}

export interface Product {
  id: string;
  barcode: string;
  externalBarcode?: string; // الباركود الإضافي الاختياري للصنف
  nameAr: string;
  nameEn: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  minStockAlert: number;
  image?: string; // base64 string
  supplierId?: string; // linked supplier id
  isBundle?: boolean; // whether this is a compound/composite bundle product
  bundleComponents?: { productId: string; quantity: number }[]; // the subcomponents list
  unitType?: "kg" | "liter" | "piece"; // نوع المنتج (كيلو، لتر، عدد)
  isPortion?: boolean; // هل هذا منتج مجزأ من منتج رئيسي؟
  parentBulkId?: string; // معرف المنتج الرئيسي (الكل)
  portionDeductionQty?: number; // مقدار الخصم من المنتج الرئيسي عند بيع هذا المنتج المجزأ
  isService?: boolean; // هل الصنف عبارة عن خدمة (مثل تقليم الأشجار، استشارات)؟
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  loyaltyPoints?: number; // نقاط الولاء للعميل
  debtLimit?: number; // حد المديونية للزبون
  debtDueDate?: string; // تاريخ استحقاق الدين على الزبون
}

export interface SupplierPayment {
  id: string;
  amount: number;
  discount?: number;
  date: string;
  paymentSource: "cashier" | "vault" | "bank" | "cash" | "card" | "check";
  notes?: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email: string;
  company: string;
  payments?: SupplierPayment[]; // كشف الدفعات المسددة لتسوية الحساب
  debtLimit?: number; // حد الديون المسموحة من المورد
  debtDueDate?: string; // تاريخ استحقاق تسديد المورد
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  notes?: string;
  paymentSource?: "cashier" | "vault" | "bank" | "check";
}

export interface ExpenseCategory {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface CartItem {
  id: string; // matches product ID
  product: Product;
  quantity: number;
  customDiscount: number; // percentage
  customTaxRate: number; // percentage
  customPrice?: number;
}

export enum PaymentMethod {
  CASH = "cash",
  CARD = "card",
  MULTI = "multi",
  CHECK = "check"
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  items: {
    productId: string;
    nameAr: string;
    nameEn: string;
    price: number;
    quantity: number;
    discount: number;
    taxRate: number;
  }[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  cashAmountPaid?: number;
  cardAmountPaid?: number;
  date: string;
  cashier: string;
  customerId?: string;
  generalDiscount?: number; // الخصم العام المطبق على كامل الفاتورة
  notes?: string; // ملاحظات الفاتورة قبل الطباعة
  pointsToRedeem?: number; // نقاط الولاء المستبدلة بالفاتورة
  isReturned?: boolean; // هل الفاتورة مرتجعة بالكامل
  returnedDate?: string; // تاريخ الإرجاع بنظام المرتجعات
}

export interface SuspendedInvoice {
  id: string;
  notes?: string;
  cart: CartItem[];
  cartDiscount: number;
  customerId?: string;
  date: string;
}

export enum ShippingOrderStatus {
  UNDER_DELIVERY = "under_delivery", // قيد التوصيل
  DELIVERED = "delivered", // تم التسليم
  PARTIAL_RETURN = "partial_return", // مرتجع جزئي
  FULLY_RETURNED = "fully_returned", // مرتجع كامل
  LOST = "lost" // مفقود
}

export enum ShippingPaymentStatus {
  NOT_COLLECTED = "not_collected", // لم يتم التحصيل
  PROCESSING = "processing", // تم التحصيل وقيد الانتظار
  RECEIVED = "received" // تم استلام المبلغ في التصفية
}

export enum ReconciliationStatus {
  PENDING = "pending", // معلق
  SUCCESS = "success", // مغلق ومسدد (مطابقة تامة)
  DISCREPANCY = "discrepancy" // فروقات مالية بحاجة لمراجعة
}

export interface ShippingOrderItem {
  productId: string;
  nameAr: string;
  nameEn: string;
  quantity: number;
  price: number;
}

export interface ShippingCompanyPayment {
  id: string;
  amount: number;
  date: string;
  notes?: string;
  isBatchSettlement?: boolean;
  depositSource?: "cashier" | "vault" | "bank";
}

export interface ShippingCompany {
  id: string;
  name: string;
  phone: string;
  address?: string;
  defaultCost?: number;
  payments?: ShippingCompanyPayment[]; // كشف المدفوعات المستلمة لتسوية الحساب
}

export interface ShippingOrder {
  trackingNumber: string; // رقم تتبع الشحنة فريد ومطابق لشركة التوصيل
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  parcelValue: number; // قيمة الطرد الأساسية شاملة السلع
  shippingCost: number; // تكلفة الشحن المقررة من شركة الشحن
  expectedNet: number; // صافي المبلغ المتوقع استلامه (parcelValue - shippingCost)
  shippingCostBorneBy?: "customer" | "shop"; // الجهة التي تتحمل تكلفة الشحن: على الزبون أو على المحل
  receivedAmount?: number; // المبلغ الفعلي المستلم من كشف شركة التوصيل
  discrepancy?: number; // قيمة الفرق المالي في التصفية
  status: ShippingOrderStatus; // حالة الطرد بالبرنامج
  paymentStatus: ShippingPaymentStatus; // حالة تحصيل الدفع من شركة الشحن
  reconciliationStatus: ReconciliationStatus; // حالة المطابقة والتسوية
  items: ShippingOrderItem[]; // السلع المتضمنة في الطرد لتحديث المخزون بنجاح عند المرتجع
  date: string; // تاريخ الشحنة والطلب
  notes?: string; // أي ملاحظات إدارية
  settlementDate?: string; // تاريخ التصفية والمطابقة الفعلي
  shippingCompanyId?: string; // الشركة المسؤولة عن الشحن
  shippingCompanyName?: string; // اسم شركة الشحن المخزن اختياريا
  expenseRecorded?: boolean; // هل تم تسجيل رسوم شحن هذا الطرد كمصروف في الحسابات عند استرجاعه؟
  paymentCollectionType?: "cod" | "bank_transfer_goods_only" | "bank_transfer_goods_and_shipping"; // نوع الدفع والتحصيل: COD أو تحويل بنكي (بضائع فقط أو بضائع+شحن)
  depositSource?: "cashier" | "vault" | "bank"; // مكان إيداع تحصيل شركات الشحن
}

export interface AppSettings {
  storeName: string;
  storePhone: string;
  storeAddress: string;
  storeLogo?: string; // base64 representation
  googleSheetId?: string; // رابط أو ID ملف جوجل شيت
  taxRate: number; // default system tax rate percentage
  currency: string; // e.g. "SAR", "USD", "EGP"
  printMode: "thermal" | "a4"; // receipt size layout vs standard page
  theme: "classic" | "earthy" | "acid" | "dark"; // السمة المختارة
  posViewStyle?: "classic" | "compact"; // نمط عرض المنتجات في الكاشير
  enableMultiCurrency?: boolean; // تفعيل تعدد العملات
  enableCloudSync?: boolean; // تفعيل المزامنة السحابية الفورية
  cloudSyncCode?: string; // رمز المزامنة السحابية الخاص بالمتجر
  foreignCurrency?: string; // العملة الأجنبية الإضافية (مثال: USD, EUR)
  exchangeRate?: number; // سعر الصرف: كم يعادل 1 من العملة الأجنبية بالعملة المحلية (مثلا: 1 دولار = 3.75 ريال)
  foreignCurrenciesList?: {
    code: string;
    symbol: string;
    nameAr: string;
    rate: number;
    enabled: boolean;
  }[];
}

export interface PurchaseOrderItem {
  productId?: string;
  barcode: string;
  nameAr: string;
  nameEn: string;
  category: string;
  price: number; // selling price
  cost: number;  // purchase/cost unit price
  quantity: number; // purchase quantity
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierCompany: string;
  items: PurchaseOrderItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  date: string;
  notes?: string;
  paymentSource?: "cashier" | "vault" | "bank" | "mixed" | "cash" | "card" | "mixed_cash_vault";
  cashPaid?: number;
  cardPaid?: number;
  vaultPaid?: number;
}

export interface DamagedItem {
  id: string;
  productId: string;
  productBarcode: string;
  productNameAr: string;
  productNameEn: string;
  quantity: number;
  cost: number; // cost per piece
  totalCost: number; // cost * quantity
  reason?: string; // سبب التلف (مثل: منتهي الصلاحية، مكسور...)
  date: string;
  cashierName?: string;
}

export interface CashAuditLog {
  id: string;
  auditDate: string; // ISO date
  periodType: "day" | "week" | "custom";
  dateFrom: string;
  dateTo: string;
  expectedCash: number;
  expectedCard: number;
  countedCash: number;
  countedCard: number;
  cashDiscrepancy: number; // countedCash - expectedCash
  cardDiscrepancy: number; // countedCard - expectedCard
  notes?: string;
  cashierName: string;
}

export interface Employee {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: string;
  baseSalary: number;
  hireDate: string;
  status: "active" | "inactive";
}

export interface EmployeePayment {
  id: string;
  employeeId: string;
  employeeName: string;
  amount: number;
  type: "salary" | "advance" | "bonus" | "deduction"; // راتب، سلفة، مكافأة، خصم
  paymentSource: "cashier" | "vault" | "bank" | "check"; // الكاش (cashier)، الخزنة (vault)، البنك (bank)
  date: string;
  notes?: string;
}

export interface PendingSyncItem {
  id: string;
  sheetName: string;
  data: any[];
  dateAdded: string;
  actionType: "Sales" | "Expenses" | "Purchases" | "EmployeePayments" | "Employees";
}

export type InboundCheckStatus = "PENDING" | "UNDER_COLLECTION" | "CLEARED" | "REJECTED" | "ENDORSED_TO_SUPPLIER" | "ENDORSED_TO_EMPLOYEE" | "ENDORSED_TO_OTHER";
export type OutboundCheckStatus = "ISSUED" | "CLEARED";

export interface CheckStatusLog {
  date: string;
  status: InboundCheckStatus | OutboundCheckStatus;
  notes?: string;
}

export interface Check {
  id: string;
  type: "INCOMING" | "OUTGOING";
  partnerId?: string; // Customer ID (for INCOMING) or Supplier/Employee ID (for OUTGOING)
  amount: number;
  bankName: string; // Drawer Bank
  checkNumber: string;
  dueDate: string; // ISO date
  notes?: string;
  imageUrl?: string; // For the photo, base64 if local
  targetAccount?: "CASH" | "BANK" | "VAULT"; // Used when cleared
  status: InboundCheckStatus | OutboundCheckStatus;
  rejectionNotes?: string;
  rejectionFee?: number; // Bank rejection fee
  transferredToPartnerId?: string; // Supplier ID or Employee ID (if endorsed)
  statusHistory: CheckStatusLog[];
}

export interface DeletedTransaction {
  id: string;
  type: "cheque" | "sale" | "expense" | "employee_payment" | "supplier_payment";
  deletedAt: string;
  amount: number;
  originalData: any;
  meta: {
    titleAr?: string;
    titleEn?: string;
    referenceCode?: string; // invoice Number, cheque number, payment ID, etc.
    partnerName?: string;  // supplier name, employee name, customer name, etc.
    date?: string;         // original date of the transaction
    paymentSource?: string;
    notes?: string;
    extraId?: string;       // e.g. supplierId for supplier payment
  };
  deletedBy?: string;
}





