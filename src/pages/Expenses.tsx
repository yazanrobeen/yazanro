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
import { Expense, ExpenseCategory } from "../types";
import { 
  DollarSign, Search, Plus, Edit2, Trash2, 
  X, HelpCircle, Calendar, CreditCard, Tag 
} from "lucide-react";

export const Expenses: React.FC = () => {
  const { 
    expenses, addExpense, updateExpense, deleteExpense, settings,
    expenseCategories, addExpenseCategory, updateExpenseCategory, deleteExpenseCategory,
    checks, transferCheck
  } = usePos();
  const { t, language } = useLanguage();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [isOpen, setIsOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // Form Fields State
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("0");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  // Categories Manager State
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const [catNameAr, setCatNameAr] = useState("");
  const [catNameEn, setCatNameEn] = useState("");
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);

  // Custom confirmation dialogs state
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<ExpenseCategory | null>(null);

  // Form Fields State for Payment Source
  const [expensePaymentSource, setExpensePaymentSource] = useState<"cashier" | "vault" | "bank" | "check">("cashier");
  const [selectedCheckId, setSelectedCheckId] = useState<string>("");

  const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);

  const openAddModal = () => {
    setEditingExpense(null);
    setTitle("");
    setAmount("0");
    setCategory(expenseCategories[0]?.id || "expCategoryMisc");
    setDate(new Date().toISOString().slice(0, 10));
    setNotes("");
    setExpensePaymentSource("cashier");
    setIsOpen(true);
  };

  const openEditModal = (item: Expense) => {
    setEditingExpense(item);
    setTitle(item.title);
    setAmount(String(item.amount));
    setCategory(item.category);
    setDate(item.date);
    setNotes(item.notes || "");
    setExpensePaymentSource(item.paymentSource || "cashier");
    setIsOpen(true);
  };

  const pendingIncomingChecks = checks.filter(c => c.type === "INCOMING" && c.status === "PENDING" && c.amount > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (expensePaymentSource === "check" && !selectedCheckId) {
        alert("يرجى اختيار الشيك المراد الدفع منه");
        return;
    }

    const payload: Expense = {
      id: editingExpense ? editingExpense.id : `exp-${Date.now()}`,
      title: title.trim(),
      amount: Number(amount),
      category,
      date,
      notes: notes.trim() || undefined,
      paymentSource: expensePaymentSource as any
    };

    if (editingExpense) {
      updateExpense(payload);
    } else {
      addExpense(payload);
      if (expensePaymentSource === "check") {
          transferCheck(selectedCheckId, `مصروف: ${title.trim()}`);
      }
    }
    setIsOpen(false);
  };

  const handleDelete = (id: string) => {
    setExpenseToDelete(id);
  };

  // Filtered lists
  const filtered = expenses.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) || (item.notes || "").toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="flex flex-col gap-6 p-1">
      
      {/* Overview Stat and Actions bar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-center">
        
        {/* Total Expense card */}
        <GlassCard id="expenses-overall-sum-card" className="flex items-center gap-4 relative overflow-hidden !py-4 lg:col-span-2">
          <div className="p-3.5 bg-rose-500/10 text-rose-600 rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">{t("statsTotalExpenses")}</p>
            <p className="text-xl font-bold text-slate-800 mt-1">{totalSpent.toFixed(2)} {settings.currency}</p>
          </div>
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-400/5 rounded-full blur-2xl" />
        </GlassCard>

        {/* Categories selector */}
        <div className="flex flex-col gap-1 w-full text-xs font-bold text-slate-500 font-sans">
          <div className="flex justify-between items-center mb-1">
            <label>{t("expCategory")}</label>
            <button 
              type="button"
              id="manage-expense-categories-trigger"
              onClick={() => setIsCategoriesOpen(true)}
              className="text-blue-600 hover:text-blue-700 transition-all text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Tag className="w-3 h-3" />
              <span>{language === 'ar' ? 'إدارة البنود' : 'Manage Categories'}</span>
            </button>
          </div>
          <select
            id="expense-category-selector"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full bg-white/50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none font-semibold text-slate-700 focus:bg-white focus:border-blue-400 transition-all font-bold"
          >
            <option value="all">{t("all")}</option>
            {expenseCategories.map(cat => (
              <option key={cat.id} value={cat.id}>
                {language === "ar" ? cat.nameAr : cat.nameEn}
              </option>
            ))}
          </select>
        </div>

        {/* Add button trigger */}
        <div className="self-end justify-self-end w-full lg:w-auto">
          <GlassButton id="add-expense-trigger" onClick={openAddModal} variant="danger" className="flex items-center gap-1.5 w-full justify-center py-3">
            <Plus className="w-4 h-4" />
            <span className="font-bold">{t("add")}</span>
          </GlassButton>
        </div>

      </div>

      {/* Lists of Expenses logs */}
      <GlassCard id="expenses-ledger-table-panel">
        <div className="flex items-center gap-3.5 mb-4 border-b pb-3.5">
          <div className="relative flex-1">
            <GlassInput 
              id="expense-search-field"
              placeholder={t("search")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Search className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                <th className="py-3 px-4 text-right ltr:text-left">{t("expTitle")}</th>
                <th className="py-3 px-4 text-right ltr:text-left">{t("expCategory")}</th>
                <th className="py-3 px-4 text-right ltr:text-left">Date</th>
                <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "مصدر الدفع" : "Paid From"}</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr id={`expense-row-${item.id}`} key={item.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold">
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    <div className="flex flex-col">
                      <span>{item.title}</span>
                      {item.notes && <span className="text-[10px] text-slate-400 font-normal mt-0.5">{item.notes}</span>}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500">
                    <span className="bg-slate-100 px-2 py-1 rounded text-[10px] font-bold">
                      {(() => {
                        const catObj = expenseCategories.find(c => c.id === item.category);
                        return catObj ? (language === "ar" ? catObj.nameAr : catObj.nameEn) : t(item.category);
                      })()}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-400 font-mono">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{item.date}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-sans">
                    {item.paymentSource === "vault" ? (
                      <span className="text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-0.5 text-[10px] font-bold">
                        🔒 {language === "ar" ? "الخزنة" : "Vault"}
                      </span>
                    ) : item.paymentSource === "bank" ? (
                      <span className="text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-2 py-0.5 text-[10px] font-bold">
                        💳 {language === "ar" ? "البنك / الشبكة" : "Bank / Card"}
                      </span>
                    ) : item.paymentSource === "check" ? (
                      <span className="text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-2 py-0.5 text-[10px] font-bold">
                        📜 {language === "ar" ? "شيك" : "Check"}
                      </span>
                    ) : (
                      <span className="text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-0.5 text-[10px] font-bold">
                        💵 {language === "ar" ? "درج الكاشير" : "Cashier"}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-rose-600 font-bold">{(item.amount).toFixed(2)} {settings.currency}</td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex justify-center gap-1.5">
                      <button 
                        id={`expense-edit-btn-${item.id}`}
                        onClick={() => openEditModal(item)} 
                        className="p-1 px-2.5 bg-blue-500/10 text-blue-600 hover:bg-blue-500/25 rounded transition-all"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        id={`expense-delete-btn-${item.id}`}
                        onClick={() => handleDelete(item.id)} 
                        className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/25 rounded transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* 📃 EXPENSES FORM DIALOG */}
      {isOpen && (
        <div id="expense-form-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="expense-form-panel animate-scale-up" className="max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <h3 className="text-base font-bold text-slate-800">{editingExpense ? t("expEditTitle") : t("expAddTitle")}</h3>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <GlassInput 
                id="modal-expense-title-field"
                label={t("expTitle")}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <div className="grid grid-cols-2 gap-4">
                <GlassInput 
                  id="modal-expense-amount-field"
                  type="text"
                  inputMode="decimal"
                  label={t("expAmount")}
                  value={amount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                      setAmount(val);
                    }
                  }}
                  required
                />
                
                <div className="flex flex-col gap-1 w-full text-xs font-bold text-slate-500 font-sans">
                  <div className="flex justify-between items-center mb-1">
                    <label>{t("expCategory")}</label>
                    <button 
                      type="button"
                      id="modal-manage-categories-shortcut"
                      onClick={() => setIsCategoriesOpen(true)}
                      className="text-blue-600 hover:text-blue-700 transition-all text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>+ {language === 'ar' ? 'إضافة/تعديل' : 'Add/Edit'}</span>
                    </button>
                  </div>
                  <select
                    id="modal-expense-category-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-100/40 hover:bg-slate-100/60 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:bg-white focus:border-blue-400 transition-all font-bold text-xs"
                  >
                    {expenseCategories.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {language === "ar" ? cat.nameAr : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <GlassInput 
                  id="modal-expense-date-field"
                  type="date"
                  label="Date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />

                <div className="flex flex-col gap-1 w-full text-xs font-bold text-slate-500 font-sans text-right" dir="rtl">
                  <label className="mb-1">{language === "ar" ? "مكان سحب النقود (مصدر الدفع)" : "Payment Source"}</label>
                  <select
                    id="modal-expense-payment-source"
                    value={expensePaymentSource}
                    onChange={(e) => setExpensePaymentSource(e.target.value as "cashier" | "vault" | "bank" | "check")}
                    className="w-full h-10 bg-slate-100/40 hover:bg-slate-100/60 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:bg-white focus:border-blue-400 transition-all font-bold text-xs cursor-pointer"
                  >
                    <option value="cashier">💵 {language === "ar" ? "درج الكاشير المعرض" : "Cashier Drawer"}</option>
                    <option value="vault">🔒 {language === "ar" ? "صندوق الخزنة" : "Safe Vault"}</option>
                    <option value="bank">💳 {language === "ar" ? "حساب البنك / الشبكة" : "Bank / Network Account"}</option>
                    <option value="check">📜 {language === "ar" ? "تظهير شيك وارد" : "Endorse Check"}</option>
                  </select>
                </div>
              </div>

              {expensePaymentSource === "check" && (
                <div className="flex flex-col gap-1 w-full text-xs font-bold text-slate-500 font-sans text-right" dir="rtl">
                  <label className="mb-1">{language === "ar" ? "اختر الشيك (يجب أن يكون مبلغه أكبر أو يساوي المصروف)" : "Select Check"}</label>
                  <select
                    value={selectedCheckId}
                    onChange={(e) => setSelectedCheckId(e.target.value)}
                    className="w-full h-10 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:border-blue-500 transition-all font-bold text-xs"
                    required
                  >
                    <option value="">{language === "ar" ? "-- اختر شيك --" : "-- Select --"}</option>
                    {pendingIncomingChecks.map(c => (
                        <option key={c.id} value={c.id}>
                            شيك رقم: {c.checkNumber} | بنك: {c.bankName} | مبلغ: {c.amount}
                        </option>
                    ))}
                  </select>
                  {pendingIncomingChecks.length === 0 && (
                      <span className="text-rose-500 text-[10px]">لا توجد شيكات واردة معلقة تغطي هذا المبلغ.</span>
                  )}
                </div>
              )}

              <GlassInput 
                id="modal-expense-notes-field"
                label={t("expNotes")}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <div className="flex justify-end gap-3 mt-2 border-t pt-4">
                <GlassButton id="modal-expense-cancel" onClick={() => setIsOpen(false)}>{t("cancel")}</GlassButton>
                <GlassButton id="modal-expense-save" type="submit" variant="primary">{t("save")}</GlassButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* 🏷️ EXPENSE CATEGORIES MANAGER DIALOG */}
      {isCategoriesOpen && (
        <div id="expense-categories-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="expense-categories-panel" className="max-w-lg w-full bg-white rounded-2xl p-6 shadow-2xl flex flex-col gap-4 font-sans text-right">
            <div className="flex justify-between items-center border-b pb-3 shrink-0">
              <h3 className="font-bold text-sm text-slate-800">
                {language === "ar" ? "إدارة بنود وفئات المصروفات" : "Manage Expense Categories"}
              </h3>
              <button id="close-expense-categories-modal" onClick={() => {
                setIsCategoriesOpen(false);
                setCatNameAr("");
                setCatNameEn("");
                setEditingCategory(null);
              }} className="text-slate-400 hover:text-slate-600 transition-all p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* ADD OR EDIT CATEGORY FORM */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                if (!catNameAr.trim() || !catNameEn.trim()) return;
                if (editingCategory) {
                  updateExpenseCategory({
                    id: editingCategory.id,
                    nameAr: catNameAr.trim(),
                    nameEn: catNameEn.trim()
                  });
                } else {
                  addExpenseCategory({
                    nameAr: catNameAr.trim(),
                    nameEn: catNameEn.trim()
                  });
                }
                setCatNameAr("");
                setCatNameEn("");
                setEditingCategory(null);
              }}
              className="bg-slate-50 border p-3.5 rounded-xl flex flex-col gap-3 font-sans text-right"
            >
              <h4 className="text-xs font-bold text-slate-600">
                {editingCategory 
                  ? (language === "ar" ? "تعديل بند مصروف" : "Edit Expense Category")
                  : (language === "ar" ? "إضافة بند مصروف جديد" : "Add New Expense Category")
                }
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <GlassInput 
                  id="category-name-ar"
                  label={language === "ar" ? "الاسم بالعربية" : "Name (Arabic)"}
                  value={catNameAr}
                  onChange={(e) => setCatNameAr(e.target.value)}
                  placeholder={language === "ar" ? "مثال: صيانة سيارات" : "e.g. Car Maintenance"}
                  required
                />
                <GlassInput 
                  id="category-name-en"
                  label={language === "ar" ? "الاسم بالإنجليزية" : "Name (English)"}
                  value={catNameEn}
                  onChange={(e) => setCatNameEn(e.target.value)}
                  placeholder={language === "ar" ? "مثال: Car Maintenance" : "e.g. Car Maintenance"}
                  required
                />
              </div>
              <div className="flex justify-end gap-2.5 mt-1">
                {editingCategory && (
                  <GlassButton 
                    id="cancel-edit-category" 
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCatNameAr("");
                      setCatNameEn("");
                    }}
                    className="px-4 py-1.5 text-xs font-bold"
                  >
                    {t("cancel")}
                  </GlassButton>
                )}
                <GlassButton 
                  id="save-expense-category-btn"
                  type="submit" 
                  variant="primary" 
                  className="px-5 py-1.5 text-xs font-bold"
                >
                  {editingCategory 
                    ? (language === "ar" ? "حفظ التعديلات" : "Save Changes") 
                    : (language === "ar" ? "إضافة البند" : "Add Category")
                  }
                </GlassButton>
              </div>
            </form>

            {/* LIST OF CATEGORIES */}
            <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
              <span className="text-[10px] font-bold text-slate-400 text-right">
                {language === "ar" ? "البنود المعرفة حالياً" : "Currently defined categories"}
              </span>
              <div className="flex flex-col border rounded-xl divide-y bg-white overflow-hidden">
                {expenseCategories.map(cat => (
                  <div key={cat.id} className="flex justify-between items-center p-3 hover:bg-slate-50 transition-colors">
                    <div className="flex flex-col gap-0.5 text-right">
                      <span className="text-xs font-bold text-slate-800">{cat.nameAr}</span>
                      <span className="text-[10px] text-slate-400 font-mono font-medium">{cat.nameEn}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button 
                        type="button"
                        id={`edit-cat-${cat.id}`}
                        onClick={() => {
                          setEditingCategory(cat);
                          setCatNameAr(cat.nameAr);
                          setCatNameEn(cat.nameEn);
                        }}
                        className="p-1 px-2.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 rounded transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        type="button"
                        id={`delete-cat-${cat.id}`}
                        disabled={expenseCategories.length <= 1}
                        onClick={() => {
                          setCategoryToDelete(cat);
                        }}
                        className="p-1 px-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 rounded transition-colors disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* 🗑️ CUSTOM CONFIRM DELETE EXPENSE DIALOG */}
      {expenseToDelete && (
        <div id="custom-delete-expense-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="delete-expense-dialog-panel" className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">
              {language === "ar" ? "تأكيد حذف المصروف" : "Confirm Expense Delete"}
            </h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">
              {language === "ar" ? "هل أنت متأكد من رغبتك في حذف هذا المصروف؟ لا يمكن التراجع عن هذا الإجراء." : "Are you sure you want to delete this expense? This action cannot be undone."}
            </p>
            <div className="flex justify-end gap-2 mt-2">
              <GlassButton 
                id="cancel-delete-expense-btn"
                onClick={() => setExpenseToDelete(null)}
                className="px-4 py-2 text-xs font-bold font-sans"
              >
                {t("cancel")}
              </GlassButton>
              <GlassButton 
                id="confirm-delete-expense-btn"
                onClick={() => {
                  deleteExpense(expenseToDelete);
                  setExpenseToDelete(null);
                }}
                variant="primary"
                className="px-6 py-2 text-xs font-bold font-sans !bg-rose-600 text-white hover:bg-rose-700"
              >
                {language === "ar" ? "حذف" : "Delete"}
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

      {/* 🗑️ CUSTOM CONFIRM DELETE CATEGORY DIALOG */}
      {categoryToDelete && (
        <div id="custom-delete-category-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="delete-category-dialog-panel" className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">
              {language === "ar" ? "تأكيد حذف بند المصروف" : "Confirm Category Delete"}
            </h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">
              {(() => {
                const hasExpenses = expenses.some(e => e.category === categoryToDelete.id);
                return language === "ar"
                  ? `هل أنت متأكد من حذف البند "${categoryToDelete.nameAr}"؟${hasExpenses ? " سيتم تأثر المصروفات المرتبطة بهذا البند." : ""}`
                  : `Are you sure you want to delete "${categoryToDelete.nameEn}"?${hasExpenses ? " Associated expenses will be affected." : ""}`;
              })()}
            </p>
            <div className="flex justify-end gap-2 mt-2">
              <GlassButton 
                id="cancel-delete-category-btn"
                onClick={() => setCategoryToDelete(null)}
                className="px-4 py-2 text-xs font-bold font-sans"
              >
                {t("cancel")}
              </GlassButton>
              <GlassButton 
                id="confirm-delete-category-btn"
                onClick={() => {
                  deleteExpenseCategory(categoryToDelete.id);
                  setCategoryToDelete(null);
                }}
                variant="primary"
                className="px-6 py-2 text-xs font-bold font-sans !bg-rose-600 text-white hover:bg-rose-700"
              >
                {language === "ar" ? "حذف البند" : "Delete Category"}
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

    </div>
  );
};
