/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { GlassInput } from "../components/GlassInput";
import { 
  ShippingOrder, ShippingOrderStatus, ShippingPaymentStatus, ReconciliationStatus, ShippingOrderItem
} from "../types";
import { 
  Truck, UploadCloud, ClipboardCheck, AlertTriangle, CheckCircle2, 
  Info, Trash2, Edit2, Search, PlusCircle, Check, FileSpreadsheet, Sparkles,
  Minus, Plus, ShoppingCart
} from "lucide-react";

export const ShippingReconciliation: React.FC = () => {
  const { 
    shippingOrders, addShippingOrder, updateShippingOrder, deleteShippingOrder, 
    importShippingListFromCsv, products, settings,
    shippingCompanies, addShippingCompany, updateShippingCompany, deleteShippingCompany,
    cashBalance, bankBalance, updateBalances
  } = usePos();
  const { language } = useLanguage();

  // Auto-select newly added company if the list grows
  const prevCompaniesCount = useRef(shippingCompanies.length);
  useEffect(() => {
    if (shippingCompanies.length > prevCompaniesCount.current) {
      const lastComp = shippingCompanies[shippingCompanies.length - 1];
      if (lastComp) {
        setSelectedShippingCompanyId(lastComp.id);
        if (lastComp.defaultCost !== undefined) {
          setShippingFee(lastComp.defaultCost.toString());
        }
      }
    }
    prevCompaniesCount.current = shippingCompanies.length;
  }, [shippingCompanies]);

  // Active view tabs
  const [activeTab, setActiveTab] = useState<"database" | "reconcile" | "new_order" | "companies">("database");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Multi-select for batch collection
  const [selectedOrderNums, setSelectedOrderNums] = useState<string[]>([]);
  const [showBulkSettlementModal, setShowBulkSettlementModal] = useState(false);
  const [bulkDepositSource, setBulkDepositSource] = useState<"cashier" | "vault" | "bank">("cashier");
  const [bulkNotes, setBulkNotes] = useState("");
  const [companyCollectionTab, setCompanyCollectionTab] = useState<"batch" | "manual">("batch");
  const [companyBatchSelectedOrders, setCompanyBatchSelectedOrders] = useState<string[]>([]);

  // Bulk Import States
  const [csvText, setCsvText] = useState("");
  const [importFeedback, setImportFeedback] = useState<{
    success: boolean;
    message: string;
    stats?: {
      processed: number;
      matched: number;
      discrepancies: number;
      errors: string[];
    }
  } | null>(null);

  // Manual Shipping Order Entry States
  const [trackingNumber, setTrackingNumber] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [productValue, setProductValue] = useState("");
  const [shippingFee, setShippingFee] = useState("15"); // default shipping cost
  const [shippingCostBorneBy, setShippingCostBorneBy] = useState<"customer" | "shop">("customer");
  const [newOrderPaymentCollectionType, setNewOrderPaymentCollectionType] = useState<"cod" | "bank_transfer_goods_only" | "bank_transfer_goods_and_shipping">("cod");
  const [selectedShippingCompanyId, setSelectedShippingCompanyId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [productQty, setProductQty] = useState("1");
  const [orderItems, setOrderItems] = useState<{ productId: string; name: string; qty: number; value: number }[]>([]);

  // POS-like attach catalog states
  const [attachSearchTerm, setAttachSearchTerm] = useState("");
  const [attachSelectedCategory, setAttachSelectedCategory] = useState("all");

  // Shipping Company form states
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [editingCompany, setEditingCompany] = useState<any | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyDefaultCost, setCompanyDefaultCost] = useState("20");

  // Detailed payment collection settlement modal states
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{
    type: 'order' | 'company' | 'payment';
    id: string;
    name: string;
    extraId?: string;
  } | null>(null);

  const [settlementModalOrder, setSettlementModalOrder] = useState<any | null>(null);
  const [actualReceivedAmt, setActualReceivedAmt] = useState("");
  const [settlementPaymentStatus, setSettlementPaymentStatus] = useState<ShippingPaymentStatus>(ShippingPaymentStatus.RECEIVED);
  const [settlementNotes, setSettlementNotes] = useState("");
  const [settlementDeliveryStatus, setSettlementDeliveryStatus] = useState<ShippingOrderStatus>(ShippingOrderStatus.DELIVERED);
  const [settlementParcelValue, setSettlementParcelValue] = useState("");
  const [settlementShippingCost, setSettlementShippingCost] = useState("");
  const [settlementCostBorneBy, setSettlementCostBorneBy] = useState<"customer" | "shop">("customer");
  const [settlementPaymentCollectionType, setSettlementPaymentCollectionType] = useState<"cod" | "bank_transfer_goods_only" | "bank_transfer_goods_and_shipping">("cod");
  const [settlementDepositSource, setSettlementDepositSource] = useState<"cashier" | "vault" | "bank">("cashier");

  // Quick collection box states (صندوق تسجيل التحصيل السريع)
  const [quickTrackingNum, setQuickTrackingNum] = useState("");
  const [quickReceivedAmt, setQuickReceivedAmt] = useState("");
  const [quickDeliveryStatus, setQuickDeliveryStatus] = useState<ShippingOrderStatus>(ShippingOrderStatus.DELIVERED);
  const [quickPaymentStatus, setQuickPaymentStatus] = useState<ShippingPaymentStatus>(ShippingPaymentStatus.RECEIVED);
  const [quickNotes, setQuickNotes] = useState("");
  const [quickDepositSource, setQuickDepositSource] = useState<"cashier" | "vault" | "bank">("cashier");

  // Company Payments & Account Balance States
  const [showCompanyPaymentModal, setShowCompanyPaymentModal] = useState<any | null>(null);
  const [companyPaymentAmount, setCompanyPaymentAmount] = useState("");
  const [companyPaymentNotes, setCompanyPaymentNotes] = useState("");
  const [companyPaymentDepositSource, setCompanyPaymentDepositSource] = useState<"cashier" | "vault" | "bank">("cashier");
  const [viewingCompanyPaymentsId, setViewingCompanyPaymentsId] = useState<string | null>(null);

  // Helper to calculate company financials dynamically based on actual shipments and logged collections
  const getCompanyFinancials = (companyId: string) => {
    const compOrders = shippingOrders.filter(o => o.shippingCompanyId === companyId);
    
    // Calculate total expected COD net from shipping orders (exclude fully returned/lost as they are not receivable)
    const totalExpected = compOrders.reduce((sum, o) => {
      if (o.status === ShippingOrderStatus.FULLY_RETURNED || o.status === ShippingOrderStatus.LOST) {
        return sum;
      }
      return sum + o.expectedNet;
    }, 0);

    // Sum of goods value (excluding returned/lost)
    const totalGoodsValue = compOrders.reduce((sum, o) => {
      if (o.status === ShippingOrderStatus.FULLY_RETURNED || o.status === ShippingOrderStatus.LOST) {
        return sum;
      }
      return sum + o.parcelValue;
    }, 0);

    // Sum of shipping fees (excluding returned/lost)
    const totalShippingCost = compOrders.reduce((sum, o) => {
      if (o.status === ShippingOrderStatus.FULLY_RETURNED || o.status === ShippingOrderStatus.LOST) {
        return sum;
      }
      return sum + o.shippingCost;
    }, 0);

    // Find company instance to list logged payments
    const comp = shippingCompanies.find(c => c.id === companyId);
    const paymentsList = comp?.payments || [];
    
    // Support both general company payment entries and individual order settlements
    const generalPaymentsSum = paymentsList.reduce((sum, p) => sum + p.amount, 0);
    const individualPaymentsSum = compOrders
      .filter(o => o.paymentStatus === ShippingPaymentStatus.RECEIVED)
      .reduce((sum, o) => sum + (o.receivedAmount || 0), 0);
      
    const totalPaid = Math.max(generalPaymentsSum, individualPaymentsSum);
    const remainingBalance = Math.max(0, totalExpected - totalPaid);

    return {
      totalExpected,
      totalGoodsValue,
      totalShippingCost,
      totalPaid,
      remainingBalance,
      ordersCount: compOrders.length,
      activeOrdersCount: compOrders.filter(o => o.status !== ShippingOrderStatus.DELIVERED && o.status !== ShippingOrderStatus.FULLY_RETURNED).length,
      payments: paymentsList
    };
  };

  const selectedQuickOrder = shippingOrders.find(o => o.trackingNumber === quickTrackingNum);

  const handleSelectQuickTracking = (tracking: string) => {
    setQuickTrackingNum(tracking);
    const order = shippingOrders.find(o => o.trackingNumber === tracking);
    if (order) {
      setQuickReceivedAmt(order.expectedNet.toString());
      setQuickDeliveryStatus(order.status || ShippingOrderStatus.DELIVERED);
      setQuickPaymentStatus(order.paymentStatus || ShippingPaymentStatus.RECEIVED);
      setQuickNotes(order.notes || "");
    } else {
      setQuickReceivedAmt("");
      setQuickNotes("");
    }
  };

  // Dynamic list of categories for the shipment POS selector
  const categoriesList = ["all", ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];

  // Helper to update manually attached item individual price directly
  const updateItemPrice = (productId: string, newPrice: number) => {
    const updated = orderItems.map(item => {
      if (item.productId === productId) {
        return {
          ...item,
          value: newPrice * item.qty
        };
      }
      return item;
    });
    setOrderItems(updated);
    const newTotal = updated.reduce((sum, item) => sum + item.value, 0);
    setProductValue(newTotal.toString());
  };

  // Manual CSV generation helper
  const handleGenerateTemplate = () => {
    // Generate simulated CSV string matching key scenarios
    const trackingNo1 = shippingOrders[0]?.trackingNumber || "TRK-987654-01";
    const trackingNo2 = shippingOrders[1]?.trackingNumber || "TRK-246810-02";
    
    const lines = [
      "Waybill, Status, ReceivedAmount, Notes",
      `${trackingNo1}, delivered, ${(shippingOrders[0]?.expectedNet || 315) + 10}, "مطابقة تامة مع زيادة بقيمة الإكرامية"`,
      `${trackingNo2}, delivered, ${(shippingOrders[1]?.expectedNet || 152) - 40}, "مبلغ ناقص - يرجى مراجعة مندوب شركة التوصيل"`,
      `TRK-NEW-RECON-77, returned, 0, "مسترجع تالف للمخازن بسبب كسر الغصن الرئيسي"`,
    ];
    setCsvText(lines.join("\n"));
  };

  // Add Item to active Order Draft (POS style: Click/Select item card)
  const addOrIncrementItem = (prod: any) => {
    const existingIndex = orderItems.findIndex(item => item.productId === prod.id);
    let updated: { productId: string; name: string; qty: number; value: number }[];
    
    if (existingIndex > -1) {
      updated = orderItems.map((item, idx) => {
        if (idx === existingIndex) {
          const newQty = item.qty + 1;
          return {
            ...item,
            qty: newQty,
            value: prod.price * newQty
          };
        }
        return item;
      });
    } else {
      updated = [
        ...orderItems,
        {
          productId: prod.id,
          name: language === "ar" ? prod.nameAr : prod.nameEn,
          qty: 1,
          value: prod.price
        }
      ];
    }
    
    setOrderItems(updated);
    
    // Auto update total parcel value based on added product prices
    const newTotal = updated.reduce((sum, item) => sum + item.value, 0);
    setProductValue(newTotal.toString());
  };

  // Decrement item quantity or remove if it reaches zero
  const decrementItem = (productId: string) => {
    const targetItem = orderItems.find(item => item.productId === productId);
    if (!targetItem) return;
    
    const prod = products.find(p => p.id === productId);
    const unitPrice = prod ? prod.price : (targetItem.value / targetItem.qty);

    let updated: typeof orderItems;
    if (targetItem.qty <= 1) {
      updated = orderItems.filter(item => item.productId !== productId);
    } else {
      updated = orderItems.map(item => {
        if (item.productId === productId) {
          const newQty = item.qty - 1;
          return {
            ...item,
            qty: newQty,
            value: unitPrice * newQty
          };
        }
        return item;
      });
    }
    
    setOrderItems(updated);
    
    const newTotal = updated.reduce((sum, item) => sum + item.value, 0);
    setProductValue(newTotal.toString());
  };

  // Remove item entirely from shipment draft
  const removeItemFromDraft = (productId: string) => {
    const updated = orderItems.filter(item => item.productId !== productId);
    setOrderItems(updated);
    
    const newTotal = updated.reduce((sum, item) => sum + item.value, 0);
    setProductValue(newTotal.toString());
  };

  // Save manual shipping order
  const handleSaveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingNumber.trim() || !recipientName.trim()) {
      alert("يرجى ملء الحقول المطلوبة (رقم التتبع واسم المستلم)");
      return;
    }

    const valueNum = parseFloat(productValue) || 0;
    const feeNum = parseFloat(shippingFee) || 0;

    // ExpectedNet depends on payment type and who bears the fee:
    let computedExpectedNet = 0;
    if (newOrderPaymentCollectionType === "bank_transfer_goods_only") {
      computedExpectedNet = 0;
    } else if (newOrderPaymentCollectionType === "bank_transfer_goods_and_shipping") {
      computedExpectedNet = -feeNum;
    } else {
      computedExpectedNet = shippingCostBorneBy === "shop" 
        ? valueNum - feeNum 
        : valueNum;
    }

    // Convert draft items
    const items: ShippingOrderItem[] = orderItems.map((item) => ({
      productId: item.productId,
      nameAr: item.name,
      nameEn: item.name,
      quantity: item.qty,
      price: item.value / item.qty
    }));

    // Find company name
    const foundCompany = shippingCompanies.find(c => c.id === selectedShippingCompanyId);

    // Build custom notes details if prepaid
    let customNote = "تم إدراج الشحنة يدوياً للتوصيل";
    if (newOrderPaymentCollectionType === "bank_transfer_goods_only") {
      customNote = "تم تحويل قيمة السلع بنكياً للمتجر (شحن كود للتسليم)";
    } else if (newOrderPaymentCollectionType === "bank_transfer_goods_and_shipping") {
      customNote = "شحنة مدفوعة ومحولة بالكامل مسبقاً (بضاعة + توصيل)";
    }

    addShippingOrder({
      trackingNumber: trackingNumber.trim(),
      customerName: recipientName.trim(),
      customerPhone: recipientPhone.trim() || "0500000002",
      customerAddress: recipientAddress.trim() || "الرياض - المملكة العربية السعودية",
      parcelValue: valueNum,
      shippingCost: feeNum,
      expectedNet: computedExpectedNet,
      shippingCostBorneBy: shippingCostBorneBy,
      status: ShippingOrderStatus.UNDER_DELIVERY,
      paymentStatus: ShippingPaymentStatus.NOT_COLLECTED,
      reconciliationStatus: ReconciliationStatus.PENDING,
      paymentCollectionType: newOrderPaymentCollectionType,
      items: items,
      date: new Date().toISOString(),
      notes: customNote,
      shippingCompanyId: selectedShippingCompanyId || undefined,
      shippingCompanyName: foundCompany ? foundCompany.name : undefined
    });

    // Reset Form
    setTrackingNumber("");
    setRecipientName("");
    setRecipientPhone("");
    setRecipientAddress("");
    setProductValue("");
    setShippingFee("15");
    setShippingCostBorneBy("customer");
    setNewOrderPaymentCollectionType("cod");
    setSelectedShippingCompanyId("");
    setOrderItems([]);
    
    alert("تم تسجيل الشحنة بنجاح في قاعدة البيانات وبانتظار تصفية المندوب!");
    setActiveTab("database");
  };

  // Execute smart reconciliation from CSV textbox
  const handleExecuteCsvReconciliation = () => {
    if (!csvText.trim()) {
      alert("الرجاء كشف الحساب أو كتابة بيانات الكود أولاً");
      return;
    }

    try {
      const res = importShippingListFromCsv(csvText);
      setImportFeedback({
        success: true,
        message: "تم معالجة التصفية ومطابقة كشف حساب التوصيل بنجاح!",
        stats: {
          processed: res.matched + res.discrepancies + res.errors.length,
          matched: res.matched,
          discrepancies: res.discrepancies,
          errors: res.errors
        }
      });
      setCsvText("");
    } catch (err: any) {
      setImportFeedback({
        success: false,
        message: err.message || "خطأ أثناء مطابقة بيانات كشف الحساب"
      });
    }
  };

  // File import handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setCsvText(text);
      }
    };
    reader.readAsText(file);
  };

  // Analytics & Summary Metrics calculations
  const totalOrdersCount = shippingOrders.length;
  
  // Calculate total EXPECTED NET (COD) from all active shipping orders (exclude fully returned/lost)
  const totalExpectedAll = shippingOrders
    .filter(o => o.status !== ShippingOrderStatus.FULLY_RETURNED && o.status !== ShippingOrderStatus.LOST)
    .reduce((sum, o) => sum + o.expectedNet, 0);

  // Calculate total settled/received, combining registered shipping company payments and any unregistered received orders
  const totalPaidAllCompanies = shippingCompanies.reduce((sum, comp) => {
    const fin = getCompanyFinancials(comp.id);
    return sum + fin.totalPaid;
  }, 0);

  const unregisteredPaid = shippingOrders
    .filter(o => !o.shippingCompanyId && o.paymentStatus === ShippingPaymentStatus.RECEIVED)
    .reduce((sum, o) => sum + (o.receivedAmount || 0), 0);

  const settledRevenue = totalPaidAllCompanies + unregisteredPaid;

  // 1. Total awaiting collection from shipping company (Outstanding balance remaining)
  const pendingCollectionVal = Math.max(0, totalExpectedAll - settledRevenue);

  // 2. Discrepancy counts and amounts
  const discrepancyOrders = shippingOrders.filter(o => o.reconciliationStatus === ReconciliationStatus.DISCREPANCY);
  const totalDiscrepancyAmount = discrepancyOrders.reduce((sum, o) => {
    return sum + Math.abs(o.discrepancy || 0);
  }, 0);

  // 4. Paid shipping costs (Shipping fees of completed/delivered/received parcels)
  const paidShippingCosts = shippingOrders
    .filter(o => o.status === ShippingOrderStatus.DELIVERED || o.paymentStatus === ShippingPaymentStatus.RECEIVED)
    .reduce((sum, o) => sum + (o.shippingCost || 0), 0);

  // Filter list of orders
  const filteredOrders = shippingOrders.filter(order => {
    // Tab and filter status matching
    const matchesFilter = 
      filterStatus === "all" ||
      (filterStatus === "pending" && order.paymentStatus === ShippingPaymentStatus.NOT_COLLECTED) ||
      (filterStatus === "paid" && order.paymentStatus === ShippingPaymentStatus.RECEIVED) ||
      (filterStatus === "mismatch" && order.reconciliationStatus === ReconciliationStatus.DISCREPANCY) ||
      (filterStatus === "returned" && order.status === ShippingOrderStatus.FULLY_RETURNED);

    // Search query matching
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = 
      !query ||
      order.trackingNumber.toLowerCase().includes(query) ||
      (order.customerName && order.customerName.toLowerCase().includes(query)) ||
      (order.customerPhone && order.customerPhone.includes(query)) ||
      (order.customerAddress && order.customerAddress.toLowerCase().includes(query));

    return matchesFilter && matchesSearch;
  });

  // Batch collection helpers
  const pendingOrdersToCollect = filteredOrders.filter(o => o.paymentStatus !== ShippingPaymentStatus.RECEIVED);
  const isAllSelected = pendingOrdersToCollect.length > 0 && pendingOrdersToCollect.every(o => selectedOrderNums.includes(o.trackingNumber));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      const trackingNumbersToKeep = selectedOrderNums.filter(num => !pendingOrdersToCollect.some(o => o.trackingNumber === num));
      setSelectedOrderNums(trackingNumbersToKeep);
    } else {
      const newSelections = Array.from(new Set([...selectedOrderNums, ...pendingOrdersToCollect.map(o => o.trackingNumber)]));
      setSelectedOrderNums(newSelections);
    }
  };

  const handleToggleSelectOrder = (num: string) => {
    if (selectedOrderNums.includes(num)) {
      setSelectedOrderNums(selectedOrderNums.filter(x => x !== num));
    } else {
      setSelectedOrderNums([...selectedOrderNums, num]);
    }
  };

  return (
    <div className="flex flex-col gap-6 select-none" dir="rtl">
      
      {/* Botanical Header Banner */}
      <GlassCard className="p-6 bg-gradient-to-l from-emerald-800 to-teal-900 border-none rounded-2xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-5 text-white">
        {/* Abstract graphic circle decorations */}
        <div className="absolute -top-10 -left-10 w-44 h-44 bg-white/5 rounded-full blur-2xl" />
        <div className="absolute -bottom-10 -right-10 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl" />
        
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
            <Truck className="w-8 h-8 text-emerald-300" />
          </div>
          <div>
            <h1 className="text-xl font-black font-sans">مطابقة شحنات التوصيل والتسوية المالية</h1>
            <p className="text-xs text-emerald-100/85 font-medium mt-1 font-sans">
              لوحة ذكية لتسجيل الشحنات للتوصيل، ومطابقة ملفات التصفية، ورصد فروقات التحصيل من المناديب تلقائياً.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative z-10 shrink-0">
          <button
            onClick={() => setActiveTab("database")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === "database" ? "bg-white text-emerald-950 font-black shadow-lg" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            📂 أرشيف الشحنات
          </button>
          
          <button
            onClick={() => {
              setActiveTab("reconcile");
              setImportFeedback(null);
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === "reconcile" ? "bg-white text-emerald-950 font-black shadow-lg" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-bounce" />
            <span>مطابقة كشف تلقائي</span>
          </button>

          <button
            onClick={() => setActiveTab("new_order")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === "new_order" ? "bg-white text-emerald-950 font-black shadow-lg" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            ➕ تسجيل شحنة جديدة
          </button>

          <button
            onClick={() => setActiveTab("companies")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "companies" ? "bg-white text-emerald-950 font-black shadow-lg" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <span>🏢 إدارة شركات التوصيل</span>
          </button>
        </div>
      </GlassCard>

      {/* 📊 SUMMARY METRICS ROWS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* 1. Pending collections */}
        <GlassCard className="p-4 bg-white border border-slate-150 rounded-xl relative overflow-hidden flex items-center gap-4 shadow-sm hover:scale-[1.01] transition-all">
          <div className="w-12 h-12 bg-amber-50 rounded-xl border border-amber-100 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-6 h-6 text-amber-600" />
          </div>
          <div className="flex-1 text-right">
            <span className="text-[10px] font-bold text-slate-400 block">معلّق مع شركة التوصيل</span>
            <span className="text-base font-black text-slate-800 font-mono tracking-tight block mt-1">
              {pendingCollectionVal.toFixed(2)} {settings.currency}
            </span>
            <span className="text-[9px] font-semibold text-emerald-600 block mt-0.5">بانتظار مطابقتها في التصفية</span>
          </div>
        </GlassCard>

        {/* 2. Total Settled Collected */}
        <GlassCard className="p-4 bg-white border border-slate-150 rounded-xl relative overflow-hidden flex items-center gap-4 shadow-sm hover:scale-[1.01] transition-all">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl border border-emerald-150 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          </div>
          <div className="flex-1 text-right">
            <span className="text-[10px] font-bold text-slate-400 block">تم تحصيله وتصفيته</span>
            <span className="text-base font-black text-slate-850 font-mono tracking-tight block mt-1">
              {settledRevenue.toFixed(2)} {settings.currency}
            </span>
            <span className="text-[9px] font-semibold text-slate-400 block mt-0.5">مستلمة ومودعة في الصندوق</span>
          </div>
        </GlassCard>

        {/* 3. Shipping paid costs */}
        <GlassCard className="p-4 bg-white border border-slate-150 rounded-xl relative overflow-hidden flex items-center gap-4 shadow-sm hover:scale-[1.01] transition-all">
          <div className="w-12 h-12 bg-blue-50 rounded-xl border border-blue-100 flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6 text-blue-600" />
          </div>
          <div className="flex-1 text-right">
            <span className="text-[10px] font-bold text-slate-400 block">رسوم التوصيل المدفوعة</span>
            <span className="text-base font-black text-slate-800 font-mono tracking-tight block mt-1">
              {paidShippingCosts.toFixed(2)} {settings.currency}
            </span>
            <span className="text-[9px] font-semibold text-red-500 block mt-0.5">اقتطعت من المقبوضات كرسوم</span>
          </div>
        </GlassCard>

        {/* 4. Discrepancy Alert Level */}
        <GlassCard className={`p-4 border rounded-xl flex items-center gap-4 shadow-sm transition-all ${
          totalDiscrepancyAmount > 0 
            ? "bg-rose-50/50 border-rose-200 animate-pulse" 
            : "bg-white border-slate-150"
        }`}>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            totalDiscrepancyAmount > 0 ? "bg-rose-100 text-rose-600" : "bg-slate-150 text-slate-400"
          }`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1 text-right">
            <span className="text-[10px] font-bold text-slate-400 block mb-0.5">وجود فروقات مالية</span>
            <span className="text-base font-black text-slate-800 font-mono tracking-tight block">
              {totalDiscrepancyAmount.toFixed(2)} {settings.currency}
            </span>
            <span className={`text-[9px] font-bold block mt-0.5 ${totalDiscrepancyAmount > 0 ? "text-rose-600" : "text-slate-400"}`}>
              {discrepancyOrders.length} شحنات يوجد بها فرق مالي
            </span>
          </div>
        </GlassCard>

      </div>

      {/* 📂 TAB 1: ACTIVE DATABASE VIEW */}
      {activeTab === "database" && (
        <GlassCard className="p-6 bg-white border border-slate-150 rounded-2xl flex flex-col gap-6 shadow-sm">
          
          {/* 💰 صندوق تسجيل التحصيل السريع للطرود */}
          <div className="bg-slate-50 border border-slate-200/80 p-5 rounded-2xl flex flex-col gap-4 text-right animate-fade-in" dir="rtl">
            <div className="flex items-center gap-2 border-b pb-2">
              <span className="text-base">💰</span>
              <h3 className="text-xs font-black text-slate-800">صندوق تسجيل التحصيل السريع للطرود والشحنات</h3>
              <span className="text-[10px] bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded font-bold mr-auto">تسوية فورية فنية</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-4 items-end">
              {/* Dropdown for selectable shipping orders (prioritize pending ones) */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-500 block">اختر رقم الشحنة / البوليصة المعلقة *</label>
                <select
                  value={quickTrackingNum}
                  onChange={(e) => handleSelectQuickTracking(e.target.value)}
                  className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:border-emerald-500 outline-none font-sans"
                >
                  <option value="">-- اختر بوليصة شحنة معلقة --</option>
                  {shippingOrders
                    .filter(o => o.receivedAmount === undefined || o.reconciliationStatus === ReconciliationStatus.PENDING)
                    .map(o => (
                      <option key={o.trackingNumber} value={o.trackingNumber}>
                        {o.trackingNumber} ({o.customerName} - {o.shippingCompanyName || "مندوب عام"})
                      </option>
                    ))}
                </select>
              </div>

              {selectedQuickOrder ? (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-500 block">المبلغ المحصّل الفعلي *</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={quickReceivedAmt}
                        onChange={(e) => setQuickReceivedAmt(e.target.value)}
                        placeholder={selectedQuickOrder.expectedNet.toFixed(2)}
                        className="w-full text-xs font-black bg-white border border-slate-200 rounded-xl p-2.5 pl-8 text-slate-800 focus:border-emerald-500 outline-none font-mono text-center"
                      />
                      <span className="absolute left-3.5 top-2.5 text-[9px] text-slate-400 font-bold">{settings.currency}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-500 block">حالة التوصيل الفعلي</label>
                    <select
                      value={quickDeliveryStatus}
                      onChange={(e) => setQuickDeliveryStatus(e.target.value as ShippingOrderStatus)}
                      className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:border-emerald-500 outline-none font-sans"
                    >
                      <option value={ShippingOrderStatus.DELIVERED}>🟢 تم التسليم للعميل</option>
                      <option value={ShippingOrderStatus.UNDER_DELIVERY}>🚚 قيد التوصيل</option>
                      <option value={ShippingOrderStatus.FULLY_RETURNED}>📦 مسترجع بالكامل للمستودع</option>
                      <option value={ShippingOrderStatus.PARTIAL_RETURN}>⚠️ مسترجع جزئي</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-500 block">مكان إيداع الأموال المحصلة</label>
                    <select
                      value={quickDepositSource}
                      onChange={(e) => setQuickDepositSource(e.target.value as "cashier" | "vault" | "bank")}
                      className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:border-emerald-500 outline-none font-sans"
                    >
                      <option value="cashier">💵 درج كاشير المعرض</option>
                      <option value="vault">🔒 صندوق الخزنة الرئيسية</option>
                      <option value="bank">💳 حساب البنك / الشبكة</option>
                    </select>
                  </div>

                  {/* Live discrepancy calculator preview */}
                  <div className="col-span-1 md:col-span-4 lg:col-span-5 bg-white border border-slate-200 p-2.5 rounded-xl text-[11px] flex justify-between items-center transition-all">
                    <div>
                      <span className="font-bold text-slate-400">المستحق المتوقع: </span>
                      <span className="font-mono font-black text-slate-700">{selectedQuickOrder.expectedNet.toFixed(2)} {settings.currency}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-400">جهة الإيداع المحددة: </span>
                      <span className="font-black text-slate-800">
                        {quickDepositSource === "cashier" ? "💵 درج الكاشير" : quickDepositSource === "vault" ? "🔒 الخزنة الرئيسية" : "💳 البنك / الشبكة"}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-400">الفارق المالي المحتسب: </span>
                      {(() => {
                        const recVal = parseFloat(quickReceivedAmt) || 0;
                        const diffVal = recVal - selectedQuickOrder.expectedNet;
                        if (Math.abs(diffVal) < 0.05) {
                          return <span className="text-emerald-600 font-black">0.00 (تصفية متطابقة)</span>;
                        } else if (diffVal > 0) {
                          return <span className="text-emerald-700 font-black">+{diffVal.toFixed(2)} {settings.currency} (زيادة وفائض)</span>;
                        } else {
                          return <span className="text-rose-600 font-black">{diffVal.toFixed(2)} {settings.currency} (عجز ونقص)</span>;
                        }
                      })()}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const amt = parseFloat(quickReceivedAmt);
                        if (isNaN(amt)) {
                          alert("الرجاء تحديد مبلغ تصفية مالي صحيح.");
                          return;
                        }
                        
                        const holdsValue = Math.abs(amt - selectedQuickOrder.expectedNet) < 0.05;

                        updateShippingOrder({
                          ...selectedQuickOrder,
                          status: quickDeliveryStatus,
                          receivedAmount: amt,
                          discrepancy: amt - selectedQuickOrder.expectedNet,
                          paymentStatus: ShippingPaymentStatus.RECEIVED,
                          reconciliationStatus: holdsValue ? ReconciliationStatus.SUCCESS : ReconciliationStatus.DISCREPANCY,
                          notes: quickNotes.trim() || undefined,
                          settlementDate: new Date().toISOString(),
                          depositSource: quickDepositSource
                        });

                        if (quickDepositSource === "cashier") {
                          updateBalances(cashBalance + amt, bankBalance);
                        } else if (quickDepositSource === "bank") {
                          updateBalances(cashBalance, bankBalance + amt);
                        }

                        setQuickTrackingNum("");
                        setQuickReceivedAmt("");
                        setQuickNotes("");
                        alert("تم إثبات عملية التحصيل والتصفية للشحنة مع معالجة أي فروقات مالية بنجاح!");
                      }}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-3 py-2.5 rounded-xl cursor-pointer shadow-sm transition-all text-center"
                    >
                      ✓ إثبات السداد
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickTrackingNum("");
                        setQuickReceivedAmt("");
                        setQuickNotes("");
                      }}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors"
                    >
                      إلغاء
                    </button>
                  </div>
                </>
              ) : (
                <div className="col-span-3 text-right py-2 text-xs text-slate-400 font-sans">
                  💡 يرجى اختيار أحد بوالص الشحن المعلقة أعلاه لتسجيل تحصيل القيمة وتصفية حسابات المندوب أو الشركة بشكل مباشر وفوري.
                </div>
              )}
            </div>

            {selectedQuickOrder && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-emerald-50/40 p-3 border rounded-xl text-[10px] text-slate-600 font-sans mt-1">
                <div>
                  <span className="text-slate-400 block mb-0.5">العميل المستهدف:</span>
                  <strong className="text-slate-800">{selectedQuickOrder.customerName} ({selectedQuickOrder.customerPhone})</strong>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">الشركة الموكلة للتسليم:</span>
                  <strong className="text-emerald-800">{selectedQuickOrder.shippingCompanyName || "مندوب توصيل عام"}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">المستحق المالي المتوقع COD:</span>
                  <strong className="text-slate-800 font-mono text-[11px]">{selectedQuickOrder.expectedNet.toFixed(2)} {settings.currency}</strong>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-slate-400 block">إضافة ملاحظات (اختياري):</span>
                  <input
                    type="text"
                    value={quickNotes}
                    onChange={(e) => setQuickNotes(e.target.value)}
                    placeholder="ملاحظات حول عجز مالي أو مطابقة..."
                    className="w-full text-[10px] bg-white border border-slate-200 rounded px-2 py-0.5 text-slate-700 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Filters Bar Row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            <div className="flex items-center gap-2 bg-slate-100/80 border p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  filterStatus === "all" ? "bg-white text-slate-850 font-black shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                الكل ({totalOrdersCount})
              </button>
              
              <button
                type="button"
                onClick={() => setFilterStatus("pending")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  filterStatus === "pending" ? "bg-white text-amber-700 font-black shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                بانتظار التصفية
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus("paid")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  filterStatus === "paid" ? "bg-white text-emerald-700 font-black shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                تم السداد والمطابقة
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus("mismatch")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  filterStatus === "mismatch" ? "bg-white text-rose-700 font-black shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                فروقات مالية ⚠️
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus("returned")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  filterStatus === "returned" ? "bg-white text-slate-700 font-black shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                مرتجعات للمخزن 🌱
              </button>
            </div>

            {/* Live Search bar */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-1.5 w-full md:max-w-xs focus-within:border-emerald-500 focus-within:bg-white transition-all">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="البحث برقم الشحنة أو العميل..."
                className="w-full text-xs bg-transparent outline-none border-none p-0 focus:ring-0 text-slate-700 font-sans"
              />
            </div>

          </div>

          {/* 🔗 Bulk Action Banner */}
          {selectedOrderNums.length > 0 && (
            <div className="w-full bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in text-emerald-900 font-sans mt-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">⚙️</span>
                <div>
                  <span className="font-black text-xs block">
                    تم اختيار {selectedOrderNums.length} شحنة معلقة للتسوية
                  </span>
                  <p className="text-[10px] text-emerald-700/80 mt-0.5 font-sans">
                    إجمالي المستحق المتوقع للتحصيل المالي:{" "}
                    <strong className="text-emerald-950 font-mono font-black">
                      {shippingOrders
                        .filter(o => selectedOrderNums.includes(o.trackingNumber))
                        .reduce((sum, o) => sum + o.expectedNet, 0)
                        .toFixed(2)}{" "}
                      {settings.currency}
                    </strong>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkSettlementModal(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black text-[11px] px-3.5 py-2 rounded-xl cursor-pointer shadow-sm transition-all"
                >
                  💰 تسجيل تصفية وتحصيل الشحنات المحددة دفعة واحدة
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderNums([])}
                  className="bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[10px] px-3 py-2 rounded-xl cursor-pointer transition-all"
                >
                  إلغاء التحديد
                </button>
              </div>
            </div>
          )}

          {/* Core Table Grid */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-505 font-bold">
                  <th className="p-3.5 text-center w-10">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      title="تحديد الكل المعلق"
                    />
                  </th>
                  <th className="p-3.5">بولیصة الشحن / التتبع</th>
                  <th className="p-3.5">العميل والمستلم</th>
                  <th className="p-3.5">شركة التوصيل</th>
                  <th className="p-3.5">ثمن البضائع (سعر السلع)</th>
                  <th className="p-3.5">رسوم التوصيل والجهة</th>
                  <th className="p-3.5">المستحق الصافي المتوقع</th>
                  <th className="p-3.5 font-bold text-emerald-800">التحصيل المستلم فعلياً</th>
                  <th className="p-3.5 text-center">حالة التوصيل</th>
                  <th className="p-3.5 text-center">التسوية والمطابقة</th>
                  <th className="p-3.5 text-center">الفرق المالي</th>
                  <th className="p-3.5 text-center">العمليات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="text-xl">🍃</span>
                        <span>لم يتم العثور على أي شحنات في الفلتر النشط.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const diff = order.receivedAmount !== undefined ? (order.receivedAmount - order.expectedNet) : 0;
                    
                    return (
                      <tr 
                        key={order.trackingNumber} 
                        className={`hover:bg-slate-50/50 transition-colors ${
                          order.reconciliationStatus === ReconciliationStatus.DISCREPANCY ? "bg-rose-50/20" : ""
                        }`}
                      >
                        <td className="p-3.5 text-center">
                          {order.paymentStatus !== ShippingPaymentStatus.RECEIVED ? (
                            <input
                              type="checkbox"
                              checked={selectedOrderNums.includes(order.trackingNumber)}
                              onChange={() => handleToggleSelectOrder(order.trackingNumber)}
                              className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          ) : (
                            <span className="text-emerald-600 font-black text-xs select-none" title="تم التحصيل والسداد">✓</span>
                          )}
                        </td>
                        <td className="p-3.5 font-mono font-black text-slate-900 select-all flex items-center gap-1.5">
                          <span className="p-1 bg-slate-100 border rounded text-[10px] text-slate-500">🚚</span>
                          <span>{order.trackingNumber}</span>
                        </td>
                        <td className="p-3.5">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800">{order.customerName}</span>
                            <span className="text-[10px] text-slate-400 font-mono tracking-tight font-sans mt-0.5">{order.customerPhone}</span>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <span className="font-bold text-slate-700 bg-slate-100 px-2 py-1 rounded-md text-[10px]">
                            {order.shippingCompanyName || "مندوب محلي أو عام"}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono font-bold">{order.parcelValue.toFixed(2)} {settings.currency}</td>
                        <td className="p-3.5 font-mono font-medium">
                          <div className="flex flex-col">
                            <span className="font-mono font-bold text-slate-700">{order.shippingCost.toFixed(2)} {settings.currency}</span>
                            <span className={`inline-block w-fit px-1.5 py-0.5 rounded text-[9px] font-bold mt-1 ${
                              order.shippingCostBorneBy === "shop" 
                                ? "bg-amber-105 text-amber-800 border border-amber-200" 
                                : "bg-blue-105 text-blue-800 border border-blue-200"
                            }`}>
                              {order.shippingCostBorneBy === "shop" ? "على المحل" : "على الزبون"}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono font-bold text-slate-800 bg-slate-50/50">{order.expectedNet.toFixed(2)} {settings.currency}</td>
                        <td className="p-3.5 font-mono font-bold text-slate-800 bg-emerald-50/30">
                          {order.receivedAmount !== undefined ? (
                            <span className="font-black text-emerald-800">{order.receivedAmount.toFixed(2)} {settings.currency}</span>
                          ) : (
                            <span className="text-amber-600 font-bold">⏳ في انتظار التصفية</span>
                          )}
                        </td>
                        
                        {/* Delivery Status / Editable Dropdown Row */}
                        <td className="p-3.5 text-center">
                          <select
                            value={order.status}
                            onChange={(e) => {
                              const newStatus = e.target.value as ShippingOrderStatus;
                              updateShippingOrder({
                                ...order,
                                status: newStatus
                              });
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer outline-none transition-all font-sans text-center ${
                              order.status === ShippingOrderStatus.DELIVERED ? "bg-emerald-50 text-emerald-700 border-emerald-150" :
                              order.status === ShippingOrderStatus.FULLY_RETURNED ? "bg-slate-100 text-slate-550 border-slate-200" :
                              order.status === ShippingOrderStatus.PARTIAL_RETURN ? "bg-amber-50 text-amber-700 border-amber-200" :
                              order.status === ShippingOrderStatus.LOST ? "bg-rose-50 text-rose-700 border-rose-150" :
                              "bg-blue-50 text-blue-700 border-blue-150"
                            }`}
                          >
                            <option value={ShippingOrderStatus.UNDER_DELIVERY}>🚚 قيد التوصيل</option>
                            <option value={ShippingOrderStatus.DELIVERED}>🟢 تم التسليم</option>
                            <option value={ShippingOrderStatus.FULLY_RETURNED}>📦 مسترجع بالكامل</option>
                            <option value={ShippingOrderStatus.PARTIAL_RETURN}>⚠️ مسترجع جزئي</option>
                            <option value={ShippingOrderStatus.LOST}>❌ مفقود</option>
                          </select>
                        </td>

                        {/* Reconciliation Status badge */}
                        <td className="p-3.5 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                            order.reconciliationStatus === ReconciliationStatus.SUCCESS ? "bg-emerald-100 text-emerald-800" :
                            order.reconciliationStatus === ReconciliationStatus.DISCREPANCY ? "bg-rose-100 text-rose-800 font-black border border-rose-200 animate-pulse" :
                            "bg-slate-100 text-slate-500"
                          }`}>
                            {
                              order.reconciliationStatus === ReconciliationStatus.SUCCESS ? "✓ مطابقة تامة" :
                              order.reconciliationStatus === ReconciliationStatus.DISCREPANCY ? "⚠️ وجود فروق تصفية" :
                              "⏳ في الانتظار"
                            }
                          </span>
                        </td>

                        {/* Financial Discrepancy Amount calculation */}
                        <td className="p-3.5 text-center font-mono font-bold">
                          {order.receivedAmount === undefined ? (
                            <span className="text-slate-400">-</span>
                          ) : diff === 0 ? (
                            <span className="text-emerald-600">0.00</span>
                          ) : diff > 0 ? (
                            <span className="text-emerald-600 font-black" title="زيادة في التحصيل">+ {diff.toFixed(2)}</span>
                          ) : (
                            <span className="text-rose-600 font-black" title="عجز أو نقص في التصفية">{diff.toFixed(2)}</span>
                          )}
                        </td>

                        {/* Action Operations */}
                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSettlementModalOrder(order);
                                setActualReceivedAmt(order.receivedAmount !== undefined ? order.receivedAmount.toString() : order.expectedNet.toString());
                                setSettlementPaymentStatus(order.paymentStatus || ShippingPaymentStatus.RECEIVED);
                                setSettlementNotes(order.notes || "");
                                setSettlementDeliveryStatus(order.status || ShippingOrderStatus.DELIVERED);
                                setSettlementParcelValue(order.parcelValue.toString());
                                setSettlementShippingCost(order.shippingCost.toString());
                                setSettlementCostBorneBy(order.shippingCostBorneBy || "customer");
                                setSettlementPaymentCollectionType(order.paymentCollectionType || "cod");
                              }}
                              className="px-2.5 py-1 text-[10px] font-black text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer flex items-center gap-1 transition-all"
                              title="تسجيل عملية تحصيل وتحقيق مالي من شركة الشحن"
                            >
                              <span>💰 تسجيل التحصيل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteConfirmTarget({
                                  type: 'order',
                                  id: order.trackingNumber,
                                  name: order.trackingNumber
                                });
                              }}
                              className="p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg cursor-pointer"
                              title="حذف الشحنة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-emerald-50/40 p-4 border border-emerald-100 rounded-xl flex items-start gap-3">
            <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-600 leading-relaxed font-sans">
              <strong className="block text-emerald-850 font-bold mb-0.5">آلية عمل تصفية المسترجعات والتكاليف الإضافية (Returns workflow):</strong>
              عندما يتم مطابقة شحنة بحالة مسترجعة بالكامل (<code className="font-mono bg-emerald-100 px-1 py-0.5 rounded">returned</code>)، يتم إرجاع المنتجات تلقائياً إلى المخزون (Product inventory stock) لمنع تسريب كميات النباتات، ويتم ترحيل رسوم الشحن تلقائياً كبند مصروفات (<code className="font-mono bg-emerald-100 px-1 py-0.5 rounded">shipping_return_cost</code>) لحفظ ميزان الأرباح الصافي.
            </p>
          </div>

        </GlassCard>
      )}

      {/* 🚀 TAB 2: SMART RECONCILIATION FILE IMPORTER */}
      {activeTab === "reconcile" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          
          {/* Form and file input: 7 Columns */}
          <GlassCard className="lg:col-span-7 p-6 bg-white border border-slate-150 rounded-2xl flex flex-col gap-5 shadow-sm">
            <div>
              <h3 className="text-sm font-black text-slate-800">تلقيم كشف الحساب التلقائي لشركة التوصيل</h3>
              <p className="text-xs text-slate-500 mt-1">
                تصفية تسويات شحنات التوصيل والمناديب الذكية بنقرة زر واحدة. يطابق النظام تلقائياً من خلال الباركود للتتبع.
              </p>
            </div>

            {/* Drag and Drop Box emulator */}
            <div className="border border-dashed border-emerald-200/90 bg-emerald-50/20 hover:bg-emerald-50/40 hover:border-emerald-500 rounded-2xl p-5 text-center flex flex-col items-center justify-center gap-2 transition-all relative">
              <input
                id="shipping-file-selector"
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer animate-none"
              />
              <UploadCloud className="w-10 h-10 text-emerald-600 shrink-0 animate-bounce" />
              <span className="text-xs font-bold text-slate-800">اسحب كشف حساب شركة الشحن (ملف CSV) هنا</span>
              <span className="text-[10px] text-slate-400">أو اضغط للملف العادي من الجهاز المحمول أو المكتبي</span>
            </div>

            {/* Manual Excel input backup text area */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-600">أو الصق الكود / الجدول يدويًا هنا (Excel Copy-Paste):</label>
                <button
                  type="button"
                  onClick={handleGenerateTemplate}
                  className="text-[10px] text-emerald-700 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  🌱 اضغط لتوليد بيانات كشف حساب محاكاة للتجربة
                </button>
              </div>
              <textarea
                id="reconciliation-text-input"
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="رقم التتبع، الحالة المالية، المبلغ المستلم في الواقع، الملاحظات&#10;TRK-BOTANIST-01, delivered, 150, تم التوصيل&#10;TRK-BOTANIST-02, returned, 0, تم استرجاع الفخار المتضرر"
                className="w-full text-xs font-mono p-3 leading-relaxed border border-slate-200 rounded-xl outline-none focus:ring-1 focus:ring-emerald-500 bg-slate-50/30 font-bold focus:bg-white transition-all text-slate-700"
              />
            </div>

            {/* Trigger Execute Actions */}
            <div className="flex justify-end gap-3 border-t pt-4">
              <GlassButton
                id="clear-csv-text"
                onClick={() => {
                  setCsvText("");
                  setImportFeedback(null);
                }}
              >
                مسح الكتابة
              </GlassButton>
              <button
                id="execute-reconciliation-btn"
                type="button"
                onClick={handleExecuteCsvReconciliation}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shadow-[2px_2px_8px_rgba(16,185,129,0.3)] transition-all border-none"
              >
                البدء في المطابقة والترحيل للمحاسبة
              </button>
            </div>
          </GlassCard>

          {/* Feedback Report: 5 Columns */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            
            <GlassCard className="p-5 bg-white border border-slate-150 rounded-2xl flex flex-col gap-4 shadow-sm text-right">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>حالة التصفية الحالية</span>
              </h3>

              {importFeedback ? (
                <div className="flex flex-col gap-3.5">
                  <div className={`p-3 rounded-xl border flex items-center gap-2 ${
                    importFeedback.success ? "bg-emerald-50 text-emerald-800 border-emerald-150" : "bg-rose-50 text-rose-850 border-rose-150"
                  }`}>
                    {importFeedback.success ? <Check className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
                    <span className="text-xs font-black">{importFeedback.message}</span>
                  </div>

                  {importFeedback.stats && (
                    <div className="flex flex-col gap-2.5 bg-slate-50 p-4 border rounded-xl font-bold">
                      <div className="flex justify-between border-b pb-2 text-[11px] text-slate-500">
                        <span>المؤشر</span>
                        <span>شحنة</span>
                      </div>
                      
                      <div className="flex justify-between text-xs text-slate-700">
                        <span>إجمالي الصفوف التي تمت معالجتها</span>
                        <span className="font-mono">{importFeedback.stats.processed}</span>
                      </div>
                      
                      <div className="flex justify-between text-xs text-slate-700">
                        <span>شحنات تبيّن مطابقتها التامة</span>
                        <span className="font-mono text-emerald-600">{importFeedback.stats.matched}</span>
                      </div>

                      <div className="flex justify-between text-xs text-slate-705">
                        <span>فروقات مالية تم رصدها (للمراجعة)</span>
                        <span className="font-mono text-rose-600">{importFeedback.stats.discrepancies}</span>
                      </div>

                      {importFeedback.stats.errors && importFeedback.stats.errors.length > 0 && (
                        <div className="mt-2 border-t pt-2 text-[10px] text-rose-500 flex flex-col gap-1 max-h-[100px] overflow-y-auto">
                          <span>تنبيهات الأخطاء:</span>
                          {importFeedback.stats.errors.map((err, idx) => (
                            <span key={idx} className="block">• {err}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <GlassButton
                    id="back-to-archive-post-recon"
                    onClick={() => setActiveTab("database")}
                    className="w-full font-bold text-xs !py-2.5"
                  >
                    عرض ومراجعة الشحنات الآن
                  </GlassButton>
                </div>
              ) : (
                <div className="text-center py-10 flex flex-col items-center justify-center gap-3 border rounded-xl border-dashed bg-slate-50 text-slate-400">
                  <span className="text-2xl">⚡</span>
                  <span className="text-xs font-bold leading-normal px-4">
                    بانتظار تلقيم ملف كشف الحساب لمطابقة الإيرادات، فروقات التسعير وفواتير المندوبين.
                  </span>
                </div>
              )}
            </GlassCard>

          </div>

        </div>
      )}

      {/* ➕ TAB 3: REGISTER NEW SHIPPING ORDER MANUALLY */}
      {activeTab === "new_order" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          
          {/* Left Form Panel: Client Info & Shipment values (5 Columns for compact & clean layout) */}
          <GlassCard className="lg:col-span-5 p-6 bg-white border border-slate-150 rounded-2xl flex flex-col gap-5 shadow-sm text-right order-last lg:order-first">
            <div>
              <h3 className="text-sm font-black text-slate-800">بيانات شحنة العميل الجديدة</h3>
              <p className="text-xs text-slate-400 mt-1">يرجى تعبئة بوليصة ورسوم التوصيل. سيتم احتساب قيمة الفاتورة تلقائياً عند إضافة الأصناف.</p>
            </div>

            <form onSubmit={handleSaveOrder} className="flex flex-col gap-4">
              <div className="flex flex-col gap-4">
                <GlassInput
                  id="ship-tracking-input"
                  label="رقم التتبع / بوليصة الشحن (Waybill) *"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="مثال: TRK-BOTANIST-04"
                  required
                />
                
                <GlassInput
                  id="ship-recipient-input"
                  label="اسم العميل المستلم *"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="مثال: محمد أحمد العتيبي"
                  required
                />
                
                <GlassInput
                  id="ship-phone-input"
                  label="رقم الهاتف للتوصيل"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="مثال: 0555555555"
                />
                
                {/* اختيار شركة الشحن */}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-500 block">شركة التوصيل الشريكة (Shipping Partner) *</label>
                  <div className="flex items-center gap-2">
                    <select
                      id="ship-company-select"
                      value={selectedShippingCompanyId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setSelectedShippingCompanyId(cid);
                        const comp = shippingCompanies.find(c => c.id === cid);
                        if (comp && comp.defaultCost !== undefined) {
                          setShippingFee(comp.defaultCost.toString());
                        }
                      }}
                      className="flex-1 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-705 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                      required
                    >
                      <option value="">-- اختر شركة التوصيل --</option>
                      {shippingCompanies.map(comp => (
                        <option key={comp.id} value={comp.id}>
                          {comp.name} {comp.defaultCost !== undefined ? `(التكلفة: ${comp.defaultCost} ${settings.currency})` : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCompany(null);
                        setCompanyName("");
                        setCompanyPhone("");
                        setCompanyAddress("");
                        setCompanyDefaultCost("20");
                        setShowCompanyForm(true);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-black text-sm px-3.5 py-3 rounded-xl transition-all cursor-pointer shadow-sm flex items-center justify-center shrink-0"
                      title="إضافة شركة توصيل سريعة"
                    >
                      +
                    </button>
                  </div>
                </div>

                <GlassInput
                  id="ship-address-input"
                  label="عنوان تسليم النباتات بالتفصيل"
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  placeholder="العنوان: الرياض، حي الياسمين، مخرج 5"
                />

                {/* طريقة دفع وثمن البضائع من العميل */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-500 block">طريقة سداد واستلام قيمة الشحنة *</label>
                  <select
                    id="ship-payment-type-select"
                    value={newOrderPaymentCollectionType}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      setNewOrderPaymentCollectionType(val);
                      // Auto configurations if bank transfer chosen
                      if (val === "bank_transfer_goods_only") {
                        setShippingCostBorneBy("customer");
                      } else if (val === "bank_transfer_goods_and_shipping") {
                        setShippingCostBorneBy("shop");
                      }
                    }}
                    className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-705 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                    required
                  >
                    <option value="cod">💵 الدفع عند الاستلام للشركة (COD - تحصيل البائع)</option>
                    <option value="bank_transfer_goods_only">🏦 تحويل بنكي مسبق للمحل (قيمة السلعة فقط - التوصيل كود على العميل)</option>
                    <option value="bank_transfer_goods_and_shipping">🏦 تحويل بنكي مسبق للمحل بالكامل (السلعة + التوصيل مدفوع مسبقاً)</option>
                  </select>
                  <p className="text-[9px] text-slate-400">
                    {newOrderPaymentCollectionType === "cod" && "💡 الدفع عند الاستلام: ستقوم شركة الشحن بتحصيل كامل قيمة الطرد وتسويتها معكم لاحقاً."}
                    {newOrderPaymentCollectionType === "bank_transfer_goods_only" && "💡 تحويل مسبق (سلع فقط): العميل حوّل للمتجر قيمة البضائع سلفاً. شركة الشحن ستحصل منه فقط قيمة التوصيل."}
                    {newOrderPaymentCollectionType === "bank_transfer_goods_and_shipping" && "💡 تحويل مسبق كامل: حوّل العميل القيمة كاملة للمتجر. ستقوم الشركة بالتوصيل مجاناً للزبون، وتخصم أجرة العمل من محفظتكم."}
                  </p>
                </div>

                 {/* الجهة التي تتحمل رسوم التوصيل */}
                 <div className="flex flex-col gap-1.5">
                   <label className="text-[10px] font-black text-slate-500 block">حساب تكلفة توصيل الشحنة على *</label>
                   <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                     <button
                       type="button"
                       onClick={() => setShippingCostBorneBy("customer")}
                       className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                         shippingCostBorneBy === "customer" 
                           ? "bg-white text-blue-800 font-black shadow-xs border border-blue-100" 
                           : "text-slate-550 hover:text-slate-705"
                       }`}
                     >
                       على الزبون (المشتري)
                     </button>
                     <button
                       type="button"
                       onClick={() => setShippingCostBorneBy("shop")}
                       className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                         shippingCostBorneBy === "shop" 
                           ? "bg-white text-amber-800 font-black shadow-xs border border-amber-100" 
                           : "text-slate-550 hover:text-slate-705"
                       }`}
                     >
                       على المحل (المتجر)
                     </button>
                   </div>
                   <p className="text-[9px] text-slate-400">
                     {shippingCostBorneBy === "customer" 
                       ? "💡 على الزبون: حساب الشركة فقط ثمن البضائع، ولا يخصم منها رسوم الشحن." 
                       : "💡 على المحل: تتحمل الرسوم ويخصمها المندوب/الشركة من قيمة البضائع المستحقة لكم."
                     }
                   </p>
                 </div>

                 <div className="grid grid-cols-2 gap-3">
                   <GlassInput
                     id="ship-value-input"
                     label="ثمن البضائع (سعر السلع) *"
                     value={productValue}
                     onChange={(e) => setProductValue(e.target.value)}
                     placeholder="250"
                     required
                   />
                   
                   <GlassInput
                     id="ship-fee-input"
                     label="رسوم التوصيل المتفق عليها"
                     value={shippingFee}
                     onChange={(e) => setShippingFee(e.target.value)}
                     placeholder="15"
                   />
                 </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t pt-4 mt-2">
                <GlassButton
                  id="cancel-new-order"
                  type="button"
                  onClick={() => setActiveTab("database")}
                >
                  إلغاء التراجع
                </GlassButton>
                <button
                  id="save-new-shipping-order-btn"
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shadow-[2px_2px_8px_rgba(16,185,129,0.3)] transition-all border-none"
                >
                  حفظ وتسجيل الشحنة للتوصيل
                </button>
              </div>
            </form>
          </GlassCard>

          {/* Right Product Catalogue Panel (POS-like catalog) (7 Columns) */}
          <GlassCard className="lg:col-span-7 p-6 bg-white border border-slate-150 rounded-2xl flex flex-col gap-4 shadow-sm text-right">
            
            {/* Header and description */}
            <div className="flex justify-between items-start gap-4">
              <div>
                <h3 className="text-sm font-black text-slate-800">صندوق اختيار وإلحاق المنتجات (مثل نقطة البيع)</h3>
                <p className="text-xs text-slate-400 mt-1">انقر على النباتات المطلوبة لإدراجها في الشحنة وتعديل كمياتها تلقائياً.</p>
              </div>
            </div>

            {/* Catalog controls: Search box & Filter pills */}
            <div className="flex flex-col gap-3">
              {/* Search input field */}
              <div className="relative">
                <input
                  id="shipping-attach-search"
                  type="text"
                  placeholder="البحث عن منتج أو نبتة بالاسم أو الرمز الباركود..."
                  value={attachSearchTerm}
                  onChange={(e) => setAttachSearchTerm(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-10 py-3 text-slate-800 outline-none focus:border-emerald-500 focus:bg-white transition-all font-sans"
                />
                <Search className="absolute right-3.5 top-3.5 w-4 h-4 text-slate-400" />
              </div>

              {/* Scrollable category pills derived from stock */}
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none select-none">
                {categoriesList.map((cat) => (
                  <button
                    id={`attach-cat-capsule-${cat || "misc"}`}
                    key={cat || "misc"}
                    type="button"
                    onClick={() => setAttachSelectedCategory(cat || "all")}
                    className={`
                      px-3.5 py-1.5 
                      rounded-full 
                      text-[10px] font-bold 
                      border 
                      transition-all 
                      duration-200 
                      cursor-pointer
                      whitespace-nowrap
                      ${attachSelectedCategory === (cat || "all")
                        ? "bg-emerald-600/95 hover:bg-emerald-600 text-white border-emerald-500/10 shadow-sm font-black" 
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-800"
                      }
                    `}
                  >
                    {cat === "all" ? "الكل" : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Visual Product Grid Catalog */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto max-h-[290px] p-1 select-none">
              {products
                .filter(prod => {
                  const matchesCategory = attachSelectedCategory === "all" || prod.category === attachSelectedCategory;
                  const matchesSearch = 
                    prod.barcode.toLowerCase().includes(attachSearchTerm.toLowerCase()) ||
                    prod.nameAr.toLowerCase().includes(attachSearchTerm.toLowerCase()) ||
                    prod.nameEn.toLowerCase().includes(attachSearchTerm.toLowerCase());
                  return matchesCategory && matchesSearch;
                })
                .map((prod) => {
                  const isLowStock = prod.stock <= prod.minStockAlert;
                  return (
                    <div 
                      id={`attach-product-card-${prod.id}`}
                      key={prod.id}
                      onClick={() => addOrIncrementItem(prod)}
                      className="bg-white/90 hover:bg-emerald-50/20 border hover:border-emerald-300 rounded-xl p-3 flex flex-col justify-between gap-2.5 cursor-pointer hover:scale-[1.01] transition-all relative overflow-hidden shadow-sm hover:shadow-md pr-3"
                    >
                      {/* stock indicator label */}
                      <span className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[8px] font-bold ${
                        prod.isService ? "bg-indigo-100 text-indigo-700" :
                        prod.stock === 0 ? "bg-rose-500 text-white" :
                        isLowStock ? "bg-amber-100 text-amber-800" :
                        "bg-emerald-55 text-emerald-800"
                      }`}>
                        {prod.isService ? "خدمة" : `${prod.stock} حبة`}
                      </span>

                      {/* Plant Photo area */}
                      <div className="w-full h-16 rounded-lg bg-slate-50 border flex items-center justify-center text-slate-300 overflow-hidden shrink-0">
                        {(prod.image && prod.image.trim() !== "" && prod.image !== "POS ITEM IMG" && prod.image !== "null" && prod.image !== "undefined") ? (
                          <img src={prod.image} alt={prod.nameAr} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[10px] font-bold">🌱</span>
                        )}
                      </div>

                      {/* Plant Metadata block */}
                      <div className="flex-1">
                        <h4 className="font-bold text-[11px] text-slate-800 line-clamp-1">
                          {language === "ar" ? prod.nameAr : prod.nameEn}
                        </h4>
                        <span className="text-[9px] text-slate-400 font-mono tracking-tight">{prod.barcode}</span>
                      </div>

                      {/* Card Price and Quick action */}
                      <div className="flex items-center justify-between border-t pt-2 mt-1 border-slate-100">
                        <span className="text-[11px] font-bold text-emerald-600 font-mono">
                          {prod.price.toFixed(2)} {settings.currency}
                        </span>
                        <div className="p-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded transition-all">
                          <Plus className="w-3.5 h-3.5" />
                        </div>
                      </div>

                    </div>
                  );
                })}
              
              {products.filter(prod => {
                const matchesCategory = attachSelectedCategory === "all" || prod.category === attachSelectedCategory;
                const matchesSearch = 
                  prod.barcode.toLowerCase().includes(attachSearchTerm.toLowerCase()) ||
                  prod.nameAr.toLowerCase().includes(attachSearchTerm.toLowerCase()) ||
                  prod.nameEn.toLowerCase().includes(attachSearchTerm.toLowerCase());
                return matchesCategory && matchesSearch;
              }).length === 0 && (
                <div className="col-span-full py-10 text-center text-xs text-slate-400 bg-slate-50 border border-dashed rounded-xl">
                  لم يتم العثور على أي نباتات أو غراس مطابقة للتصفية.
                </div>
              )}
            </div>

            {/* Added list preview (POS shopping cart lookalike) */}
            <div className="flex flex-col gap-2 border-t pt-4">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <ShoppingCart className="w-3.5 h-3.5 text-emerald-600" />
                <span>أصناف الباقة المرفقة في هذه الشحنة:</span>
              </span>
              
              {orderItems.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 border border-dashed rounded-xl text-xs text-slate-400">
                  انقر على النباتات/الأصناف من الصندوق أعلاه لإرفاقها بالشحنة تلقائياً.
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                  {orderItems.map((item) => {
                    const prod = products.find(p => p.id === item.productId);
                    return (
                      <div key={item.productId} className="flex justify-between items-center text-xs bg-slate-50 hover:bg-slate-100/55 p-2 border rounded-xl gap-3">
                        <div className="flex-1 text-right flex flex-col">
                          <span className="font-bold text-slate-800">{item.name}</span>
                          <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500 font-sans">
                            <span>سعر الصنف:</span>
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              value={Number((item.value / item.qty).toFixed(2)) || 0}
                              onChange={(e) => {
                                const newPrice = parseFloat(e.target.value) || 0;
                                updateItemPrice(item.productId, newPrice);
                              }}
                              className="w-16 h-6 px-1 rounded-md text-xs font-bold text-emerald-700 bg-white border border-slate-200 outline-none text-center focus:border-emerald-500 font-mono"
                            />
                            <span className="font-bold text-[10px]">{settings.currency}</span>
                          </div>
                        </div>
                        
                        {/* Interactive Qty Incrementor/Decrementor like POS */}
                        <div className="flex items-center gap-1.5 bg-white border rounded-lg p-0.5 select-none">
                          <button
                            type="button"
                            onClick={() => decrementItem(item.productId)}
                            className="p-1 hover:bg-slate-100 rounded text-slate-500 font-bold transition-all"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-mono font-bold text-slate-800 px-1 w-6 text-center">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const searchProd = products.find(p => p.id === item.productId);
                              if (searchProd) addOrIncrementItem(searchProd);
                            }}
                            className="p-1 hover:bg-slate-100 rounded text-slate-500 font-bold transition-all"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Summary and delete */}
                        <div className="text-left flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {item.value.toFixed(2)} {settings.currency}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeItemFromDraft(item.productId)}
                            className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors cursor-pointer"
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

          </GlassCard>

        </div>
      )}

      {/* 🏢 TAB 4: MANAGE SHIPPING COMPANIES */}
      {activeTab === "companies" && (
        <div className="flex flex-col gap-6" dir="rtl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-black text-slate-800">إدارة شركات التوصيل والمناديب الشركاء</h2>
              <p className="text-xs text-slate-500 mt-1">قم بإعداد وتوجيه باقات التوصيل مع شركاء الشحن، وتحديد أسعار التوصيل الافتراضية لتوليد الشحنات تلقائياً.</p>
            </div>
            <button
              onClick={() => {
                setEditingCompany(null);
                setCompanyName("");
                setCompanyPhone("");
                setCompanyAddress("");
                setCompanyDefaultCost("20");
                setShowCompanyForm(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-xs px-5 py-3 rounded-xl cursor-pointer transition-all flex items-center justify-center gap-1.5 self-start shadow-md hover:shadow-indigo-200/50 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus className="w-4 h-4 font-black text-white" />
              <span>إضافة شركة توصيل جديدة</span>
            </button>
          </div>

          {showCompanyForm && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[70] animate-fade-in" dir="rtl">
              <GlassCard className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-right relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowCompanyForm(false);
                    setEditingCompany(null);
                  }}
                  className="absolute top-4 left-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
                >
                  ✕
                </button>
                
                <div className="flex items-center gap-2.5 pb-3 border-b">
                  <div className="w-9 h-9 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-700">
                    🏢
                  </div>
                  <div>
                    <h3 className="font-black text-slate-805 text-sm">
                      {editingCompany ? "تعديل بيانات شركة شحن" : "إضافة شركة شحن أو مندوب توصيل جديد"}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">أدخل البيانات الأساسية لشركة التوصيل الشريكة</p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!companyName.trim()) {
                      alert("الرجاء تحديد اسماً للشركة أو المندوب");
                      return;
                    }
                    const cost = parseFloat(companyDefaultCost) || 0;
                    if (editingCompany) {
                      updateShippingCompany({
                        id: editingCompany.id,
                        name: companyName.trim(),
                        phone: companyPhone.trim(),
                        address: companyAddress.trim(),
                        defaultCost: cost
                      });
                    } else {
                      addShippingCompany({
                        name: companyName.trim(),
                        phone: companyPhone.trim(),
                        address: companyAddress.trim(),
                        defaultCost: cost
                      });
                    }
                    setShowCompanyForm(false);
                    setEditingCompany(null);
                    setCompanyName("");
                    setCompanyPhone("");
                    setCompanyAddress("");
                    setCompanyDefaultCost("20");
                  }}
                  className="flex flex-col gap-4"
                >
                  <GlassInput
                    id="co-name"
                    label="اسم شركة الشحن أو المندوب *"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="مثال: شركة سمسا إكسبريس"
                    required
                  />
                  <GlassInput
                    id="co-phone"
                    label="رقم هاتف التواصل"
                    value={companyPhone}
                    onChange={(e) => setCompanyPhone(e.target.value)}
                    placeholder="مثال: 920009999"
                  />
                  <GlassInput
                    id="co-address"
                    label="الموقع أو العنوان الرئيسي"
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                    placeholder="مثال: الرياض، حي السلي"
                  />
                  <GlassInput
                    id="co-cost"
                    label={`رسوم الشحن الافتراضية (${settings.currency})`}
                    value={companyDefaultCost}
                    onChange={(e) => setCompanyDefaultCost(e.target.value)}
                    placeholder="20"
                  />

                  <div className="flex justify-end gap-2 border-t pt-4 mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCompanyForm(false);
                        setEditingCompany(null);
                      }}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 font-bold text-xs rounded-xl cursor-pointer"
                    >
                      إلغاء وإغلاق
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl cursor-pointer shadow-sm transition-colors"
                    >
                      حفظ البيانات
                    </button>
                  </div>
                </form>
              </GlassCard>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-500 font-bold">
                  <th className="p-3.5">اسم الشريك / الشركة</th>
                  <th className="p-3.5">بيانات الرابط والعنوان</th>
                  <th className="p-3.5">رسوم الشحن</th>
                  <th className="p-3.5 text-center">حالة الطرود والطلبات</th>
                  <th className="p-3.5 font-bold text-slate-800 text-left">إجمالي قيمة الشحنات (COD)</th>
                  <th className="p-3.5 font-bold text-emerald-800 text-left">إجمالي المحصّل الفعلي (المدفوع)</th>
                  <th className="p-3.5 font-bold text-amber-800 text-left bg-amber-55/10">رصيدك المتبقي عندهم</th>
                  <th className="p-3.5 text-center">إدارة الحسابات والتعاملات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {shippingCompanies.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      ليس لديك أي شركات توصيل مسجلة حالياً.
                    </td>
                  </tr>
                ) : (
                  shippingCompanies.map((comp) => {
                    const fin = getCompanyFinancials(comp.id);
                    const isExpanded = viewingCompanyPaymentsId === comp.id;
                    return (
                      <React.Fragment key={comp.id}>
                        <tr className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-3.5 font-bold text-slate-900 border-l border-slate-100">
                            <div className="flex flex-col">
                              <span className="text-sm font-black text-slate-800">{comp.name}</span>
                              <span className="text-[9px] text-slate-400 font-mono mt-0.5">ID: {comp.id}</span>
                            </div>
                          </td>
                          <td className="p-3.5 text-slate-500">
                            <div className="flex flex-col gap-0.5 text-[11px]">
                              <span className="font-mono text-slate-700 font-bold">{comp.phone || "بدون هاتف تواصل"}</span>
                              <span className="text-slate-400">{comp.address || "بدون عنوان مسجل"}</span>
                            </div>
                          </td>
                          <td className="p-3.5 font-mono font-bold text-slate-600">
                            {comp.defaultCost !== undefined ? `${comp.defaultCost.toFixed(2)} ${settings.currency}` : "غير محدد"}
                          </td>
                          <td className="p-3.5 text-center font-mono">
                            <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                              <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700 font-bold text-[10px]" title="إجمالي الشحنات">
                                📦 {fin.ordersCount} طرد
                              </span>
                              {fin.activeOrdersCount > 0 && (
                                <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-bold text-[10px] animate-pulse" title="قيد التوصيل">
                                  🚚 {fin.activeOrdersCount} نشط
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-3.5 text-left font-sans">
                            <div className="flex flex-col gap-1 max-w-[170px] mr-auto">
                              <div className="flex justify-between items-center text-[10px] gap-2">
                                <span className="text-slate-400 font-bold">🛒 ثمن البضائع:</span>
                                <span className="font-mono font-bold text-slate-705">{fin.totalGoodsValue.toFixed(2)} {settings.currency}</span>
                              </div>
                              <div className="flex justify-between items-center text-[10px] gap-2 border-b pb-0.5">
                                <span className="text-slate-400 font-bold">🚚 رسوم التوصيل:</span>
                                <span className="font-mono text-slate-450">{fin.totalShippingCost.toFixed(2)} {settings.currency}</span>
                              </div>
                              <div className="flex justify-between items-center font-bold text-xs text-emerald-800">
                                <span>المستحق الصافي:</span>
                                <span className="font-mono text-emerald-700">{fin.totalExpected.toFixed(2)} {settings.currency}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5 font-mono font-black text-emerald-800 text-left">
                            {fin.totalPaid.toFixed(2)} {settings.currency}
                          </td>
                          <td className="p-3.5 text-left bg-amber-55/5 font-bold">
                            <span className={`font-mono font-black text-xs px-2.5 py-1 rounded-lg ${
                              fin.remainingBalance > 1 ? "text-amber-800 bg-amber-55 border border-amber-200" :
                              fin.remainingBalance < -1 ? "text-rose-700 bg-rose-50" : "text-emerald-800 bg-emerald-50/55"
                            }`}>
                              {fin.remainingBalance.toFixed(2)} {settings.currency}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setCompanyPaymentAmount(fin.remainingBalance > 0 ? fin.remainingBalance.toFixed(2) : "0");
                                  setCompanyPaymentNotes("");
                                  
                                  // Pre-select all pending delivered/undelivered orders for this company
                                  const pendingIds = shippingOrders
                                    .filter(o => o.shippingCompanyId === comp.id && o.paymentStatus !== ShippingPaymentStatus.RECEIVED)
                                    .map(o => o.trackingNumber);
                                  setCompanyBatchSelectedOrders(pendingIds);
                                  setCompanyCollectionTab(pendingIds.length > 0 ? "batch" : "manual");
                                  
                                  setShowCompanyPaymentModal(comp);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1 shadow-sm"
                                title="تسجيل مبالغ مستلمة مجمعة من الشركة لتصفية الحساب"
                              >
                                <span>💰 تحصيل الرصيد</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setViewingCompanyPaymentsId(isExpanded ? null : comp.id);
                                }}
                                className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                                  isExpanded ? "bg-slate-700 text-white border-slate-700" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                {isExpanded ? "📂 إخفاء الدفعات" : `🧾 كشف الدفعات (${fin.payments.length})`}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCompany(comp);
                                  setCompanyName(comp.name);
                                  setCompanyPhone(comp.phone || "");
                                  setCompanyAddress(comp.address || "");
                                  setCompanyDefaultCost(comp.defaultCost !== undefined ? comp.defaultCost.toString() : "20");
                                  setShowCompanyForm(true);
                                }}
                                className="bg-slate-50 hover:bg-slate-100 border text-slate-700 p-1.5 rounded-lg cursor-pointer"
                                title="تعديل"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteConfirmTarget({
                                    type: 'company',
                                    id: comp.id,
                                    name: comp.name
                                  });
                                }}
                                className="bg-rose-50 hover:bg-rose-100 text-rose-600 p-1.5 rounded-lg cursor-pointer"
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Collapsible details row for payment history audit log */}
                        {isExpanded && (() => {
                          const compOrders = shippingOrders.filter(o => o.shippingCompanyId === comp.id);
                          const operations: any[] = [];

                          // Add general payments
                          fin.payments.forEach((pay: any) => {
                            operations.push({
                              id: pay.id,
                              date: pay.date,
                              type: 'general_payment',
                              title: "💳 حوالة مالية مجمعة / دفعة عامة من الحساب",
                              detail: pay.notes || "تصفية رصيد حساب دوري",
                              expected: null,
                              received: pay.amount,
                              discrepancy: 0,
                              statusText: "✓ تم الاستلام بالقاصة",
                              ref: pay
                            });
                          });

                          // Add order settlements
                          compOrders.forEach((o: any) => {
                            const isSettled = o.receivedAmount !== undefined || o.paymentStatus === ShippingPaymentStatus.RECEIVED;
                            let statusTextAr = "⏳ بانتظار التصفية";
                            if (isSettled) {
                              statusTextAr = o.reconciliationStatus === ReconciliationStatus.SUCCESS ? "✓ مطابقة تامة" : "⚠️ فروقات تصفية";
                            }
                            if (o.status === ShippingOrderStatus.FULLY_RETURNED) {
                              statusTextAr = "📦 مسترجع للمخزن";
                            } else if (o.status === ShippingOrderStatus.LOST) {
                              statusTextAr = "❌ طرد مفقود";
                            }

                            operations.push({
                              id: "ord-set-" + o.trackingNumber,
                              date: o.settlementDate || o.date,
                              type: 'order_settlement',
                              title: o.status === ShippingOrderStatus.FULLY_RETURNED ? `📦 طرد مسترجع رقم ${o.trackingNumber}` :
                                     o.status === ShippingOrderStatus.LOST ? `❌ طرد مفقود رقم ${o.trackingNumber}` :
                                     o.status === ShippingOrderStatus.PARTIAL_RETURN ? `⚠️ مسترجع جزئي رقم ${o.trackingNumber}` :
                                     `🟢 تسليم شحنة رقم ${o.trackingNumber}`,
                              detail: `العميل المستلم: ${o.customerName}${o.notes ? ` (${o.notes})` : ''}`,
                              expected: o.expectedNet,
                              received: isSettled ? (o.receivedAmount || 0) : null,
                              discrepancy: isSettled ? (o.discrepancy || 0) : null,
                              statusText: statusTextAr,
                              ref: o
                            });
                          });

                          // Sort newest first
                          operations.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                          return (
                            <tr className="bg-slate-50/80">
                              <td colSpan={8} className="p-4 border-2 border-slate-200/40 rounded-2xl">
                                <div className="flex flex-col gap-4 text-right animate-fade-in font-sans">
                                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-slate-100 border border-slate-200/60 p-3 rounded-2xl gap-3 text-[11px] font-bold text-slate-700 shadow-xs">
                                    <div className="flex items-center gap-1.5 matches-theme">
                                      <span className="text-sm">🧾 كشف العمليات المالية والمطابقات لشركة: </span>
                                      <strong className="text-slate-900 text-sm border-b-2 border-slate-400 pb-0.5">{comp.name}</strong>
                                    </div>
                                    
                                    <div className="flex flex-wrap items-center gap-2">
                                      <div className="bg-white px-3 py-1.5 rounded-xl border border-slate-150 text-slate-600">
                                        <span>المطالبات (expected COD): </span>
                                        <span className="text-slate-900 font-mono font-black">{fin.totalExpected.toFixed(2)} {settings.currency}</span>
                                      </div>
                                      <div className="bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-150 text-emerald-800">
                                        <span>إجمالي المقبوض كلياً: </span>
                                        <span className="text-emerald-950 font-mono font-black">{fin.totalPaid.toFixed(2)} {settings.currency}</span>
                                      </div>
                                      <div className="bg-amber-55/15 px-3 py-1.5 rounded-xl border border-amber-200 text-amber-900 animate-pulse">
                                        <span>الرصيد المعلق عندهم: </span>
                                        <span className="text-amber-950 font-mono font-black">{fin.remainingBalance.toFixed(2)} {settings.currency}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs max-h-[300px] overflow-y-auto">
                                    <table className="w-full text-right border-collapse text-[11px]">
                                      <thead>
                                        <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 sticky top-0 z-10">
                                          <th className="p-3">التاريخ والوقت</th>
                                          <th className="p-3">بيان وتفاصيل العملية</th>
                                          <th className="p-3 text-center">نوع الحركة</th>
                                          <th className="p-3 text-left font-sans">الصافي المتوقع</th>
                                          <th className="p-3 text-left font-sans">المستلم الفعلي</th>
                                          <th className="p-3 text-left font-sans">الفروقات المالية</th>
                                          <th className="p-3 text-center">حالة وحصيلة المطابقة</th>
                                          <th className="p-3 text-center">إجراءات التحكم السريع</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                                        {operations.length === 0 ? (
                                          <tr>
                                            <td colSpan={8} className="p-8 text-center text-slate-400 font-sans">
                                              💡 لا توجد أي عمليات توصيل أو تسديدات مسجلة لهذه الشركة حتى الآن.
                                            </td>
                                          </tr>
                                        ) : (
                                          operations.map((op, idx) => {
                                            const isGeneral = op.type === 'general_payment';
                                            return (
                                              <tr key={idx} className="hover:bg-slate-50/60 transition-all">
                                                <td className="p-3 font-mono text-slate-450">
                                                  {new Date(op.date).toLocaleString("ar-SA", {
                                                    year: 'numeric',
                                                    month: '2-digit',
                                                    day: '2-digit',
                                                    hour: '2-digit',
                                                    minute: '2-digit'
                                                  })}
                                                </td>
                                                <td className="p-3">
                                                  <div className="flex flex-col">
                                                    <span className="font-bold text-slate-800 text-[11px]">{op.title}</span>
                                                    <span className="text-[10px] text-slate-400 mt-0.5">{op.detail}</span>
                                                  </div>
                                                </td>
                                                <td className="p-3 text-center">
                                                  {isGeneral ? (
                                                    <span className="inline-block px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-100/50 text-[10px] font-black">
                                                      💳 حوالة عامة
                                                    </span>
                                                  ) : (
                                                    <span className="inline-block px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-100/50 text-[10px] font-black">
                                                      📦 تسوية طرد
                                                    </span>
                                                  )}
                                                </td>
                                                <td className="p-3 text-left font-mono font-bold text-slate-500">
                                                  {op.expected !== null ? `${op.expected.toFixed(2)} ${settings.currency}` : "—"}
                                                </td>
                                                <td className="p-3 text-left font-mono font-black text-emerald-800">
                                                  {op.received !== null ? `${op.received.toFixed(2)} ${settings.currency}` : "⏳ قيد التوصيل/معلق"}
                                                </td>
                                                <td className="p-3 text-left font-mono font-black">
                                                  {op.discrepancy !== null ? (
                                                    Math.abs(op.discrepancy) < 0.05 ? (
                                                      <span className="text-emerald-600">0.00 (تطابق)</span>
                                                    ) : op.discrepancy > 0 ? (
                                                      <span className="text-emerald-700">+{op.discrepancy.toFixed(2)} {settings.currency}</span>
                                                    ) : (
                                                      <span className="text-rose-600">{op.discrepancy.toFixed(2)} {settings.currency}</span>
                                                    )
                                                  ) : "—"}
                                                </td>
                                                <td className="p-3 text-center">
                                                  <span className={`inline-block px-2 py-0.5 rounded-lg font-black text-[10px] ${
                                                    op.statusText.includes("طابق") ? "bg-emerald-50 text-emerald-700 border border-emerald-150" :
                                                    op.statusText.includes("فرق") ? "bg-rose-50 text-rose-700 border border-rose-150 animate-pulse" :
                                                    (op.statusText.includes("استرجع") || op.statusText.includes("مسترجع")) ? "bg-slate-100 text-slate-500 border border-slate-200" :
                                                    op.statusText.includes("مفقود") ? "bg-red-50 text-red-700 border border-red-150" :
                                                    "bg-slate-50 text-slate-400 border border-slate-150"
                                                  }`}>
                                                    {op.statusText}
                                                  </span>
                                                </td>
                                                <td className="p-3 text-center">
                                                  {isGeneral ? (
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setDeleteConfirmTarget({
                                                          type: 'payment',
                                                          id: op.ref.id,
                                                          name: `${op.ref.amount} ${settings.currency}`,
                                                          extraId: comp.id
                                                        });
                                                      }}
                                                      className="text-rose-600 hover:bg-rose-50 border border-rose-200/50 hover:border-rose-300 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors"
                                                    >
                                                      حذف الدفعة
                                                    </button>
                                                  ) : (
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        const order = op.ref;
                                                        setSettlementModalOrder(order);
                                                        setActualReceivedAmt(order.receivedAmount !== undefined ? order.receivedAmount.toString() : order.expectedNet.toString());
                                                        setSettlementPaymentStatus(order.paymentStatus || ShippingPaymentStatus.RECEIVED);
                                                        setSettlementNotes(order.notes || "");
                                                        setSettlementDeliveryStatus(order.status || ShippingOrderStatus.DELIVERED);
                                                        setSettlementParcelValue(order.parcelValue.toString());
                                                        setSettlementShippingCost(order.shippingCost.toString());
                                                        setSettlementCostBorneBy(order.shippingCostBorneBy || "customer");
                                                        setSettlementPaymentCollectionType(order.paymentCollectionType || "cod");
                                                      }}
                                                      className="text-emerald-700 hover:bg-emerald-50 border border-emerald-200/60 hover:border-emerald-300 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors flex items-center justify-center gap-1 mx-auto"
                                                    >
                                                      <span>تعديل التصفية ⚙️</span>
                                                    </button>
                                                  )}
                                                </td>
                                              </tr>
                                            );
                                          })
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })()}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 💰 DETAILED PAYMENT COLLECTION SETTLEMENT MODAL */}
      {settlementModalOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" dir="rtl">
          <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-right relative">
            <button
              onClick={() => setSettlementModalOrder(null)}
              className="absolute top-4 left-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
            >
              ✕
            </button>
            
            <div className="flex items-center gap-2.5 pb-3 border-b">
              <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center">
                <Truck className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <h3 className="font-black text-slate-800 text-sm">تسجيل التحصيل والتسوية المالية للشحنة</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">بوليصة تتبع رقم: {settlementModalOrder.trackingNumber}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 border rounded-2xl text-[11px] text-slate-650 font-sans">
              <div>
                <span className="block text-[10px] text-slate-400 font-bold mb-0.5">العميل المستلم:</span>
                <span className="font-bold text-slate-800">{settlementModalOrder.customerName}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 font-bold mb-0.5">شركة التوصيل:</span>
                <span className="font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded text-[10px]">
                  {settlementModalOrder.shippingCompanyName || "مندوب عام / محلي"}
                </span>
              </div>
              
              {/* تعديل تفاصيل البضائع والشحن */}
              <div className="col-span-2 border-t pt-3 mt-1 flex flex-col gap-2.5">
                <span className="text-[10px] font-black text-emerald-950 bg-emerald-100/50 p-1.5 rounded-lg block">📝 تعديل قيم وتكلفة التوصيل في التسوية الحالية</span>
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] font-bold text-slate-550 block">ثمن البضائع (سعر السلع):</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={settlementParcelValue}
                      onChange={(e) => setSettlementParcelValue(e.target.value)}
                      className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl p-2 text-slate-800 focus:border-emerald-500 outline-none font-mono text-center"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] font-bold text-slate-550 block">رسوم التوصيل المقررة:</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={settlementShippingCost}
                      onChange={(e) => setSettlementShippingCost(e.target.value)}
                      className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl p-2 text-slate-800 focus:border-emerald-500 outline-none font-mono text-center"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-slate-550 block">من يتحمل تكلفة توصيل الطرد؟</label>
                  <div className="grid grid-cols-2 gap-1.5 bg-white p-0.5 border border-slate-200 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSettlementCostBorneBy("customer")}
                      className={`py-1.5 text-[10px] font-bold rounded-lg cursor-pointer transition-all ${
                        settlementCostBorneBy === "customer" 
                          ? "bg-blue-50 text-blue-900 border border-blue-200 font-black" 
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      على الزبون (المشتري)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettlementCostBorneBy("shop")}
                      className={`py-1.5 text-[10px] font-bold rounded-lg cursor-pointer transition-all ${
                        settlementCostBorneBy === "shop" 
                          ? "bg-amber-50 text-amber-900 border border-amber-200 font-black" 
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      على المحل (المتجر)
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1 mt-1">
                  <label className="text-[9px] font-bold text-slate-550 block">طريقة سداد واستلام قيمة الشحنة:</label>
                  <select
                    value={settlementPaymentCollectionType}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      setSettlementPaymentCollectionType(val);
                      if (val === "bank_transfer_goods_only") {
                        setSettlementCostBorneBy("customer");
                        setActualReceivedAmt("0");
                      } else if (val === "bank_transfer_goods_and_shipping") {
                        setSettlementCostBorneBy("shop");
                        setActualReceivedAmt((-parseFloat(settlementShippingCost || "0")).toString());
                      } else {
                        // Reset to standard COD calculation
                        const computedVal = settlementCostBorneBy === "shop" 
                          ? (parseFloat(settlementParcelValue) || 0) - (parseFloat(settlementShippingCost) || 0)
                          : (parseFloat(settlementParcelValue) || 0);
                        setActualReceivedAmt(computedVal.toString());
                      }
                    }}
                    className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl p-2 text-slate-800 focus:border-emerald-500 outline-none font-sans"
                  >
                    <option value="cod">💵 الدفع عند الاستلام للشركة (COD)</option>
                    <option value="bank_transfer_goods_only">🏦 تحويل بنكي للمتجر (البضاعة فقط - الشحن على العميل للمندوب)</option>
                    <option value="bank_transfer_goods_and_shipping">🏦 تحويل بنكي للمتجر كاملاً (البضاعة+التوصيل - المحل يدفع الشركة)</option>
                  </select>
                </div>
              </div>

              {/* الصافي المحتسب الفعلي والفرق المالي تلقائياً */}
              <div className="col-span-2 mt-2 pt-2 border-t flex flex-col gap-1 text-xs">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>المستحق الصافي المتوقع تحصيله:</span>
                  <span className="font-mono text-emerald-800 font-black">
                    {(() => {
                      const expectedNetCalc = settlementPaymentCollectionType === "bank_transfer_goods_only"
                        ? 0
                        : settlementPaymentCollectionType === "bank_transfer_goods_and_shipping"
                          ? -(parseFloat(settlementShippingCost) || 0)
                          : (settlementCostBorneBy === "shop" 
                            ? (parseFloat(settlementParcelValue) || 0) - (parseFloat(settlementShippingCost) || 0)
                            : (parseFloat(settlementParcelValue) || 0));
                      return expectedNetCalc.toFixed(2);
                    })()} {settings.currency}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-[10px] text-slate-400 mt-1 border-b pb-1.5">
                  <span>الصيغة الفعالة المطبقة:</span>
                  <span>
                    {settlementPaymentCollectionType === "bank_transfer_goods_only" && "تحويل بنكي مسبق للسلع: صافي مستحق من الشركة = 0 (تحصيل الشحن للشركة مباشرة)"}
                    {settlementPaymentCollectionType === "bank_transfer_goods_and_shipping" && `تحويل كامل مسبق: يخصم الشحن من المحل = -${parseFloat(settlementShippingCost) || 0}`}
                    {settlementPaymentCollectionType === "cod" && (settlementCostBorneBy === "shop"
                      ? `سعر السلعة (${parseFloat(settlementParcelValue) || 0}) - رسوم التوصيل (${parseFloat(settlementShippingCost) || 0})`
                      : `سعر السلعة فقط (${parseFloat(settlementParcelValue) || 0}) دون خصم الرسوم`
                    )}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-[11px] mt-1.5">
                  <span>الفارق المالي الحالي:</span>
                  {(() => {
                    const expectedNetCalc = settlementPaymentCollectionType === "bank_transfer_goods_only"
                      ? 0
                      : settlementPaymentCollectionType === "bank_transfer_goods_and_shipping"
                        ? -(parseFloat(settlementShippingCost) || 0)
                        : (settlementCostBorneBy === "shop" 
                          ? (parseFloat(settlementParcelValue) || 0) - (parseFloat(settlementShippingCost) || 0)
                          : (parseFloat(settlementParcelValue) || 0));
                    const amtTemp = parseFloat(actualReceivedAmt) || 0;
                    const diffCalc = amtTemp - expectedNetCalc;
                    if (Math.abs(diffCalc) < 0.05) {
                      return <span className="text-emerald-600 font-black">0.00 (تصفية متطابقة)</span>;
                    } else if (diffCalc > 0) {
                      return <span className="text-emerald-700 font-black">+{diffCalc.toFixed(2)} {settings.currency} (فائض زيادة عن المتوقع)</span>;
                    } else {
                      return <span className="text-rose-600 font-black">{diffCalc.toFixed(2)} {settings.currency} (عجز/نقص في التحصيل)</span>;
                    }
                  })()}
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = parseFloat(actualReceivedAmt);
                if (isNaN(amt)) {
                  alert("الرجاء إدخال مبلغ تحصيل صحيح");
                  return;
                }

                const computedParcelValue = parseFloat(settlementParcelValue) || 0;
                const computedShippingCost = parseFloat(settlementShippingCost) || 0;

                let computedExpectedNet = 0;
                if (settlementPaymentCollectionType === "bank_transfer_goods_only") {
                  computedExpectedNet = 0;
                } else if (settlementPaymentCollectionType === "bank_transfer_goods_and_shipping") {
                  computedExpectedNet = -computedShippingCost;
                } else {
                  computedExpectedNet = settlementCostBorneBy === "shop" 
                    ? computedParcelValue - computedShippingCost 
                    : computedParcelValue;
                }

                // Check difference
                const discrepancyAmt = amt - computedExpectedNet;
                const holdsValue = Math.abs(discrepancyAmt) < 0.05;

                let customNote = settlementNotes.trim();
                if (!customNote) {
                  if (settlementPaymentCollectionType === "bank_transfer_goods_only") {
                    customNote = "تم تصفية الشحنة (تحويل بنكي مسبق للبضائع فقط)";
                  } else if (settlementPaymentCollectionType === "bank_transfer_goods_and_shipping") {
                    customNote = "تم تصفية الشحنة (تحويل بنكي مسبق للبضائع + التوصيل)";
                  }
                }
                
                updateShippingOrder({
                  ...settlementModalOrder,
                  parcelValue: computedParcelValue,
                  shippingCost: computedShippingCost,
                  shippingCostBorneBy: settlementCostBorneBy,
                  expectedNet: computedExpectedNet,
                  paymentCollectionType: settlementPaymentCollectionType,
                  status: settlementDeliveryStatus,
                  receivedAmount: amt,
                  discrepancy: discrepancyAmt,
                  paymentStatus: settlementPaymentStatus,
                  reconciliationStatus: holdsValue ? ReconciliationStatus.SUCCESS : ReconciliationStatus.DISCREPANCY,
                  notes: customNote || undefined,
                  settlementDate: new Date().toISOString(),
                  depositSource: settlementDepositSource
                });

                if (settlementDepositSource === "cashier") {
                  updateBalances(cashBalance + amt, bankBalance);
                } else if (settlementDepositSource === "bank") {
                  updateBalances(cashBalance, bankBalance + amt);
                }

                setSettlementModalOrder(null);
                alert("تم تسجيل وإثبات التحصيل المالي للشحنة بنجاح في النظام!");
              }}
              className="flex flex-col gap-4 text-right"
            >
              {/* 1. Actual amount input */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-500 block">المبلغ الفعلي المستلم من الشركة / المندوب *</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="مثال: 315.00"
                    value={actualReceivedAmt}
                    onChange={(e) => setActualReceivedAmt(e.target.value)}
                    className="w-full text-xs font-black bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:bg-white focus:border-emerald-500 outline-none font-mono text-right"
                    required
                  />
                  <span className="absolute left-3 top-3 text-[10px] text-slate-400 font-bold">{settings.currency}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* 2. Delivery status */}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-500 block">حالة توصيل الشحنة للعميل</label>
                  <select
                    value={settlementDeliveryStatus}
                    onChange={(e) => setSettlementDeliveryStatus(e.target.value as ShippingOrderStatus)}
                    className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                  >
                    <option value={ShippingOrderStatus.DELIVERED}>🟢 تم التسليم للعميل</option>
                    <option value={ShippingOrderStatus.UNDER_DELIVERY}>🚚 قيد التوصيل</option>
                    <option value={ShippingOrderStatus.FULLY_RETURNED}>📦 مسترجع بالكامل للمستودع</option>
                    <option value={ShippingOrderStatus.PARTIAL_RETURN}>⚠️ مسترجع جزئي</option>
                    <option value={ShippingOrderStatus.LOST}>❌ مفقود</option>
                  </select>
                </div>

                {/* 3. Collection state */}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-500 block">حالة تسديد الرصيد للشركة</label>
                  <select
                    value={settlementPaymentStatus}
                    onChange={(e) => setSettlementPaymentStatus(e.target.value as ShippingPaymentStatus)}
                    className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                  >
                    <option value={ShippingPaymentStatus.RECEIVED}>✓ تم التحصيل والتسوية</option>
                    <option value={ShippingPaymentStatus.PROCESSING}>⏳ تصفية جزئية معلقة</option>
                    <option value={ShippingPaymentStatus.NOT_COLLECTED}>لم يتم تسليمه بعد</option>
                  </select>
                </div>
              </div>

              {/* Deposit Source Selection */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-500 block">حدد مكان إيداع الأموال المستلمة *</label>
                <select
                  value={settlementDepositSource}
                  onChange={(e) => setSettlementDepositSource(e.target.value as "cashier" | "vault" | "bank")}
                  className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                >
                  <option value="cashier">💵 درج كاشير المعرض</option>
                  <option value="vault">🔒 صندوق الخزنة الرئيسية</option>
                  <option value="bank">💳 حساب البنك / الشبكة</option>
                </select>
              </div>

              {/* 4. Notes input */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-black text-slate-500 block">ملاحظات التحصيل والتصفية</label>
                <textarea
                  placeholder="ملاحظات حول الفارق المالي أو تأكيد الاستلام من الشركة..."
                  value={settlementNotes}
                  onChange={(e) => setSettlementNotes(e.target.value)}
                  className="w-full text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans min-h-[50px] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setSettlementModalOrder(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 font-bold text-xs rounded-xl cursor-pointer transition-all"
                >
                  إلغاء وإغلاق
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-all flex items-center gap-1"
                >
                  <span>✓ اعتماد وتأكيد التحصيل</span>
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* 📦 MODAL FOR BATCH COLLECTION / SETTLEMENT OF BULK SELECTED PACKAGES */}
      {showBulkSettlementModal && (() => {
        const selectedOrdersToProcess = shippingOrders.filter(o => selectedOrderNums.includes(o.trackingNumber));
        const totalGoods = selectedOrdersToProcess.reduce((sum, o) => sum + o.parcelValue, 0);
        const totalShipCost = selectedOrdersToProcess.reduce((sum, o) => sum + o.shippingCost, 0);
        const totalExpectedNet = selectedOrdersToProcess.reduce((sum, o) => sum + o.expectedNet, 0);

        return (
          <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" dir="rtl">
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-right relative">
              <button
                onClick={() => setShowBulkSettlementModal(false)}
                className="absolute top-4 left-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer text-xs font-bold font-sans"
              >
                ✕
              </button>
              
              <div className="flex items-center gap-2.5 pb-3 border-b">
                <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center border border-emerald-100">
                  <span className="text-emerald-700 text-base">💰</span>
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-sm font-sans">تسجيل التحصيل والتسوية المجمعة للطرود</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-sans">معالجة دفعات شهرية / أسبوعية مجمعة لشركات التوصيل</p>
                </div>
              </div>

              {/* Informational Financial Status panel */}
              <div className="flex flex-col gap-3 bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <span className="text-[10px] font-black text-slate-500 block border-b pb-1 font-sans">ملخص الشحنات المختارة ({selectedOrdersToProcess.length} طرود)</span>
                <div className="grid grid-cols-3 gap-2.5 text-right">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-150">
                    <span className="block text-[9px] text-slate-400 font-bold font-sans">🛒 قيمة البضائع:</span>
                    <span className="font-mono font-black text-slate-800 text-xs">{totalGoods.toFixed(2)} {settings.currency}</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-150">
                    <span className="block text-[9px] text-slate-400 font-bold font-sans">🚚 رسوم التوصيل:</span>
                    <span className="font-mono font-black text-slate-500 text-xs">{totalShipCost.toFixed(2)} {settings.currency}</span>
                  </div>
                  <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-100 flex flex-col justify-center">
                    <span className="block text-[9px] text-emerald-700 font-bold font-sans">المستحق المجمّع الصافي:</span>
                    <span className="font-mono font-black text-emerald-950 text-sm">{totalExpectedNet.toFixed(2)} {settings.currency}</span>
                  </div>
                </div>

                {/* Scrolled list of tracking numbers inside */}
                <div className="bg-white border rounded-lg p-2 max-h-[80px] overflow-y-auto text-[10px] text-slate-500 font-mono flex flex-wrap gap-1.5 leading-relaxed">
                  {selectedOrdersToProcess.map(o => (
                    <span key={o.trackingNumber} className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      {o.trackingNumber} ({o.shippingCompanyName || "مندوب"})
                    </span>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  
                  selectedOrdersToProcess.forEach(o => {
                    updateShippingOrder({
                      ...o,
                      status: ShippingOrderStatus.DELIVERED,
                      receivedAmount: o.expectedNet,
                      discrepancy: 0,
                      paymentStatus: ShippingPaymentStatus.RECEIVED,
                      reconciliationStatus: ReconciliationStatus.SUCCESS,
                      settlementDate: new Date().toISOString(),
                      depositSource: bulkDepositSource,
                      notes: bulkNotes.trim() ? `${o.notes || ""}\n[تصفية مجمعة: ${bulkNotes.trim()}]`.trim() : o.notes
                    });
                  });

                  setSelectedOrderNums([]);
                  setBulkNotes("");
                  setShowBulkSettlementModal(false);
                  alert(`تم بنجاح تصفية وتحصيل عدد (${selectedOrdersToProcess.length}) شحنة وإيداع مبلغ إجمالي ${totalExpectedNet.toFixed(2)} ${settings.currency} بنجاح في جهة الإيداع!`);
                }}
                className="flex flex-col gap-4 text-right"
              >
                {/* 1. Deposit source */}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-500 block">مكان إيداع الأموال المستلمة</label>
                  <select
                    value={bulkDepositSource}
                    onChange={(e) => setBulkDepositSource(e.target.value as "cashier" | "vault" | "bank")}
                    className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                  >
                    <option value="cashier">💵 درج كاشير المعرض الرئيسي</option>
                    <option value="vault">🔒 صندوق الخزنة الرئيسية للمتجر</option>
                    <option value="bank">💳 الحساب البنكي / الشبكة الرقمية</option>
                  </select>
                </div>

                {/* 2. Notes */}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-500 block font-sans">بيان وملاحظات المعاملة المجمعة</label>
                  <textarea
                    placeholder="مثال: تصفية كشوف شهر شعبان، حوالة مجمعة من أرامكس..."
                    value={bulkNotes}
                    onChange={(e) => setBulkNotes(e.target.value)}
                    className="w-full text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans min-h-[60px] resize-none"
                  />
                  <span className="text-[9px] text-slate-400 font-sans">💡 سيتم كتابة هذه الملاحظة تلقائياً في سجل وسجلات كافّة الطرود المحددة أعلاه.</span>
                </div>

                <div className="flex justify-end gap-2 border-t pt-4 mt-2">
                  <button
                    type="button"
                    onClick={() => setShowBulkSettlementModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 font-bold text-xs rounded-xl cursor-pointer font-sans"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-all flex items-center gap-1 font-sans"
                  >
                    <span>✓ اعتماد تصفية المجموعة</span>
                  </button>
                </div>
              </form>
            </GlassCard>
          </div>
        );
      })()}

      {/* 💳 MODAL FOR GENERAL COMPANY COLLECTION / MONTHLY ACCOUNT SETTLEMENT */}
      {showCompanyPaymentModal && (() => {
        const fin = getCompanyFinancials(showCompanyPaymentModal.id);
        const compOrders = shippingOrders.filter(
          o => o.shippingCompanyId === showCompanyPaymentModal.id &&
               o.paymentStatus !== ShippingPaymentStatus.RECEIVED
        );

        // Calculate dynamic real-time status of selected batch orders inside this modal workspace
        const selectedBatchTotalGoods = compOrders
          .filter(o => companyBatchSelectedOrders.includes(o.trackingNumber))
          .reduce((sum, o) => sum + o.parcelValue, 0);
        const selectedBatchTotalShippingCost = compOrders
          .filter(o => companyBatchSelectedOrders.includes(o.trackingNumber))
          .reduce((sum, o) => sum + o.shippingCost, 0);
        const selectedBatchTotalExpected = compOrders
          .filter(o => companyBatchSelectedOrders.includes(o.trackingNumber))
          .reduce((sum, o) => sum + o.expectedNet, 0);

        return (
          <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" dir="rtl">
            <GlassCard className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-right relative">
              <button
                type="button"
                onClick={() => setShowCompanyPaymentModal(null)}
                className="absolute top-4 left-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer text-xs font-bold font-sans"
              >
                ✕
              </button>
              
              <div className="flex items-center gap-2.5 pb-2 border-b">
                <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center border border-emerald-100">
                  <span className="text-emerald-700 text-base">💸</span>
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-sm font-sans font-black">تحصيل وتسوية حسابات الشركاء</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">الشركة: <strong className="text-emerald-800 font-extrabold">{showCompanyPaymentModal.name}</strong></p>
                </div>
              </div>

              {/* Account summary banner */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 p-3 rounded-2xl">
                <div className="bg-white p-2.5 rounded-xl border border-slate-150">
                  <span className="block text-[9px] text-slate-400 font-bold">🛒 إجمالي البضائع:</span>
                  <span className="font-mono font-bold text-slate-800 text-xs">{fin.totalGoodsValue.toFixed(2)} {settings.currency}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-slate-150">
                  <span className="block text-[9px] text-slate-400 font-bold">🚚 رسوم التوصيل الكلية:</span>
                  <span className="font-mono font-bold text-slate-500 text-xs">{fin.totalShippingCost.toFixed(2)} {settings.currency}</span>
                </div>
                <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-100">
                  <span className="block text-[9px] text-emerald-800 font-bold">صافي المتبقي في الرصيد:</span>
                  <span className="font-mono font-black text-emerald-950 text-sm">{fin.remainingBalance.toFixed(2)} {settings.currency}</span>
                </div>
              </div>

              {/* 🔄 Tabs selection */}
              <div className="flex border-b border-slate-200 gap-1 mt-1">
                <button
                  type="button"
                  onClick={() => setCompanyCollectionTab("batch")}
                  className={`flex-1 pb-2 md:pb-2.5 text-xs font-extrabold border-b-2 transition-all cursor-pointer text-center ${
                    companyCollectionTab === "batch"
                      ? "border-emerald-600 text-emerald-800 font-black"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  📦 تسوية الطرود معلقة التصفية ({compOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCompanyCollectionTab("manual")}
                  className={`flex-1 pb-2 md:pb-2.5 text-xs font-extrabold border-b-2 transition-all cursor-pointer text-center ${
                    companyCollectionTab === "manual"
                      ? "border-emerald-600 text-emerald-800 font-black"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  💵 تسجيل دفعة عامة يدوية / تسوية رصيد
                </button>
              </div>

              {companyCollectionTab === "batch" ? (
                /* Tab 1: Bulk Package collection layout */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const selectedToProcess = compOrders.filter(o => companyBatchSelectedOrders.includes(o.trackingNumber));
                    if (selectedToProcess.length === 0) {
                      alert("الرجاء اختيار طرد واحد معلق على الأقل لتسويته.");
                      return;
                    }

                    // 1. Process orders in bulk
                    selectedToProcess.forEach(o => {
                      updateShippingOrder({
                        ...o,
                        status: ShippingOrderStatus.DELIVERED,
                        receivedAmount: o.expectedNet,
                        discrepancy: 0,
                        paymentStatus: ShippingPaymentStatus.RECEIVED,
                        reconciliationStatus: ReconciliationStatus.SUCCESS,
                        settlementDate: new Date().toISOString(),
                        depositSource: bulkDepositSource,
                        notes: companyPaymentNotes.trim() ? `${o.notes || ""}\n[تصفية دورية لشركة: ${companyPaymentNotes.trim()}]`.trim() : o.notes
                      });
                    });

                    // 2. Process double-entry company balance sheet ledger payment matching
                    const totalAmt = selectedToProcess.reduce((sum, o) => sum + o.expectedNet, 0);
                    const newPayment = {
                      id: "pay-" + Date.now(),
                      amount: totalAmt,
                      date: new Date().toISOString(),
                      notes: companyPaymentNotes.trim() 
                        ? `تحصيل مالي مجمع لعدد (${selectedToProcess.length}) طرد: ${companyPaymentNotes.trim()}`
                        : `تحصيل مالي مجمع كلي لعدد (${selectedToProcess.length}) طرد بانتظار التصفية`,
                      isBatchSettlement: true,
                      depositSource: bulkDepositSource
                    };

                    const updatedCompany = {
                      ...showCompanyPaymentModal,
                      payments: [...(showCompanyPaymentModal.payments || []), newPayment]
                    };

                    updateShippingCompany(updatedCompany);
                    
                    if (bulkDepositSource === "cashier") {
                      updateBalances(cashBalance + totalAmt, bankBalance);
                    } else if (bulkDepositSource === "bank") {
                      updateBalances(cashBalance, bankBalance + totalAmt);
                    }

                    setShowCompanyPaymentModal(null);
                    alert(`تم بنجاح تصفية وتحصيل عدد (${selectedToProcess.length}) شحنة وقيد دفعة إجمالية بقيمة ${totalAmt.toFixed(2)} ${settings.currency} في سجلات الشركة وتصفير رصيدهم!`);
                  }}
                  className="flex flex-col gap-4 text-right"
                >
                  {compOrders.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 bg-slate-50 border border-slate-150 rounded-xl">
                      <span className="text-lg block">🌱</span>
                      <span className="text-xs font-medium block mt-1 font-sans">لا توجد طرود معلقة بانتظار التصفية والتحصيل لشركة "{showCompanyPaymentModal.name}" حالياً.</span>
                      <p className="text-[10px] text-slate-400 mt-1 font-sans">تمت تسوية ومطابقة كافة الشحنات المرتبطة بهذه الشركة بالكامل.</p>
                    </div>
                  ) : (
                    <>
                      {/* Checkbox selector grid for pending packages */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-slate-500 font-sans block">اختر الطرود التي تم استلام تحصيلها من كشف حساب الشركة:</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (companyBatchSelectedOrders.length === compOrders.length) {
                                setCompanyBatchSelectedOrders([]);
                              } else {
                                setCompanyBatchSelectedOrders(compOrders.map(o => o.trackingNumber));
                              }
                            }}
                            className="text-[10px] font-black text-emerald-600 hover:text-emerald-700 cursor-pointer font-sans"
                          >
                            {companyBatchSelectedOrders.length === compOrders.length ? "إلغاء تحديد الكل" : "تحديد الكل"}
                          </button>
                        </div>
                        
                        <div className="border border-slate-200 rounded-2xl max-h-[140px] overflow-y-auto divide-y bg-slate-50/50">
                          {compOrders.map(o => {
                            const isSel = companyBatchSelectedOrders.includes(o.trackingNumber);
                            return (
                              <label key={o.trackingNumber} className="flex items-center justify-between p-2.5 text-xs hover:bg-slate-50 cursor-pointer transition-colors">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={isSel}
                                    onChange={() => {
                                      if (isSel) {
                                        setCompanyBatchSelectedOrders(companyBatchSelectedOrders.filter(id => id !== o.trackingNumber));
                                      } else {
                                        setCompanyBatchSelectedOrders([...companyBatchSelectedOrders, o.trackingNumber]);
                                      }
                                    }}
                                    className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                  />
                                  <span className="font-mono font-black text-slate-800">{o.trackingNumber}</span>
                                  <span className="text-[9px] text-slate-400 font-sans">({o.customerName || "بلا اسم"})</span>
                                </div>
                                <div className="font-mono font-bold text-slate-700">
                                  {o.expectedNet.toFixed(2)} {settings.currency}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      {/* Selection metadata */}
                      <div className="bg-emerald-50/50 border border-emerald-100 p-3 rounded-xl flex items-center justify-between text-xs text-slate-850">
                        <div>
                          <span className="font-bold text-slate-550 block font-sans text-[10px]">الطرود المحددة للتسوية الآن</span>
                          <span className="font-black text-emerald-800 text-[11px] font-sans">عدد ({companyBatchSelectedOrders.length}) طرد معلق للتصفية</span>
                        </div>
                        <div className="text-left">
                          <span className="font-bold text-slate-550 block font-sans text-[10px]">إجمالي التحصيل المالي المعتمد</span>
                          <span className="font-mono font-black text-emerald-950 text-sm">{selectedBatchTotalExpected.toFixed(2)} {settings.currency}</span>
                        </div>
                      </div>

                      {/* Deposit location */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-black text-slate-500 block">مكان إيداع وقيد الأموال المستلمة</label>
                        <select
                          value={bulkDepositSource}
                          onChange={(e) => setBulkDepositSource(e.target.value as "cashier" | "vault" | "bank")}
                          className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                        >
                          <option value="cashier">💵 درج كاشير المعرض الرئيسي</option>
                          <option value="vault">🔒 صندوق الخزنة الرئيسية للمتجر</option>
                          <option value="bank">💳 الحساب البنكي / الشبكة الرقمية</option>
                        </select>
                      </div>

                      {/* Collection Notes */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-black text-slate-500 block">بيان / كود الحوالة أو الإثبات لتسوية الطرود</label>
                        <textarea
                          placeholder="مثال: تسوية تحويل شهر مايو، كشوفات أسبوع ٢..."
                          value={companyPaymentNotes}
                          onChange={(e) => setCompanyPaymentNotes(e.target.value)}
                          className="w-full text-xs font-medium bg-slate-50 border border-slate-150 rounded-xl p-2.5 text-slate-705 focus:bg-white focus:border-emerald-500 outline-none font-sans min-h-[50px] resize-none"
                        />
                      </div>

                      <div className="flex justify-end gap-2 border-t pt-4">
                        <button
                          type="button"
                          onClick={() => setShowCompanyPaymentModal(null)}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 font-bold text-xs rounded-xl cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="submit"
                          disabled={companyBatchSelectedOrders.length === 0}
                          className="px-5 py-2 bg-emerald-650 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl cursor-pointer transition-all flex items-center gap-1"
                        >
                          <span>✓ اعتماد تصفية الطرود المحددة ({selectedBatchTotalExpected.toFixed(2)} {settings.currency})</span>
                        </button>
                      </div>
                    </>
                  )}
                </form>
              ) : (
                /* Tab 2: Standard Manual general payment entry layout */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const amt = parseFloat(companyPaymentAmount);
                    if (isNaN(amt) || amt <= 0) {
                      alert("الرجاء إدخال مبلغ صحيح أكبر من صفر.");
                      return;
                    }

                    const newPayment = {
                      id: "pay-" + Date.now(),
                      amount: amt,
                      date: new Date().toISOString(),
                      notes: companyPaymentNotes.trim() || "تحصيل دوري عام",
                      isBatchSettlement: false,
                      depositSource: companyPaymentDepositSource
                    };

                    const updatedCompany = {
                      ...showCompanyPaymentModal,
                      payments: [...(showCompanyPaymentModal.payments || []), newPayment]
                    };

                    updateShippingCompany(updatedCompany);
                    
                    if (companyPaymentDepositSource === "cashier") {
                      updateBalances(cashBalance + amt, bankBalance);
                    } else if (companyPaymentDepositSource === "bank") {
                      updateBalances(cashBalance, bankBalance + amt);
                    }

                    setShowCompanyPaymentModal(null);
                    alert(`تم بنجاح توثيق استلام دفعة بقيمة: ${amt.toFixed(2)} ${settings.currency} من شركة "${showCompanyPaymentModal.name}". الرصيد المتبقي المطلوب تحصيله منهم الآن: ${(fin.remainingBalance - amt).toFixed(2)} ${settings.currency}`);
                  }}
                  className="flex flex-col gap-4 text-right"
                >
                  {/* 1. Received amount input */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-500 block">المبلغ المالي المستلم بالفعل *</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder={fin.remainingBalance.toFixed(2)}
                        value={companyPaymentAmount}
                        onChange={(e) => setCompanyPaymentAmount(e.target.value)}
                        className="w-full text-xs font-black bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:bg-white focus:border-emerald-500 outline-none font-mono text-center"
                        required
                      />
                      <span className="absolute left-3.5 top-3 text-[10px] text-slate-400 font-bold">{settings.currency}</span>
                    </div>
                    <span className="text-[9px] text-slate-400">💡 يمكنك إدخال جزء من رصيد الحساب كدفعة جزئية أو المبلغ الكلي.</span>
                  </div>

                  {/* X. Deposit source */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-500 block">مكان إيداع الأموال المستلمة</label>
                    <select
                      value={companyPaymentDepositSource}
                      onChange={(e) => setCompanyPaymentDepositSource(e.target.value as "cashier" | "vault" | "bank")}
                      className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans"
                    >
                      <option value="cashier">💵 درج كاشير المعرض الرئيسي</option>
                      <option value="vault">🔒 صندوق الخزنة الرئيسية للمتجر</option>
                      <option value="bank">💳 الحساب البنكي / الشبكة الرقمية</option>
                    </select>
                  </div>

                  {/* 2. Collection notes */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-500 block">ملاحظات معاملة التسوية والتحصيل</label>
                    <textarea
                      placeholder="أدخل ملاحظات حول مبلغ الدفعة العامة..."
                      value={companyPaymentNotes}
                      onChange={(e) => setCompanyPaymentNotes(e.target.value)}
                      className="w-full text-xs font-medium bg-slate-50 border border-slate-150 rounded-xl p-3 text-slate-700 focus:bg-white focus:border-emerald-500 outline-none font-sans min-h-[55px] resize-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 border-t pt-4">
                    <button
                      type="button"
                      onClick={() => setShowCompanyPaymentModal(null)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 font-bold text-xs rounded-xl cursor-pointer"
                    >
                      إلغاء وإغلاق
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-all flex items-center gap-1"
                    >
                      <span>✓ اعتماد وقيد التحصيل اليدوي</span>
                    </button>
                  </div>
                </form>
              )}
            </GlassCard>
          </div>
        );
      })()}

      {/* ⚠️ CUSTOM IN-APP DELETE CONFIRMATION INTERCONNECT OVERLAY */}
      {deleteConfirmTarget && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 z-[60] animate-fade-in" dir="rtl">
          <GlassCard className="w-full max-w-sm max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 text-right relative">
            <button
              onClick={() => setDeleteConfirmTarget(null)}
              className="absolute top-4 left-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer text-xs font-bold font-sans"
            >
              ✕
            </button>
            
            <div className="flex items-center gap-2.5 pb-2 border-b border-rose-100">
              <div className="w-9 h-9 bg-rose-50 rounded-xl flex items-center justify-center border border-rose-100 text-rose-650">
                <Trash2 className="w-5 h-5 animate-bounce" />
              </div>
              <div>
                <h3 className="font-black text-rose-800 text-sm">
                  {deleteConfirmTarget.type === 'company' && "تأكيد حذف شركة الشحن"}
                  {deleteConfirmTarget.type === 'order' && "تأكيد حذف الشحنة الطرد"}
                  {deleteConfirmTarget.type === 'payment' && "تأكيد حذف الدفعة المستلمة"}
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">عملية غير قابلة للتراجع بعد الاعتماد</p>
              </div>
            </div>

            <div className="text-right text-xs text-slate-600 leading-relaxed py-1">
              {deleteConfirmTarget.type === 'company' && (
                <>
                  <p>هل أنت متأكد تماماً من حذف شركة التوصيل والشحن المسجلة:</p>
                  <p className="font-black text-slate-900 text-sm bg-slate-100 p-2.5 rounded-xl border mt-2 font-sans text-center">
                    📂 {deleteConfirmTarget.name}
                  </p>
                  <p className="text-[10px] text-rose-600/90 mt-2 font-bold leading-5">
                    ⚠️ تنبيه: سيتم فصل الشركة وحساباتها المالية، لكن بيانات الشحنات المرتبطة بها والمسجلة مسبقاً ستظل محفوظة للتوثيق المالي.
                  </p>
                </>
              )}

              {deleteConfirmTarget.type === 'order' && (
                <>
                  <p>هل أنت متأكد تماماً من حذف الشحنة / الطرد من كشوفاتك بشكل نهائي؟</p>
                  <p className="font-black text-slate-900 font-mono text-sm bg-slate-100 p-2.5 rounded-xl border mt-2 text-center">
                    📦 {deleteConfirmTarget.name}
                  </p>
                </>
              )}

              {deleteConfirmTarget.type === 'payment' && (
                <>
                  <p>هل أنت متأكد تماماً من إلغاء وحذف الدفعة المقبوضة المستلمة التالية؟</p>
                  <p className="font-black text-emerald-850 bg-emerald-50 border border-emerald-100 text-sm p-2.5 rounded-xl mt-2 text-center font-mono">
                    💰 {deleteConfirmTarget.name}
                  </p>
                  <p className="text-[10px] text-rose-600/95 mt-2 font-bold leading-5">
                    ⚠️ تذكير: سيتم شطب هذه الدفعة من حركة المقبوضات فوراً، وسيرتفع مبلغ الرصيد المتبقي المطلوب تحصيله منهم مجدداً بمقدار هذا المبلغ.
                  </p>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t pt-4 mt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirmTarget(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                تراجع وإلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    if (deleteConfirmTarget.type === 'company') {
                      deleteShippingCompany(deleteConfirmTarget.id);
                    } else if (deleteConfirmTarget.type === 'order') {
                      deleteShippingOrder(deleteConfirmTarget.id);
                    } else if (deleteConfirmTarget.type === 'payment') {
                      const compId = deleteConfirmTarget.extraId!;
                      const comp = shippingCompanies.find(c => c.id === compId);
                      if (comp && comp.payments) {
                        const updatedPayments = comp.payments.filter((p: any) => p.id !== deleteConfirmTarget.id);
                        updateShippingCompany({
                          ...comp,
                          payments: updatedPayments
                        });
                      }
                    }
                  } catch (err: any) {
                    console.error(err);
                  } finally {
                    setDeleteConfirmTarget(null);
                  }
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl cursor-pointer transition-colors shadow-xs"
              >
                نعم، تأكيـد الحـذف
              </button>
            </div>
          </GlassCard>
        </div>
      )}

    </div>
  );
};
