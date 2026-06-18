import React, { useState } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "./GlassCard";
import { GlassInput } from "./GlassInput";
import { GlassButton } from "./GlassButton";
import { Flame, Trash2, Search, Calendar, User, Sparkles, AlertTriangle } from "lucide-react";
import { Product } from "../types";

export const DamagedItemsTab: React.FC = () => {
  const { 
    products, 
    damagedItems, 
    addDamagedItem, 
    deleteDamagedItem, 
    settings, 
    currentUser 
  } = usePos();
  
  const { language } = useLanguage();

  // Form State
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [qty, setQty] = useState<string>("");
  const [reasonText, setReasonText] = useState<string>("");

  // Search Filter State
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Get active selected product
  const activeProduct = products.find(p => p.id === selectedProductId);

  // Filter products that can be damaged (only tangible products with stock)
  const tangibleProducts = products.filter(p => !p.isBundle && p.category !== "خدمات" && p.category !== "Services");

  // Handle Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;

    const parsedQty = parseFloat(qty);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      alert(language === "ar" ? "يرجى إدخال كمية صحيحة" : "Please enter a valid quantity");
      return;
    }

    if (parsedQty > activeProduct.stock) {
      const confirmForce = window.confirm(
        language === "ar"
          ? `الكمية المدخلة (${parsedQty}) أكبر من المخزون الحالي (${activeProduct.stock}). هل تريد المتابعة على أية حال؟`
          : `The entered quantity (${parsedQty}) is greater than current stock (${activeProduct.stock}). Do you wish to proceed anyway?`
      );
      if (!confirmForce) return;
    }

    try {
      addDamagedItem({
        productId: activeProduct.id,
        productBarcode: activeProduct.barcode || activeProduct.id,
        productNameAr: activeProduct.nameAr,
        productNameEn: activeProduct.nameEn || "",
        quantity: parsedQty,
        cost: activeProduct.cost,
        totalCost: activeProduct.cost * parsedQty,
        reason: reasonText.trim() || undefined,
        cashierName: currentUser?.name || ""
      });

      // Clear Form on success
      setSelectedProductId("");
      setQty("");
      setReasonText("");

      alert(language === "ar" ? "تم تسجيل التالف بنجاح وخصمه من المخزون" : "Damaged item registered and stock deducted successfully");
    } catch (err: any) {
      alert(err.message || "Error registering damaged item");
    }
  };

  // Filtered damaged list based on search term
  const filteredDamagedList = (damagedItems || []).filter(item => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      item.productNameAr.toLowerCase().includes(term) ||
      (item.productNameEn || "").toLowerCase().includes(term) ||
      item.productBarcode.toLowerCase().includes(term) ||
      (item.reason || "").toLowerCase().includes(term)
    );
  });

  // Aggregated Stats
  const totalWastedItems = (damagedItems || []).reduce((sum, item) => sum + item.quantity, 0);
  const totalFinancialLoss = (damagedItems || []).reduce((sum, item) => sum + item.totalCost, 0);

  return (
    <div id="damaged-items-tab-container" className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-sans">
      
      {/* 📊 LEFT COLUMN: Form to record damaged item (4 columns) */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        <GlassCard id="damaged-form-panel" className="p-5 bg-white border border-slate-200">
          <div className="flex items-center gap-2 border-b pb-3.5 mb-4">
            <Flame className="w-5 h-5 text-red-650 shrink-0" />
            <h3 className="font-extrabold text-sm text-slate-800">
              {language === "ar" ? "تسجيل صنف تالف جديد" : "Record New Damaged Item"}
            </h3>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            
            {/* Product Selector */}
            <div className="flex flex-col gap-1 text-right">
              <label className="text-[11px] font-bold text-slate-500">
                {language === "ar" ? "اختر الصنف التالف *" : "Select Damaged Product *"}
              </label>
              <select
                id="damaged-product-dropdown"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full h-11 px-3.5 text-xs text-slate-850 bg-slate-50 border border-slate-200 rounded-xl focus:border-red-400 focus:bg-white outline-none transition-all font-semibold cursor-pointer"
                required
              >
                <option value="">{language === "ar" ? "-- اختر صنفاً للتسجيل --" : "-- Choose Product --"}</option>
                {tangibleProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameAr} {p.nameEn ? `(${p.nameEn})` : ""} [مخزون: {p.stock} | رمز: {p.id}]
                  </option>
                ))}
              </select>
            </div>

            {/* Selected Product info card */}
            {activeProduct && (
              <div className="bg-slate-50/50 border border-slate-150 rounded-xl p-3 text-xs flex flex-col gap-2 font-mono">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-sans font-bold">الرمز / الباركود:</span>
                  <span className="text-slate-800 font-extrabold">{activeProduct.barcode || activeProduct.id}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-sans font-bold">المخزون المتوفر:</span>
                  <span className={`font-extrabold ${activeProduct.stock <= 0 ? "text-red-600 bg-red-100 px-1.5 py-0.5 rounded" : "text-emerald-700"}`}>
                    {activeProduct.stock} {activeProduct.unitType === "kg" ? "كيلو" : activeProduct.unitType === "liter" ? "لتر" : "قطع"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-sans font-bold">تكلفة الصنف:</span>
                  <span className="text-indigo-800 font-extrabold">
                    {activeProduct.cost.toFixed(2)} {settings.currency}
                  </span>
                </div>
              </div>
            )}

            {/* Qty Input with dynamic unit suffix */}
            <div className="flex flex-col gap-1 text-right">
              <GlassInput
                id="damaged-qty-field"
                label={
                  language === "ar" 
                    ? `الكمية التالفة ${activeProduct ? `(الوحدة: ${activeProduct.unitType === "kg" ? "كيلو" : activeProduct.unitType === "liter" ? "لتر" : "عدد"})` : ""} *`
                    : "Wasted Quantity *"
                }
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={qty}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "" || /^\d*\.?\d*$/.test(val)) {
                    setQty(val);
                  }
                }}
                required
              />
            </div>

            {/* Total projection cost helper */}
            {activeProduct && qty && !isNaN(parseFloat(qty)) && (
              <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-[11px] text-red-700 font-bold flex justify-between items-center">
                <span>إجمالي الخسارة المتوقعة:</span>
                <span className="font-mono text-xs">
                  {(activeProduct.cost * parseFloat(qty)).toFixed(2)} {settings.currency}
                </span>
              </div>
            )}

            {/* Reason text */}
            <div className="flex flex-col gap-1 text-right">
              <GlassInput
                id="damaged-reason-field"
                label={language === "ar" ? "سبب التلف / ملاحظات" : "Reason / Explanatory Notes"}
                placeholder={language === "ar" ? "مثال: مكسور، منتهي الصلاحية، تخزين خاطئ..." : "e.g. broken, expired, faulty storage..."}
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
              />
            </div>

            {/* Submit Button */}
            <GlassButton
              id="submit-damaged-btn"
              type="submit"
              variant="primary"
              className="w-full h-11 text-xs font-bold gap-2 mt-2 !bg-red-650 hover:!bg-red-700 text-white"
            >
              <Flame className="w-4 h-4 shrink-0" />
              <span>{language === "ar" ? "تسجيل تالف وخصمه من المخزن" : "Register Damage & Deduct Stock"}</span>
            </GlassButton>

          </form>
        </GlassCard>
      </div>

      {/* 📅 RIGHT COLUMN: History logger & Statistics (8 columns) */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        
        {/* Wastage overview mini metrics widgets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* total count */}
          <GlassCard id="damaged-stat-total-qty" className="p-4 flex items-center gap-4 bg-white border">
            <div className="p-3.5 bg-slate-100 text-slate-600 rounded-xl shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 block uppercase">
                {language === "ar" ? "إجمالي الوحدات التالفة" : "Total Damaged Units"}
              </span>
              <span className="text-base font-black text-slate-800 mt-1 font-mono">
                {totalWastedItems}
              </span>
            </div>
          </GlassCard>

          {/* total financial cost */}
          <GlassCard id="damaged-stat-total-cost" className="p-4 flex items-center gap-4 bg-red-50 border border-red-100">
            <div className="p-3.5 bg-red-100 text-red-600 rounded-xl shrink-0">
              <Flame className="w-5 h-5 shrink-0" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-red-500 block uppercase">
                {language === "ar" ? "تكلفة خسائر التوالف" : "Cost Loss on Wastage"}
              </span>
              <span className="text-base font-black text-red-700 mt-1 font-mono">
                {totalFinancialLoss.toFixed(2)} {settings.currency}
              </span>
            </div>
          </GlassCard>

        </div>

        {/* History table list */}
        <GlassCard id="damaged-history-list" className="p-5 bg-white border border-slate-200 flex-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4 mb-4">
            <div>
              <h3 className="font-extrabold text-sm text-slate-800">
                {language === "ar" ? "سجل التوالف والفاقد التاريخي" : "Historical Damage & Wastage Log"}
              </h3>
              <p className="text-[10px] text-slate-400 font-bold block mt-0.5">
                {language === "ar" ? "يتم تتبع الأصناف وإرجاع الكميات للمخزن تلقائياً عند حذف قيد تالف" : "Wasted quantities automatically revert to stock when deleted"}
              </p>
            </div>

            {/* search indicator */}
            <div className="w-full md:w-1/3 relative select-none">
              <input
                id="damaged-search-input"
                type="text"
                placeholder={language === "ar" ? "ابحث بالاسم أو الباركود..." : "Search by product or barcode..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-9 px-3.5 pr-8 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-400 focus:bg-white transition-all text-slate-700"
              />
              <Search className="absolute right-2.5 bottom-2.5 w-3.5 h-3.5 text-slate-450" />
            </div>
          </div>

          <div className="overflow-x-auto w-full select-none">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "الصنف" : "Product"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "الكمية" : "Qty"}</th>
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "التكلفة الفردية" : "Cost Unit"}</th>
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "التكلفة الكلية" : "Total Cost"}</th>
                  <th className="py-2.5 px-3 text-right ltr:text-left">{language === "ar" ? "السبب / الملاحظة" : "Reason"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "المسؤل والتاريخ" : "Logger/Date"}</th>
                  <th className="py-2.5 px-3 text-center">{language === "ar" ? "أمر" : "Cmd"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredDamagedList.map((item) => (
                  <tr key={item.id} className="border-b border-slate-200/20 hover:bg-slate-50/50 text-slate-700 font-semibold text-[11px] leading-relaxed">
                    <td className="py-3 px-3 text-right ltr:text-left font-bold text-slate-900 block truncate max-w-[160px]">
                      {language === "ar" ? item.productNameAr : (item.productNameEn || item.productNameAr)}
                      <span className="block font-mono text-[9px] font-bold text-slate-400 mt-0.5">{item.productBarcode}</span>
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-red-600 font-mono">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-500">
                      {item.cost.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-rose-700">
                      {item.totalCost.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-500 max-w-[140px] truncate">
                      {item.reason || "-"}
                    </td>
                    <td className="py-3 px-3 text-center text-slate-400">
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] text-slate-500 font-bold block">{item.cashierName || "-"}</span>
                        <span className="text-[9px] font-mono block mt-0.5">{item.date.slice(0, 10)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button 
                        id={`damaged-delete-btn-${item.id}`}
                        onClick={() => {
                          const conf = window.confirm(
                            language === "ar"
                              ? `هل تريد حذف قيد تالف الصنف وإرجاع الكمية (${item.quantity}) للمخزن؟`
                              : `Do you want to delete this damaged record and revert quantity (${item.quantity}) back to stock?`
                          );
                          if (conf) deleteDamagedItem(item.id);
                        }}
                        className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/25 rounded transition-colors cursor-pointer"
                        title={language === "ar" ? "حذف التالف وإرجاع المخزون" : "Delete Wasted & Revert Stock"}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredDamagedList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 font-extrabold text-xs">
                      {language === "ar" ? "لا توجد بضائع تالفة" : "No Wasted Goods Logs Available"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

    </div>
  );
};
