/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { GlassInput } from "../components/GlassInput";
import { Customer, Supplier, Product, PurchaseOrder, PurchaseOrderItem } from "../types";
import { getCategoryPrefix, generateNextBarcode } from "./Products";
import { 
  Users, Truck, Search, Plus, Minus, Edit2, 
  Trash2, Download, X, Phone, Mail, MapPin, Building,
  Eye, ArrowRight, ShoppingBag, Printer, Clock, PlusCircle, Package, ClipboardList, CheckCircle, Sparkles,
  Calendar, DollarSign, History, Filter, ArrowDownLeft, ArrowUpRight
} from "lucide-react";

const normalizeDigits = (str: string): string => {
  return str.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());
};

const playPurchaseBeep = () => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch (e) {}
};

export const CustomersSuppliers: React.FC = () => {
  const { 
    customers, addCustomer, updateCustomer, deleteCustomer,
    suppliers, addSupplier, updateSupplier, deleteSupplier, deleteSupplierPayment,
    settings, products, customCategories, purchaseOrders, addPurchaseOrder,
    categoryPrefixes, checks, transferCheck, addCheck
  } = usePos();
  const { t, language } = useLanguage();

  // Tab state
  const [activeTab, setActiveTab] = useState<"customers" | "suppliers">("customers");
  const [searchTerm, setSearchTerm] = useState("");

  // Modal forms
  const [cIsOpen, setCIsOpen] = useState(false);
  const [sIsOpen, setSIsOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  // Custom alert & confirm modal states
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; type: "customer" | "supplier" } | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Customer fields state
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cAddress, setCAddress] = useState("");
  const [cLoyaltyPoints, setCLoyaltyPoints] = useState<number>(0);
  const [cDebtLimit, setCDebtLimit] = useState("");
  const [cDebtDueDate, setCDebtDueDate] = useState("");

  // Supplier fields state
  const [sName, setSName] = useState("");
  const [sPhone, setSPhone] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [sCompany, setSCompany] = useState("");
  const [sDebtLimit, setSDebtLimit] = useState("");
  const [sDebtDueDate, setSDebtDueDate] = useState("");

  // Supplier profile detail view & active purchase states
  const [selectedSupplierToShow, setSelectedSupplierToShow] = useState<Supplier | null>(null);
  const [supplierProfileActiveTab, setSupplierProfileActiveTab] = useState<"products" | "purchases" | "ledger">("products");

  // Purchase modal formulate state
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseItems, setPurchaseItems] = useState<PurchaseOrderItem[]>([]);
  const [purchaseNotes, setPurchaseNotes] = useState("");
  const [purchaseBarcodeScan, setPurchaseBarcodeScan] = useState("");
  const [purchaseScanError, setPurchaseScanError] = useState<string | null>(null);
  const purchaseScanInputRef = useRef<HTMLInputElement>(null);

  // Supplier payment split states
  const [purchasePaymentSource, setPurchasePaymentSource] = useState<"cash" | "card" | "mixed" | "vault" | "mixed_cash_vault" | "check" | "outbound_check">("cash");
  const [purchaseSelectedCheckId, setPurchaseSelectedCheckId] = useState<string>("");
  const [purchaseCashAmount, setPurchaseCashAmount] = useState<string>("");
  const [purchaseCardAmount, setPurchaseCardAmount] = useState<string>("");
  const [purchaseVaultAmount, setPurchaseVaultAmount] = useState<string>("");
  const [purchaseAmountPaid, setPurchaseAmountPaid] = useState<string>("");
  const [isAmountPaidManuallyEdited, setIsAmountPaidManuallyEdited] = useState<boolean>(false);

  // Outgoing check states for purchase order payment
  const [purchaseOutboundCheckNumber, setPurchaseOutboundCheckNumber] = useState("");
  const [purchaseOutboundBankName, setPurchaseOutboundBankName] = useState("");
  const [purchaseOutboundDueDate, setPurchaseOutboundDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  });

  // New States for Super-Fast Unified Search and Formulation Popup
  const [purchaseSearchTerm, setPurchaseSearchTerm] = useState("");
  const [adjustPopupOpen, setAdjustPopupOpen] = useState(false);
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustCost, setAdjustCost] = useState("");
  const [adjustPrice, setAdjustPrice] = useState("");
  const purchaseSearchInputRef = useRef<HTMLInputElement>(null);

  const triggerAdjustPopupForProduct = (prod: Product) => {
    playPurchaseBeep();
    setAdjustProduct(prod);
    setAdjustQty("1"); // Always default quantity to 1
    setAdjustCost(prod.cost.toString()); // Pre-entered cost is the default
    setAdjustPrice(prod.price.toString()); // Pre-entered price is default
    setAdjustPopupOpen(true);
    setPurchaseSearchTerm(""); // Clear search box
    setPurchaseScanError(null);
    
    setTimeout(() => {
      const qtyInput = document.getElementById("adjust-item-qty") as HTMLInputElement;
      if (qtyInput) {
        qtyInput.focus();
        qtyInput.select();
      }
    }, 120);
  };

  const handleConfirmAdjust = () => {
    if (!adjustProduct) return;
    const qtyVal = parseFloat(adjustQty) || 1;
    const costVal = parseFloat(adjustCost) || 0;
    const priceVal = parseFloat(adjustPrice) || 0;

    if (qtyVal <= 0) {
      alert("⚠️ يرجى إدخال كمية صحيحة أكبر من الصفر!");
      return;
    }

    const existingIdx = purchaseItems.findIndex(x => x.productId === adjustProduct.id || x.barcode === adjustProduct.barcode);
    if (existingIdx > -1) {
      const updated = [...purchaseItems];
      updated[existingIdx].quantity += qtyVal;
      updated[existingIdx].cost = costVal;
      updated[existingIdx].price = priceVal;
      setPurchaseItems(updated);
    } else {
      setPurchaseItems([...purchaseItems, {
        productId: adjustProduct.id,
        barcode: adjustProduct.barcode,
        nameAr: adjustProduct.nameAr,
        nameEn: adjustProduct.nameEn || "",
        category: adjustProduct.category,
        price: priceVal,
        cost: costVal,
        quantity: qtyVal
      }]);
    }

    setAdjustPopupOpen(false);
    setAdjustProduct(null);

    setTimeout(() => {
      purchaseSearchInputRef.current?.focus();
    }, 120);
  };

  // Shortcut logic for backslash quantity adjustment (similar to POS)
  const [purchaseQuickQtyOpen, setPurchaseQuickQtyOpen] = useState(false);
  const [purchaseQuickQtyValue, setPurchaseQuickQtyValue] = useState("");
  const [purchaseCustomTotal, setPurchaseCustomTotal] = useState<string>("0");
  const [purchaseDiscountVal, setPurchaseDiscountVal] = useState<string>("0");

  const openNewPurchaseModal = () => {
    setPurchaseItems([]);
    setPurchaseNotes("");
    setIsNewProductForPurchase(false);
    setIsBarcodeManuallyEditedForPurchase(false);
    setSelectedProductId("");
    setItemBarcode("");
    setItemNameAr("");
    setItemNameEn("");
    const initialCat = customCategories[0] || "نباتات داخلية";
    setItemCategory(initialCat);
    setItemCost("");
    setItemSellingPrice("");
    setItemQuantity("1");
    setPurchaseSearchTerm("");
    setAdjustPopupOpen(false);
    setAdjustProduct(null);
    setAdjustQty("1");
    setAdjustCost("");
    setAdjustPrice("");
    setPurchaseDiscountVal("0");
    setPurchasePaymentSource("cash");
    setPurchaseCashAmount("");
    setPurchaseCardAmount("");
    setPurchaseVaultAmount("");
    setPurchaseAmountPaid("");
    setIsAmountPaidManuallyEdited(false);
    setPurchaseModalOpen(true);
  };

  const handleConfirmPurchase = (shouldPrint: boolean) => {
    if (!selectedSupplierToShow) return;
    if (purchaseItems.length === 0) {
      alert("⚠️ يرجى تعبئة الطلبية ببند واحد على الأقل أولاً!");
      return;
    }

    const autoTotal = purchaseItems.reduce((acc, x) => acc + (x.cost * x.quantity), 0);
    const parsedCustom = parseFloat(purchaseCustomTotal);
    const finalTotal = !isNaN(parsedCustom) && parsedCustom >= 0 ? parsedCustom : autoTotal;

    const paidVal = parseFloat(purchaseAmountPaid);
    const finalPaid = !isNaN(paidVal) && paidVal >= 0 ? paidVal : finalTotal;

    if (finalPaid > finalTotal + 0.01) {
      alert(language === "ar"
        ? `⚠️ لا يمكن أن يكون المبلغ المدفوع (${finalPaid.toFixed(2)}) أكبر من إجمالي الفاتورة (${finalTotal.toFixed(2)})!`
        : `⚠️ Amount paid (${finalPaid.toFixed(2)}) cannot be greater than invoice total (${finalTotal.toFixed(2)})!`
      );
      return;
    }

    let cashPaidVal = 0;
    let cardPaidVal = 0;
    let vaultPaidVal = 0;
    
    if (purchasePaymentSource === "outbound_check") {
      if (!purchaseOutboundCheckNumber.trim() || !purchaseOutboundBankName.trim() || !purchaseOutboundDueDate.trim()) {
        alert(language === "ar"
          ? "⚠️ يرجى تعبئة كافة تفاصيل الشيك الصادر الجديد (رقم الشيك، اسم البنك، تاريخ الاستحقاق)!"
          : "⚠️ Please fill all fields of the outbound check (Check Number, Bank Name, Due Date)!"
        );
        return;
      }
    }

    if (purchasePaymentSource === "cash") {
      cashPaidVal = finalPaid;
    } else if (purchasePaymentSource === "card") {
      cardPaidVal = finalPaid;
    } else if (purchasePaymentSource === "vault") {
      vaultPaidVal = finalPaid;
    } else if (purchasePaymentSource === "check") {
      if (!purchaseSelectedCheckId) {
        alert("⚠️ يرجى اختيار الشيك المراد الدفع منه!");
        return;
      }
    } else if (purchasePaymentSource === "outbound_check") {
      // Outbound check does not deduction cash/card/vault directly from cashier on purchase time until cleared.
    } else if (purchasePaymentSource === "mixed_cash_vault") {
      const pCash = parseFloat(purchaseCashAmount) || 0;
      const pVault = parseFloat(purchaseVaultAmount) || 0;
      const totalMixedPaid = pCash + pVault;
      if (totalMixedPaid > finalTotal + 0.01) {
        alert(language === "ar"
          ? `⚠️ مجموع رصيد الكاش والخزنة (${totalMixedPaid.toFixed(2)}) أكبر من إجمالي الفاتورة المعتمدة (${finalTotal.toFixed(2)})!`
          : `⚠️ Total cash & vault sum (${totalMixedPaid.toFixed(2)}) exceeds authorized purchase total (${finalTotal.toFixed(2)})`
        );
        return;
      }
      cashPaidVal = pCash;
      vaultPaidVal = pVault;
    } else {
      const pCash = parseFloat(purchaseCashAmount) || 0;
      const pCard = parseFloat(purchaseCardAmount) || 0;
      const totalMixedPaid = pCash + pCard;
      if (totalMixedPaid > finalTotal + 0.01) {
        alert(language === "ar"
          ? `⚠️ مجموع رصيد الكاش والشبكة (${totalMixedPaid.toFixed(2)}) أكبر من إجمالي الفاتورة المعتمدة (${finalTotal.toFixed(2)})!`
          : `⚠️ Total cash & card sum (${totalMixedPaid.toFixed(2)}) exceeds authorized purchase total (${finalTotal.toFixed(2)})`
        );
        return;
      }
      cashPaidVal = pCash;
      cardPaidVal = pCard;
    }

    const isOutboundCheck = purchasePaymentSource === "outbound_check";
    const finalOrder: PurchaseOrder = {
      id: "PO-" + (Math.floor(Math.random() * 89999) + 10000),
      supplierId: selectedSupplierToShow.id,
      supplierName: selectedSupplierToShow.name,
      supplierCompany: selectedSupplierToShow.company,
      items: purchaseItems,
      subtotal: autoTotal,
      taxAmount: 0,
      total: finalTotal,
      date: new Date().toISOString(),
      notes: isOutboundCheck 
        ? `شيك صادر رقم: ${purchaseOutboundCheckNumber.trim()} / بنك: ${purchaseOutboundBankName.trim()}${purchaseNotes.trim() ? ` - ${purchaseNotes.trim()}` : ""}`
        : purchaseNotes.trim() || undefined,
      paymentSource: isOutboundCheck ? "check" : purchasePaymentSource as any,
      cashPaid: cashPaidVal,
      cardPaid: cardPaidVal,
      vaultPaid: vaultPaidVal
    };

    addPurchaseOrder(finalOrder);

    if (purchasePaymentSource === "check") {
      transferCheck(purchaseSelectedCheckId, `فاتورة مشتريات من المورد: ${selectedSupplierToShow.name}`);
    } else if (isOutboundCheck) {
      addCheck({
        type: "OUTGOING",
        partnerId: selectedSupplierToShow.id,
        amount: finalPaid,
        bankName: purchaseOutboundBankName.trim(),
        checkNumber: purchaseOutboundCheckNumber.trim(),
        dueDate: purchaseOutboundDueDate,
        status: "ISSUED",
        notes: `فاتورة مشتريات رقم: ${finalOrder.id} من المورد: ${selectedSupplierToShow.name}`
      });
      // Clear outbound state
      setPurchaseOutboundCheckNumber("");
      setPurchaseOutboundBankName("");
    }

    // Clear state & close modal
    setPurchaseModalOpen(false);
    setPurchaseItems([]);
    setPurchaseNotes("");
    setPurchaseDiscountVal("0");
    setPurchaseVaultAmount("");
    setPurchaseAmountPaid("");
    setPurchaseSelectedCheckId("");
    setIsAmountPaidManuallyEdited(false);

    if (shouldPrint) {
      setCompletedPurchaseToPrint(finalOrder);
    }
  };

  React.useEffect(() => {
    const calc = purchaseItems.reduce((acc, x) => acc + (x.cost * x.quantity), 0);
    const dVal = parseFloat(purchaseDiscountVal) || 0;
    const finalVal = Math.max(0, calc - dVal);
    const finalValStr = finalVal > 0 ? finalVal.toFixed(2) : "0";
    setPurchaseCustomTotal(finalValStr);
    if (!isAmountPaidManuallyEdited) {
      setPurchaseAmountPaid(finalValStr);
    }
  }, [purchaseItems, purchaseDiscountVal, isAmountPaidManuallyEdited]);

  React.useEffect(() => {
    if (purchasePaymentSource === "mixed") {
      const pCash = parseFloat(purchaseCashAmount) || 0;
      const pCard = parseFloat(purchaseCardAmount) || 0;
      setPurchaseAmountPaid((pCash + pCard).toFixed(2));
    } else if (purchasePaymentSource === "mixed_cash_vault") {
      const pCash = parseFloat(purchaseCashAmount) || 0;
      const pVault = parseFloat(purchaseVaultAmount) || 0;
      setPurchaseAmountPaid((pCash + pVault).toFixed(2));
    }
  }, [purchaseCashAmount, purchaseCardAmount, purchaseVaultAmount, purchasePaymentSource]);

  React.useEffect(() => {
    const handlePurchaseKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput = activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA");
      const isSearchOrScan = activeEl?.id === "purchase-unified-search-input" || activeEl?.id === "purchase-item-barcode";

      if (e.key === "\\") {
        if (purchaseModalOpen) {
          if (!isInput || isSearchOrScan) {
            e.preventDefault();
            setPurchaseQuickQtyValue("");
            setPurchaseQuickQtyOpen(true);
            
            setTimeout(() => {
              const inputEl = document.getElementById("purchase-quick-qty-input");
              if (inputEl) {
                (inputEl as HTMLInputElement).focus();
                (inputEl as HTMLInputElement).select();
              }
            }, 120);
          }
        }
      } else if (e.key === "=") {
        if (purchaseModalOpen) {
          const isTextField = activeEl && (
            activeEl.tagName === "TEXTAREA" || 
            activeEl.id?.includes("notes") || 
            activeEl.id?.includes("name") || 
            activeEl.id?.includes("company") || 
            activeEl.id?.includes("phone") || 
            activeEl.id?.includes("address") || 
            activeEl.id?.includes("email")
          );
          if (!isTextField) {
            e.preventDefault();
            handleConfirmPurchase(false);
          }
        } else if (selectedSupplierToShow) {
          if (!isInput) {
            e.preventDefault();
            openNewPurchaseModal();
          }
        }
      }
    };
    window.addEventListener("keydown", handlePurchaseKeyDown);
    return () => {
      window.removeEventListener("keydown", handlePurchaseKeyDown);
    };
  }, [purchaseModalOpen, selectedSupplierToShow, purchaseItems, purchaseCustomTotal, purchaseNotes, purchaseDiscountVal]);

  const handlePurchaseQuickQtyConfirm = () => {
    const qtyVal = parseFloat(purchaseQuickQtyValue) || 1;
    if (qtyVal <= 0) return;

    if (purchaseItems.length > 0) {
      const updated = [...purchaseItems];
      updated[updated.length - 1].quantity = qtyVal;
      setPurchaseItems(updated);
    }
    setPurchaseQuickQtyOpen(false);
    
    setTimeout(() => {
      purchaseSearchInputRef.current?.focus();
    }, 120);
  };

  // Product selection & formulation state
  const [isNewProductForPurchase, setIsNewProductForPurchase] = useState(false);
  const [isBarcodeManuallyEditedForPurchase, setIsBarcodeManuallyEditedForPurchase] = useState(false);
  
  // Form values for new item or selected item
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [itemBarcode, setItemBarcode] = useState("");
  const [itemNameAr, setItemNameAr] = useState("");
  const [itemNameEn, setItemNameEn] = useState("");
  const [itemCategory, setItemCategory] = useState("أخرى");
  const [itemSellingPrice, setItemSellingPrice] = useState("");
  const [itemCost, setItemCost] = useState("");
  const [itemQuantity, setItemQuantity] = useState("1");

  // Keep purchase product barcode updated automatically based on custom category selection
  React.useEffect(() => {
    if (isNewProductForPurchase && itemCategory.trim() && !isBarcodeManuallyEditedForPurchase) {
      const prefix = getCategoryPrefix(itemCategory, categoryPrefixes);
      const nextBarcode = generateNextBarcode(prefix, products, itemCategory);
      setItemBarcode(nextBarcode);
    }
  }, [itemCategory, isNewProductForPurchase, products, isBarcodeManuallyEditedForPurchase, categoryPrefixes]);

  // Print Dialog state
  const [completedPurchaseToPrint, setCompletedPurchaseToPrint] = useState<PurchaseOrder | null>(null);

  // Supplier accounting & ledger states
  const [ledgerFilter, setLedgerFilter] = useState<"all" | "month" | "two_months" | "custom">("all");
  const [ledgerStartDate, setLedgerStartDate] = useState<string>("");
  const [ledgerEndDate, setLedgerEndDate] = useState<string>("");
  const [supplierPaymentModalOpen, setSupplierPaymentModalOpen] = useState(false);
  const [supPaymentAmount, setSupPaymentAmount] = useState("");
  const [supPaymentDiscount, setSupPaymentDiscount] = useState("");
  const [supPaymentSource, setSupPaymentSource] = useState<"cashier" | "vault" | "bank" | "check" | "outbound_check">("cashier");
  const [supPaymentNotes, setSupPaymentNotes] = useState("");
  const [supSelectedCheckId, setSupSelectedCheckId] = useState<string>("");
  const [ledgerToPrint, setLedgerToPrint] = useState<{ supplier: Supplier; txs: any[]; totals: any } | null>(null);

  // Outgoing check states for direct supplier payment
  const [supOutboundCheckNumber, setSupOutboundCheckNumber] = useState("");
  const [supOutboundBankName, setSupOutboundBankName] = useState("");
  const [supOutboundDueDate, setSupOutboundDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  });

  const updatePurchaseItemQty = (index: number, qty: number) => {
    setPurchaseItems(prev =>
      prev.map((item, idx) => idx === index ? { ...item, quantity: Math.max(0.01, qty) } : item)
    );
  };

  const updatePurchaseItemCost = (index: number, cost: number) => {
    setPurchaseItems(prev =>
      prev.map((item, idx) => idx === index ? { ...item, cost: Math.max(0, cost) } : item)
    );
  };

  // Customer triggers
  const openCAdd = () => {
    setEditingCustomer(null);
    setCName("");
    setCPhone("");
    setCEmail("");
    setCAddress("");
    setCLoyaltyPoints(0);
    setCDebtLimit("");
    setCDebtDueDate("");
    setCIsOpen(true);
  };

  const openCEdit = (cust: Customer) => {
    setEditingCustomer(cust);
    setCName(cust.name);
    setCPhone(cust.phone);
    setCEmail(cust.email);
    setCAddress(cust.address);
    setCLoyaltyPoints(cust.loyaltyPoints || 0);
    setCDebtLimit(cust.debtLimit !== undefined ? cust.debtLimit.toString() : "");
    setCDebtDueDate(cust.debtDueDate || "");
    setCIsOpen(true);
  };

  const handleCSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: cName.trim(),
      phone: cPhone.trim(),
      email: cEmail.trim(),
      address: cAddress.trim(),
      loyaltyPoints: cLoyaltyPoints,
      debtLimit: cDebtLimit ? parseFloat(cDebtLimit) : undefined,
      debtDueDate: cDebtDueDate || undefined
    };
    if (editingCustomer) {
      updateCustomer({ ...payload, id: editingCustomer.id });
    } else {
      addCustomer(payload);
    }
    setCIsOpen(false);
  };

  const handleCDelete = (id: string) => {
    if (id === "c-1") {
      setWarningMessage("⚠️ لا يمكن إزالة العميل العابر للمبيعات السريعة!");
      return;
    }
    const cust = customers.find(c => c.id === id);
    if (cust) {
      setDeleteTarget({ id, name: cust.name, type: "customer" });
    }
  };

  // Supplier triggers
  const openSAdd = () => {
    setEditingSupplier(null);
    setSName("");
    setSPhone("");
    setSEmail("");
    setSCompany("");
    setSDebtLimit("");
    setSDebtDueDate("");
    setSIsOpen(true);
  };

  const openSEdit = (supp: Supplier) => {
    setEditingSupplier(supp);
    setSName(supp.name);
    setSPhone(supp.phone);
    setSEmail(supp.email);
    setSCompany(supp.company);
    setSDebtLimit(supp.debtLimit !== undefined ? supp.debtLimit.toString() : "");
    setSDebtDueDate(supp.debtDueDate || "");
    setSIsOpen(true);
  };

  const handleSSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: sName.trim(),
      phone: sPhone.trim(),
      email: sEmail.trim(),
      company: sCompany.trim(),
      debtLimit: sDebtLimit ? parseFloat(sDebtLimit) : undefined,
      debtDueDate: sDebtDueDate || undefined
    };
    if (editingSupplier) {
      updateSupplier({ ...payload, id: editingSupplier.id });
    } else {
      addSupplier(payload);
    }
    setSIsOpen(false);
  };

  const handleSDelete = (id: string) => {
    const supp = suppliers.find(s => s.id === id);
    if (supp) {
      setDeleteTarget({ id, name: supp.name, type: "supplier" });
    }
  };

  // CSV exporting for both
  const handleExportCsv = () => {
    if (activeTab === "customers") {
      const headers = "Name,Phone,Email,Address\n";
      const body = customers.map(c => `"${c.name}","${c.phone}","${c.email}","${c.address}"`).join("\n");
      const blob = new Blob([headers + body], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `customers_ledger_${Date.now()}.csv`;
      link.click();
    } else {
      const headers = "ContactName,Company,Phone,Email\n";
      const body = suppliers.map(s => `"${s.name}","${s.company}","${s.phone}","${s.email}"`).join("\n");
      const blob = new Blob([headers + body], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `suppliers_ledger_${Date.now()}.csv`;
      link.click();
    }
  };

  const handleAddPaymentToSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(supPaymentAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      alert("⚠️ يرجى إدخال قيمة دفعة صالحة أكبر من الصفر!");
      return;
    }

    if (supPaymentSource === "check" && !supSelectedCheckId) {
      alert("⚠️ يرجى اختيار الشيك المراد الدفع منه!");
      return;
    }

    if (supPaymentSource === "outbound_check") {
      if (!supOutboundCheckNumber.trim() || !supOutboundBankName.trim() || !supOutboundDueDate.trim()) {
        alert("⚠️ يرجى تعبئة كافة تفاصيل الشيك الصادر الجديد (رقم الشيك، اسم البنك، تاريخ الاستحقاق)!");
        return;
      }
    }

    const discountVal = parseFloat(supPaymentDiscount) || 0;

    const s = selectedSupplierToShow;
    if (!s) return;

    const isOutboundCheck = supPaymentSource === "outbound_check";
    const paymentNotesFinal = isOutboundCheck
      ? `شيك صادر رقم: ${supOutboundCheckNumber.trim()} / بنك: ${supOutboundBankName.trim()}${supPaymentNotes.trim() ? ` - ${supPaymentNotes.trim()}` : ""}`
      : supPaymentNotes.trim() || undefined;

    const newPayment = {
      id: "PAY-" + (Math.floor(Math.random() * 89999) + 10000),
      amount: amountVal,
      discount: discountVal > 0 ? discountVal : undefined,
      date: new Date().toISOString(),
      paymentSource: isOutboundCheck ? ("check" as any) : (supPaymentSource as any),
      notes: paymentNotesFinal
    };

    const updatedPayments = s.payments ? [...s.payments, newPayment] : [newPayment];
    const updatedS = { ...s, payments: updatedPayments };

    updateSupplier(updatedS);
    setSelectedSupplierToShow(updatedS);

    if (supPaymentSource === "check") {
        transferCheck(supSelectedCheckId, `مورد: ${s.name}`);
    } else if (isOutboundCheck) {
      addCheck({
        type: "OUTGOING",
        partnerId: s.id,
        amount: amountVal,
        bankName: supOutboundBankName.trim(),
        checkNumber: supOutboundCheckNumber.trim(),
        dueDate: supOutboundDueDate,
        status: "ISSUED",
        notes: `سند صرف للمورد: ${s.name} ${supPaymentNotes.trim() ? `(${supPaymentNotes.trim()})` : ""}`
      });
      // Clear outbound state
      setSupOutboundCheckNumber("");
      setSupOutboundBankName("");
    }

    setSupplierPaymentModalOpen(false);

    // Beep sound for confirmation
    playPurchaseBeep();
  };

  // Filters lists
  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.phone.includes(searchTerm)
  );

  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.company.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.phone.includes(searchTerm)
  );

  if (selectedSupplierToShow) {
    const s = selectedSupplierToShow;
    const sProducts = products.filter(p => p.supplierId === s.id);
    const sPurchases = purchaseOrders.filter(po => po.supplierId === s.id);
    const totalPurchasesAmount = sPurchases.reduce((acc, po) => acc + po.total, 0);

    // Total paid during invoices checkout
    const invoicePaidSum = sPurchases.reduce((acc, po) => {
      const paid = (po.cashPaid || 0) + (po.cardPaid || 0) + (po.vaultPaid || 0);
      return acc + paid;
    }, 0);

    // Total direct payment vouchers to supplier
    const directPaymentsSum = (s.payments || []).reduce((acc, pay) => acc + pay.amount + (pay.discount || 0), 0);

    // Grand total paid
    const grandTotalPaid = invoicePaidSum + directPaymentsSum;

    // Remaining Net Debt in our account
    const remainingDebtToSupplier = totalPurchasesAmount - grandTotalPaid;

    return (
      <div className="flex flex-col gap-6 p-1 text-right" dir="rtl">
        {/* Profile Header Navigation */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/50 border border-slate-200 p-4 rounded-2xl">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSelectedSupplierToShow(null);
                setSupplierProfileActiveTab("products");
              }}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer text-slate-700"
              title="العودة لقائمة الموردين"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div>
              <span className="text-[10px] font-bold text-emerald-600 block tracking-wider uppercase mb-0.5">ملف المورد وإدارته</span>
              <h2 className="text-lg font-black text-slate-800">{s.company}</h2>
            </div>
          </div>
          
          <GlassButton
            id="register-purchase-trigger-btn"
            onClick={openNewPurchaseModal}
            variant="primary"
            className="flex items-center gap-2 text-xs font-bold font-sans bg-emerald-600 hover:bg-emerald-700 border-none shadow-md shadow-emerald-600/10"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>شراء بضاعة (تسجيل طلبية جديدة)</span>
          </GlassButton>
        </div>

        {/* Dashboard Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Supplier Info Sidebar Card */}
          <GlassCard id="supplier-profile-sidebar" className="flex flex-col gap-4 self-start">
            <h3 className="text-xs font-extrabold text-slate-400 tracking-wider">البيانات الأساسية للمورد</h3>
            
            <div className="flex flex-col gap-3 font-sans text-xs">
              <div className="flex items-start gap-2.5">
                <Building className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">اسم المنشأة التجاري</span>
                  <span className="font-bold text-slate-850">{s.company}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Users className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">المسؤول المباشر</span>
                  <span className="font-bold text-slate-800">{s.name}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">رقم الاتصال</span>
                  <span className="font-bold text-slate-800 font-mono">{s.phone}</span>
                </div>
              </div>

              {s.email && (
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-0.5">البريد الإلكتروني</span>
                    <span className="font-bold text-slate-700 font-mono">{s.email}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4 mt-2 flex flex-col gap-3">
              <span className="text-xs font-extrabold text-slate-500 block mb-1">الرصيد والحالة المالية للمورد</span>
              
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-slate-50/50 p-2 rounded-xl border border-slate-100/60">
                  <span className="text-[9px] text-slate-400 block font-bold mb-0.5">الأصناف المرتبطة</span>
                  <span className="text-sm font-black text-slate-850 font-mono">{sProducts.length}</span>
                </div>
                <div className="bg-slate-50/50 p-2 rounded-xl border border-slate-100/60">
                  <span className="text-[9px] text-slate-400 block font-bold mb-0.5">إجمالي المشتريات</span>
                  <span className="text-sm font-black text-slate-850 font-mono">
                    {totalPurchasesAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-emerald-50/50 p-2 rounded-xl border border-emerald-100/40">
                  <span className="text-[9px] text-emerald-600 block font-bold mb-0.5">إجمالي المسدد</span>
                  <span className="text-sm font-extrabold text-emerald-700 font-mono">
                    {grandTotalPaid.toFixed(2)}
                  </span>
                </div>
                <div className={`${remainingDebtToSupplier > 0 ? "bg-amber-50" : "bg-blue-50"} p-2 rounded-xl border ${remainingDebtToSupplier > 0 ? "border-amber-100" : "border-blue-100"}`}>
                  <span className={`text-[9px] ${remainingDebtToSupplier > 0 ? "text-amber-600" : "text-blue-600"} block font-bold mb-0.5`}>الذمم المتبقية بالذمة</span>
                  <span className={`text-sm font-black font-mono ${remainingDebtToSupplier > 0 ? "text-amber-700" : "text-blue-700"}`}>
                    {remainingDebtToSupplier.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Action Button: Pay Supplier */}
              <button
                type="button"
                onClick={() => {
                  setSupPaymentAmount("");
                  setSupPaymentDiscount("");
                  setSupPaymentNotes("");
                  setSupPaymentSource("cashier");
                  setSupplierPaymentModalOpen(true);
                }}
                className="w-full mt-1.5 py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-amber-600/10 cursor-pointer border-none"
              >
                <DollarSign className="w-4 h-4" />
                <span>سند صرف (تسجيل دفعة حساب)</span>
              </button>
            </div>
          </GlassCard>

          {/* Connected Inventory & Receipts main container */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {/* Sliding Sub-tab Selectors */}
            <div className="flex gap-2.5 bg-white/50 border border-slate-200 p-1 rounded-xl self-start">
              <button
                onClick={() => setSupplierProfileActiveTab("products")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  supplierProfileActiveTab === "products"
                    ? "bg-slate-800 text-white shadow"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Package className="w-4 h-4 shrink-0" />
                <span>المنتجات والبضائع ({sProducts.length})</span>
              </button>

              <button
                onClick={() => setSupplierProfileActiveTab("purchases")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  supplierProfileActiveTab === "purchases"
                    ? "bg-slate-800 text-white shadow"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>طلبيات التوريد السابقة ({sPurchases.length})</span>
              </button>

              <button
                onClick={() => setSupplierProfileActiveTab("ledger")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  supplierProfileActiveTab === "ledger"
                    ? "bg-slate-800 text-white shadow"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <History className="w-4 h-4 shrink-0" />
                <span>كشف الحساب والذمم</span>
              </button>
            </div>

            {/* List panel execution */}
            {supplierProfileActiveTab === "products" && (
              <GlassCard id="supplier-profile-products-card">
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-right border-collapse text-xs font-sans">
                    <thead>
                      <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                        <th className="py-3 px-3">الباركود</th>
                        <th className="py-3 px-3">اسم الصنف</th>
                        <th className="py-3 px-3 text-center">القسم</th>
                        <th className="py-3 px-3 text-center">تكلفة الشراء</th>
                        <th className="py-3 px-3 text-center">سعر البيع المعياري</th>
                        <th className="py-3 px-3 text-center">المخزون الحالي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sProducts.map((p) => (
                        <tr key={p.id} className="border-b border-slate-200/20 hover:bg-white/10 text-slate-700 font-semibold">
                          <td className="py-3.5 px-3 font-mono text-slate-500">{p.barcode}</td>
                          <td className="py-3.5 px-3 font-extrabold text-slate-900">{p.nameAr}</td>
                          <td className="py-3.5 px-3 text-center text-slate-605">
                            <span className="bg-slate-100 px-2.5 py-0.5 rounded-md font-sans text-[10px] text-slate-600 border border-slate-200/40">
                              {p.category}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-center font-mono text-emerald-600">{p.cost.toFixed(2)} {settings.currency}</td>
                          <td className="py-3.5 px-3 text-center font-mono text-blue-600">{p.price.toFixed(2)} {settings.currency}</td>
                          <td className="py-3.5 px-3 text-center font-mono">
                            <span className={`px-2.5 py-1 rounded-lg font-extrabold text-[10px] ${
                              (() => {
                                let isLow = p.stock <= p.minStockAlert;
                                if (p.isPortion && p.parentBulkId) {
                                  const parent = products.find(parentP => parentP.id === p.parentBulkId);
                                  if (parent) {
                                    isLow = p.stock <= p.minStockAlert && parent.stock <= parent.minStockAlert;
                                  }
                                }
                                return isLow;
                              })()
                                ? "bg-rose-105 text-rose-700 font-sans border border-rose-200/50 animate-pulse" 
                                : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                            }`}>
                              {p.stock}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {sProducts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-400 font-extrabold">
                            لا يوجد منتجات مسجلة وموثقة باسم هذا المورد بالمشتل حالياً.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            )}

            {supplierProfileActiveTab === "purchases" && (
              <GlassCard id="supplier-profile-purchases-card">
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-right border-collapse text-xs font-sans">
                    <thead>
                      <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                        <th className="py-3 px-3">رقم طلب التوريد</th>
                        <th className="py-3 px-3">التاريخ والوقت</th>
                        <th className="py-3 px-3 text-center">الأصناف المتضمنة</th>
                        <th className="py-3 px-3 text-center">إجمالي الفاتورة</th>
                        <th className="py-3 px-3 text-center">الإجراء المالي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sPurchases.map((po) => (
                        <tr key={po.id} className="border-b border-slate-200/20 hover:bg-white/10 text-slate-700 font-semibold">
                          <td className="py-3.5 px-3 font-mono font-bold text-slate-900">{po.id}</td>
                          <td className="py-3.5 px-3 text-slate-400 font-mono">{new Date(po.date).toLocaleString('ar-SA')}</td>
                          <td className="py-3.5 px-3 text-center font-mono font-extrabold text-slate-600">{po.items.length} أصناف</td>
                          <td className="py-3.5 px-3 text-center font-mono font-black text-slate-850">
                            {po.total.toFixed(2)} {settings.currency}
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <button
                              onClick={() => setCompletedPurchaseToPrint(po)}
                              className="px-3 py-1 bg-slate-800 text-white rounded-lg hover:bg-slate-950 font-bold text-[10px] flex items-center gap-1.5 mx-auto cursor-pointer border-none shadow-sm transition-all"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>معاينة للطباعة</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                      {sPurchases.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-slate-400 font-extrabold">
                            لم يسبق تسجيل أي عمليات توريد أو مشتريات بضائع من هذا المورد حتى الآن.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            )}

            {supplierProfileActiveTab === "ledger" && (() => {
              // 1. Compile Ledger Transactions
              const purchaseTx = sPurchases.map(po => {
                const paid = (po.cashPaid || 0) + (po.cardPaid || 0) + (po.vaultPaid || 0);
                return {
                  id: po.id,
                  type: "purchase",
                  date: po.date,
                  total: po.total,
                  paid: paid,
                  discount: 0,
                  remaining: po.total - paid,
                  paymentSource: po.paymentSource,
                  notes: po.notes || ""
                };
              });

              const paymentTx = (s.payments || []).map(pay => {
                const totalSettled = pay.amount + (pay.discount || 0);
                return {
                  id: pay.id,
                  type: "payment",
                  date: pay.date,
                  total: 0,
                  paid: pay.amount,
                  discount: pay.discount || 0,
                  remaining: -totalSettled,
                  paymentSource: pay.paymentSource,
                  notes: pay.notes || ""
                };
              });

              // Sort oldest first to compute running balances
              const allTxSorted = [...purchaseTx, ...paymentTx].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

              // Accumulate run balance
              let cumulativeDebt = 0;
              const txsWithRunningBalance = allTxSorted.map(tx => {
                cumulativeDebt += tx.remaining;
                return {
                  ...tx,
                  runningBalance: cumulativeDebt
                };
              });

              // Apply period filters
              const filteredTxs = txsWithRunningBalance.filter(tx => {
                const txTime = new Date(tx.date).getTime();
                const now = new Date().getTime();

                if (ledgerFilter === "month") {
                  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
                  return txTime >= thirtyDaysAgo;
                }
                if (ledgerFilter === "two_months") {
                  const sixtyDaysAgo = now - 60 * 24 * 60 * 60 * 1000;
                  return txTime >= sixtyDaysAgo;
                }
                if (ledgerFilter === "custom") {
                  const start = ledgerStartDate ? new Date(ledgerStartDate).getTime() : 0;
                  const end = ledgerEndDate ? new Date(ledgerEndDate + "T23:59:59").getTime() : Infinity;
                  return txTime >= start && txTime <= end;
                }
                return true; // all
              });

              // Reverse to show newest transactions first
              const displayTxs = [...filteredTxs].reverse();

              // Aggregations
              const periodInvoicesSum = filteredTxs.reduce((acc, tx) => acc + (tx.type === "purchase" ? tx.total : 0), 0);
              const periodPaymentsSum = filteredTxs.reduce((acc, tx) => acc + (tx.type === "payment" ? tx.paid : 0), 0);
              const periodDiscountsSum = filteredTxs.reduce((acc, tx) => acc + (tx.type === "payment" ? (tx.discount || 0) : 0), 0);

              return (
                <div className="flex flex-col gap-4 animate-fade-in">
                  {/* Ledger Filters Card */}
                  <GlassCard id="supplier-ledger-filters-card" className="p-4 flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Filter className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تصفية وتحديد مدة كشف الحساب:</span>
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {[
                          { key: "all", label: "كل المعاملات" },
                          { key: "month", label: "آخر شهر (30 يوم)" },
                          { key: "two_months", label: "آخر شهرين" },
                          { key: "custom", label: "تخصيص فترة" }
                        ].map(opt => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setLedgerFilter(opt.key as any)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              ledgerFilter === opt.key
                                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/10"
                                : "bg-slate-100/80 text-slate-650 hover:bg-slate-200"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {ledgerFilter === "custom" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100/60 animate-scale-up">
                        <div className="flex flex-col gap-1 text-right">
                          <span className="text-[10px] font-bold text-slate-400">من تاريخ:</span>
                          <input
                            type="date"
                            value={ledgerStartDate}
                            onChange={(e) => setLedgerStartDate(e.target.value)}
                            className="p-2 border border-slate-200 rounded-xl bg-white/70 text-xs font-bold outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div className="flex flex-col gap-1 text-right">
                          <span className="text-[10px] font-bold text-slate-400">إلى تاريخ:</span>
                          <input
                            type="date"
                            value={ledgerEndDate}
                            onChange={(e) => setLedgerEndDate(e.target.value)}
                            className="p-2 border border-slate-200 rounded-xl bg-white/70 text-xs font-bold outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>
                    )}
                  </GlassCard>

                  {/* Summary of the Period stats */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200/50 flex flex-col gap-1 text-right shadow-sm">
                      <span className="text-[10px] font-bold text-slate-400">فواتير الفترة المحددة</span>
                      <span className="text-base font-black text-slate-800 font-mono">
                        {periodInvoicesSum.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">{settings.currency}</span>
                      </span>
                    </div>
                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200/50 flex flex-col gap-1 text-right shadow-sm">
                      <span className="text-[10px] font-bold text-slate-400">مسدادات الفترة المحددة</span>
                      <span className="text-base font-black text-emerald-600 font-mono">
                        {periodPaymentsSum.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">{settings.currency}</span>
                      </span>
                      {periodDiscountsSum > 0 && (
                        <span className="text-[10px] font-bold text-amber-600">
                          (منها خصم تسوية: {periodDiscountsSum.toFixed(2)} {settings.currency})
                        </span>
                      )}
                    </div>
                    <div className="bg-slate-800 p-3.5 rounded-2xl border border-slate-900 text-white flex flex-col gap-1 text-right shadow-md">
                      <span className="text-[10px] font-extrabold text-slate-300">صافي رصيد الذمة المتبقي الحالي</span>
                      <span className="text-base font-black font-mono text-amber-400">
                        {remainingDebtToSupplier.toFixed(2)} <span className="text-[10px] font-normal text-slate-300">{settings.currency}</span>
                      </span>
                    </div>
                  </div>

                  {/* Header action panel */}
                  <div className="flex justify-between items-center bg-white/40 border border-slate-200/60 p-3 rounded-2xl">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                      <History className="w-3.5 h-3.5 text-slate-400" />
                      <span>تفاصيل كشف الحساب المتدفق التراكمي</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLedgerToPrint({
                          supplier: s,
                          txs: displayTxs,
                          totals: {
                            invoices: periodInvoicesSum,
                            payments: periodPaymentsSum,
                            debt: remainingDebtToSupplier
                          }
                        });
                      }}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold text-xs flex items-center gap-1.5 transition-all cursor-pointer border-none shadow-sm"
                    >
                      <Printer className="w-4 h-4" />
                      <span>طباعة كشف المعاملات والذمم</span>
                    </button>
                  </div>

                  {/* Ledger Table */}
                  <GlassCard id="supplier-ledger-table-card">
                    <div className="overflow-x-auto w-full">
                      <table className="w-full text-right border-collapse text-xs font-sans">
                        <thead>
                          <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                            <th className="py-3 px-3">التاريخ والوقت</th>
                            <th className="py-3 px-3">كود السند</th>
                            <th className="py-3 px-3">البيان / نوع الحركة</th>
                            <th className="py-3 px-3 text-center">المقدار (وارد)</th>
                            <th className="py-3 px-3 text-center">المسدد (صادر)</th>
                            <th className="py-3 px-3 text-center">الرصيد/الذمة</th>
                            <th className="py-3 px-3">ملاحظات</th>
                            <th className="py-3 px-3 text-center">تفاصيل / إجراء</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayTxs.map((tx, idx) => (
                            <tr key={`${tx.type}-${tx.id}-${idx}`} className="border-b border-slate-200/10 hover:bg-white/10 text-slate-700 font-semibold">
                              <td className="py-3 px-3 font-mono text-slate-400 text-[10px]">
                                {new Date(tx.date).toLocaleString('ar-SA')}
                              </td>
                              <td className="py-3 px-3 font-mono font-bold text-slate-800">
                                {tx.id}
                              </td>
                              <td className="py-3 px-3 font-bold text-[11px]">
                                <span className="flex items-center gap-1">
                                  {tx.type === "purchase" ? (
                                    <>
                                      <ArrowUpRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                      <span className="text-rose-600">فواتير توريد السلع (+)</span>
                                    </>
                                  ) : (
                                    <>
                                      <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                      <span className="text-emerald-700">سند صرف دفعة مالي (-)</span>
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                                {tx.type === "purchase" ? tx.total.toFixed(2) : "-"}
                              </td>
                              <td className="py-3 px-3 text-center font-mono text-emerald-600">
                                <span className="font-bold">{tx.paid.toFixed(2)}</span>
                                {tx.type === "payment" && tx.discount > 0 && (
                                  <div className="text-[10px] text-amber-600 font-bold leading-tight mt-0.5" dir="rtl">
                                    + {tx.discount.toFixed(2)} (خصم)
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-black text-slate-900 bg-slate-50/45">
                                {tx.runningBalance.toFixed(2)} {settings.currency}
                              </td>
                              <td className="py-3 px-3 text-slate-500 select-all max-w-[150px] truncate" title={tx.notes}>
                                {tx.notes || (tx.type === "purchase" && tx.paymentSource ? `سداد: ${tx.paymentSource}` : "-")}
                              </td>
                              <td className="py-1 px-3 text-center">
                                {tx.type === "purchase" ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const po = sPurchases.find(p => p.id === tx.id);
                                      if (po) setCompletedPurchaseToPrint(po);
                                    }}
                                    className="p-1 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer border-none"
                                  >
                                    <Printer className="w-3 h-3" />
                                    <span>طباعة الفاتورة</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (confirm("⚠️ هل أنت متأكد من رغبتك في حذف وإلغاء سنَد الصرف هذا بالكامل؟ سيتم إعادة رصيد ذمة المورد فوراً.")) {
                                        deleteSupplierPayment(s.id, tx.id);
                                        const updatedPayments = (s.payments || []).filter(p => p.id !== tx.id);
                                        const updatedS = { ...s, payments: updatedPayments };
                                        setSelectedSupplierToShow(updatedS);
                                      }
                                    }}
                                    className="p-1 px-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-md font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer border-none"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>إلغاء السند</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                          {displayTxs.length === 0 && (
                            <tr>
                              <td colSpan={8} className="py-12 text-center text-slate-450 font-extrabold">
                                لا يوجد أي حركات مالية مسجلة خلال الفترة الزمنية المحددة.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </GlassCard>
                </div>
              );
            })()}
          </div>
        </div>

        {/* 🌿 Modal: Create Purchase Order (شراء بضاعة) */}
        {purchaseModalOpen && (
          <div id="supplier-purchase-form-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
            <GlassCard id="supplier-purchase-panel animate-scale-up" className="max-w-2xl w-full bg-white rounded-2xl p-6 shadow-2xl flex flex-col gap-4 max-h-[92vh] overflow-y-auto border-none">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-base font-black text-indigo-900 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-emerald-600" />
                  <span>فاتورة استلام بضائع من المورد: {s.company}</span>
                </h3>
                <button
                  onClick={() => setPurchaseModalOpen(false)}
                  className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-500 transition-all font-bold"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Toggle Switch between Existing Product and New Product */}
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold gap-1 select-none">
                <button
                  type="button"
                  onClick={() => {
                    setIsNewProductForPurchase(false);
                    setSelectedProductId("");
                    setItemBarcode("");
                    setItemNameAr("");
                    setItemNameEn("");
                    setItemCost("");
                    setItemSellingPrice("");
                    setItemQuantity("1");
                  }}
                  className={`flex-1 py-1.5 text-center rounded-lg transition-all cursor-pointer ${
                    !isNewProductForPurchase ? "bg-white text-slate-800 shadow" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  نبات / منتج معتمد بالمشتل
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsNewProductForPurchase(true);
                    setSelectedProductId("");
                    const initialCat = customCategories[0] || "نباتات داخلية";
                    setItemCategory(initialCat);
                    const prefix = getCategoryPrefix(initialCat, categoryPrefixes);
                    const nextBarcode = generateNextBarcode(prefix, products, initialCat);
                    setItemBarcode(nextBarcode);
                    setIsBarcodeManuallyEditedForPurchase(false);
                    setItemNameAr("");
                    setItemNameEn("");
                    setItemCost("");
                    setItemSellingPrice("");
                    setItemQuantity("1");
                  }}
                  className={`flex-1 py-1.5 text-center rounded-lg transition-all cursor-pointer ${
                    isNewProductForPurchase ? "bg-white text-slate-800 shadow" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  تسجيل نبات صنف جديد تماماً
                </button>
              </div>

              {/* Formulation panel body */}
              <div className="flex flex-col gap-3">
                {!isNewProductForPurchase ? (
                  /* Existing System Product with unified Barcode / Item Name search and instant popup adjustment */
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5 p-3.5 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-right">
                      <label className="text-[10px] font-black text-indigo-750 block flex items-center gap-1 justify-end select-none">
                        <span>البحث واستلام صنف بالاسم أو الباركود (بحث سريع)</span>
                        <Search className="w-3.5 h-3.5 text-indigo-600" />
                      </label>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const rawInput = purchaseSearchTerm.trim().toLowerCase();
                          if (!rawInput) return;
                          
                          const codeStr = normalizeDigits(rawInput);
                          const matched = products.find(p => 
                            p.barcode.trim() === codeStr || 
                            normalizeDigits(p.barcode.trim()) === codeStr ||
                            p.nameAr.toLowerCase() === rawInput ||
                            (p.nameEn && p.nameEn.toLowerCase() === rawInput)
                          );

                          if (matched) {
                            triggerAdjustPopupForProduct(matched);
                          } else {
                            // contain matches
                            const spaceMatches = products.filter(p => 
                              p.nameAr.toLowerCase().includes(rawInput) || 
                              (p.nameEn && p.nameEn.toLowerCase().includes(rawInput)) ||
                              p.barcode.toLowerCase().includes(codeStr)
                            );
                            if (spaceMatches.length === 1) {
                              triggerAdjustPopupForProduct(spaceMatches[0]);
                            } else if (spaceMatches.length > 1) {
                              setPurchaseScanError(`⚠️ يوجد أكثر من صنف مطابقة، يرجى النقر على الصنف المناسب من القائمة أدناه`);
                              setTimeout(() => setPurchaseScanError(null), 3000);
                            } else {
                              setPurchaseScanError(`⚠️ عذراً، لم نعثر على صنف يطابق الاسم أو الباركود: "${purchaseSearchTerm}"`);
                              setTimeout(() => setPurchaseScanError(null), 3000);
                            }
                          }
                        }}
                        className="flex gap-2"
                      >
                        <button
                          type="submit"
                          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shrink-0 shadow-sm shadow-indigo-200"
                        >
                          بحث وتعديل سريع
                        </button>
                        <input
                          ref={purchaseSearchInputRef}
                          id="purchase-unified-search-input"
                          type="text"
                          autoFocus
                          placeholder="امسح الباركود مباشرة بالاسكانر أو اكتب اسم النبتة / الصنف هنا واضغط Enter"
                          value={purchaseSearchTerm}
                          onChange={(e) => {
                            setPurchaseSearchTerm(e.target.value);
                            setPurchaseScanError(null);
                          }}
                          className="w-full text-center text-xs font-mono font-bold bg-white border border-indigo-200 focus:border-indigo-500 rounded-xl px-3 py-2.5 text-slate-800 outline-none transition-all"
                        />
                      </form>
                      {purchaseScanError && (
                        <p className="text-[10px] font-bold text-rose-600 mt-1 block leading-tight">{purchaseScanError}</p>
                      )}

                      {/* Matching suggestions dropdown/list */}
                      {purchaseSearchTerm.trim().length > 0 && (
                        <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto mt-2 bg-white border border-slate-200 rounded-xl p-1 shadow-lg text-right text-slate-700">
                          {products
                            .filter(p => {
                              const normQ = normalizeDigits(purchaseSearchTerm.toLowerCase().trim());
                              return (
                                p.barcode.toLowerCase().includes(normQ) ||
                                normalizeDigits(p.barcode.toLowerCase()).includes(normQ) ||
                                p.nameAr.toLowerCase().includes(normQ) ||
                                (p.nameEn && p.nameEn.toLowerCase().includes(normQ))
                              );
                            })
                            .slice(0, 6)
                            .map(prod => (
                              <div
                                key={prod.id}
                                onClick={() => triggerAdjustPopupForProduct(prod)}
                                className="flex items-center justify-between p-2 hover:bg-indigo-50/50 rounded-lg cursor-pointer transition-colors border-b border-slate-50 last:border-b-0"
                              >
                                <div className="flex items-center gap-1.5 font-mono text-[10px]">
                                  <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">{prod.barcode}</span>
                                  <span className="text-slate-400">(المخزن: {prod.stock})</span>
                                </div>
                                <div className="text-xs font-bold text-slate-800">{prod.nameAr}</div>
                              </div>
                            ))
                          }
                          {products.filter(p => {
                            const normQ = normalizeDigits(purchaseSearchTerm.toLowerCase().trim());
                            return (
                              p.barcode.toLowerCase().includes(normQ) ||
                              normalizeDigits(p.barcode.toLowerCase()).includes(normQ) ||
                              p.nameAr.toLowerCase().includes(normQ) ||
                              (p.nameEn && p.nameEn.toLowerCase().includes(normQ))
                            );
                          }).length === 0 && (
                            <div className="text-[10px] text-center text-slate-400 py-2">لا توجد نتائج مطابقة، يمكنك تجربة كلمة بحث مغايرة أو تسجيل نبتة جديدة من التبويب فوق</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* New Product fields grid layout */
                  <div className="flex flex-col gap-3 font-sans">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <GlassInput
                        id="purchase-item-name-ar"
                        label="الاسم بالعربي للمنتج"
                        placeholder="أدخل الاسم العربي الصريح"
                        value={itemNameAr}
                        onChange={(e) => setItemNameAr(e.target.value)}
                        required
                      />
                      
                      <div className="grid grid-cols-3 gap-2 items-end">
                        <div className="col-span-2">
                          <GlassInput
                            id="purchase-item-barcode"
                            label="الباركود (الرمز)"
                            placeholder="أدخل باركود الصنف"
                            value={itemBarcode}
                            onChange={(e) => {
                              setItemBarcode(e.target.value);
                              setIsBarcodeManuallyEditedForPurchase(true);
                            }}
                            required
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const prefix = getCategoryPrefix(itemCategory, categoryPrefixes);
                            const nextBarcode = generateNextBarcode(prefix, products, itemCategory);
                            setItemBarcode(nextBarcode);
                            setIsBarcodeManuallyEditedForPurchase(false);
                          }}
                          className="p-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-all cursor-pointer whitespace-nowrap mb-0.5"
                        >
                          إنشاء كود
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-right">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">القسم</label>
                        <select
                          value={itemCategory}
                          onChange={(e) => setItemCategory(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl p-3.5 font-bold text-xs text-slate-700 outline-none"
                        >
                          {customCategories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                          <option value="أخرى">أخرى</option>
                        </select>
                      </div>

                      <GlassInput
                        id="purchase-item-name-en"
                        label="English Name (Optional)"
                        placeholder="Botanical name / Latin"
                        value={itemNameEn}
                        onChange={(e) => setItemNameEn(e.target.value)}
                      />
                    </div>

                    {/* Quantities & Costs specifications for Completely New Product */}
                    <div className="grid grid-cols-3 gap-3">
                      <GlassInput
                        id="purchase-item-cost"
                        type="text"
                        inputMode="decimal"
                        label="سعر تكلفة الشراء للوحدة"
                        value={itemCost}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) setItemCost(val);
                        }}
                        required
                      />

                      <GlassInput
                        id="purchase-item-price"
                        type="text"
                        inputMode="decimal"
                        label="سعر البيع المقترح للمستهلك"
                        value={itemSellingPrice}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) setItemSellingPrice(val);
                        }}
                        required
                      />

                      <div className="flex flex-col gap-1 text-right">
                        <label className="text-[10px] font-bold text-slate-550 block mb-1 select-none">الكمية المطلوبة / المستلمة</label>
                        <div className="flex items-center gap-1 bg-slate-100 border border-slate-200/60 rounded-xl p-0.5 justify-between">
                          <button 
                            type="button"
                            onClick={() => {
                              const val = Math.max(1, (parseFloat(itemQuantity) || 1) - 1);
                              setItemQuantity(val.toString());
                            }}
                            className="p-1.5 px-2 hover:bg-white rounded-lg text-slate-600 font-bold transition-all duration-150 cursor-pointer shadow-sm hover:shadow-gray-100"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            id="purchase-item-qty"
                            type="text"
                            inputMode="decimal"
                            value={itemQuantity}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "" || /^\d*\.?\d*$/.test(val)) setItemQuantity(val);
                            }}
                            className="text-xs font-bold font-mono text-slate-800 text-center w-full bg-transparent border-none outline-none focus:ring-0 p-1"
                          />
                          <button 
                            type="button"
                            onClick={() => {
                              const val = (parseFloat(itemQuantity) || 0) + 1;
                              setItemQuantity(val.toString());
                            }}
                            className="p-1.5 px-2 hover:bg-white rounded-lg text-slate-600 font-bold transition-all duration-150 cursor-pointer shadow-sm hover:shadow-gray-100"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <GlassButton
                      type="button"
                      onClick={() => {
                        if (!itemNameAr.trim()) {
                          alert("⚠️ يرجى تعبئة الحقول الأساسية أولاً (الاسم العربي والباركود)!");
                          return;
                        }
                        if (!itemCost || Number(itemCost) <= 0) {
                          alert("⚠️ يرجى التحقق من صحة سعر شراء الوحدة!");
                          return;
                        }
                        if (!itemQuantity || Number(itemQuantity) <= 0) {
                          alert("⚠️ يرجى التحقق من كمية التوريد المشتراة!");
                          return;
                        }

                        const codeToCompare = itemBarcode.trim() || ("BAR-" + Math.floor(Math.random() * 899999 + 100000));
                        const isDup = purchaseItems.some(x => x.barcode === codeToCompare);
                        if (isDup) {
                          alert("⚠️ هذا البند مُدرج حالياً بداخل مسودة الفاتورة!");
                          return;
                        }

                        const element: PurchaseOrderItem = {
                          productId: undefined,
                          barcode: codeToCompare,
                          nameAr: itemNameAr.trim(),
                          nameEn: itemNameEn.trim(),
                          category: itemCategory,
                          price: Number(itemSellingPrice) || 0,
                          cost: Number(itemCost) || 0,
                          quantity: Number(itemQuantity) || 1
                        };

                        setPurchaseItems([...purchaseItems, element]);

                        // Reset
                        setIsBarcodeManuallyEditedForPurchase(false);
                        setItemBarcode("");
                        setItemNameAr("");
                        setItemNameEn("");
                        setItemCost("");
                        setItemSellingPrice("");
                        setItemQuantity("1");
                      }}
                      className="w-full bg-slate-850 hover:bg-slate-950 border-none text-white text-xs font-bold py-3 text-center flex justify-center items-center gap-1.5 cursor-pointer rounded-xl"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>إدراج الصنف الجديد بمسودة طلب التوريد</span>
                    </GlassButton>
                  </div>
                )}
              </div>
              {/* Temporary loop within modal showing formulated items */}
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-bold text-slate-550 block">بنود وجدول الطلبية الجارية:</h4>
                
                {purchaseItems.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl overflow-hidden text-xs max-h-[160px] overflow-y-auto mb-1">
                    <table className="w-full text-right border-collapse bg-slate-50/50">
                      <thead>
                        <tr className="bg-slate-100 text-slate-500 font-bold border-b border-slate-200">
                          <th className="p-2">الاسم العربي</th>
                          <th className="p-2 text-center">الكمية</th>
                          <th className="p-2 text-center">تكلفة الوحدة</th>
                          <th className="p-2 text-center">المجموع</th>
                          <th className="p-2 text-center">حذف</th>
                        </tr>
                      </thead>
                      <tbody>
                        {purchaseItems.map((item, idx) => (
                          <tr key={idx} className="border-b border-slate-200 text-slate-700 font-bold bg-white/40">
                            <td className="p-2">
                              <span>{item.nameAr}</span>
                              {!item.productId && (
                                <span className="text-[8px] bg-emerald-100 text-emerald-800 font-sans px-1.5 py-0.5 rounded-md mr-1.5 font-normal">جديد</span>
                              )}
                            </td>
                            <td className="p-1 text-center font-mono">
                              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200/50 rounded-lg p-0.5 max-w-[95px] mx-auto justify-between">
                                <button 
                                  type="button"
                                  onClick={() => updatePurchaseItemQty(idx, item.quantity - 1)}
                                  className="p-1 px-1.5 hover:bg-white rounded text-slate-500 font-bold transition-all transition-colors duration-150 cursor-pointer"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={item.quantity}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                      updatePurchaseItemQty(idx, parseFloat(val) || 0);
                                    }
                                  }}
                                  className="text-[11px] font-bold font-mono text-slate-800 text-center w-8 bg-transparent border-none outline-none focus:ring-0 p-0"
                                />
                                <button 
                                  type="button"
                                  onClick={() => updatePurchaseItemQty(idx, item.quantity + 1)}
                                  className="p-1 px-1.5 hover:bg-white rounded text-slate-500 font-bold transition-all transition-colors duration-150 cursor-pointer"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </td>
                            <td className="p-1 text-center font-mono">
                              <div className="flex items-center gap-0.5 bg-slate-50 border border-slate-200/50 rounded-lg px-1 py-0.5 max-w-[80px] mx-auto">
                                <input 
                                  type="text"
                                  inputMode="decimal"
                                  value={item.cost}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                      updatePurchaseItemCost(idx, parseFloat(val) || 0);
                                    }
                                  }}
                                  className="w-full bg-transparent text-center font-mono font-bold text-[11px] text-slate-800 outline-none p-0 focus:ring-0 border-none"
                                />
                              </div>
                            </td>
                            <td className="p-2 text-center font-mono">{(item.cost * item.quantity).toFixed(2)}</td>
                            <td className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => setPurchaseItems(purchaseItems.filter((_, i) => i !== idx))}
                                className="text-rose-600 hover:bg-rose-50 p-1 rounded-md transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 mx-auto" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-6 border-2 border-dashed border-slate-200 rounded-xl text-center text-slate-400 font-bold text-xs mb-1">
                    مسودة الطلب فارغة تماماً. الرجاء ملء الحقول بالصنف والكمية المطلوبة وإضافتها للفاتورة.
                  </div>
                )}
              </div>

              {/* Total Summary and Save controls */}
              {purchaseItems.length > 0 && (
                <div className="flex flex-col gap-2.5 bg-slate-800 text-white p-4 rounded-xl font-sans text-xs">
                  <div className="flex justify-between items-center font-bold">
                    <span>إجمالي المشتريات التلقائي:</span>
                    <span className="font-mono font-extrabold">{purchaseItems.reduce((acc, x) => acc + (x.cost * x.quantity), 0).toFixed(2)} {settings.currency}</span>
                  </div>
                  
                  <div className="flex justify-between items-center border-t border-slate-700/60 pt-2 mt-1">
                    <span className="font-bold text-slate-300">خصم إجمالي الفاتورة (مبلغ):</span>
                    <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-700">
                      <input
                        id="purchase-discount-input"
                        type="text"
                        inputMode="decimal"
                        value={purchaseDiscountVal}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) {
                            setPurchaseDiscountVal(val);
                          }
                        }}
                        placeholder="0.00"
                        className="bg-transparent text-rose-400 font-mono font-black text-xs text-center outline-none w-20 focus:ring-0 border-none p-0"
                      />
                      <span className="text-[10px] text-slate-400 font-bold">{settings.currency}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center border-t border-slate-700/80 pt-2.5 mt-1">
                    <span className="font-bold text-slate-350">السعر الإجمالي المعتمد للفاتورة (قابل للتعديل):</span>
                    <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-700">
                      <input
                        id="purchase-custom-grand-total"
                        type="text"
                        inputMode="decimal"
                        value={purchaseCustomTotal}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) {
                            setPurchaseCustomTotal(val);
                          }
                        }}
                        className="bg-transparent text-emerald-400 font-mono font-black text-xs text-center outline-none w-20 focus:ring-0 border-none p-0"
                      />
                      <span className="text-[10px] text-slate-400 font-bold">{settings.currency}</span>
                    </div>
                  </div>

                  {/* المبلغ المدفوع حالياً للمورد */}
                  <div className="flex justify-between items-center border-t border-slate-700/60 pt-2 mt-1">
                    <span className="font-bold text-slate-300">كم المبلغ المدفوع حالياً للمورد؟</span>
                    <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-705">
                      <input
                        id="purchase-amount-paid-input"
                        type="text"
                        inputMode="decimal"
                        value={purchaseAmountPaid}
                        disabled={purchasePaymentSource === "mixed" || purchasePaymentSource === "mixed_cash_vault"}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) {
                            setPurchaseAmountPaid(val);
                            setIsAmountPaidManuallyEdited(true);
                          }
                        }}
                        className={`bg-transparent text-amber-400 font-mono font-black text-xs text-center outline-none w-20 focus:ring-0 border-none p-0 ${
                          (purchasePaymentSource === "mixed" || purchasePaymentSource === "mixed_cash_vault") ? "opacity-60 cursor-not-allowed" : ""
                        }`}
                      />
                      <span className="text-[10px] text-slate-400 font-bold">{settings.currency}</span>
                    </div>
                  </div>

                  {/* صندوق تنبيه المتبقي في الذمم */}
                  {(() => {
                    const totalVal = parseFloat(purchaseCustomTotal) || 0;
                    const paidVal = parseFloat(purchaseAmountPaid) || 0;
                    const remainingDebt = Math.max(0, totalVal - paidVal);
                    if (remainingDebt > 0.005) {
                      return (
                        <div className="bg-amber-950/40 border border-amber-900/60 p-2.5 rounded-xl text-[10px] font-bold text-amber-300 flex justify-between items-center mt-1">
                          <span>المتبقي غير مدفوع (ينقل لذمم المورد):</span>
                          <span className="font-mono text-xs text-amber-400">{remainingDebt.toFixed(2)} {settings.currency}</span>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {/* طريقة دفع المشتريات للمورد */}
                  <div className="flex flex-col gap-2 border-t border-slate-700/80 pt-2.5 mt-1" dir="rtl">
                    <span className="font-bold text-slate-300">من أين يتم دفع الفاتورة للمورد؟</span>
                    <select
                      value={purchasePaymentSource}
                      onChange={(e) => {
                        const val = e.target.value as any;
                        setPurchasePaymentSource(val);
                        if (val === "cash" || val === "card" || val === "vault" || val === "check" || val === "outbound_check") {
                          setPurchaseCashAmount("");
                          setPurchaseCardAmount("");
                          setPurchaseVaultAmount("");
                        } else if (val === "mixed") {
                          const totalNum = parseFloat(purchaseCustomTotal) || 0;
                          setPurchaseCashAmount((totalNum / 2).toFixed(2));
                          setPurchaseCardAmount((totalNum / 2).toFixed(2));
                          setPurchaseVaultAmount("");
                        } else if (val === "mixed_cash_vault") {
                          const totalNum = parseFloat(purchaseCustomTotal) || 0;
                          setPurchaseCashAmount((totalNum / 2).toFixed(2));
                          setPurchaseCardAmount("");
                          setPurchaseVaultAmount((totalNum / 2).toFixed(2));
                        }
                      }}
                      className="bg-slate-900 border border-slate-700 text-white rounded-lg p-2 text-xs font-sans font-bold outline-none cursor-pointer"
                    >
                      <option value="cash">💵 درج الكاشير المعرض</option>
                      <option value="vault">🔒 صندوق الخزنة</option>
                      <option value="card">💳 حساب البنك / الشبكة</option>
                      <option value="check">📜 تظهير شيك وارد</option>
                      <option value="outbound_check">✍️ شيك مالي صادر جديد</option>
                      <option value="mixed">🧩 دفع مشترك (جزء كاشير وجزء بنك)</option>
                      <option value="mixed_cash_vault">🤝 دفع مشترك (جزء كاشير وجزء خزنة)</option>
                    </select>

                    {purchasePaymentSource === "check" && (
                      <div className="flex flex-col gap-1 mt-1.5">
                        <label className="text-[10px] text-slate-400 font-bold">اختر الشيك الوارد:</label>
                        <select
                          value={purchaseSelectedCheckId}
                          onChange={(e) => setPurchaseSelectedCheckId(e.target.value)}
                          className="bg-slate-900 border border-slate-700 text-white rounded-lg p-2 text-xs font-sans font-bold outline-none cursor-pointer"
                        >
                          <option value="">-- اختر شيك --</option>
                          {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING").map(c => (
                            <option key={c.id} value={c.id}>
                              شيك رقم: {c.checkNumber} | بنك: {c.bankName} | مبلغ: {c.amount}
                            </option>
                          ))}
                        </select>
                        {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING" && c.amount >= (parseFloat(purchaseAmountPaid) || 0)).length === 0 && (
                            <span className="text-rose-500 text-[10px] font-bold mt-1">لا توجد شيكات واردة معلقة تغطي المبلغ المدفوع.</span>
                        )}
                      </div>
                    )}

                    {purchasePaymentSource === "outbound_check" && (
                      <div className="flex flex-col gap-2 mt-2 p-2.5 bg-slate-850 rounded-xl border border-slate-700">
                        <span className="text-[11px] text-amber-400 font-bold"> تفاصيل الشيك المالي الصادر الجديد:</span>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-400">رقم الشيك: *</label>
                            <input
                              type="text"
                              required
                              value={purchaseOutboundCheckNumber}
                              onChange={(e) => setPurchaseOutboundCheckNumber(e.target.value)}
                              placeholder="123456"
                              className="bg-slate-900 border border-slate-700 text-white rounded-lg p-1.5 text-xs text-center font-mono font-bold"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-400">اسم بنك السحب: *</label>
                            <input
                              type="text"
                              required
                              value={purchaseOutboundBankName}
                              onChange={(e) => setPurchaseOutboundBankName(e.target.value)}
                              placeholder="بنك فلسطين"
                              className="bg-slate-900 border border-slate-700 text-white rounded-lg p-1.5 text-xs text-center font-bold"
                            />
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] text-slate-400">تاريخ الاستحقاق: *</label>
                          <input
                            type="date"
                            required
                            value={purchaseOutboundDueDate}
                            onChange={(e) => setPurchaseOutboundDueDate(e.target.value)}
                            className="bg-slate-900 border border-slate-700 text-white rounded-lg p-1.5 text-xs text-center font-bold font-mono"
                          />
                        </div>
                      </div>
                    )}

                    {purchasePaymentSource === "mixed" && (
                      <div className="grid grid-cols-2 gap-2 mt-1.5">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold">المدفوع كاش (الدرج):</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={purchaseCashAmount}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                setPurchaseCashAmount(val);
                                const tot = parseFloat(purchaseCustomTotal) || 0;
                                const cashVal = parseFloat(val) || 0;
                                if (cashVal <= tot) {
                                  setPurchaseCardAmount(Math.max(0, tot - cashVal).toFixed(2));
                                }
                              }
                            }}
                            className="bg-slate-900 border border-slate-700 text-amber-400 rounded-lg p-2 text-xs font-mono text-center font-bold"
                            placeholder="0.00"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold">المدفوع من البنك (الشبكة):</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={purchaseCardAmount}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                setPurchaseCardAmount(val);
                                const tot = parseFloat(purchaseCustomTotal) || 0;
                                const cardVal = parseFloat(val) || 0;
                                if (cardVal <= tot) {
                                  setPurchaseCashAmount(Math.max(0, tot - cardVal).toFixed(2));
                                }
                              }
                            }}
                            className="bg-slate-900 border border-slate-700 text-blue-400 rounded-lg p-2 text-xs font-mono text-center font-bold"
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                    )}

                    {purchasePaymentSource === "mixed_cash_vault" && (
                      <div className="grid grid-cols-2 gap-2 mt-1.5">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold">المدفوع كاش (الدرج):</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={purchaseCashAmount}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                setPurchaseCashAmount(val);
                                const tot = parseFloat(purchaseCustomTotal) || 0;
                                const cashVal = parseFloat(val) || 0;
                                if (cashVal <= tot) {
                                  setPurchaseVaultAmount(Math.max(0, tot - cashVal).toFixed(2));
                                }
                              }
                            }}
                            className="bg-slate-900 border border-slate-700 text-amber-400 rounded-lg p-2 text-xs font-mono text-center font-bold"
                            placeholder="0.00"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] text-slate-400 font-bold">المدفوع من الخزنة لـ (PO):</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={purchaseVaultAmount}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                setPurchaseVaultAmount(val);
                                const tot = parseFloat(purchaseCustomTotal) || 0;
                                const vaultVal = parseFloat(val) || 0;
                                if (vaultVal <= tot) {
                                  setPurchaseCashAmount(Math.max(0, tot - vaultVal).toFixed(2));
                                }
                              }
                            }}
                            className="bg-slate-900 border border-slate-700 text-emerald-400 rounded-lg p-2 text-xs font-mono text-center font-bold"
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="font-sans">
                <GlassInput
                  id="purchase-order-notes"
                  label="ملاحظة أو رقم سند مرجعي للطلبية"
                  placeholder="رقم الفاتورة الورقية من المورد، أو ملاحظات التسليم..."
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-3.5 mt-2">
                <GlassButton
                  type="button"
                  onClick={() => setPurchaseModalOpen(false)}
                >
                  إلغاء وإغلاق
                </GlassButton>
                
                <GlassButton
                  type="button"
                  variant="primary"
                  onClick={() => handleConfirmPurchase(false)}
                  className="bg-slate-700 hover:bg-slate-800 text-white font-extrabold flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>تأكيد واعتماد (بدون طباعة)</span>
                </GlassButton>

                <GlassButton
                  type="button"
                  variant="primary"
                  onClick={() => handleConfirmPurchase(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>اعتماد وتسجيل + الطباعة</span>
                </GlassButton>
              </div>
            </GlassCard>
          </div>
        )}

        {/* 🛠️ MODAL: Adjust Quantity & Prices for Selected Product inside Purchase Order */}
        {adjustPopupOpen && adjustProduct && (
          <div id="purchase-adjust-item-overlay" className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <GlassCard id="purchase-adjust-item-panel" className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right" dir="rtl">
              <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-indigo-600" />
                  <span>إضافة وتعديل الصنف: {adjustProduct.nameAr}</span>
                </h3>
                <button 
                  type="button" 
                  onClick={() => {
                    setAdjustPopupOpen(false);
                    setAdjustProduct(null);
                    setTimeout(() => {
                      purchaseSearchInputRef.current?.focus();
                    }, 120);
                  }} 
                  className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-500 font-bold transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-3 font-sans">
                <div className="text-xs text-slate-500 font-bold flex items-center justify-between bg-slate-50 p-2.5 rounded-lg">
                  <span>الباركود: <strong className="font-mono text-slate-800">{adjustProduct.barcode}</strong></span>
                  <span>المخزن الحالي: <strong className="font-mono text-slate-850 font-black">{adjustProduct.stock}</strong></span>
                </div>

                <div className="flex flex-col gap-1 text-right mt-1">
                  <label className="text-[10px] font-black text-slate-500 block mb-1">الكمية المطلوبة (الافتراضية: 1)</label>
                  <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 rounded-xl p-1 justify-between">
                    <button 
                      type="button"
                      onClick={() => {
                        const val = Math.max(1, (parseFloat(adjustQty) || 1) - 1);
                        setAdjustQty(val.toString());
                      }}
                      className="p-2 px-3 hover:bg-white rounded-lg text-slate-600 font-bold transition-all cursor-pointer shadow-sm"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      id="adjust-item-qty"
                      type="text"
                      inputMode="decimal"
                      value={adjustQty}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) setAdjustQty(val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleConfirmAdjust();
                        }
                      }}
                      className="text-xs font-bold font-mono text-slate-850 text-center w-full bg-transparent border-none outline-none focus:ring-0 p-1"
                    />
                    <button 
                      type="button"
                      onClick={() => {
                        const val = (parseFloat(adjustQty) || 0) + 1;
                        setAdjustQty(val.toString());
                      }}
                      className="p-2 px-3 hover:bg-white rounded-lg text-slate-600 font-bold transition-all cursor-pointer shadow-sm"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-1">
                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-black text-slate-500 block mb-1">تكلفة الشراء (الحالية: {adjustProduct.cost})</label>
                    <input
                      id="adjust-item-cost"
                      type="text"
                      inputMode="decimal"
                      placeholder="سعر التكلفة"
                      value={adjustCost}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) setAdjustCost(val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleConfirmAdjust();
                        }
                      }}
                      className="w-full text-center text-xs font-bold font-mono bg-white border border-slate-200 rounded-xl px-3 py-3 text-slate-800 outline-none focus:border-indigo-500 transition-all"
                    />
                  </div>

                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-black text-slate-500 block mb-1">سعر البيع المقترح (الحالي: {adjustProduct.price})</label>
                    <input
                      id="adjust-item-price"
                      type="text"
                      inputMode="decimal"
                      placeholder="سعر البيع"
                      value={adjustPrice}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) setAdjustPrice(val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleConfirmAdjust();
                        }
                      }}
                      className="w-full text-center text-xs font-bold font-mono bg-white border border-slate-200 rounded-xl px-3 py-3 text-slate-800 outline-none focus:border-indigo-500 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-3.5 mt-2">
                <GlassButton
                  type="button"
                  onClick={() => {
                    setAdjustPopupOpen(false);
                    setAdjustProduct(null);
                    setTimeout(() => {
                      purchaseSearchInputRef.current?.focus();
                    }, 120);
                  }}
                >
                  إلغاء
                </GlassButton>
                
                <GlassButton
                  type="button"
                  variant="primary"
                  onClick={handleConfirmAdjust}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>تأكيد وإضافة للفاتورة (Enter)</span>
                </GlassButton>
              </div>
            </GlassCard>
          </div>
        )}

        {/* ⚡ PURCHASE QUICK QUANTITY OVERLAY (BACKSLASH KEYBOARD SHORTCUT) */}
        {purchaseQuickQtyOpen && (
          <div id="purchase-quick-qty-overlay" className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm select-none">
            <GlassCard id="purchase-quick-qty-dialog-panel" className="max-w-md w-full bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right" dir="rtl">
              <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                  <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-mono font-bold font-sans"> \ </span>
                  <span>تعديل سريع لكمية بند التوريد</span>
                </h3>
                <button 
                  type="button" 
                  onClick={() => setPurchaseQuickQtyOpen(false)} 
                  className="p-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-500 font-bold transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-3 font-sans">
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  {purchaseItems.length > 0 
                    ? `سيتم تحديث كمية آخر صنف مضاف في مسودة الفاتورة ("${purchaseItems[purchaseItems.length - 1].nameAr}") تلقائياً.`
                    : "يرجى إضافة صنف أولاً لتعديل كميته الفورية."
                  }
                </p>

                <div className="relative mt-2">
                  <input
                    id="purchase-quick-qty-input"
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    placeholder="مثال: 50"
                    value={purchaseQuickQtyValue}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d*$/.test(val)) setPurchaseQuickQtyValue(val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handlePurchaseQuickQtyConfirm();
                      }
                    }}
                    className="w-full text-center text-lg font-black font-mono bg-slate-50 border-2 border-dashed border-slate-200 focus:border-blue-500 focus:bg-white rounded-2xl px-4 py-4 text-slate-800 outline-none transition-all placeholder:text-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center border-t border-slate-150 pt-3.5 mt-2">
                <span className="text-[10px] text-slate-400 font-medium">اضغط زر Enter للتأكيد الفوري</span>
                <div className="flex gap-2">
                  <GlassButton
                    type="button"
                    onClick={() => setPurchaseQuickQtyOpen(false)}
                  >
                    إلغاء
                  </GlassButton>
                  <GlassButton
                    type="button"
                    variant="primary"
                    onClick={handlePurchaseQuickQtyConfirm}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>تعديل الكمية (Enter)</span>
                  </GlassButton>
                </div>
              </div>
            </GlassCard>
          </div>
        )}

        {/* 🌿 Modal: Create Supplier Payment Voucher (سند صرف دفعة مالي جديدة) */}
        {supplierPaymentModalOpen && (
          <div id="supplier-payment-modal-overlay" className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
            <GlassCard id="supplier-payment-panel" className="max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl flex flex-col gap-4 border-none animate-scale-up">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-black text-indigo-900 flex items-center gap-1.5">
                  <DollarSign className="w-5 h-5 text-amber-600" />
                  <span>تسجيل سند صرف مالي (دفعة حساب) للمورد</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSupplierPaymentModalOpen(false)}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 font-bold border-none cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddPaymentToSupplier} className="flex flex-col gap-4 text-right">
                <div className="bg-amber-50 border border-amber-200/65 p-3 rounded-xl flex flex-col gap-1 text-[11px] text-amber-900 font-medium">
                  <div>المورد: <span className="font-bold">{selectedSupplierToShow?.company}</span></div>
                  <div>إجمالي المديونية الحالية بذمتنا: <span className="font-mono font-black">{remainingDebtToSupplier.toFixed(2)} {settings.currency}</span></div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-600">المبلغ المسدد (شيكل / العملة): *</span>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      required
                      value={supPaymentAmount}
                      onChange={(e) => setSupPaymentAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full p-2.5 pl-8 border border-slate-200 focus:border-amber-500 rounded-xl bg-slate-50/50 text-sm font-mono font-bold outline-none text-left font-sans"
                    />
                    <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">{settings.currency}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-600">خصم تسوية مالي من المورد (إضافي):</span>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      value={supPaymentDiscount}
                      onChange={(e) => setSupPaymentDiscount(e.target.value)}
                      placeholder="0.00"
                      className="w-full p-2.5 pl-8 border border-slate-250 focus:border-amber-500 rounded-xl bg-slate-50/50 text-sm font-mono font-bold outline-none text-left font-sans"
                    />
                    <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">{settings.currency}</span>
                  </div>
                  <span className="text-[10px] text-amber-600 font-bold leading-tight">هذا المبلغ يخصم مباشرة من ذمم المورد المتبقية دون سحبه من الخزنة أو البنك (مثل تجاوز المورد أو التسامح في المتبقي).</span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-600">مصدر الصرف / الحساب: *</span>
                  <select
                    value={supPaymentSource}
                    onChange={(e) => setSupPaymentSource(e.target.value as any)}
                    className="w-full p-2.5 border border-slate-200 focus:border-amber-500 rounded-xl bg-white/80 text-xs font-bold outline-none"
                  >
                    <option value="cashier">درج الصندوق (Cashier Drawer)</option>
                    <option value="vault">خزنة المعرض الرئيسية (Vault Chest)</option>
                    <option value="bank">حساب البنك / الشبكة (Bank/POS Transfer)</option>
                    <option value="check">تظهير شيك وارد (Endorse Check)</option>
                    <option value="outbound_check">✍️ شيك مالي صادر جديد (New Issued Cheque)</option>
                  </select>
                </div>

                {supPaymentSource === "check" && (
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-600">اختر الشيك الوارد: *</span>
                    <select
                      value={supSelectedCheckId}
                      onChange={(e) => setSupSelectedCheckId(e.target.value)}
                      className="w-full p-2.5 border border-blue-200 bg-blue-50 focus:border-blue-500 rounded-xl text-xs font-bold outline-none"
                    >
                      <option value="">-- اختر شيك --</option>
                      {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING" && c.amount >= (parseFloat(supPaymentAmount) || 0)).map(c => (
                        <option key={c.id} value={c.id}>
                          شيك رقم: {c.checkNumber} | بنك: {c.bankName} | مبلغ: {c.amount}
                        </option>
                      ))}
                    </select>
                    {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING" && c.amount >= (parseFloat(supPaymentAmount) || 0)).length === 0 && (
                        <span className="text-rose-500 text-[10px] font-bold">لا توجد شيكات واردة معلقة تغطي هذا المبلغ.</span>
                    )}
                  </div>
                )}

                {supPaymentSource === "outbound_check" && (
                  <div className="flex flex-col gap-3 p-3 bg-amber-50/50 rounded-2xl border border-amber-100 flex-wrap">
                    <span className="text-xs font-extrabold text-amber-800">✍️ تسجيل وتصدير الشيك المالي الصادر الجديد للمورد</span>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-bold text-slate-600">رقم الشيك الصادر: *</span>
                        <input
                          type="text"
                          required
                          value={supOutboundCheckNumber}
                          onChange={(e) => setSupOutboundCheckNumber(e.target.value)}
                          placeholder="مثال: 504930"
                          className="w-full p-2.5 border border-slate-200 focus:border-amber-500 rounded-xl bg-white text-xs font-mono font-bold outline-none text-center"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-bold text-slate-600">البنك المسحوب عليه: *</span>
                        <input
                          type="text"
                          required
                          value={supOutboundBankName}
                          onChange={(e) => setSupOutboundBankName(e.target.value)}
                          placeholder="مثال: بنك فلسطين / الإسلامي"
                          className="w-full p-2.5 border border-slate-200 focus:border-amber-500 rounded-xl bg-white text-xs font-bold outline-none text-center"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-bold text-slate-600">تاريخ الاستحقاق (تاريخ الصرف): *</span>
                      <input
                        type="date"
                        required
                        value={supOutboundDueDate}
                        onChange={(e) => setSupOutboundDueDate(e.target.value)}
                        className="w-full p-2.5 border border-slate-200 focus:border-amber-500 rounded-xl bg-white text-xs font-bold outline-none text-center font-mono"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-600">البيان / ملاحظات السند:</span>
                  <textarea
                    rows={2}
                    value={supPaymentNotes}
                    onChange={(e) => setSupPaymentNotes(e.target.value)}
                    placeholder="تفاصيل السداد أو رقم العملية البنكية..."
                    className="w-full p-2.5 border border-slate-200 focus:border-amber-500 rounded-xl bg-slate-50/50 text-xs font-medium outline-none"
                  />
                </div>

                <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSupplierPaymentModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-xl text-xs font-extrabold cursor-pointer border-none"
                  >
                    تراجع
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer border-none shadow-md shadow-amber-600/10"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>حفظ وصرف الدفعة</span>
                  </button>
                </div>
              </form>
            </GlassCard>
          </div>
        )}

        {/* 🖨️ Modal: Printable Supplier Ledger (كشف حساب وذمم) */}
        {ledgerToPrint && (
          <div id="supplier-ledger-print-overlay" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto font-sans">
            <div className="max-w-2xl w-full bg-white rounded-2xl shadow-2xl p-6 flex flex-col gap-4 max-h-[92vh] overflow-y-auto print:p-0 print:shadow-none print:max-w-full print:bg-white animate-scale-up">
              
              <div className="flex justify-between items-center border-b pb-2.5 print:hidden">
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-emerald-600" />
                  <span>معاينة للطباعة - كشف حساب: {ledgerToPrint.supplier.company}</span>
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 text-xs flex items-center gap-1 cursor-pointer border-none"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة الكشف الفورية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerToPrint(null)}
                    className="p-1 px-3 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-500 font-bold transition-all border-none cursor-pointer text-xs"
                  >
                    إغلاق المعاينة
                  </button>
                </div>
              </div>

              {/* Printable Area - Standardized Layout */}
              <div 
                id="ledger-print-layout-surface"
                className="w-full text-right p-6 border border-slate-300 rounded-xl bg-white text-slate-900 leading-relaxed print:border-none print:p-0 font-sans"
                dir="rtl"
              >
                {/* Header branding */}
                <div className="text-center pb-5 border-b border-slate-300">
                  {settings.storeLogo ? (
                    <img src={settings.storeLogo} alt="Logo" className="w-16 h-16 object-contain mb-2 rounded-lg mx-auto" />
                  ) : null}
                  <h1 className="text-xl font-black text-slate-950 font-sans">{settings.storeName}</h1>
                  <p className="text-xs text-slate-500 font-mono mt-1">{settings.storeAddress}</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">هاتف: {settings.storePhone} | ذمم الموردين</p>
                  <div className="inline-block mt-4 bg-slate-100 text-slate-850 text-xs py-1 px-4 font-black rounded-lg border border-slate-300 font-sans">
                    كشف الحساب والذمم المقيدة (موردين)
                  </div>
                </div>

                {/* Info block */}
                <div className="grid grid-cols-2 gap-4 py-4 text-xs font-semibold text-slate-800 border-b border-slate-200">
                  <div>
                    <div className="mb-0.5 text-slate-450 font-sans">بيانات المورد الحسابية:</div>
                    <div className="text-sm font-black text-slate-950 font-sans">{ledgerToPrint.supplier.company}</div>
                    <div className="font-sans">اسم المسؤول: <span className="font-bold">{ledgerToPrint.supplier.name}</span></div>
                    <div className="font-mono">الهاتف/الجوال: {ledgerToPrint.supplier.phone}</div>
                    <div className="font-mono">البريد الإلكتروني: {ledgerToPrint.supplier.email}</div>
                  </div>
                  <div className="text-left font-mono">
                    <div className="mb-0.5 text-slate-450 text-right font-sans">تاريخ وتوقيت التقرير:</div>
                    <div className="text-slate-900 text-right">{new Date().toLocaleString('ar-SA')}</div>
                    <div className="text-slate-500 text-right text-[10px] mt-1 font-sans">
                      فترة كشف الحساب: {
                        ledgerFilter === "all" ? "كامل الأرشيف المالي" :
                        ledgerFilter === "month" ? "آخر 30 يوم" :
                        ledgerFilter === "two_months" ? "آخر شهرين (60 يوم)" :
                        `تخصيص من فترة: (${ledgerStartDate || 'القديم'}) إلى (${ledgerEndDate || 'الآن'})`
                      }
                    </div>
                  </div>
                </div>

                {/* Balances list block */}
                <div className="grid grid-cols-3 gap-3 my-4">
                  <div className="border border-slate-300/80 p-2 text-center rounded-lg bg-slate-50/50">
                    <div className="text-[10px] font-bold text-slate-450 font-sans">إجمالي فواتير الفترة (+)</div>
                    <span className="text-xs font-black font-mono text-slate-900">{ledgerToPrint.totals.invoices.toFixed(2)} {settings.currency}</span>
                  </div>
                  <div className="border border-slate-300/80 p-2 text-center rounded-lg bg-slate-50/50">
                    <div className="text-[10px] font-bold text-slate-450 font-sans">إجمالي المدفوعات المسددة (-)</div>
                    <span className="text-xs font-black font-mono text-emerald-700">{ledgerToPrint.totals.payments.toFixed(2)} {settings.currency}</span>
                  </div>
                  <div className="border border-slate-950 bg-slate-950 p-2 text-center rounded-lg text-white">
                    <div className="text-[10px] font-bold text-slate-300 font-sans">صافي ذمة المورد المتبقية</div>
                    <span className="text-xs font-black font-mono text-amber-400">{ledgerToPrint.totals.debt.toFixed(2)} {settings.currency}</span>
                  </div>
                </div>

                {/* Ledger Items */}
                <div className="mt-4">
                  <div className="text-xs font-black text-slate-900 mb-2 font-sans">بيان وتفاصيل حركات الدائن والمدين:</div>
                  <table className="w-full text-right border-collapse text-[10px] font-sans border-t border-b border-slate-400">
                    <thead>
                      <tr className="border-b border-slate-400 font-bold bg-slate-100 text-slate-850">
                        <th className="py-2 px-2 text-[10px] font-sans">التاريخ والوقت</th>
                        <th className="py-2 px-2 text-[10px] font-sans">كود السند/الفاتورة</th>
                        <th className="py-2 px-2 text-[10px] font-sans">البيان والحركة الفنية</th>
                        <th className="py-2 px-2 text-center text-[10px] font-sans">قيمة الفاتورة (+)</th>
                        <th className="py-2 px-2 text-center text-[10px] font-sans">سند صرف مالي (-)</th>
                        <th className="py-2 px-2 text-center text-[10px] font-sans bg-slate-100 font-bold">الرصيد المدور التراكمي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledgerToPrint.txs.map((tx, idx) => (
                        <tr key={idx} className="border-b border-slate-200 text-slate-850 font-medium font-sans">
                          <td className="py-2 px-2 font-mono text-slate-500 text-[9px]">{new Date(tx.date).toLocaleString('ar-SA')}</td>
                          <td className="py-2 px-2 font-mono">{tx.id}</td>
                          <td className="py-2 px-2 font-black select-none">
                            {tx.type === "purchase" ? "فاتورة توريد بضائع وسلع" : `سند صرف مالي (دفعة حساب)`}
                          </td>
                          <td className="py-2 px-2 text-center font-mono">
                            {tx.type === "purchase" ? tx.total.toFixed(2) : "-"}
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-emerald-700">
                            <span>{tx.paid.toFixed(2)}</span>
                            {tx.type === "payment" && tx.discount > 0 && (
                              <div className="text-[9px] text-amber-600 font-bold leading-tight">
                                + {tx.discount.toFixed(2)} (خصم)
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-center font-mono font-black text-slate-900 bg-slate-100/50">
                            {tx.runningBalance.toFixed(2)} {settings.currency}
                          </td>
                        </tr>
                      ))}
                      {ledgerToPrint.txs.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400 font-black font-sans">
                            لم يسجل أي حركات متبادلة للفترة المحددة بكشف الحساب.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Footer signatures */}
                <div className="grid grid-cols-2 gap-4 mt-12 pt-8 border-t border-slate-200 text-center text-[10px] font-bold text-slate-650 font-sans">
                  <div>
                    <div>توقيع واعتماد المحاسب المالي للشركة</div>
                    <div className="h-10 mt-2 border-b border-dashed border-slate-300 w-32 mx-auto"></div>
                  </div>
                  <div>
                    <div>توقيع مستلم الدفعة (المورد المفوض)</div>
                    <div className="h-10 mt-2 border-b border-dashed border-slate-300 w-32 mx-auto"></div>
                  </div>
                </div>

                <div className="text-center text-[9px] text-slate-300 mt-10 font-mono">
                  شكرًا لاختياركم {settings.storeName} | كشف إلكتروني معتمد
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-2.5 print:hidden">
                <button
                  type="button"
                  onClick={() => setLedgerToPrint(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-xl text-xs font-extrabold cursor-pointer border-none font-sans"
                >
                  إغلاق نافذة المعاينة
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-950 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer border-none font-sans shadow-md"
                >
                  <Printer className="w-4 h-4" />
                  <span>بدء طباعة كشف الذمم</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🖨️ Modal: Printable Supplier purchase receipt overlay */}
        {completedPurchaseToPrint && (
          <div id="supplier-purchase-receipt-print-overlay" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl p-6 flex flex-col gap-4 max-h-[92vh] overflow-y-auto print:p-0 print:shadow-none print:max-w-full print:bg-white">
              
              <div className="flex justify-between items-center border-b pb-2.5 print:hidden">
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-emerald-600" />
                  <span>تم التسجيل ومعاينة الطباعة للفاتورة</span>
                </h3>
                <button
                  onClick={() => setCompletedPurchaseToPrint(null)}
                  className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-500 font-bold transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Printable Wrapper targeting is standard compliant and leverages tailwind css layers print correctly */}
              <div 
                id="invoice-print-layout-surface"
                className={`
                  bg-white text-slate-900 text-right shadow-[inset_0_0_1px_rgba(0,0,0,0.15)] p-4 rounded-xl font-sans 
                  print:p-0 print:shadow-none print:bg-white text-xs ${settings.printMode === "thermal" ? "max-w-[380px]" : "max-w-full"} mx-auto
                `}
                dir="rtl"
              >
                {/* Header info */}
                <div className="text-center mb-4 flex flex-col gap-1 items-center">
                  {settings.storeLogo ? (
                    <img src={settings.storeLogo} alt="Logo" className="w-16 h-16 object-contain mb-2 rounded-lg" />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border flex items-center justify-center font-extrabold text-slate-600 text-xs mb-1">POS</div>
                  )}
                  <h2 className="text-sm font-black tracking-tight">{settings.storeName}</h2>
                  <span className="text-[9px] font-bold text-slate-500 block mb-0.5">{settings.storeAddress}</span>
                  <span className="text-[9px] font-mono text-slate-500">{t("custPhone")}: {settings.storePhone}</span>
                  <span className="inline-block mt-2 bg-slate-100 px-2.5 py-1 text-[8px] font-extrabold text-slate-700 rounded-md">سند استلام وتوريد بضائع للمشتل / Goods Receiving Receipt</span>
                </div>

                {/* Subinfo */}
                <div className="border-t border-b border-dashed border-slate-300 py-3 mb-3 text-[9px] font-extrabold text-slate-600 flex flex-col gap-1.5 font-mono leading-relaxed">
                  <div className="flex justify-between">
                    <span>رقم السند: {completedPurchaseToPrint.id}</span>
                    <span>التاريخ والوقت: {new Date(completedPurchaseToPrint.date).toLocaleString('ar-SA')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>اسم المورد: {completedPurchaseToPrint.supplierCompany} ({completedPurchaseToPrint.supplierName})</span>
                    <span>الهاتف: {completedPurchaseToPrint.supplierId ? (suppliers.find(z => z.id === completedPurchaseToPrint.supplierId)?.phone || "ملحق") : "ملحق"}</span>
                  </div>
                  {completedPurchaseToPrint.notes && (
                    <div className="border-t border-dotted border-slate-200 pt-1 mt-1 font-sans text-[8px] text-slate-500 text-right font-semibold">
                      ملاحظات السند: {completedPurchaseToPrint.notes}
                    </div>
                  )}
                </div>

                {/* Products Table details */}
                <div className="flex flex-col gap-2.5 mb-4">
                  <div className="flex justify-between border-b border-slate-200 pb-1.5 text-[9px] font-black text-slate-500">
                    <span className="w-1/2">الصنف والنوع</span>
                    <span className="w-1/6 text-center">الكمية</span>
                    <span className="w-1/6 text-center">السعر</span>
                    <span className="w-1/6 text-left">المجموع</span>
                  </div>
                  
                  {completedPurchaseToPrint.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between text-[10px] font-bold text-slate-800 leading-tight">
                      <span className="w-1/2">{it.nameAr} {!it.productId && <span className="text-[7px] text-emerald-700 font-extrabold">(صنف جديد)</span>}</span>
                      <span className="w-1/6 text-center font-mono">{it.quantity}</span>
                      <span className="w-1/6 text-center font-mono">{it.cost.toFixed(2)}</span>
                      <span className="w-1/6 text-left font-mono">{(it.cost * it.quantity).toFixed(2)}</span>
                    </div>
                  ))}

                  <div className="border-t border-solid border-slate-200 pt-2.5 mt-2.5 flex flex-col gap-1 inline-flex w-full">
                    <div className="flex justify-between text-xs font-black text-slate-900 leading-none">
                      <span>إجمالي الفاتورة:</span>
                      <span className="font-mono">{completedPurchaseToPrint.total.toFixed(2)} {settings.currency}</span>
                    </div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-500 leading-none mt-1 print:hidden">
                      <span>طريقة الدفع:</span>
                      <span>
                        {completedPurchaseToPrint.paymentSource === "cash" && "💵 درج الكاشير المعرض"}
                        {completedPurchaseToPrint.paymentSource === "card" && "💳 حساب البنك / الشبكة"}
                        {completedPurchaseToPrint.paymentSource === "vault" && "🔒 صندوق الخزنة"}
                        {completedPurchaseToPrint.paymentSource === "mixed" && (
                          `🧩 مشترك (كاش: ${(completedPurchaseToPrint.cashPaid || 0).toFixed(2)} / شبكة: ${(completedPurchaseToPrint.cardPaid || 0).toFixed(2)})`
                        )}
                        {completedPurchaseToPrint.paymentSource === "mixed_cash_vault" && (
                          `🤝 مشترك (كاش: ${(completedPurchaseToPrint.cashPaid || 0).toFixed(2)} / خزنة: ${(completedPurchaseToPrint.vaultPaid || 0).toFixed(2)})`
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-col items-center justify-center gap-1 text-center font-sans">
                  <span className="text-[8px] font-bold text-slate-400">سند رسمي لإثبات التزويد وتحديث المخزون التلقائي بالمستودع</span>
                  <span className="text-[8px] font-extrabold text-slate-400 font-mono">Thank You for Supporting Local Plants / بستان البستان</span>
                </div>
              </div>

              {/* Action buttons print preview */}
              <div className="flex justify-end gap-3 print:hidden select-none">
                <GlassButton
                  onClick={() => setCompletedPurchaseToPrint(null)}
                >
                  حفظ وإغلاق المعاينة
                </GlassButton>
                <GlassButton
                  onClick={() => {
                    // Safe print action trigger as supported naturally by index.css print wrapper rules
                    window.print();
                  }}
                  variant="primary"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة السند كاملاً</span>
                </GlassButton>
              </div>

            </div>
          </div>
        )}

      </div>
    );
  }

  // ⏳ ACCURATE DEBT MATURITY & CREDIT WARNING ENGINE
  const debtAlerts = (() => {
    const alerts: {
      id: string;
      name: string;
      partnerType: "customer" | "supplier";
      type: "overdue" | "due_soon" | "over_limit";
      messageAr: string;
      messageEn: string;
      debtValue: number;
      limitValue?: number;
      dueDate?: string;
    }[] = [];

    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);

    // 1. Supplier checks
    (suppliers || []).forEach((supp) => {
      const totalPurchasesAmount = (purchaseOrders || [])
        .filter((po) => po.supplierId === supp.id)
        .reduce((sum, po) => sum + po.total, 0);

      const invoicePaidSum = (purchaseOrders || [])
        .filter((po) => po.supplierId === supp.id)
        .reduce((sum, po) => sum + (po.cashPaid || 0) + (po.cardPaid || 0) + (po.vaultPaid || 0), 0);

      const directPaymentsSum = (supp.payments || []).reduce((sum, p) => sum + p.amount + (p.discount || 0), 0);
      const remainingDebt = totalPurchasesAmount - (invoicePaidSum + directPaymentsSum);

      if (remainingDebt > 0.01) {
        if (supp.debtLimit !== undefined && remainingDebt > supp.debtLimit) {
          alerts.push({
            id: `supp-limit-${supp.id}`,
            name: supp.company || supp.name,
            partnerType: "supplier",
            type: "over_limit",
            messageAr: `ذمة المورد تجاوزت الحد الائتماني المسموح به (${supp.debtLimit.toFixed(2)} ${settings.currency})`,
            messageEn: `Supplier debt exceeds the allowed credit limit (${supp.debtLimit.toFixed(2)} ${settings.currency})`,
            debtValue: remainingDebt,
            limitValue: supp.debtLimit
          });
        }

        if (supp.debtDueDate) {
          const due = new Date(supp.debtDueDate);
          due.setHours(0, 0, 0, 0);
          const diffDays = Math.ceil((due.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
          
          if (diffDays < 0) {
            alerts.push({
              id: `supp-due-overdue-${supp.id}`,
              name: supp.company || supp.name,
              partnerType: "supplier",
              type: "overdue",
              messageAr: `تجاوز تاريخ استحقاق السداد للمورد بمقدار ${Math.abs(diffDays)} يوم (متأخر). كان يستحق بتاريخ: ${supp.debtDueDate}`,
              messageEn: `Supplier payment is overdue by ${Math.abs(diffDays)} days. Due was: ${supp.debtDueDate}`,
              debtValue: remainingDebt,
              dueDate: supp.debtDueDate
            });
          } else if (diffDays <= 7) {
            alerts.push({
              id: `supp-due-soon-${supp.id}`,
              name: supp.company || supp.name,
              partnerType: "supplier",
              type: "due_soon",
              messageAr: `يقترب ميعاد سداد استحقاق المورد! متبقي ${diffDays} أيام فقط. يستحق بتاريخ: ${supp.debtDueDate}`,
              messageEn: `Supplier payment due soon! Left with ${diffDays} days. Due: ${supp.debtDueDate}`,
              debtValue: remainingDebt,
              dueDate: supp.debtDueDate
            });
          }
        }
      }
    });

    // 2. Customer checks
    (customers || []).forEach((cust) => {
      if (cust.debtDueDate) {
        const due = new Date(cust.debtDueDate);
        due.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((due.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
          alerts.push({
            id: `cust-due-overdue-${cust.id}`,
            name: cust.name,
            partnerType: "customer",
            type: "overdue",
            messageAr: `تجاوز تاريخ استحقاق تسديد الزبون بمقدار ${Math.abs(diffDays)} يوم (متأخر). كان يستحق بتاريخ: ${cust.debtDueDate}`,
            messageEn: `Customer payment is overdue by ${Math.abs(diffDays)} days. Due was: ${cust.debtDueDate}`,
            debtValue: 0,
            dueDate: cust.debtDueDate
          });
        } else if (diffDays <= 7) {
          alerts.push({
            id: `cust-due-soon-${cust.id}`,
            name: cust.name,
            partnerType: "customer",
            type: "due_soon",
            messageAr: `يقترب ميعاد تحصيل مستحقات الزبون. متبقي ${diffDays} أيام. يستحق بتاريخ: ${cust.debtDueDate}`,
            messageEn: `Customer payment collection due soon. Left with ${diffDays} days. Due: ${cust.debtDueDate}`,
            debtValue: 0,
            dueDate: cust.debtDueDate
          });
        }
      }
    });

    return alerts;
  })();

  return (
    <div className="flex flex-col gap-6 p-1">

      {/* 🔔 PRESTIGE INTERACTIVE DEBT MATURITY warning widgets */}
      {debtAlerts.length > 0 && (
        <GlassCard id="global-debt-alerts-panel animate-fade-in" className="border-amber-500/30 bg-amber-500/5 p-4 rounded-2xl flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-amber-700 flex items-center gap-2" dir="rtl">
              <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
              <span>تنبيهات استحقاق الذمم والائتمان النشطة ({debtAlerts.length})</span>
            </h4>
            <span className="text-[10px] font-bold text-slate-400">نظام المراقبة والإنذار بالذمم المتبقية</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {debtAlerts.map(alert => (
              <div 
                key={alert.id}
                className={`p-3 rounded-xl border flex flex-col gap-2 justify-between ${
                  alert.type === "overdue" 
                    ? "bg-rose-50 border-rose-200/60" 
                    : alert.type === "due_soon" 
                      ? "bg-amber-50 border-amber-200/60" 
                      : "bg-orange-50 border-orange-200/60"
                }`}
                dir="rtl"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black text-slate-900">{alert.name}</span>
                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                      alert.partnerType === "supplier" ? "bg-purple-100 text-purple-700" : "bg-sky-100 text-sky-700"
                    }`}>
                      {alert.partnerType === "supplier" ? "مُورّد" : "زبون"}
                    </span>
                  </div>

                  <p className="text-[10px] text-slate-600 font-bold leading-relaxed">
                    {language === "ar" ? alert.messageAr : alert.messageEn}
                  </p>

                  {alert.debtValue > 0 && (
                    <div className="mt-1.5 flex items-center gap-1">
                      <span className="text-[10px] text-slate-400 font-bold">الذمة المستحقة:</span>
                      <span className="text-xs font-black font-mono text-rose-600">{alert.debtValue.toFixed(2)} {settings.currency}</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(alert.partnerType === "supplier" ? "suppliers" : "customers");
                      setSearchTerm(alert.name);
                    }}
                    className="text-[9px] font-black text-slate-800 hover:text-slate-950 flex items-center gap-1 cursor-pointer bg-white border border-slate-250 p-1 px-2.5 rounded-lg shadow-sm hover:shadow"
                  >
                    <span>الذهاب لتسوية الحساب ➔</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
      
      {/* Visual Navigation Pill Tabs with Search Bar */}
      <div className="flex flex-col md:flex-row justify-between gap-4 items-center">
        
        {/* Tab switchers */}
        <div className="flex gap-2.5 bg-white/50 border border-slate-200 p-1.5 rounded-xl self-start">
          <button
            id="tab-customers-selector"
            onClick={() => { setActiveTab("customers"); setSearchTerm(""); }}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "customers" 
                ? "bg-slate-800 text-white shadow-[2px_2px_6px_rgba(0,0,0,0.15)]" 
                : "text-slate-600 hover:bg-white"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>{t("navCustomers")}</span>
          </button>
          
          <button
            id="tab-suppliers-selector"
            onClick={() => { setActiveTab("suppliers"); setSearchTerm(""); }}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "suppliers" 
                ? "bg-slate-800 text-white shadow-[2px_2px_6px_rgba(0,0,0,0.15)]" 
                : "text-slate-600 hover:bg-white"
            }`}
          >
            <Truck className="w-4 h-4 shrink-0" />
            <span>{t("navSuppliers")}</span>
          </button>
        </div>

        {/* Search bar */}
        <div className="flex gap-3 w-full md:w-auto items-center">
          <div className="relative flex-1 md:w-64">
            <GlassInput 
              id="cust-supp-search-box"
              placeholder={t("search")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Search className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
          </div>

          <GlassButton 
            id="cust-supp-add-btn"
            onClick={activeTab === "customers" ? openCAdd : openSAdd} 
            variant="primary" 
            className="flex items-center gap-1.5 text-xs font-bold shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t("add")}</span>
          </GlassButton>

          <GlassButton id="cust-supp-export-csv" onClick={handleExportCsv} className="flex items-center gap-1.5 text-xs font-bold shrink-0">
            <Download className="w-4 h-4" />
            <span>{t("exportCsv")}</span>
          </GlassButton>
        </div>

      </div>

      {/* Primary table grids */}
      {activeTab === "customers" ? (
        <GlassCard id="customers-list-card">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                  <th className="py-3 px-4 text-right ltr:text-left">{t("custName")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">{t("custPhone")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">{t("custEmail")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">{t("custAddress")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">نقاط الولاء</th>
                  <th className="py-3 px-4 text-center">{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr id={`customer-row-${c.id}`} key={c.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{c.name}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{c.phone}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{c.email || t("notAvailable")}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{c.address || t("notAvailable")}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {c.id !== "c-1" ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-700 px-2.5 py-0.5 rounded-full text-[10px] font-black">
                            <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>{c.loyaltyPoints || 0} نقطة</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold block">
                            (تمنح خصم: {( (c.loyaltyPoints || 0) / 10 ).toFixed(2)} {settings.currency})
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 font-bold">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex justify-center gap-1.5">
                        <button 
                          id={`customer-edit-btn-${c.id}`}
                          onClick={() => openCEdit(c)} 
                          className="p-1 px-2.5 bg-blue-500/10 text-blue-600 hover:bg-blue-500/25 rounded transition-all"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          id={`customer-delete-btn-${c.id}`}
                          onClick={() => handleCDelete(c.id)} 
                          className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/25 rounded transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      ) : (
        <GlassCard id="suppliers-list-card">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                  <th className="py-3 px-4 text-right ltr:text-left">{t("suppCompany")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">{t("suppName")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">{t("custPhone")}</th>
                  <th className="py-3 px-4 text-right ltr:text-left">{t("custEmail")}</th>
                  <th className="py-3 px-4 text-center">{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSuppliers.map((s) => (
                  <tr id={`supplier-row-${s.id}`} key={s.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Building className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>{s.company}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-700">{s.name}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{s.phone}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{s.email || t("notAvailable")}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex justify-center gap-1.5">
                        <button 
                          id={`supplier-details-btn-${s.id}`}
                          onClick={() => setSelectedSupplierToShow(s)} 
                          className="p-1 px-2.5 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/25 rounded transition-all flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
                          title="عرض المنتجات والمشتريات والطلبيات"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>التفاصيل والشراء</span>
                        </button>
                        <button 
                          id={`supplier-edit-btn-${s.id}`}
                          onClick={() => openSEdit(s)} 
                          className="p-1 px-2 text-blue-600 hover:bg-blue-500/15 rounded transition-all"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          id={`supplier-delete-btn-${s.id}`}
                          onClick={() => handleSDelete(s.id)} 
                          className="p-1 px-2 text-rose-600 hover:bg-rose-500/15 rounded transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSuppliers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* 📃 CUSTOMERS MODAL FORM */}
      {cIsOpen && (
        <div id="customer-form-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="customer-form-panel animate-scale-up" className="max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <h3 className="text-base font-bold text-slate-800">{editingCustomer ? t("custEditTitle") : t("custAddTitle")}</h3>
            <form onSubmit={handleCSubmit} className="flex flex-col gap-4">
              <GlassInput 
                id="modal-customer-name-field"
                label={t("custName")}
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                required
              />
              <GlassInput 
                id="modal-customer-phone-field"
                label={t("custPhone") + (language === 'ar' ? ' (اختياري)' : ' (Optional)')}
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
              />
              <GlassInput 
                id="modal-customer-email-field"
                type="email"
                label={t("custEmail")}
                value={cEmail}
                onChange={(e) => setCEmail(e.target.value)}
              />
              <GlassInput 
                id="modal-customer-address-field"
                label={t("custAddress")}
                value={cAddress}
                onChange={(e) => setCAddress(e.target.value)}
              />
              {editingCustomer?.id !== "c-1" && (
                <>
                  <GlassInput 
                    id="modal-customer-loyalty-field"
                    type="number"
                    label={language === "ar" ? "رصيد نقاط الولاء للزبون" : "Loyalty Points Balance"}
                    value={cLoyaltyPoints.toString()}
                    onChange={(e) => setCLoyaltyPoints(parseInt(e.target.value) || 0)}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <GlassInput 
                      id="modal-customer-debt-limit"
                      type="number"
                      step="any"
                      label={language === "ar" ? "حد الدين الأقصى" : "Max Credit Limit"}
                      value={cDebtLimit}
                      onChange={(e) => setCDebtLimit(e.target.value)}
                      placeholder="0.00"
                    />
                    <GlassInput 
                      id="modal-customer-debt-duedate"
                      type="date"
                      label={language === "ar" ? "تاريخ استحقاق المديونية" : "Credit Due Date"}
                      value={cDebtDueDate}
                      onChange={(e) => setCDebtDueDate(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="flex justify-end gap-3.5 mt-2">
                <GlassButton id="modal-customer-cancel" onClick={() => setCIsOpen(false)}>{t("cancel")}</GlassButton>
                <GlassButton id="modal-customer-save" type="submit" variant="primary">{t("save")}</GlassButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* 🚛 SUPPLIERS MODAL FORM */}
      {sIsOpen && (
        <div id="supplier-form-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="supplier-form-panel animate-scale-up" className="max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <h3 className="text-base font-bold text-slate-800">{editingSupplier ? t("suppEditTitle") : t("suppAddTitle")}</h3>
            <form onSubmit={handleSSubmit} className="flex flex-col gap-4">
              <GlassInput 
                id="modal-supplier-company-field"
                label={t("suppCompany")}
                value={sCompany}
                onChange={(e) => setSCompany(e.target.value)}
                required
              />
              <GlassInput 
                id="modal-supplier-name-field"
                label={t("suppName")}
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                required
              />
              <GlassInput 
                id="modal-supplier-phone-field"
                label={t("custPhone")}
                value={sPhone}
                onChange={(e) => setSPhone(e.target.value)}
                required
              />
              <GlassInput 
                id="modal-supplier-email-field"
                type="email"
                label={t("custEmail")}
                value={sEmail}
                onChange={(e) => setSEmail(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-4">
                <GlassInput 
                  id="modal-supplier-debt-limit"
                  type="number"
                  step="any"
                  label={language === "ar" ? "حد الديون المسموحة" : "Max Credit Limit"}
                  value={sDebtLimit}
                  onChange={(e) => setSDebtLimit(e.target.value)}
                  placeholder="0.00"
                />
                <GlassInput 
                  id="modal-supplier-debt-duedate"
                  type="date"
                  label={language === "ar" ? "تاريخ استحقاق التسديد" : "Payment Due Date"}
                  value={sDebtDueDate}
                  onChange={(e) => setSDebtDueDate(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-3.5 mt-2">
                <GlassButton id="modal-supplier-cancel" onClick={() => setSIsOpen(false)}>{t("cancel")}</GlassButton>
                <GlassButton id="modal-supplier-save" type="submit" variant="primary">{t("save")}</GlassButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* ⚠️ CUSTOM WARNING DIALOG (Alternative to standard window.alert) */}
      {warningMessage && (
        <div id="custom-warning-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="warning-dialog-panel animate-scale-up" className="max-w-sm w-full bg-white border border-rose-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">تنبيه بالنظام</h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">{warningMessage}</p>
            <div className="flex justify-end mt-2">
              <GlassButton 
                id="close-warning-btn"
                onClick={() => setWarningMessage(null)}
                variant="primary"
                className="px-6 py-2 text-xs font-bold font-sans"
              >
                موافق
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

      {/* 🗑️ CUSTOM DELETE CONFIRMATION DIALOG (Alternative to standard window.confirm) */}
      {deleteTarget && (
        <div id="custom-delete-confirm-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="delete-confirm-panel animate-scale-up" className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">تأكيد عملية الحذف</h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">
              هل أنت متأكد من رغبتك في حذف {deleteTarget.type === "customer" ? "العميل" : "المورد"} <span className="font-bold text-slate-900">"{deleteTarget.name}"</span>؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex justify-end gap-3 mt-2">
              <GlassButton 
                id="cancel-delete-modal"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-bold font-sans"
              >
                {t("cancel")}
              </GlassButton>
              <GlassButton 
                id="confirm-delete-modal-execute"
                onClick={() => {
                  if (deleteTarget.type === "customer") {
                    deleteCustomer(deleteTarget.id);
                  } else {
                    deleteSupplier(deleteTarget.id);
                  }
                  setDeleteTarget(null);
                }}
                variant="primary"
                className="px-5 py-2 text-xs font-bold font-sans bg-rose-600 hover:bg-rose-700 text-white border-none"
              >
                تأكيد الحذف
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

    </div>
  );
};
