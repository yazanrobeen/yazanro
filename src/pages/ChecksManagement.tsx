import React, { useState } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { Check } from "../types";
import { Plus, Edit2, Trash2, Calendar, AlertCircle } from "lucide-react";

export const ChecksManagement: React.FC = () => {
    const { checks, addCheck, updateCheck, deleteCheck, markCheckCleared, rejectCheck, customers, suppliers, employees, transferCheck } = usePos();
    const { t, language } = useLanguage();

    const [activeType, setActiveType] = useState<"INCOMING" | "OUTGOING">("INCOMING");
    const [isOpen, setIsOpen] = useState(false);
    const [editingCheck, setEditingCheck] = useState<Check | null>(null);

    // Check Action Modal States
    const [actionCheckId, setActionCheckId] = useState<string | null>(null);
    const [actionType, setActionType] = useState<"CLEAR" | "BOUNCE" | "ENDORSE" | null>(null);
    const [targetAccount, setTargetAccount] = useState<"CASH" | "BANK" | "VAULT">("BANK");
    const [rejectionReason, setRejectionReason] = useState("");
    const [endorsementType, setEndorsementType] = useState<"SUPPLIER" | "EMPLOYEE">("SUPPLIER");
    const [endorsementPartnerId, setEndorsementPartnerId] = useState("");

    // Form
    const [type, setType] = useState<"INCOMING" | "OUTGOING">("INCOMING");
    const [partnerId, setPartnerId] = useState("");
    const [amount, setAmount] = useState("");
    const [bankName, setBankName] = useState("");
    const [checkNumber, setCheckNumber] = useState("");
    const [dueDate, setDueDate] = useState("");
    const [notes, setNotes] = useState("");

    const openModal = (check?: Check) => {
        if (check) {
            setEditingCheck(check);
            setType(check.type);
            setPartnerId(check.partnerId);
            setAmount(check.amount.toString());
            setBankName(check.bankName);
            setCheckNumber(check.checkNumber);
            setDueDate(check.dueDate);
            setNotes(check.notes || "");
        } else {
            setEditingCheck(null);
            setType(activeType);
            setPartnerId("");
            setAmount("");
            setBankName("");
            setCheckNumber("");
            setDueDate(new Date().toISOString().slice(0, 10));
            setNotes("");
        }
        setIsOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const payload: Omit<Check, "id" | "statusHistory"> = { 
            type, partnerId, amount: parseFloat(amount), bankName, checkNumber, dueDate, notes, status: type === "INCOMING" ? "PENDING" : "ISSUED"
        };
        if (editingCheck) {
            updateCheck({ ...editingCheck, ...payload } as Check);
        } else {
            addCheck(payload as Omit<Check, "id" | "statusHistory">);
        }
        setIsOpen(false);
    };

    const updateCheckStatus = (check: Check, newStatus: Check['status'], notes?: string) => {
        const updatedCheck = {
            ...check,
            status: newStatus,
            rejectionNotes: newStatus === "REJECTED" ? notes : check.rejectionNotes,
            statusHistory: [...check.statusHistory, { date: new Date().toISOString(), status: newStatus, notes }]
        };
        updateCheck(updatedCheck);
    };

    const filteredChecks = checks.filter(c => c.type === activeType);

    return (
        <div className="flex flex-col gap-6 p-4" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-black text-slate-800">إدارة الشيكات</h2>
                <GlassButton onClick={() => openModal()} variant="primary" className="flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    <span>إضافة شيك جديد</span>
                </GlassButton>
            </div>

            <div className="flex gap-2">
                <GlassButton onClick={() => setActiveType("INCOMING")} variant={activeType === "INCOMING" ? "primary" : undefined} className="flex-1">
                    شيكات واردة (من الزبائن)
                </GlassButton>
                <GlassButton onClick={() => setActiveType("OUTGOING")} variant={activeType === "OUTGOING" ? "primary" : undefined} className="flex-1">
                    شيكات صادرة (للموردين)
                </GlassButton>
            </div>

            <GlassCard id="checks-list">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b text-slate-400">
                            <th className="p-3 text-right">الطرف ({activeType === "INCOMING" ? "الزبون" : "المورد"})</th>
                            <th className="p-3 text-right">المبلغ</th>
                            <th className="p-3 text-right">البنك / رقم الشيك</th>
                            <th className="p-3 text-right">تاريخ الاستحقاق</th>
                            <th className="p-3 text-right">الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredChecks.map(c => {
                            const partner = (activeType === "INCOMING" ? customers : suppliers).find(p => p.id === c.partnerId);
                            const isDueSoon = new Date(c.dueDate).getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000 && new Date(c.dueDate).getTime() > Date.now();
                            return (
                                <tr key={c.id} className="border-b hover:bg-slate-50">
                                    <td className="p-3 font-bold">{partner?.name || "غير محدد"}</td>
                                    <td className="p-3 font-mono">{c.amount.toFixed(2)}</td>
                                    <td className="p-3 font-mono">{c.bankName} / {c.checkNumber}</td>
                                    <td className={`p-3 font-mono flex items-center gap-2 ${isDueSoon ? "text-amber-600 font-black" : ""}`}>
                                        <Calendar className="w-3 h-3" />
                                        {c.dueDate}
                                        {isDueSoon && <AlertCircle className="w-3 h-3" />}
                                    </td>
                                    <td className="p-3">
                                        <div className="flex gap-1">
                                            {(c.status === "PENDING" || c.status === "ISSUED" || c.status === "UNDER_COLLECTION") && (
                                                <>
                                                    {c.type === "OUTGOING" ? (
                                                        (() => {
                                                            const today = new Date();
                                                            today.setHours(0, 0, 0, 0);
                                                            const due = new Date(c.dueDate);
                                                            due.setHours(0, 0, 0, 0);
                                                            const isDueOrPast = due <= today;
                                                            return (
                                                                <button
                                                                    onClick={() => { setActionCheckId(c.id); setActionType("CLEAR"); }}
                                                                    className={`px-2 py-1 rounded text-[10px] font-black cursor-pointer transition-all ${
                                                                        isDueOrPast
                                                                            ? "text-red-700 bg-red-100/80 border border-red-200 hover:bg-red-200"
                                                                            : "text-amber-700 bg-amber-50 border border-amber-100 hover:bg-amber-100"
                                                                    }`}
                                                                    title={isDueOrPast ? "صرف وسداد الشيك" : "سداد مبكر للشيك"}
                                                                >
                                                                    {isDueOrPast ? "صرف الشيك الصادر ✓" : "سداد وقيد الشيك ✓"}
                                                                </button>
                                                            );
                                                        })()
                                                    ) : (
                                                        <button onClick={() => { setActionCheckId(c.id); setActionType("CLEAR"); }} className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded text-[10px] font-bold" title="تحصيل">تحصيل ✓</button>
                                                    )}
                                                    {c.type === "INCOMING" && (
                                                        <>
                                                            <button onClick={() => { setActionCheckId(c.id); setActionType("ENDORSE"); }} className="text-sky-600 bg-sky-50 px-2 py-1 rounded text-[10px] font-bold" title="تظهير">تظهير ↿</button>
                                                            <button onClick={() => { setActionCheckId(c.id); setActionType("BOUNCE"); }} className="text-rose-600 bg-rose-50 px-2 py-1 rounded text-[10px] font-bold" title="رفض">رفض ✗</button>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                            <button onClick={() => openModal(c)} className="p-1 text-blue-600"><Edit2 className="w-4 h-4" /></button>
                                            <button onClick={() => deleteCheck(c.id)} className="p-1 text-rose-600"><Trash2 className="w-4 h-4" /></button>
                                        </div>
                                        {c.status === "CLEARED" ? (
                                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800">
                                                {c.type === "OUTGOING"
                                                    ? (language === "ar" 
                                                        ? `✍️ تم الصرف والسداد: (${c.targetAccount === "CASH" ? "كاشير" : c.targetAccount === "VAULT" ? "الخزنة" : "البنك"})` 
                                                        : `Debited & Settle (${c.targetAccount})`)
                                                    : (language === "ar"
                                                        ? `📥 تم التحصيل والإيداع: (${c.targetAccount === "CASH" ? "كاشير" : c.targetAccount === "VAULT" ? "الخزنة" : "البنك"})`
                                                        : `Deposited (${c.targetAccount})`)
                                                }
                                            </span>
                                        ) : (
                                            (c.status !== "PENDING" && c.status !== "ISSUED") && (
                                                <span className="text-[10px] font-bold text-slate-500">{c.status} {c.targetAccount ? `(${c.targetAccount})` : ""}</span>
                                            )
                                        )}
                                        {c.rejectionNotes && <p className="text-[9px] text-rose-500">{c.rejectionNotes}</p>}
                                        {c.notes && <p className="text-[9px] text-slate-400 mt-1 max-w-[150px] truncate" title={c.notes}>{c.notes}</p>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </GlassCard>

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <GlassCard className="max-w-md w-full p-6">
                        <h3 className="font-bold mb-4">{editingCheck ? "تعديل شيك" : "إضافة شيك"}</h3>
                        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                            <select value={type} onChange={(e) => setType(e.target.value as "INCOMING" | "OUTGOING")} className="p-2 border rounded">
                                <option value="INCOMING">وارد</option>
                                <option value="OUTGOING">صادر</option>
                            </select>
                           <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className="p-2 border rounded" required>
                               <option value="">اختر الطرف</option>
                               {(type === "INCOMING" ? customers : suppliers).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                           </select>
                           <input type="number" placeholder="المبلغ" value={amount} onChange={(e) => setAmount(e.target.value)} className="p-2 border rounded" required />
                           <input type="text" placeholder="البنك" value={bankName} onChange={(e) => setBankName(e.target.value)} className="p-2 border rounded" required />
                           <input type="text" placeholder="رقم الشيك" value={checkNumber} onChange={(e) => setCheckNumber(e.target.value)} className="p-2 border rounded" required />
                           <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="p-2 border rounded" required />
                           <div className="flex gap-2">
                               <GlassButton type="button" onClick={() => setIsOpen(false)} variant="secondary">إلغاء</GlassButton>
                               <GlassButton type="submit" variant="primary">حفظ</GlassButton>
                           </div>
                        </form>
                    </GlassCard>
                </div>
            )}

            {actionCheckId && actionType === "CLEAR" && (() => {
                const currentCheckToClear = checks.find(c => c.id === actionCheckId);
                const isOutbound = currentCheckToClear?.type === "OUTGOING";
                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                        <GlassCard className="max-w-sm w-full p-6">
                            <h3 className="font-bold text-emerald-800 mb-4">
                                {isOutbound 
                                    ? (language === "ar" ? "✍️ سداد وصرف الشيك الصادر للمورد" : "Settle & Debit Issued Cheque")
                                    : (language === "ar" ? "تحصيل وتسوية الشيك الوارد" : "Clear & Reconcile Check")
                                }
                            </h3>
                            <div className="flex flex-col gap-4 text-right">
                                <p className="text-xs text-slate-600 font-bold leading-relaxed">
                                    {isOutbound
                                        ? (language === "ar" 
                                            ? `لقد حان استحقاق الشيك رقم (${currentCheckToClear?.checkNumber}) الصادر للمورد بقيمة (${currentCheckToClear?.amount}) شيكل. من أين تود سداد قيمته وصرفها؟` 
                                            : `Maturity date reached for check #${currentCheckToClear?.checkNumber} (${currentCheckToClear?.amount}). Select source account to deduct & settle:`)
                                        : (language === "ar" 
                                            ? "أين سيتم إيداع / قيد قيمة الشيك الوارد مالياً في أرصدة المعرض؟" 
                                            : "Select financial target account for incoming check clearance:")
                                    }
                                </p>
                                <select value={targetAccount} onChange={(e) => setTargetAccount(e.target.value as "CASH" | "BANK" | "VAULT")} className="p-3 border rounded font-black text-slate-800 bg-white">
                                    <option value="BANK">
                                        {isOutbound
                                            ? (language === "ar" ? "💳 حساب البنك / الشبكة (تغذية ثم خصم من الشبكة)" : "💳 Bank Account (Deposit & Debit)")
                                            : (language === "ar" ? "في حساب البنك / الشبكة (BANK)" : "Bank Account Ledger (BANK)")
                                        }
                                    </option>
                                    <option value="CASH">
                                        {isOutbound
                                            ? (language === "ar" ? "💵 درج كاشير المعرض (الكاش)" : "💵 Cashier Drawer (CASH)")
                                            : (language === "ar" ? "في درج كاشير المعرض (CASH)" : "Cashier Drawer Float (CASH)")
                                        }
                                    </option>
                                    <option value="VAULT">
                                        {isOutbound
                                            ? (language === "ar" ? "🔒 صندوق الخزنة الرئيسي (الخزنة)" : "🔒 Main Safe Vault (VAULT)")
                                            : (language === "ar" ? "في صندوق الخزنة الرئيسي (VAULT)" : "Secure Safe Vault (VAULT)")
                                        }
                                    </option>
                                </select>
                                <div className="flex gap-2 mt-2 font-bold text-xs">
                                    <GlassButton type="button" onClick={() => { setActionCheckId(null); setActionType(null); }} className="flex-1 text-slate-600 bg-slate-100 border-transparent hover:bg-slate-200">
                                        {language === "ar" ? "إلغاء" : "Cancel"}
                                    </GlassButton>
                                    <GlassButton 
                                        type="button" 
                                        variant="primary" 
                                        className="flex-1 bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700 font-bold" 
                                        onClick={() => {
                                            markCheckCleared(actionCheckId, targetAccount);
                                            setActionCheckId(null);
                                            setActionType(null);
                                        }}
                                    >
                                        {isOutbound 
                                            ? (language === "ar" ? "تأكيد السداد والخصم" : "Confirm Settle & Pay")
                                            : (language === "ar" ? "تأكيد التحصيل والترحيل" : "Confirm Clearance")
                                        }
                                    </GlassButton>
                                </div>
                            </div>
                        </GlassCard>
                    </div>
                );
            })()}

            {actionCheckId && actionType === "ENDORSE" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <GlassCard className="max-w-sm w-full p-6">
                        <h3 className="font-bold text-sky-800 mb-4">{language === "ar" ? "تظهير الشيك" : "Endorse Check"}</h3>
                        <div className="flex flex-col gap-4 text-right">
                             <div className="flex gap-2">
                                <GlassButton type="button" onClick={() => setEndorsementType("SUPPLIER")} variant={endorsementType === "SUPPLIER" ? "primary" : "secondary"}>{language === "ar" ? "مورد" : "Supplier"}</GlassButton>
                                <GlassButton type="button" onClick={() => setEndorsementType("EMPLOYEE")} variant={endorsementType === "EMPLOYEE" ? "primary" : "secondary"}>{language === "ar" ? "موظف" : "Employee"}</GlassButton>
                             </div>
                             <select value={endorsementPartnerId} onChange={(e) => setEndorsementPartnerId(e.target.value)} className="p-3 border rounded font-bold">
                                 <option value="">{language === "ar" ? "اختر الطرف..." : "Select partner..."}</option>
                                 {(endorsementType === "SUPPLIER" ? suppliers : employees).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                             </select>
                            <div className="flex gap-2 mt-2">
                                <GlassButton type="button" onClick={() => { setActionCheckId(null); setActionType(null); }} className="flex-1 text-slate-600 bg-slate-100 border-transparent hover:bg-slate-200">إلغاء</GlassButton>
                                <GlassButton type="button" variant="primary" className="flex-1 bg-sky-600 border-sky-700 text-white hover:bg-sky-700" onClick={() => {
                                    const partnerName = (endorsementType === "SUPPLIER" ? suppliers : employees).find(p => p.id === endorsementPartnerId)?.name || "غير محدد";
                                    transferCheck(actionCheckId, `${endorsementType === "SUPPLIER" ? "مورد" : "موظف"}: ${partnerName}`, endorsementPartnerId, endorsementType);
                                    setActionCheckId(null);
                                    setActionType(null);
                                    setEndorsementPartnerId("");
                                }}>تأكيد التظهير</GlassButton>
                            </div>
                        </div>
                    </GlassCard>
                </div>
            )}

            {actionCheckId && actionType === "BOUNCE" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <GlassCard className="max-w-sm w-full p-6">
                        <h3 className="font-bold text-rose-800 mb-4">رفض الشيك</h3>
                        <div className="flex flex-col gap-4">
                            <p className="text-sm">سبب الرفض:</p>
                            <input type="text" placeholder="مثال: رصيد غير كاف، خطأ في التوقيع..." value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} className="p-3 border rounded text-sm" />
                            <div className="flex gap-2 mt-2">
                                <GlassButton type="button" onClick={() => { setActionCheckId(null); setActionType(null); }} className="flex-1 text-slate-600 bg-slate-100 border-transparent hover:bg-slate-200">إلغاء</GlassButton>
                                <GlassButton type="button" variant="primary" className="flex-1 bg-rose-600 border-rose-700 text-white hover:bg-rose-700" onClick={() => {
                                    rejectCheck(actionCheckId, rejectionReason);
                                    setActionCheckId(null);
                                    setActionType(null);
                                    setRejectionReason("");
                                }}>تأكيد الرفض</GlassButton>
                            </div>
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    );
};
