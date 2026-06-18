import React from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "./GlassCard";
import { AlertTriangle, Calendar, Users, Briefcase, CreditCard } from "lucide-react";

export const AlertPanel: React.FC = () => {
    const { checks, customers, suppliers } = usePos();
    const { language } = useLanguage();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);

    const isDueSoon = (dateStr: string) => {
        const d = new Date(dateStr);
        return d >= today && d <= nextWeek;
    };

    const upcomingChecks = checks.filter(c => c.status === "PENDING" && isDueSoon(c.dueDate));
    const upcomingCustomerDebts = customers.filter(c => c.debtDueDate && isDueSoon(c.debtDueDate));
    const upcomingSupplierDebts = suppliers.filter(s => s.debtDueDate && isDueSoon(s.debtDueDate));

    if (upcomingChecks.length === 0 && upcomingCustomerDebts.length === 0 && upcomingSupplierDebts.length === 0) {
        return null;
    }

    return (
        <GlassCard className="border border-amber-300 bg-amber-50/50 mb-6 !p-5 flex flex-col gap-4">
            <div className="flex items-center gap-3 text-amber-800">
                <AlertTriangle className="w-6 h-6 flex-shrink-0" />
                <h3 className="font-black text-lg">
                    {language === "ar" ? "تنبيهات استحقاق قريبة" : "Upcoming Due Dates"}
                </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {upcomingChecks.map(c => (
                    <div key={c.id} className="bg-white/80 p-3 rounded-lg border border-amber-200 flex items-center gap-3">
                        <CreditCard className="w-5 h-5 text-amber-600" />
                        <div>
                            <p className="font-bold text-sm">{c.type === "INCOMING" ? "شيك وارد" : "شيك صادر"}</p>
                            <p className="text-xs text-slate-600">{c.amount} - {c.dueDate}</p>
                        </div>
                    </div>
                ))}
                {upcomingCustomerDebts.map(c => (
                    <div key={c.id} className="bg-white/80 p-3 rounded-lg border border-amber-200 flex items-center gap-3">
                        <Users className="w-5 h-5 text-amber-600" />
                        <div>
                            <p className="font-bold text-sm">{language === "ar" ? "دين زبون" : "Customer Debt"}</p>
                            <p className="text-xs text-slate-600">{c.name} - {c.debtDueDate}</p>
                        </div>
                    </div>
                ))}
                {upcomingSupplierDebts.map(s => (
                    <div key={s.id} className="bg-white/80 p-3 rounded-lg border border-amber-200 flex items-center gap-3">
                        <Briefcase className="w-5 h-5 text-amber-600" />
                        <div>
                            <p className="font-bold text-sm">{language === "ar" ? "ذمة مورد" : "Supplier Debt"}</p>
                            <p className="text-xs text-slate-600">{s.name} - {s.debtDueDate}</p>
                        </div>
                    </div>
                ))}
            </div>
        </GlassCard>
    );
};
