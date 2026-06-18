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
import { PaymentMethod, Product, Sale } from "../types";
import { 
  Search, Plus, Minus, Trash2, CreditCard, Banknote, 
  UserPlus, Percent, Check, Printer, X, ShoppingCart, ScanLine, Clock, PauseCircle, Eye, Sparkles, Keyboard
} from "lucide-react";

const normalizeDigits = (str: string): string => {
  return str.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());
};

export const POS: React.FC = () => {
  const { 
    products, customers, cart, cartTotals, cartDiscount, setCartDiscount,
    addToCart, removeFromCart, updateCartQty, updateCartPrice, updateCartDiscount, clearCart, checkout, settings,
    addCustomer,
    suspendedInvoices, suspendInvoice, restoreSuspendedInvoice, deleteSuspendedInvoice,
    addCheck, checks
  } = usePos();
  const { t, language, isRtl } = useLanguage();

  // Helper for multi-currency display
  const renderForeignPrice = (localAmount: number): string | null => {
    if (!settings.enableMultiCurrency) {
      return null;
    }
    
    const list = settings.foreignCurrenciesList && settings.foreignCurrenciesList.length > 0
      ? settings.foreignCurrenciesList
      : [
          {
            code: settings.foreignCurrency || "USD",
            symbol: "$",
            nameAr: "دولار أمريكي",
            rate: settings.exchangeRate || 3.65,
            enabled: true
          }
        ];

    const activeList = list.filter(curr => curr.enabled && curr.rate > 0);
    if (activeList.length === 0) return null;

    return activeList.map(curr => {
      const foreignAmount = localAmount / curr.rate;
      return `${foreignAmount.toFixed(2)} ${curr.code}`;
    }).join(" / ");
  };

  // State managers
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedCustomerId, setSelectedCustomerId] = useState("c-1"); // Walk-in is default
  
  // Custom large quantity state
  const [isQuickQtyOpen, setIsQuickQtyOpen] = useState(false);
  const [quickQtyValue, setQuickQtyValue] = useState("");

  // Checkout modal
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [cashPaid, setCashPaid] = useState<string>("0");
  const [cardPaid, setCardPaid] = useState<string>("0");
  const [changeDue, setChangeDue] = useState<number>(0);
  const [customInvoiceTotal, setCustomInvoiceTotal] = useState<string>("");
  const [invoiceDiscountVal, setInvoiceDiscountVal] = useState<string>("0");
  const [pointsToRedeemState, setPointsToRedeemState] = useState<number>(0);
  
  // Check details state
  const [checkBankName, setCheckBankName] = useState("");
  const [checkNumber, setCheckNumber] = useState("");
  const [checkDueDate, setCheckDueDate] = useState("");
  const [selectedCheckId, setSelectedCheckId] = useState<string>("");

  // Quick Customer Creation modal inside POS
  const [isNewCustOpen, setIsNewCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");

  // Barcode entry simulation input
  const [simulatedBarcode, setSimulatedBarcode] = useState("");
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Refocus Search helper
  const focusPOSSearch = () => {
    setTimeout(() => {
      const searchBox = document.getElementById("pos-search-box") as HTMLInputElement;
      if (searchBox) {
        searchBox.focus();
        searchBox.select();
      }
    }, 80);
  };

  useEffect(() => {
    focusPOSSearch();
  }, []);

  // Invoice success feedback state
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  // Invoice Notes & Suspend invoice states
  const [invoiceNotes, setInvoiceNotes] = useState("");
  const [isSuspendedModalOpen, setIsSuspendedModalOpen] = useState(false);
  const [isSuspendConfirmOpen, setIsSuspendConfirmOpen] = useState(false);
  const [suspendDialogNotes, setSuspendDialogNotes] = useState("");

  // Local state for discount to allow typing decimal point smoothly without formatting disruption
  const [localDiscount, setLocalDiscount] = useState<string>("0");
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);
  
  useEffect(() => {
    setLocalDiscount(cartDiscount.toString());
  }, [cartDiscount]);

  // Categories extraction
  const categories = ["all", ...Array.from(new Set(products.map(p => p.category)))];

  // Filtered products list
  const filteredProducts = products.filter((prod) => {
    const normSearch = normalizeDigits(searchTerm.toLowerCase().trim());
    const matchesSearch = 
      prod.nameAr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      prod.nameEn.toLowerCase().includes(searchTerm.toLowerCase()) ||
      prod.barcode.toLowerCase().includes(normSearch) ||
      normalizeDigits(prod.barcode.toLowerCase()).includes(normSearch) ||
      (prod.externalBarcode && (
        prod.externalBarcode.toLowerCase().includes(normSearch) ||
        normalizeDigits(prod.externalBarcode.toLowerCase()).includes(normSearch)
      ));
    
    const matchesCategory = selectedCategory === "all" || prod.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Calculate change due instantly in checkout
  useEffect(() => {
    const rawVal = parseFloat(customInvoiceTotal);
    const grandTotal = !isNaN(rawVal) && rawVal >= 0 ? rawVal : cartTotals.total;
    const cashNum = parseFloat(cashPaid) || 0;
    const cardNum = parseFloat(cardPaid) || 0;
    if (payMethod === PaymentMethod.CASH) {
      setChangeDue(Math.max(0, cashNum - grandTotal));
    } else if (payMethod === PaymentMethod.MULTI) {
      const splitAmountPaid = cashNum + cardNum;
      setChangeDue(Math.max(0, splitAmountPaid - grandTotal));
    } else {
      setChangeDue(0);
    }
  }, [cashPaid, cardPaid, payMethod, cartTotals.total, customInvoiceTotal]);

  // Reset checkout amounts when opening dialog
  const openCheckout = () => {
    if (cart.length === 0) return;
    setInvoiceDiscountVal("0");
    setCashPaid(Math.round(cartTotals.total).toString());
    setCardPaid("0");
    setPayMethod(PaymentMethod.CASH);
    setCustomInvoiceTotal(cartTotals.total.toFixed(2));
    setIsCheckoutOpen(true);
  };

  // Perform barcode simulation scan
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawBarcode = simulatedBarcode.trim();
    if (!rawBarcode) return;
    const barcodeStr = normalizeDigits(rawBarcode);

    // Search product exact match barcode
    const fProd = products.find(p => 
      p.barcode.trim() === barcodeStr || 
      normalizeDigits(p.barcode.trim()) === barcodeStr ||
      (p.externalBarcode && (
        p.externalBarcode.trim() === barcodeStr ||
        normalizeDigits(p.externalBarcode.trim()) === barcodeStr
      ))
    );
    
    if (fProd) {
      addToCart(fProd);
      setSimulatedBarcode("");
      // Produce standard POS beep frequency if supported
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
        osc.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      } catch (err) {}
      
      // Select & empty for continuous scan
      setTimeout(() => {
        barcodeInputRef.current?.focus();
      }, 50);
    } else {
      setWarningMessage(language === "ar" 
        ? `⚠️ لم يتم العثور على المنتج بالباركود: ${barcodeStr}` 
        : `⚠️ Product not found with barcode: ${barcodeStr}`
      );
      setSimulatedBarcode("");
      setTimeout(() => {
        barcodeInputRef.current?.focus();
      }, 50);
    }
  };

  // Quick Customer insert
  const handleQuickCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;

    const tempId = "c-" + Date.now();
    addCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim() || "0500000000",
      email: "",
      address: ""
    });
    
    // Auto-select newly created customer
    setSelectedCustomerId(tempId);
    setNewCustName("");
    setNewCustPhone("");
    setIsNewCustOpen(false);
  };

  // Confirm Sale & Invoice Completion
  const handleCheckoutConfirm = () => {
    try {
      const rawVal = parseFloat(customInvoiceTotal);
      const customTotal = !isNaN(rawVal) && rawVal >= 0 ? rawVal : undefined;
      const genDiscount = parseFloat(invoiceDiscountVal) || 0;
      const saleObj = checkout(payMethod, parseFloat(cashPaid) || 0, parseFloat(cardPaid) || 0, selectedCustomerId, customTotal, genDiscount, invoiceNotes, pointsToRedeemState);
      
      if (payMethod === PaymentMethod.CHECK) {
        addCheck({
          type: "INCOMING",
          partnerId: selectedCustomerId,
          amount: saleObj.total,
          bankName: checkBankName || "غير محدد",
          checkNumber: checkNumber || "غير محدد",
          dueDate: checkDueDate || new Date().toISOString(),
          status: "PENDING",
          notes: `شيك مربوط بالفاتورة ${saleObj.invoiceNumber}`
        });
        setCheckBankName("");
        setCheckNumber("");
        setCheckDueDate("");
      }

      setCompletedSale(saleObj);
      setIsCheckoutOpen(false);
      setIsInvoiceOpen(true);
      setInvoiceNotes(""); // Reset notes after successful sale
      setPointsToRedeemState(0); // Reset points after successful checkout
      setSelectedCustomerId("c-1"); // Reset customer to walk-in default after successful checkout
    } catch (err: any) {
      alert(err.message || "Checkout execution error");
    }
  };

  // Confirm Sale without Printing
  const handleCheckoutConfirmNoPrint = () => {
    try {
      const rawVal = parseFloat(customInvoiceTotal);
      const customTotal = !isNaN(rawVal) && rawVal >= 0 ? rawVal : undefined;
      const genDiscount = parseFloat(invoiceDiscountVal) || 0;
      const saleObj = checkout(payMethod, parseFloat(cashPaid) || 0, parseFloat(cardPaid) || 0, selectedCustomerId, customTotal, genDiscount, invoiceNotes, pointsToRedeemState);
      
      if (payMethod === PaymentMethod.CHECK) {
        addCheck({
          type: "INCOMING",
          partnerId: selectedCustomerId,
          amount: saleObj.total,
          bankName: checkBankName || "غير محدد",
          checkNumber: checkNumber || "غير محدد",
          dueDate: checkDueDate || new Date().toISOString(),
          status: "PENDING",
          notes: `شيك مربوط بالفاتورة ${saleObj.invoiceNumber}`
        });
        setCheckBankName("");
        setCheckNumber("");
        setCheckDueDate("");
      }

      setIsCheckoutOpen(false);
      setInvoiceNotes(""); // Reset notes after successful sale
      setPointsToRedeemState(0); // Reset points after successful checkout
      setSelectedCustomerId("c-1"); // Reset customer to walk-in default after successful checkout
    } catch (err: any) {
      alert(err.message || "Checkout execution error");
    }
  };

  // Shortcut listener for backslash `\` to set high custom quantity, `=` to checkout, F1/F2/F4/F8/F10 logic
  useEffect(() => {
    const handleKeyDownGlobal = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput = activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA");
      const isScannerInput = activeEl?.id === "barcode-scanner-simulator-input" || activeEl?.id === "pos-search-box";
      
      // Close all modals with ESC
      if (e.key === "Escape") {
        setIsCheckoutOpen(false);
        setIsNewCustOpen(false);
        setIsSuspendedModalOpen(false);
        setIsQuickQtyOpen(false);
        setIsShortcutsHelpOpen(false);
        setIsInvoiceOpen(false);
        return;
      }

      // F1 or Alt+H to show guidance modal
      if (e.key === "F1" || (e.altKey && (e.key === "h" || e.key === "H"))) {
        e.preventDefault();
        setIsShortcutsHelpOpen(prev => !prev);
        return;
      }

      // F2 or Alt+Q to focus Search Box
      if (e.key === "F2" || (e.altKey && (e.key === "q" || e.key === "Q"))) {
        e.preventDefault();
        const searchInput = document.getElementById("pos-search-box") as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
        return;
      }

      // F4 or Alt+B to focus simulated Barcode entry
      if (e.key === "F4" || (e.altKey && (e.key === "b" || e.key === "B"))) {
        e.preventDefault();
        const barcodeInput = document.getElementById("barcode-scanner-simulator-input") as HTMLInputElement;
        if (barcodeInput) {
          barcodeInput.focus();
          barcodeInput.select();
        }
        return;
      }

      // F8 or Alt+R to clear search term & refocus search box
      if (e.key === "F8" || (e.altKey && (e.key === "r" || e.key === "R"))) {
        e.preventDefault();
        setSearchTerm("");
        const searchInput = document.getElementById("pos-search-box") as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
        }
        return;
      }

      // F10 or Alt+C to focus customer dropdown select-all
      if (e.key === "F10" || (e.altKey && (e.key === "c" || e.key === "C"))) {
        e.preventDefault();
        const customerSelect = document.getElementById("cart-customer-selector") as HTMLSelectElement;
        if (customerSelect) {
          customerSelect.focus();
        }
        return;
      }

      if (e.key === "\\") {
        if (!isInput || isScannerInput) {
          e.preventDefault();
          setQuickQtyValue("");
          setIsQuickQtyOpen(true);
        }
      } else if (e.key === "=") {
        if (isCheckoutOpen) {
          const isTextField = activeEl && (
            activeEl.tagName === "TEXTAREA" || 
            activeEl.id?.includes("notes") || 
            activeEl.id?.includes("name") || 
            activeEl.id?.includes("phone") || 
            activeEl.id?.includes("address") || 
            activeEl.id?.includes("email")
          );
          if (!isTextField) {
            e.preventDefault();
            handleCheckoutConfirmNoPrint();
          }
        } else {
          if (!isInput || isScannerInput) {
            if (cart.length > 0) {
              e.preventDefault();
              openCheckout();
            }
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDownGlobal);
    return () => {
      window.removeEventListener("keydown", handleKeyDownGlobal);
    };
  }, [isCheckoutOpen, cart, cartTotals.total, customInvoiceTotal, cashPaid, cardPaid, payMethod, selectedCustomerId, isShortcutsHelpOpen]);

  // Hardware barcode/SKU scanner integration hook
  const scanBuffer = useRef<string>("");
  const lastKeyTime = useRef<number>(0);

  useEffect(() => {
    const handleKeyPressGlobal = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      
      // Skip scan capture if typing inside notes or input fields
      const isSensitiveInput = activeEl && (
        activeEl.id?.includes("notes") || 
        activeEl.id?.includes("name") || 
        activeEl.id?.includes("phone") || 
        activeEl.id?.includes("address") || 
        activeEl.id?.includes("email") ||
        activeEl.id?.includes("points") ||
        ("placeholder" in activeEl && (activeEl as HTMLInputElement).placeholder?.includes("Barcode")) ||
        activeEl.id === "barcode-scanner-simulator-input"
      );
      if (isSensitiveInput) return;

      const currentTime = Date.now();
      // Most hardware USB scanners send keystrokes with < 40ms interval
      const isScannerTyping = currentTime - lastKeyTime.current < 45;
      lastKeyTime.current = currentTime;

      if (e.key.length === 1) {
        if (isScannerTyping || scanBuffer.current.length > 0) {
          scanBuffer.current += e.key;
        } else {
          // If we are on general page and start hitting some digits/alpha, accumulate
          const isInput = activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA");
          if (!isInput && /^[a-zA-Z0-9]$/.test(e.key)) {
            scanBuffer.current = e.key;
          }
        }
      }

      if (e.key === "Enter") {
        const scannerValue = scanBuffer.current.trim();
        scanBuffer.current = ""; // Reset buffer
        
        if (scannerValue.length >= 3) {
          e.preventDefault();
          const cleanBarcode = normalizeDigits(scannerValue);
          
          const fProd = products.find(p => 
            p.barcode.trim() === cleanBarcode || 
            normalizeDigits(p.barcode.trim()) === cleanBarcode ||
            p.id === cleanBarcode ||
            (p.externalBarcode && (
              p.externalBarcode.trim() === cleanBarcode ||
              normalizeDigits(p.externalBarcode.trim()) === cleanBarcode
            ))
          );
          
          if (fProd) {
            addToCart(fProd);
            
            // Success sound beep
            try {
              const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = audioCtx.createOscillator();
              osc.type = "sine";
              osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
              osc.connect(audioCtx.destination);
              osc.start();
              osc.stop(audioCtx.currentTime + 0.08);
            } catch (err) {}
          }
        }
      }
    };

    window.addEventListener("keypress", handleKeyPressGlobal);
    return () => {
      window.removeEventListener("keypress", handleKeyPressGlobal);
    };
  }, [products]);

  // Immediate Receipt Printing
  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 h-full items-start">
      
      {/* 🧾 RIGHT / LEFT PANEL: Shopping Cart & Totals (7 Columns) */}
      <div className="xl:col-span-5 flex flex-col gap-5 h-full order-last xl:order-first">
        <GlassCard id="pos-shopping-cart-container" className="flex flex-col h-full min-h-[580px] justify-between shadow-[8px_8px_20px_rgba(163,177,198,0.2)]">
          <div className="flex flex-col gap-4">
            
            {/* Cart Header with Held Invoices */}
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-200/40 pb-4 gap-3.5">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-800">{t("appName")}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* Suspended invoices list button */}
                <button
                  id="suspended-invoices-list-trigger"
                  type="button"
                  onClick={() => setIsSuspendedModalOpen(true)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                    suspendedInvoices.length > 0
                      ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100/80 animate-pulse"
                      : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>المعلقة ({suspendedInvoices.length})</span>
                </button>

                {/* Suspend current invoice button */}
                {cart.length > 0 && (
                  <button
                    id="suspend-invoice-trigger"
                    type="button"
                    onClick={() => {
                      setSuspendDialogNotes("");
                      setIsSuspendConfirmOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                    title="تعليق الفاتورة الحالية وحفظ السلة"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>تعليق السلة</span>
                  </button>
                )}

                {cart.length > 0 && (
                  <GlassButton 
                    id="checkout-clear-all"
                    onClick={clearCart} 
                    variant="danger" 
                    className="!px-2.5 !py-1.5 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t("posClearCart")}</span>
                  </GlassButton>
                )}
              </div>
            </div>

            {/* Customer Dropdown with Quick Create */}
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-2.5 items-center">
                <div className="flex-1">
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">{t("posSelectCustomer")}</label>
                  <select 
                    id="cart-customer-selector"
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      // also reset pointsToRedeem state when customer changes!
                      setPointsToRedeemState(0);
                    }}
                    className="w-full text-xs font-bold select-all bg-white/50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-700 outline-none focus:border-blue-400 focus:bg-white transition-all shadow-[inset_1px_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="self-end">
                  <GlassButton 
                    id="quick-add-cust-trigger"
                    onClick={() => setIsNewCustOpen(true)} 
                    variant="primary" 
                    className="!p-3 rounded-xl hover:scale-105"
                  >
                    <UserPlus className="w-4 h-4" />
                  </GlassButton>
                </div>
              </div>
              {selectedCustomerId !== "c-1" && (
                (() => {
                  const activeC = customers.find(c => c.id === selectedCustomerId);
                  if (activeC && activeC.loyaltyPoints) {
                    return (
                      <div className="flex items-center justify-between text-[10px] font-extrabold text-amber-800 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl animate-fade-in">
                        <span className="flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>رصيد نقاط الولاء: {activeC.loyaltyPoints} نقطة</span>
                        </span>
                        <span>(تعادل خصم بقيمة {(activeC.loyaltyPoints / 10).toFixed(1)} {settings.currency})</span>
                      </div>
                    );
                  }
                  return null;
                })()
              )}
            </div>

            {/* Active Cart Line Items Listing */}
            <div className="overflow-y-auto max-h-[320px] divide-y divide-slate-200/30 pr-1 select-none">
              {cart.map((item) => {
                const currentPrice = item.customPrice !== undefined ? item.customPrice : item.product.price;
                const itemTotal = currentPrice * item.quantity;
                const itemDiscountedTotal = itemTotal - (itemTotal * item.customDiscount / 100);

                return (
                  <div id={`cart-row-${item.id}`} key={item.id} className="flex flex-col py-3.5 gap-2 border-b border-slate-100 last:border-b-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <span className="font-bold text-xs text-slate-800 block">
                          {language === "ar" ? item.product.nameAr : item.product.nameEn}
                        </span>
                      </div>
                      
                      {/* Row Total */}
                      <div className="text-right flex items-center gap-1.5 font-sans">
                        <div className="flex flex-col items-end">
                          <div className="flex items-center gap-0.5">
                            <span className="font-extrabold text-xs text-slate-900 font-mono">
                              {itemDiscountedTotal.toFixed(2)}
                            </span>
                            <span className="text-[9px] text-slate-400 font-normal">{settings.currency}</span>
                          </div>
                          {renderForeignPrice(itemDiscountedTotal) && (
                            <span className="text-[8px] font-bold text-amber-600 font-mono" dir="ltr">
                              ≈ {renderForeignPrice(itemDiscountedTotal)}
                            </span>
                          )}
                        </div>
                        <button 
                          id={`cart-remove-row-${item.id}`}
                          onClick={() => removeFromCart(item.id)} 
                          className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Pricing, Discount and Quantity Row Layout */}
                    <div className="grid grid-cols-12 gap-2 items-center text-xs">
                      
                      {/* Quantity Controls */}
                      <div className="col-span-5 flex items-center gap-1 bg-slate-50 border border-slate-200/60 rounded-xl p-0.5 justify-between">
                        <button 
                          id={`cart-minus-qty-${item.id}`}
                          onClick={() => {
                            const isDecimal = item.product.unitType === "kg" || item.product.unitType === "liter";
                            const step = isDecimal ? 0.1 : 1;
                            const newQty = Math.max(0, parseFloat((item.quantity - step).toFixed(2)));
                            updateCartQty(item.id, newQty);
                          }}
                          className="p-1 px-1.5 hover:bg-white rounded-lg text-slate-500 font-bold transition-all transition-colors duration-150"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={item.quantity}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "" || /^\d*\.?\d*$/.test(val)) {
                              const isDecimal = item.product.unitType === "kg" || item.product.unitType === "liter";
                              if (!isDecimal && val.includes(".")) {
                                return;
                              }
                              const parsed = parseFloat(val) || 0;
                              updateCartQty(item.id, parsed);
                            }
                          }}
                          className="text-xs font-bold font-mono text-slate-850 text-center w-8 bg-transparent border-none outline-none focus:ring-0"
                        />
                        <button 
                          id={`cart-plus-qty-${item.id}`}
                          onClick={() => {
                            const isDecimal = item.product.unitType === "kg" || item.product.unitType === "liter";
                            const step = isDecimal ? 0.1 : 1;
                            const newQty = parseFloat((item.quantity + step).toFixed(2));
                            updateCartQty(item.id, newQty);
                          }}
                          className="p-1 px-1.5 hover:bg-white rounded-lg text-slate-500 font-bold transition-all transition-colors duration-150"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Price input edit */}
                      <div className="col-span-4 flex items-center gap-0.5 bg-slate-50 border border-slate-200/60 rounded-xl px-1.5 py-0.5">
                        <span className="text-[8px] text-slate-400 select-none">سعر:</span>
                        <input 
                          type="text"
                          inputMode="decimal"
                          value={item.customPrice !== undefined ? item.customPrice : item.product.price}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "" || /^\d*\.?\d*$/.test(val)) {
                              updateCartPrice(item.id, parseFloat(val) || 0);
                            }
                          }}
                          className="w-full bg-transparent text-center font-mono font-bold text-xs text-slate-800 outline-none p-0.5 focus:ring-0"
                          placeholder={`${item.product.price}`}
                        />
                      </div>

                      {/* Discount input edit */}
                      <div className="col-span-3 flex items-center gap-0.5 bg-slate-50 border border-slate-200/60 rounded-xl px-1 py-0.5">
                        <span className="text-[8px] text-slate-400 select-none">خصم:</span>
                        <input 
                          type="text"
                          inputMode="decimal"
                          value={item.customDiscount}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "" || /^\d*\.?\d*$/.test(val)) {
                              updateCartDiscount(item.id, parseFloat(val) || 0);
                            }
                          }}
                          className="w-full bg-transparent text-center font-mono font-bold text-xs text-slate-800 outline-none p-0.5 focus:ring-0"
                        />
                        <span className="text-[9px] text-slate-400 font-mono select-none">%</span>
                      </div>

                    </div>
                  </div>
                );
              })}
              
              {cart.length === 0 && (
                <div id="cart-empty-prompt" className="py-16 text-center flex flex-col items-center gap-3">
                  <div className="p-4 bg-slate-100 rounded-2xl">
                    <ShoppingCart className="w-8 h-8 text-slate-400" />
                  </div>
                  <span className="text-xs text-slate-400 font-bold">{t("posCartEmpty")}</span>
                </div>
              )}
            </div>

          </div>

          {/* Cart calculations & Grand checkout totals */}
          <div className="border-t border-slate-200/30 pt-4 flex flex-col gap-3">
            
            {/* Quick Discount slider or percentage selector */}
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 bg-white/30 border border-slate-200/30 p-2.5 rounded-xl">
              <span className="flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-blue-500" />
                {t("posDiscount")}
              </span>
              <div className="flex items-center gap-2">
                <input 
                  id="checkout-discount-input"
                  type="text" 
                  inputMode="decimal"
                  value={localDiscount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                      setLocalDiscount(val);
                      const parsed = parseFloat(val);
                      if (!isNaN(parsed)) {
                        setCartDiscount(Math.min(100, Math.max(0, parsed)));
                      } else {
                        setCartDiscount(0);
                      }
                    }
                  }}
                  className="w-12 text-center bg-white border border-slate-200 rounded-lg p-1 font-mono text-xs outline-none"
                />
                <span className="font-mono">%</span>
              </div>
            </div>

            {/* Calculations lines */}
            <div className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 px-1">
              <div className="flex justify-between">
                <span>{t("posSubtotal")}</span>
                <div className="flex flex-col items-end">
                  <span className="font-mono">{(cartTotals.subtotal).toFixed(2)} {settings.currency}</span>
                  {renderForeignPrice(cartTotals.subtotal) && (
                    <span className="text-[10px] font-bold text-slate-400/80 font-mono" dir="ltr">
                      ≈ {renderForeignPrice(cartTotals.subtotal)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex justify-between text-rose-500">
                <span>{t("posDiscount")}</span>
                <span className="font-mono">{(cartTotals.discountAmount).toFixed(2)} -</span>
              </div>
              <div className="flex justify-between">
                <span>{t("posTax")} ({settings.taxRate}%)</span>
                <span className="font-mono">{(cartTotals.taxAmount).toFixed(2)} +</span>
              </div>
              
              <div className="flex justify-between text-base font-bold text-slate-900 border-t border-dashed border-slate-200/60 pt-2.5 mt-1">
                <span>{t("posTotal")}</span>
                <div className="flex flex-col items-end">
                  <span className="font-mono text-blue-600">{(cartTotals.total).toFixed(2)} {settings.currency}</span>
                  {renderForeignPrice(cartTotals.total) && (
                    <span className="text-[11px] font-black text-amber-600 font-mono mt-0.5" dir="ltr">
                      ≈ {renderForeignPrice(cartTotals.total)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Pay Action button */}
            <GlassButton 
              id="pos-pay-trigger-btn"
              onClick={openCheckout}
              disabled={cart.length === 0}
              variant="success" 
              className="w-full text-base font-bold py-3.5 mt-1.5 shadow-[4px_4px_16px_rgba(16,185,129,0.3)] hover:scale-[1.01] active:scale-95 disabled:opacity-40 disabled:pointer-events-none duration-300"
            >
              <Check className="w-5 h-5 inline-block mx-1" />
              {t("posPay")}
            </GlassButton>

          </div>
        </GlassCard>
      </div>

      {/* 📦 LEFT / RIGHT PANEL: Products Catalog & Category Toggles (7 Columns) */}
      <div className="xl:col-span-7 flex flex-col gap-5 h-full">
        
        {/* Search, Categories, Barcode Simulator Header panel */}
        <GlassCard id="pos-catalog-control-panel" className="flex flex-col gap-4">
          
          <div className="flex flex-col md:flex-row gap-3.5">
            {/* Search items Input barcode scanner support */}
            <div className="relative flex-1">
              <GlassInput 
                id="pos-search-box"
                placeholder={t("posSearchPlaceholder")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const cleanTerm = normalizeDigits(searchTerm.trim());
                    if (!cleanTerm) return;
                    
                    // 1. Try to find exact match on barcode or ID
                    let targetProd = products.find(p => 
                      p.barcode.trim() === cleanTerm || 
                      normalizeDigits(p.barcode.trim()) === cleanTerm ||
                      p.id === cleanTerm ||
                      (p.externalBarcode && (
                        p.externalBarcode.trim() === cleanTerm ||
                        normalizeDigits(p.externalBarcode.trim()) === cleanTerm
                      ))
                    );
                    
                    // 2. If not found exactly, but there is exactly one product filtered, add it!
                    if (!targetProd && filteredProducts.length === 1) {
                      targetProd = filteredProducts[0];
                    }
                    
                    if (targetProd) {
                      addToCart(targetProd);
                      setSearchTerm("");
                      // Produce standard beep
                      try {
                        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
                        const osc = audioCtx.createOscillator();
                        osc.type = "sine";
                        osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
                        osc.connect(audioCtx.destination);
                        osc.start();
                        osc.stop(audioCtx.currentTime + 0.08);
                      } catch (err) {}
                    }
                  }
                }}
              />
              <Search className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
            </div>

            {/* Quick Shortcuts Help Button */}
            <button
              id="pos-shortcuts-help-btn"
              type="button"
              onClick={() => setIsShortcutsHelpOpen(true)}
              className="px-3.5 py-2.5 rounded-xl border border-blue-200/40 bg-blue-500/10 hover:bg-blue-500/15 text-blue-750 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 h-11"
              title="اختصارات لوحة المفاتيح والماسح (F1)"
            >
              <Keyboard className="w-4 h-4 text-blue-500" />
              <span>الاختصارات (F1)</span>
            </button>

            {/* Barcode Scanner simulator widget */}
            <form onSubmit={handleBarcodeSubmit} className="md:w-56 flex gap-2">
              <div className="relative flex-1">
                <GlassInput 
                  ref={barcodeInputRef}
                  id="barcode-scanner-simulator-input"
                  placeholder="Barcode barcode e.g. 628110123456"
                  value={simulatedBarcode}
                  onChange={(e) => setSimulatedBarcode(e.target.value)}
                  className="!pl-8 font-mono text-xs placeholder:text-[10px]"
                />
                <ScanLine className="absolute left-2.5 bottom-3.5 w-3.5 h-3.5 text-blue-500 shrink-0" />
              </div>
              <GlassButton id="simulate-barcode-btn" type="submit" variant="primary" className="!px-3 !py-2 shrink-0 text-xs">
                {t("add")}
              </GlassButton>
            </form>
          </div>

          {/* Interactive Categories capsule pills scrollable row selection */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin select-none">
            {categories.map((cat) => (
              <button
                id={`cat-capsule-${cat}`}
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`
                  px-4 py-1.5 
                  rounded-full 
                  text-xs font-bold 
                  border 
                  transition-all 
                  duration-200 
                  cursor-pointer
                  whitespace-nowrap
                  shadow-[2px_2px_5px_rgba(0,0,0,0.02)]
                  ${selectedCategory === cat 
                    ? "bg-blue-500/80 hover:bg-blue-500/90 text-white border-blue-400/20 shadow-[2px_2px_8px_rgba(59,130,246,0.25)]" 
                    : "bg-white/60 text-slate-600 border-slate-200 hover:bg-white/80 hover:text-slate-800"
                  }
                `}
              >
                {cat === "all" ? t("all") : cat}
              </button>
            ))}
          </div>

        </GlassCard>

        {/* Dynamic Responsive Category Products Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 overflow-y-auto max-h-[650px] pb-12 pr-1 select-none">
          {filteredProducts.map((prod) => {
            let isLowStock = prod.stock <= prod.minStockAlert;
            if (prod.isService) {
              isLowStock = false;
            } else if (prod.isPortion && prod.parentBulkId) {
              const parent = products.find(parentP => parentP.id === prod.parentBulkId);
              if (parent) {
                isLowStock = prod.stock <= prod.minStockAlert && parent.stock <= parent.minStockAlert;
              }
            }

            // Classic Card view style with Image / Emoji Sidebar Thumbnail
            if (!settings.posViewStyle || settings.posViewStyle === "classic") {
              const hasValidImage = prod.image && 
                prod.image.trim() !== "" && 
                prod.image !== "POS ITEM IMG" && 
                prod.image !== "null" && 
                prod.image !== "undefined";

              return (
                <div 
                  id={`product-card-${prod.id}`}
                  key={prod.id}
                  onClick={() => {
                    addToCart(prod);
                    focusPOSSearch();
                  }}
                  className={`
                    bg-white/60 
                    backdrop-blur-xl 
                    border border-white/85 
                    rounded-2xl 
                    pt-4 pb-4 px-4 lg:pt-5 lg:pb-[1.2rem] lg:px-5
                    flex flex-col 
                    justify-between 
                    gap-4
                    h-full 
                    cursor-pointer 
                    hover:scale-[1.015] 
                    hover:bg-white/85 
                    hover:shadow-[0_15px_30px_rgba(45,106,79,0.07),0_4px_12px_rgba(0,0,0,0.02)]
                    shadow-[4px_4px_12px_rgba(163,177,198,0.07),-4px_-4px_12px_rgba(255,255,255,0.75)]
                    active:scale-[0.995]
                    transition-all 
                    duration-300
                    relative
                    overflow-hidden
                    group
                    border-b-4 border-b-emerald-500/20
                  `}
                >
                  {/* Main Product Info Block with FULL-width space (No thumbnails or icons as requested) */}
                  <div className="flex gap-3.5 items-start w-full">
                    
                    {/* Text Details (Title, Barcode, etc.) */}
                    <div className="w-full min-w-0 text-right">
                      {(() => {
                        const displayName = language === "ar" ? prod.nameAr : prod.nameEn;
                        const textLength = displayName ? displayName.length : 0;
                        let sizeClass = "text-[15px]";
                        if (textLength > 36) {
                          sizeClass = "text-xs sm:text-xs";
                        } else if (textLength > 24) {
                          sizeClass = "text-sm sm:text-sm";
                        }
                        return (
                          <h4 
                            title={displayName}
                            className={`font-black ${sizeClass} text-slate-800 leading-snug line-clamp-2 group-hover:text-emerald-700 transition-colors duration-200 min-h-[2.4rem] break-words overflow-hidden text-ellipsis`}
                          >
                            {displayName}
                          </h4>
                        );
                      })()}
                      
                      <div className="flex gap-1.5 items-center mt-2 flex-wrap">
                        <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/20" title={language === "ar" ? "رقم الصنف" : "Item Number"}>{prod.barcode}</span>
                        {prod.externalBarcode && (
                          <span className="text-[10px] font-mono font-bold text-slate-400 bg-emerald-50/50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-500/10 shrink-0" title={language === "ar" ? "الباركود" : "Barcode"}>📷 {prod.externalBarcode}</span>
                        )}
                        <span className="bg-slate-50 border border-slate-200/40 text-[9px] text-slate-650 px-2 py-0.5 rounded font-black uppercase shrink-0">
                          {prod.category}
                        </span>
                      </div>
                    </div>

                  </div>

                  {/* Stock Indicator & Price Footer Row */}
                  <div className="flex items-center justify-between border-t border-slate-150/40 pt-3 bg-transparent select-none">
                    {/* Stock Level Pill Indicator */}
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border/20 ${
                      prod.isService ? "bg-indigo-50 text-indigo-700 border-indigo-100/20" :
                      prod.stock === 0 ? "bg-rose-50 text-rose-600 border-rose-100/20" :
                      isLowStock ? "bg-amber-55 text-amber-800 border-amber-200/30" :
                      "bg-emerald-55 text-emerald-800 border-emerald-200/30"
                    }`}>
                      {prod.isService 
                        ? (language === "ar" ? "خدمة" : "Service") 
                        : prod.stock === 0 
                          ? t("notAvailable") 
                          : `${prod.stock} ${prod.unitType === "kg" ? (language === "ar" ? "كجم" : "kg") : prod.unitType === "liter" ? (language === "ar" ? "لتر" : "L") : (language === "ar" ? "حبة" : "Pcs")}`}
                    </span>

                    {/* Price & Add Indicator */}
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col text-right">
                        <span className="text-sm font-black text-emerald-700 font-mono leading-tight">
                          {(prod.price).toFixed(2)} <span className="text-[10px] font-extrabold text-slate-500">{settings.currency}</span>
                        </span>
                        {renderForeignPrice(prod.price) && (
                          <span className="text-[10px] font-semibold text-amber-600 font-mono text-left block mt-0.5" dir="ltr">
                            ≈ {renderForeignPrice(prod.price)}
                          </span>
                        )}
                      </div>
                      <div className="p-2 bg-emerald-500/10 group-hover:bg-emerald-600 group-hover:text-white group-hover:scale-105 text-emerald-800 rounded-xl transition-all duration-300 shadow-3xs flex items-center justify-center">
                        <Plus className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
                      </div>
                    </div>
                  </div>

                </div>
              );
            }

            // Otherwise, compact view (grid styled glass cards with typography and no images)
            return (
              <div 
                id={`product-card-${prod.id}`}
                key={prod.id}
                onClick={() => {
                  addToCart(prod);
                  focusPOSSearch();
                }}
                className={`
                  bg-white/60 
                  backdrop-blur-xl 
                  border border-white/85 
                  rounded-2xl 
                  pt-4 pb-4 px-4 lg:pt-5 lg:pb-[1.2rem] lg:px-5
                  flex flex-col 
                  justify-between 
                  gap-4
                  h-full 
                  cursor-pointer 
                  hover:scale-[1.015] 
                  hover:bg-white/85 
                  hover:shadow-[0_15px_30px_rgba(45,106,79,0.07),-4px_-4px_12px_rgba(0,0,0,0.02)]
                  shadow-[4px_4px_12px_rgba(163,177,198,0.07),-2px_-2px_10px_rgba(255,255,255,0.7)]
                  active:scale-[0.995]
                  transition-all 
                  duration-300
                  relative
                  overflow-hidden
                  group
                  border-b-4 border-b-emerald-500/20
                `}
              >
                {/* Upper row: Minimalistic Tags & Barcode */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold text-slate-450 tracking-wide bg-slate-100/40 px-2 py-0.5 rounded-md">
                    {prod.barcode}
                  </span>
                  
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border/20 ${
                    prod.isService ? "bg-indigo-50 text-indigo-700 border-indigo-100/20" :
                    prod.stock === 0 ? "bg-rose-50 text-rose-600 border-rose-100/20" :
                    isLowStock ? "bg-amber-55 text-amber-800 border-amber-200/30" :
                    "bg-emerald-55 text-emerald-800 border-emerald-200/30"
                  }`}>
                    {prod.isService 
                      ? (language === "ar" ? "خدمة" : "Service") 
                      : prod.stock === 0 
                        ? t("notAvailable") 
                        : `${prod.stock} ${prod.unitType === "kg" ? (language === "ar" ? "كجم" : "kg") : prod.unitType === "liter" ? (language === "ar" ? "لتر" : "L") : (language === "ar" ? "حبة" : "Pcs")}`}
                  </span>
                </div>

                {/* Middle part: Beautiful spacious typography for the Product Name */}
                <div className="flex-1 flex flex-col justify-center py-2 text-right">
                  {(() => {
                    const displayName = language === "ar" ? prod.nameAr : prod.nameEn;
                    const textLength = displayName ? displayName.length : 0;
                    let sizeClass = "text-sm sm:text-base";
                    if (textLength > 36) {
                      sizeClass = "text-xs";
                    } else if (textLength > 24) {
                      sizeClass = "text-xs sm:text-sm";
                    }
                    return (
                      <h4 
                        title={displayName}
                        className={`font-extrabold ${sizeClass} text-slate-800 leading-relaxed group-hover:text-emerald-700 transition-colors duration-200 line-clamp-2 min-h-[2.8rem] break-words overflow-hidden text-ellipsis`}
                      >
                        {displayName}
                      </h4>
                    );
                  })()}
                  
                  <div className="flex gap-1.5 items-center mt-2.5 flex-wrap">
                    <span className="bg-slate-50 border border-slate-200/40 text-slate-600 text-[9px] px-2 py-0.5 rounded font-medium shadow-3xs shrink-0">
                      {prod.category}
                    </span>
                    <span className="bg-emerald-50 text-emerald-750 text-[8px] px-1.5 py-0.5 rounded font-black uppercase shrink-0">
                      {prod.isService ? (language === "ar" ? "خدمة" : "Service") : prod.unitType === "kg" ? (language === "ar" ? "كيلو" : "kg") : prod.unitType === "liter" ? (language === "ar" ? "لتر" : "L") : (language === "ar" ? "عدد" : "pcs")}
                    </span>
                    {prod.isPortion && (
                      <span className="bg-indigo-50 text-indigo-700 text-[8px] px-1.5 py-0.5 rounded font-black shrink-0 border border-indigo-100 uppercase">
                        {language === "ar" ? "مجزأ" : "Portion"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Pricing & Checkout interaction zone */}
                <div className="border-t border-slate-150/40 pt-3 flex items-center justify-between select-none">
                  <div className="flex flex-col">
                    <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wider">
                      {language === "ar" ? "السعر" : "Price"}
                    </span>
                    <span className="text-sm sm:text-base font-black text-emerald-700 font-mono mt-0.5">
                      {(prod.price).toFixed(2)} <span className="text-[10px] font-extrabold text-slate-500">{settings.currency}</span>
                    </span>
                    {renderForeignPrice(prod.price) && (
                      <span className="text-[10px] font-semibold text-amber-600 font-mono mt-0.5 block" dir="ltr">
                        ≈ {renderForeignPrice(prod.price)}
                      </span>
                    )}
                  </div>

                  <div className="p-2 bg-emerald-500/10 group-hover:bg-emerald-600 group-hover:text-white group-hover:scale-105 text-emerald-800 rounded-xl transition-all duration-300 shadow-3xs flex items-center justify-center">
                    <Plus className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
                  </div>
                </div>

              </div>
            );
          })}

          {filteredProducts.length === 0 && (
            <div className="col-span-full py-16 text-center text-slate-400 font-bold bg-white/20 border border-dashed border-slate-200 rounded-2xl">
              {t("noData")}
            </div>
          )}
        </div>

      </div>

      {/* 💰 CHECKOUT DIALOG MODAL LAYOUT */}
      {isCheckoutOpen && (
        <div id="pos-checkout-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm shadow-xl select-none">
          <div id="checkout-modal-panel animate-fade-in" className="bg-white/95 border border-white max-w-xl w-full rounded-2xl p-6 shadow-2xl flex flex-col gap-6">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-4">
              <h3 className="text-base font-bold text-slate-800">{t("posCheckoutTitle")}</h3>
              <button id="close-checkout-modal" onClick={() => setIsCheckoutOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Total due badge (editable) & Direct Invoice discount */}
            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex flex-col gap-0.5 text-right">
                <span className="text-xs font-semibold text-slate-500">إجمالي السداد التلقائي:</span>
                <span className="text-lg font-black text-slate-850 font-mono">{cartTotals.total.toFixed(2)} {settings.currency}</span>
                {renderForeignPrice(cartTotals.total) && (
                  <span className="text-xs font-bold text-amber-600 font-mono mt-0.5 block" dir="ltr">
                    ≈ {renderForeignPrice(cartTotals.total)}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1 text-right">
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 justify-end">
                  <Percent className="w-3.5 h-3.5 text-rose-500" />
                  <span>{language === "ar" ? "الخصم العام (مبلغ):" : "General Discount (Amt):"}</span>
                </span>
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1 px-3">
                  <input
                    id="checkout-invoice-discount-override"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={invoiceDiscountVal}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d*$/.test(val)) {
                        setInvoiceDiscountVal(val);
                        const discNum = parseFloat(val) || 0;
                        const finalVal = Math.max(0, cartTotals.total - discNum);
                        setCustomInvoiceTotal(finalVal.toFixed(2));
                      }
                    }}
                    className="w-full text-center text-xs font-mono font-bold bg-transparent outline-none focus:ring-0 border-none p-0 text-rose-600"
                  />
                  <span className="text-[10px] text-slate-400 font-bold">{settings.currency}</span>
                </div>
              </div>
            </div>

            {/* Loyalty points rewards zone */}
            {selectedCustomerId !== "c-1" && (() => {
              const activeC = customers.find(c => c.id === selectedCustomerId);
              if (activeC && (activeC.loyaltyPoints || 0) > 0) {
                const maxPoints = activeC.loyaltyPoints || 0;
                const maxEquivalentDiscount = maxPoints / 10;
                return (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-amber-850">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>مكافآت نقاط الولاء المتاحة:</span>
                      </span>
                      <span className="bg-amber-500 text-white px-2 py-0.5 rounded text-[10px]">{maxPoints} نقطة</span>
                    </div>
                    <div className="flex items-center gap-2 justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-500 font-bold">نقاط للاستبدال:</span>
                        <div className="flex items-center bg-white border border-amber-200 rounded-lg px-2 py-1 max-w-[124px]">
                          <input
                            id="checkout-points-redeem-input"
                            type="number"
                            max={maxPoints}
                            min={0}
                            value={pointsToRedeemState || ""}
                            onChange={(e) => {
                              const val = Math.min(maxPoints, Math.max(0, parseInt(e.target.value) || 0));
                              setPointsToRedeemState(val);
                              
                              // automatically apply the corresponding discount to general discount
                              const discountFromPoints = val / 10;
                              setInvoiceDiscountVal(discountFromPoints.toFixed(2));
                              const finalVal = Math.max(0, cartTotals.total - discountFromPoints);
                              setCustomInvoiceTotal(finalVal.toFixed(2));
                            }}
                            className="w-full text-center text-xs font-mono font-bold bg-transparent outline-none focus:ring-0 border-none p-0 text-amber-700"
                            placeholder="0"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setPointsToRedeemState(maxPoints);
                              const discountFromPoints = maxPoints / 10;
                              setInvoiceDiscountVal(discountFromPoints.toFixed(2));
                              const finalVal = Math.max(0, cartTotals.total - discountFromPoints);
                              setCustomInvoiceTotal(finalVal.toFixed(2));
                            }}
                            className="text-[10px] text-amber-600 font-extrabold hover:underline whitespace-nowrap px-1 cursor-pointer"
                          >
                            كلها
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] font-extrabold text-amber-800">
                        خصم تعادلي بقيمة: {(pointsToRedeemState / 10).toFixed(2)} {settings.currency}
                      </div>
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            <div className="bg-blue-500/10 border border-blue-500/20 text-center rounded-xl p-4 flex flex-col items-center gap-1.55">
              <span className="text-xs font-semibold text-slate-500 block">{t("posTotal")} (قابل للتعديل يدوياً)</span>
              <div className="flex items-center gap-2 justify-center">
                <input
                  id="checkout-custom-total-override"
                  type="text"
                  inputMode="decimal"
                  value={customInvoiceTotal}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                      setCustomInvoiceTotal(val);
                    }
                  }}
                  className="text-2xl font-black text-center text-blue-600 bg-transparent border-b-2 border-dashed border-blue-500/45 outline-none w-36 font-mono focus:border-blue-600"
                />
                <span className="text-lg font-black text-blue-600 font-sans">{settings.currency}</span>
              </div>
              {renderForeignPrice(parseFloat(customInvoiceTotal) || 0) && (
                <div className="text-xs font-extrabold text-amber-600 font-mono mt-1" dir="ltr">
                  ≈ {renderForeignPrice(parseFloat(customInvoiceTotal) || 0)}
                </div>
              )}
              {customInvoiceTotal !== cartTotals.total.toFixed(2) && (
                <button
                  type="button"
                  onClick={() => {
                    setInvoiceDiscountVal("0");
                    setCustomInvoiceTotal(cartTotals.total.toFixed(2));
                  }}
                  className="text-[10px] text-blue-600 hover:underline font-bold mt-1"
                >
                  إعادة تعيين إلى الإجمالي التلقائي ({cartTotals.total.toFixed(2)})
                </button>
              )}
            </div>

            {/* Choosable payment tabs */}
            <div>
              <label className="text-xs font-bold block text-slate-600 mb-2">{t("posPaymentMethod")}</label>
              <div className="grid grid-cols-4 gap-2">
                <button
                  id="checkout-pay-cash-tab"
                  onClick={() => setPayMethod(PaymentMethod.CASH)}
                  className={`border flex flex-col items-center justify-center py-2 rounded-xl gap-1 font-bold transition-all cursor-pointer ${
                    payMethod === PaymentMethod.CASH 
                      ? "bg-blue-500 text-white border-blue-600 shadow-[2px_2px_8px_rgba(59,130,246,0.3)]" 
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Banknote className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-bold">{t("posPayCash")}</span>
                </button>
                
                <button
                  id="checkout-pay-card-tab"
                  onClick={() => setPayMethod(PaymentMethod.CARD)}
                  className={`border flex flex-col items-center justify-center py-2 rounded-xl gap-1 font-bold transition-all cursor-pointer ${
                    payMethod === PaymentMethod.CARD 
                      ? "bg-blue-500 text-white border-blue-600 shadow-[2px_2px_8px_rgba(59,130,246,0.3)]" 
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-bold">{t("posPayCard")}</span>
                </button>

                <button
                  id="checkout-pay-split-tab"
                  onClick={() => setPayMethod(PaymentMethod.MULTI)}
                  className={`border flex flex-col items-center justify-center py-2 rounded-xl gap-1 font-bold transition-all cursor-pointer ${
                    payMethod === PaymentMethod.MULTI 
                      ? "bg-blue-500 text-white border-blue-600 shadow-[2px_2px_8px_rgba(59,130,246,0.3)]" 
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-bold">{t("posPaySplit")}</span>
                </button>
                <button
                  id="checkout-pay-check-tab"
                  onClick={() => setPayMethod(PaymentMethod.CHECK)}
                  className={`border flex flex-col items-center justify-center py-2 rounded-xl gap-1 font-bold transition-all cursor-pointer ${
                    payMethod === PaymentMethod.CHECK 
                      ? "bg-blue-500 text-white border-blue-600 shadow-[2px_2px_8px_rgba(59,130,246,0.3)]" 
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-bold">شيك</span>
                </button>
              </div>
            </div>

             {/* Calculated active inputs blocks based on pay method */}
            <div className="flex flex-col gap-4">
              {payMethod === PaymentMethod.CASH && (
                <div className="grid grid-cols-2 gap-4">
                  <GlassInput 
                    id="cash-amount-received-input"
                    type="text"
                    inputMode="decimal"
                    label={t("posAmountReceived")}
                    value={cashPaid}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d*$/.test(val)) {
                        setCashPaid(val);
                      }
                    }}
                  />
                  <div className="bg-slate-50 rounded-xl p-3 border flex flex-col justify-center">
                    <span className="text-[10px] font-bold text-slate-500 block mb-1">{t("posChangeDue")}</span>
                    <span className="text-lg font-bold font-mono text-emerald-600">{(changeDue).toFixed(2)} {settings.currency}</span>
                    {renderForeignPrice(changeDue) && (
                      <span className="text-[10px] font-bold text-amber-600 font-mono" dir="ltr">
                        ≈ {renderForeignPrice(changeDue)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {payMethod === PaymentMethod.CHECK && (
                <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
                  <p className="text-xs font-bold text-blue-700 mb-3">
                    {selectedCheckId ? "تم اختيار شيك موجود" : "بيانات الشيك"}
                  </p>
                  
                  <div className="mb-3">
                    <select 
                      className="w-full text-xs p-2.5 border rounded outline-none font-bold text-slate-700" 
                      value={selectedCheckId} 
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedCheckId(id);
                        if (id) {
                          const check = checks.find(c => c.id === id);
                          if (check) {
                            setCheckBankName(check.bankName);
                            setCheckNumber(check.checkNumber);
                            setCheckDueDate(check.dueDate);
                          }
                        } else {
                          setCheckBankName("");
                          setCheckNumber("");
                          setCheckDueDate("");
                        }
                      }}
                    >
                      <option value="">+ إنشاء شيك جديد</option>
                      {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING").map(c => (
                        <option key={c.id} value={c.id}>{c.bankName} - {c.checkNumber} - {c.amount} {settings.currency}</option>
                      ))}
                    </select>
                  </div>

                  {!selectedCheckId && (
                      <div className="grid grid-cols-2 gap-3">
                        <input type="text" placeholder="البنك" className="text-xs p-2.5 border rounded outline-none focus:ring-1 focus:ring-blue-500 font-bold text-slate-700" value={checkBankName} onChange={(e) => setCheckBankName(e.target.value)} />
                        <input type="text" placeholder="رقم الشيك" className="text-xs p-2.5 border rounded outline-none focus:ring-1 focus:ring-blue-500 font-bold text-slate-700" value={checkNumber} onChange={(e) => setCheckNumber(e.target.value)} />
                        <input type="date" className="text-xs p-2.5 border rounded outline-none focus:ring-1 focus:ring-blue-500 font-bold text-slate-700 col-span-2" value={checkDueDate} onChange={(e) => setCheckDueDate(e.target.value)} />
                      </div>
                  )}
                </div>
              )}
              {payMethod === PaymentMethod.MULTI && (
                <div className="grid grid-cols-3 gap-3">
                  <GlassInput 
                    id="split-cash-amount-input"
                    type="text"
                    inputMode="decimal"
                    label={t("posAmountCash")}
                    value={cashPaid}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d*$/.test(val)) {
                        setCashPaid(val);
                      }
                    }}
                  />
                  <GlassInput 
                    id="split-card-amount-input"
                    type="text"
                    inputMode="decimal"
                    label={t("posAmountCard")}
                    value={cardPaid}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d*$/.test(val)) {
                        setCardPaid(val);
                      }
                    }}
                  />
                  <div className="bg-slate-50 rounded-xl p-3 border flex flex-col justify-center text-center">
                    <span className="text-[9px] font-bold text-slate-500 block mb-0.5">{t("posChangeDue")}</span>
                    <span className="text-sm font-bold font-mono text-emerald-600">{(changeDue).toFixed(2)} {settings.currency}</span>
                    {renderForeignPrice(changeDue) && (
                      <span className="text-[9px] font-bold text-amber-600 font-mono block" dir="ltr">
                        ≈ {renderForeignPrice(changeDue)}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 📝 Invoice Notes Field (كتابة ملاحظات الفاتورة قبل الطباعة) */}
            <div className="flex flex-col gap-1.5 text-right bg-emerald-50/30 border border-emerald-100 p-3 rounded-xl">
              <label htmlFor="invoice-notes-textarea" className="text-xs font-bold block text-emerald-850 flex items-center gap-1 justify-start">
                <span>📝 ملاحظات الفاتورة (تظهر على كشف المبيعات والإيصال المطبوع):</span>
              </label>
              <textarea
                id="invoice-notes-textarea"
                rows={2}
                placeholder="اكتب أي ملاحظات مثل: شروط معينة للتوصيل، تعليمات العناية بالنباتات، الموعد المناسب للاستلام، إلخ..."
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 bg-white/80 focus:bg-white transition-all text-slate-700 font-sans"
              />
            </div>

            {/* Submit checkout operations */}
            <div className="flex flex-wrap justify-end gap-3 mt-2">
              <GlassButton id="checkout-cancel-btn" onClick={() => setIsCheckoutOpen(false)}>{t("cancel")}</GlassButton>
              <GlassButton 
                id="checkout-confirm-no-print-btn"
                onClick={handleCheckoutConfirmNoPrint} 
                variant="primary" 
                className="font-bold !px-5 bg-slate-700 hover:bg-slate-800 text-white"
              >
                <span>اعتماد وتأكيد بدون طباعة</span>
              </GlassButton>
              <GlassButton 
                id="checkout-confirm-btn"
                onClick={handleCheckoutConfirm} 
                variant="success" 
                className="font-bold !px-5"
              >
                {t("posPrintReceipt")}
              </GlassButton>
            </div>

          </div>
        </div>
      )}

      {/* 👤 QUICK CUSTOMER MODAL */}
      {isNewCustOpen && (
        <div id="pos-customer-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="quick-customer-modal-panel" className="max-w-md w-full bg-white border rounded-2xl flex flex-col gap-5 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-800">{t("custAddTitle")}</h3>
            <form onSubmit={handleQuickCustomer} className="flex flex-col gap-4">
              <GlassInput 
                id="quick-cust-name-input"
                label={t("custName")}
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                required
              />
              <GlassInput 
                id="quick-cust-phone-input"
                label={t("custPhone")}
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
              />
              <div className="flex justify-end gap-3.5 mt-2">
                <GlassButton id="quick-cust-cancel" onClick={() => setIsNewCustOpen(false)}>{t("cancel")}</GlassButton>
                <GlassButton id="quick-cust-save" type="submit" variant="primary">{t("save")}</GlassButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* 📃 BEAUTIFUL PRINTABLE INVOICE MODAL (Supports Thermal & A4) */}
      {isInvoiceOpen && completedSale && (
        <div id="printable-invoice-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm shadow-xl print:p-0 print:bg-white select-none overflow-y-auto">
          <div className="bg-white max-w-lg w-full rounded-2xl p-6 shadow-2xl border flex flex-col gap-6 print:shadow-none print:border-none print:rounded-none">
            
            {/* Action panel at top (Hidden during printing!) */}
            <div className="flex items-center justify-between border-b pb-4 print:hidden">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Printer className="w-4 h-4 text-blue-500" />
                {t("posReceiptPreview")}
              </h3>
              <div className="flex gap-2">
                <GlassButton 
                  id="invoice-print-spool"
                  onClick={handlePrintReceipt} 
                  variant="primary" 
                  className="flex items-center gap-1.5 !px-3 !py-1.5 text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("posPrintReceipt")}</span>
                </GlassButton>
                <button 
                  id="invoice-print-close"
                  onClick={() => setIsInvoiceOpen(false)} 
                  className="text-slate-400 hover:text-slate-600 transition-all p-1.5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Print layout container (The exact piece printed!) */}
            <div 
              id="invoice-print-layout-surface"
              className={`
                bg-white text-slate-900 shadow-[inset_0_0_1px_rgba(0,0,0,0.2)] p-6 rounded-xl font-sans 
                print:p-0 print:shadow-none print:bg-white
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
                        <div><strong className="text-slate-800">Invoice No / رقم الفاتورة :</strong> {completedSale.invoiceNumber}</div>
                        <div><strong className="text-slate-800">Date / التاريخ :</strong> {new Date(completedSale.date).toLocaleString()}</div>
                        <div><strong className="text-slate-800">Cashier / الكاشير :</strong> {completedSale.cashier}</div>
                        <div className="print:hidden"><strong className="text-slate-800">Payment / الدفع :</strong> {completedSale.paymentMethod.toUpperCase()}</div>
                      </div>
                    </div>

                  </div>

                  {/* Customer Information Block */}
                  <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 flex justify-between items-center text-right ltr:text-left">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">اسم العميل / Customer Name</span>
                      <span className="text-sm font-bold text-slate-800">
                        {customers.find(c => c.id === completedSale.customerId)?.name || t("posWalkInCustomer")}
                      </span>
                    </div>
                    {completedSale.customerId && completedSale.customerId !== "c-1" && (() => {
                      const cust = customers.find(c => c.id === completedSale.customerId);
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
                        {completedSale.items.map((it, idx) => (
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
                    <div className="md:col-span-7 flex flex-col gap-2 font-mono text-xs">
                      <div className="flex justify-between border-b pb-1.5 border-slate-100 text-slate-500 font-semibold">
                        <span>Subtotal / المجموع الفرعي (غير شامل ضريبة)</span>
                        <span>{(completedSale.subtotal).toFixed(2)} {settings.currency}</span>
                      </div>
                      <div className="flex justify-between border-b pb-1.5 border-slate-100 text-red-500 font-semibold">
                        <span>Discount / الخصم الخاص</span>
                        <span>{(completedSale.discountAmount).toFixed(2)} - {settings.currency}</span>
                      </div>
                      {completedSale.generalDiscount ? (
                        <div className="flex justify-between border-b pb-1.5 border-slate-100 text-rose-500 font-bold">
                          <span>General Discount / الخصم الإضافي</span>
                          <span>{(completedSale.generalDiscount).toFixed(2)} - {settings.currency}</span>
                        </div>
                      ) : null}
                      {completedSale.pointsToRedeem && completedSale.pointsToRedeem > 0 ? (
                        <>
                          <div className="flex justify-between border-b pb-1.5 border-slate-100 text-amber-600 font-bold">
                            <span>Points Redeemed / النقاط المستبدلة</span>
                            <span>{completedSale.pointsToRedeem} نقطة</span>
                          </div>
                          <div className="flex justify-between border-b pb-1.5 border-slate-100 text-amber-600 font-bold">
                            <span>Points Discount / قيمة خصم النقاط</span>
                            <span>{(completedSale.pointsToRedeem / 10).toFixed(2)} - {settings.currency}</span>
                          </div>
                        </>
                      ) : null}
                      <div className="flex justify-between border-b pb-1.5 border-slate-100 text-slate-500 font-semibold">
                        <span>VAT ({settings.taxRate}%) / ضريبة القيمة المضافة</span>
                        <span>{(completedSale.taxAmount).toFixed(2)} + {settings.currency}</span>
                      </div>
                      <div className="flex justify-between text-base font-black text-slate-950 bg-slate-100 px-3 py-2 rounded-lg">
                        <span>Total Invoice / إجمالي الفاتورة شامل الضريبة</span>
                        <span>{(completedSale.total).toFixed(2)} {settings.currency}</span>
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
                <>
                  {/* Receipt Header details */}
                  <div className="text-center mb-5 flex flex-col gap-1 inline-flex w-full items-center">
                    {settings.storeLogo ? (
                      <img src={settings.storeLogo} alt="Logo" className="w-16 h-16 object-contain mb-2 rounded-lg" />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-slate-100 border flex items-center justify-center font-bold text-slate-500 text-xs mb-1">POS</div>
                    )}
                    <h2 className="text-base font-black tracking-tight">{settings.storeName}</h2>
                    <span className="text-[10px] font-semibold text-slate-500/85">{settings.storeAddress}</span>
                    <span className="text-[10px] font-mono text-slate-500">{t("custPhone")}: {settings.storePhone}</span>
                    <span className="inline-block mt-3 bg-slate-100 outline px-2.5 py-1 text-[9px] font-semibold text-slate-600 rounded">فاتورة ضريبية مبسطة / Simplified Tax Invoice</span>
                  </div>

                  {/* Transaction Metadata Info */}
                  <div className="border-t border-b border-dashed border-slate-300 py-3 mb-4 text-[10px] font-semibold text-slate-600 flex flex-col gap-1 font-mono">
                    <div className="flex justify-between">
                      <span>No: {completedSale.invoiceNumber}</span>
                      <span>Date: {new Date(completedSale.date).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Cashier: {completedSale.cashier}</span>
                      <span>
                        Customer: {
                          customers.find(c => c.id === completedSale.customerId)?.name || t("posWalkInCustomer")
                        }
                      </span>
                    </div>
                    {completedSale.customerId && completedSale.customerId !== "c-1" && (() => {
                      const cust = customers.find(c => c.id === completedSale.customerId);
                      const points = cust?.loyaltyPoints || 0;
                      return (
                        <div className="flex justify-between text-[9px] text-slate-500 font-bold border-t border-slate-100 pt-1 mt-1">
                          <span>Loyalty Points / رصيد النقاط:</span>
                          <span>{points} نقطة {points > 0 && `(خصم بقيمة ${(points / 10).toFixed(1)} ${settings.currency})`}</span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Items Table details */}
                  <div className="flex flex-col gap-3.5 mb-5">
                    <div className="flex justify-between border-b border-slate-200 pb-2 text-[10px] font-bold text-slate-500">
                      <span className="w-1/2">{t("appName")}</span>
                      <span className="w-1/6 text-center">Qty</span>
                      <span className="w-1/3 text-right">Total</span>
                    </div>
                    {completedSale.items.map((it, i) => (
                      <div key={i} className="flex justify-between text-xs font-bold text-slate-800">
                        <div className="flex flex-col w-1/2">
                          <span>{language === "ar" ? it.nameAr : it.nameEn}</span>
                          <span className="text-[9px] font-bold text-slate-400 font-mono">{(it.price).toFixed(2)}</span>
                        </div>
                        <span className="w-1/6 text-center font-mono">{it.quantity}</span>
                        <span className="w-1/3 text-right font-mono">{(it.price * it.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Calculations invoice summaries */}
                  <div className="border-t border-dashed border-slate-300 pt-3 flex flex-col gap-1.5 text-xs text-slate-700 font-semibold font-mono">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{(completedSale.subtotal).toFixed(2)} {settings.currency}</span>
                    </div>
                    <div className="flex justify-between text-red-500">
                      <span>Discount</span>
                      <span>{(completedSale.discountAmount).toFixed(2)} -</span>
                    </div>
                    {completedSale.generalDiscount ? (
                      <div className="flex justify-between text-rose-500 font-bold">
                        <span>{language === "ar" ? "الخصم العام" : "General Discount"}</span>
                        <span>{(completedSale.generalDiscount).toFixed(2)} -</span>
                      </div>
                    ) : null}
                    {completedSale.pointsToRedeem && completedSale.pointsToRedeem > 0 ? (
                      <>
                        <div className="flex justify-between text-amber-600 font-bold">
                          <span>{language === "ar" ? "النقاط المستبدلة" : "Points Redeemed"}</span>
                          <span>{completedSale.pointsToRedeem} pt</span>
                        </div>
                        <div className="flex justify-between text-amber-600 font-bold">
                          <span>{language === "ar" ? "خصم النقاط" : "Points Discount"}</span>
                          <span>{(completedSale.pointsToRedeem / 10).toFixed(2)} -</span>
                        </div>
                      </>
                    ) : null}
                    <div className="flex justify-between">
                      <span>VAT ({settings.taxRate}%)</span>
                      <span>{(completedSale.taxAmount).toFixed(2)} +</span>
                    </div>
                    <div className="flex justify-between text-base font-black text-slate-900 border-t border-solid border-slate-200 pt-2.5 mt-1">
                      <span>Total</span>
                      <span>{(completedSale.total).toFixed(2)} {settings.currency}</span>
                    </div>
                  </div>

                  {/* 📝 Invoice Notes Row on Recipe printout */}
                  {completedSale.notes ? (
                    <div className="mt-4 border-t border-dashed border-slate-300 pt-3 text-right">
                      <span className="text-[10px] font-bold text-slate-500 block mb-1">ملاحظات الفاتورة / Invoice Notes:</span>
                      <p className="text-xs bg-emerald-50/45 p-2 rounded-lg border border-emerald-100/40 italic select-all text-slate-700">{completedSale.notes}</p>
                    </div>
                  ) : null}

                  {/* QR Code mockup for e-invoicing compliance (Fatoorah compatible) */}
                  <div className="mt-6 flex flex-col items-center justify-center gap-1 text-center">
                    <div className="w-20 h-20 bg-white border border-slate-200 p-1 rounded-lg flex items-center justify-center shadow-[2px_2px_6px_rgba(0,0,0,0.02)]">
                      {/* Generated clean micro table placeholder mirroring complex compliant QR encoding */}
                      <div className="grid grid-cols-5 gap-0.5 w-full h-full bg-slate-900 overflow-hidden rounded opacity-85">
                        {Array.from({ length: 25 }).map((_, idx) => (
                          <div key={idx} className={`w-full h-full ${Math.random() > 0.4 ? "bg-white" : "bg-black"}`} />
                        ))}
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-emerald-700 mt-2 tracking-wide">شكرا لاختياركم الحاكوره</span>
                    <span className="text-[8px] font-bold text-slate-400 font-mono">Thank You for Your Visit / شكراً لزيارتكم</span>
                  </div>
                </>
              )}

            </div>

          </div>
        </div>
      )}

      {/* ⚠️ CUSTOM WARNING DIALOG (Alternative to standard window.alert) */}
      {warningMessage && (
        <div id="custom-warning-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="warning-dialog-panel" className="max-w-sm w-full bg-white border border-rose-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">تنبيه بالنظام</h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">{warningMessage}</p>
            <div className="flex justify-end mt-2">
              <GlassButton 
                id="close-warning-btn"
                onClick={() => {
                  setWarningMessage(null);
                  focusPOSSearch();
                }}
                variant="primary"
                className="px-6 py-2 text-xs font-bold font-sans"
              >
                موافق
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ⚡ QUANTITY KEYBOARD SHORTCUT OVERLAY */}
      {isQuickQtyOpen && (
        <div id="quick-qty-overlay" className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm select-none">
          <GlassCard id="quick-qty-dialog-panel" className="max-w-md w-full bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right" dir="rtl">
            <div className="flex items-center justify-between border-b border-slate-150 pb-3">
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-mono font-bold font-sans"> \ </span>
                <span>تعديل سريع للكمية المطلوبة</span>
              </h3>
              <button 
                id="close-quick-qty-btn"
                type="button" 
                onClick={() => setIsQuickQtyOpen(false)} 
                className="p-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-500 font-bold transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3 font-sans">
              <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                {cart.length > 0 
                  ? `سيتم تحديث كمية آخر صنف مضاف في السلة ("${language === 'ar' ? cart[cart.length - 1].product.nameAr : cart[cart.length - 1].product.nameEn}") تلقائياً بالكمية المدخلة.`
                  : "الرجاء إضافة صنف إلى السلة أولاً لتتمكن من تعديل كميته."
                }
              </p>

              <div className="relative mt-2">
                <input
                  id="quick-qty-keyboard-input"
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  placeholder="مثال: 50"
                  value={quickQtyValue}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d*$/.test(val)) setQuickQtyValue(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const qtyNum = parseFloat(quickQtyValue) || 1;
                      if (qtyNum <= 0) return;

                      // Update last cart item if any
                      if (cart.length > 0) {
                        const lastProd = cart[cart.length - 1];
                        updateCartQty(lastProd.id, qtyNum);
                      }
                      
                      setIsQuickQtyOpen(false);
                      
                      // Refocus main search box to keep flow smooth
                      focusPOSSearch();
                    } else if (e.key === "Escape") {
                      setIsQuickQtyOpen(false);
                    }
                  }}
                  className="w-full text-center text-2xl font-mono font-black bg-slate-100 border-2 border-blue-500/80 rounded-2xl py-4 px-3 text-slate-800 outline-none shadow-inner focus:bg-white transition-all focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2.5 mt-3 border-t border-slate-100 pt-3">
                <GlassButton
                  id="cancel-qty-btn"
                  onClick={() => setIsQuickQtyOpen(false)}
                  variant="primary"
                  className="!px-4 !py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-600 transition-all border-none"
                >
                  إلغاء (Esc)
                </GlassButton>
                <GlassButton
                  id="confirm-qty-btn"
                  onClick={() => {
                    const qtyNum = parseFloat(quickQtyValue) || 1;
                    if (qtyNum <= 0) return;
                    if (cart.length > 0) {
                      const lastProd = cart[cart.length - 1];
                      updateCartQty(lastProd.id, qtyNum);
                    }
                    setIsQuickQtyOpen(false);
                    focusPOSSearch();
                  }}
                  variant="success"
                  className="!px-5 !py-2 text-xs font-bold"
                >
                  تأكيد الكمية (Enter)
                </GlassButton>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ⏸️ CONFIRM SUSPEND CURRENT INVOICE DIALOG */}
      {isSuspendConfirmOpen && (
        <div id="suspend-confirm-overlay" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="suspend-dialog-panel" className="max-w-md w-full bg-white border border-emerald-100 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right" dir="rtl">
            <div className="flex items-center gap-2 border-b pb-3 border-slate-100">
              <PauseCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <h3 className="text-base font-black text-slate-800">تعليق وحفظ الفاتورة الحالية</h3>
            </div>
            
            <p className="text-xs text-slate-500 leading-relaxed font-medium">
              سيتم حفظ جميع المنتجات الحالية في السلة كمسودة فاتورة معلقة، لتتمكن من استدعائها لاحقاً وإكمال السداد في أي وقت.
            </p>

            <div className="flex flex-col gap-1.5 mt-1">
              <label htmlFor="suspended-note-input" className="text-xs font-bold text-slate-600">
                ملاحظة مرجعية (اسم العميل أو رقم الطاولة أو تفاصيل مميزة):
              </label>
              <input
                id="suspended-note-input"
                type="text"
                value={suspendDialogNotes}
                onChange={(e) => setSuspendDialogNotes(e.target.value)}
                placeholder="مثال: طلبية العميل فهد - نباتات داخلية"
                className="w-full text-xs p-3 rounded-xl border border-slate-200 outline-none focus:ring-1 focus:ring-emerald-500 bg-slate-50/50 focus:bg-white text-slate-700 font-sans"
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    suspendInvoice(suspendDialogNotes);
                    setIsSuspendConfirmOpen(false);
                    setSuspendDialogNotes("");
                  }
                }}
              />
            </div>

            <div className="flex justify-end gap-3.5 mt-3 border-t border-slate-100 pt-3">
              <GlassButton
                id="cancel-suspend-btn"
                onClick={() => setIsSuspendConfirmOpen(false)}
                variant="primary"
                className="!px-4 !py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-600 border-none transition-all"
              >
                إلغاء
              </GlassButton>
              <button
                id="confirm-suspend-btn"
                onClick={() => {
                  suspendInvoice(suspendDialogNotes);
                  setIsSuspendConfirmOpen(false);
                  setSuspendDialogNotes("");
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer transition-all shadow-[2px_2px_8px_rgba(16,185,129,0.3)] border-none"
              >
                تأكيد وبدء سلة جديدة
              </button>
            </div>
          </GlassCard>
        </div>
      )}

      {/* 🗄️ VIEW SUSPENDED INVOICES MODAL LIST */}
      {isSuspendedModalOpen && (
        <div id="suspended-list-overlay" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="suspended-list-dialog-panel" className="max-w-2xl w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right" dir="rtl">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-500 shrink-0" />
                <h3 className="text-base font-black text-slate-800">الفواتير المعلقة بانتظار السداد</h3>
              </div>
              <button 
                id="close-suspended-panel-btn"
                onClick={() => setIsSuspendedModalOpen(false)} 
                className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition-all font-bold cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[380px] overflow-y-auto pr-1 flex flex-col gap-3 my-2">
              {suspendedInvoices.length === 0 ? (
                <div className="text-center py-10 flex flex-col items-center justify-center gap-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
                  <div className="w-12 h-12 rounded-full bg-slate-100/80 flex items-center justify-center font-bold text-lg">🌱</div>
                  <div className="text-xs font-bold font-sans">لا توجد أي فواتير معلقة حالياً في المشتل.</div>
                </div>
              ) : (
                suspendedInvoices.map((inv) => {
                  // Calculate quantity sum and cost sum
                  const itemQtySum = inv.cart.reduce((s, c) => s + c.quantity, 0);
                  const totalSum = inv.cart.reduce((s, c) => {
                    const price = c.customPrice !== undefined ? c.customPrice : c.product.price;
                    const rowVal = price * c.quantity;
                    return s + (rowVal - (rowVal * c.customDiscount / 100));
                  }, 0);
                  const finalTotal = totalSum - (totalSum * inv.cartDiscount / 100);

                  return (
                    <div 
                      key={inv.id} 
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-emerald-500 hover:bg-emerald-50/10 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="flex-1 flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg font-mono">
                            {new Date(inv.date).toLocaleTimeString(language === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          <span className="text-xs font-bold text-slate-500">
                            {new Date(inv.date).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { month: "short", day: "numeric" })}
                          </span>
                          {inv.notes && (
                            <span className="text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-lg truncate max-w-[180px]">
                              🏷️ {inv.notes}
                            </span>
                          )}
                        </div>

                        {/* List items preview */}
                        <div className="text-[11px] font-bold text-slate-500 truncate max-w-[340px]">
                          {inv.cart.map(c => `${language === "ar" ? c.product.nameAr : c.product.nameEn} (x${c.quantity})`).join("، ")}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 justify-between md:justify-end border-t md:border-t-0 pt-2 md:pt-0 border-slate-100">
                        <div className="flex flex-col text-right">
                          <span className="text-[9px] font-bold text-slate-400">إجمالي السداد</span>
                          <span className="text-xs font-mono font-black text-emerald-600">{finalTotal.toFixed(2)} {settings.currency}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Trash suspended invoice */}
                          <button
                            id={`delete-suspended-${inv.id}`}
                            type="button"
                            onClick={() => deleteSuspendedInvoice(inv.id)}
                            className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-all border-none cursor-pointer"
                            title="حذف المسودة نهائياً"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          {/* Restore suspended invoice */}
                          <button
                            id={`restore-suspended-${inv.id}`}
                            type="button"
                            onClick={() => {
                              restoreSuspendedInvoice(inv.id);
                              setIsSuspendedModalOpen(false);
                            }}
                            className="px-3.5 py-1.5 flex items-center gap-1.5 bg-emerald-600 text-white font-bold text-[11px] rounded-xl hover:bg-emerald-700 cursor-pointer transition-all shadow-[2px_2px_6px_rgba(16,185,129,0.15)] border-none"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>استعادة السلة</span>
                          </button>
                        </div>
                      </div>

                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-3 mt-1 border-t border-slate-100 pt-3">
              <GlassButton
                id="close-suspended-bottom"
                onClick={() => setIsSuspendedModalOpen(false)}
                className="px-6 py-2 text-xs font-bold"
              >
                إغلاق
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ⌨️ KEYBOARD SHORTCUTS AND BARCODE SCANNER GUIDE OVERLAY */}
      {isShortcutsHelpOpen && (
        <div id="shortcuts-help-overlay" className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm select-none">
          <GlassCard id="shortcuts-help-panel" className="max-w-xl w-full bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right" dir="rtl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-blue-600 shrink-0" />
                <span>دليل اختصارات الكاشير ولوحة المفاتيح والماسح</span>
              </h3>
              <button 
                id="close-shortcuts-panel-btn"
                onClick={() => setIsShortcutsHelpOpen(false)} 
                className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition-all font-bold cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-4 max-h-[420px] overflow-y-auto pr-1">
              <p className="text-xs text-slate-500 leading-relaxed font-sans font-medium">
                تم زيادة سرعة إتمام عمليات البيع بالكامل عبر اختصارات ديناميكية ودعم كامل لماسحات الباركود السلكية واللاسلكية:
              </p>

              {/* SECTION 1: Keyboards Shortcuts */}
              <div className="flex flex-col gap-2 font-sans">
                <h4 className="text-xs font-bold text-blue-600 border-r-2 border-blue-500 pr-2">اختصارات لوحة المفاتيح:</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="font-semibold text-slate-600">فتح / إغلاق هذا الدليل</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700">F1</kbd>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="font-semibold text-slate-600">التركيز على حقل البحث السريع</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700">F2 أو Alt+Q</kbd>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="font-semibold text-slate-600">التركيز على حقل محاكي الباركود</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700">F4 أو Alt+B</kbd>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="font-semibold text-slate-600">تفريغ البحث والفوكس عليه</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700">F8 أو Alt+R</kbd>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="font-semibold text-slate-600">التركيز على محدد العميل</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700">F10 أو Alt+C</kbd>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="font-semibold text-slate-600">تعيين مسبق لكمية الصنف القادم</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700"> \ </kbd>
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 col-span-1 md:col-span-2">
                    <span className="font-semibold text-slate-600">الانتقال الفوري للدفع وتأكيد السداد</span>
                    <kbd className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono font-bold text-[11px] shadow-xs text-blue-700"> = </kbd>
                  </div>

                </div>
              </div>

              {/* SECTION 2: Barcode Scanners */}
              <div className="flex flex-col gap-2.5 font-sans border-t border-slate-100 pt-3">
                <h4 className="text-xs font-bold text-emerald-600 border-r-2 border-emerald-500 pr-2">دعم قارئ الباركود (Hardware Scanner):</h4>
                <div className="p-3 bg-emerald-50/50 border border-emerald-200/50 rounded-xl text-xs flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                    <span>كيفية الاستخدام مع القارئ المادي:</span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-600 leading-relaxed">
                    قارئ الباركود المادي الخاص بك يعمل تلقائياً وبسرعة فائقة. يمكنك تمرير المنتجات أمامه من أي مكان في صفحة الكاشير POS. سيتعرف النظام فوراً على رمز الباركود أو الـ SKU ويُدرج المنتج في السلة بلمح البصر مع إصدار نغمة تأكيد "beep" نجاح القراءة دون أي حاجة للضغط على الفأرة!
                  </p>
                </div>
              </div>

              {/* SECTION 3: Exact SKU / single result Match */}
              <div className="flex flex-col gap-2.5 font-sans border-t border-slate-100 pt-1">
                <h4 className="text-xs font-bold text-amber-600 border-r-2 border-amber-500 pr-2">البحث الذكي والإضافة السريعة:</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                  إذا كتبت جزءاً من رمز المنتج (SKU) أو اسمه بالكامل، وبقي منتج واحد فقط مطابق للبحث في الشبكة، يمكنك الضغط على زر <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-700 text-[10px] font-black font-mono">Enter</kbd> لتتم إضافته فوراً للسلة وتصفير البحث لتسريع العملية!
                </p>
              </div>

            </div>

            <div className="flex justify-end gap-3 mt-1 border-t border-slate-100 pt-3">
              <button
                id="close-shortcuts-bottom-btn"
                onClick={() => setIsShortcutsHelpOpen(false)}
                className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer transition-all shadow-md border-none"
              >
                حسناً، فهمت (Esc)
              </button>
            </div>
          </GlassCard>
        </div>
      )}

    </div>
  );
};
