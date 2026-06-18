import React, { useState } from "react";
import { usePos } from "../contexts/PosContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GlassCard } from "../components/GlassCard";
import { GlassButton } from "../components/GlassButton";
import { GlassInput } from "../components/GlassInput";
import { Employee, EmployeePayment } from "../types";
import { motion } from "motion/react";
import { 
  Users, Briefcase, Phone, Mail, DollarSign, Calendar, Plus, 
  Trash2, Edit2, CheckCircle, XCircle, Landmark, Coins, CreditCard, 
  Search, Filter, LogOut, ArrowUpRight, TrendingUp, Key, Check
} from "lucide-react";

export const EmployeesPage: React.FC = () => {
  const { 
    employees, addEmployee, updateEmployee, deleteEmployee,
    employeePayments, addEmployeePayment, deleteEmployeePayment,
    settings, checks, transferCheck
  } = usePos();
  
  const { t, language } = useLanguage();
  const isAr = language === "ar";

  // Tab State: employees_list vs salaries_ledger
  const [activeTab, setActiveTab] = useState<"directory" | "ledger">("directory");

  // Search and Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [ledgerSearchTerm, setLedgerSearchTerm] = useState("");
  const [ledgerEmployeeFilter, setLedgerEmployeeFilter] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState("");

  // Employee Edit/Add Modals or Inline Forms
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [selectedEmployeeForEdit, setSelectedEmployeeForEdit] = useState<Employee | null>(null);
  
  // Employee Form State
  const [empName, setEmpName] = useState("");
  const [empPhone, setEmpPhone] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empRole, setEmpRole] = useState("");
  const [empBaseSalary, setEmpBaseSalary] = useState("0");
  const [empHireDate, setEmpHireDate] = useState(new Date().toISOString().split('T')[0]);
  const [empStatus, setEmpStatus] = useState<"active" | "inactive">("active");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Payment Form State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [payEmployeeId, setPayEmployeeId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payType, setPayType] = useState<"salary" | "advance" | "bonus" | "deduction">("salary");
  const [paySource, setPaySource] = useState<"cashier" | "vault" | "bank" | "check">("cashier");
  const [paySelectedCheckId, setPaySelectedCheckId] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});

  // -------------------------
  // Handlers
  // -------------------------
  const openAddEmployeeModal = () => {
    setSelectedEmployeeForEdit(null);
    setEmpName("");
    setEmpPhone("");
    setEmpEmail("");
    setEmpRole("");
    setEmpBaseSalary("");
    setEmpHireDate(new Date().toISOString().split('T')[0]);
    setEmpStatus("active");
    setFormErrors({});
    setIsEmployeeModalOpen(true);
  };

  const openEditEmployeeModal = (emp: Employee) => {
    setSelectedEmployeeForEdit(emp);
    setEmpName(emp.name);
    setEmpPhone(emp.phone);
    setEmpEmail(emp.email || "");
    setEmpRole(emp.role);
    setEmpBaseSalary(emp.baseSalary.toString());
    setEmpHireDate(emp.hireDate);
    setEmpStatus(emp.status);
    setFormErrors({});
    setIsEmployeeModalOpen(true);
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    
    if (!empName.trim()) {
      errors.name = isAr ? "الاسم مطلوب" : "Name is required";
    }
    if (!empPhone.trim()) {
      errors.phone = isAr ? "الهاتف مطلوب" : "Phone is required";
    }
    if (!empRole.trim()) {
      errors.role = isAr ? "المسمى الوظيفي مطلوب" : "Job role is required";
    }
    
    const salaryNum = parseFloat(empBaseSalary);
    if (isNaN(salaryNum) || salaryNum <= 0) {
      errors.salary = isAr ? "الراتب الأساسي يجب أن يكون أكبر من 0" : "Base salary must be greater than 0";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      name: empName.trim(),
      phone: empPhone.trim(),
      email: empEmail.trim() || undefined,
      role: empRole.trim(),
      baseSalary: salaryNum,
      hireDate: empHireDate,
      status: empStatus
    };

    if (selectedEmployeeForEdit) {
      updateEmployee({
        ...payload,
        id: selectedEmployeeForEdit.id
      });
    } else {
      addEmployee(payload);
    }

    setIsEmployeeModalOpen(false);
  };

  const openAddPaymentModal = (employeeId?: string) => {
    setPayEmployeeId(employeeId || employees[0]?.id || "");
    setPayAmount("");
    setPayType("salary");
    setPaySource("cashier");
    setPayNotes("");
    setPayErrors({});
    setIsPaymentModalOpen(true);
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!payEmployeeId) {
      errors.employee = isAr ? "يرجى اختيار الموظف أولاً" : "Please select an employee";
    }
    
    const amountNum = parseFloat(payAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      errors.amount = isAr ? "يرجى إدخال مبلغ صحيح أكبر من 0" : "Please enter a valid amount greater than 0";
    }

    if (paySource === "check" && !paySelectedCheckId) {
        errors.paySource = isAr ? "يرجى اختيار الشيك المراد تظهيره!" : "Please select a check to endorse!";
    }

    if (Object.keys(errors).length > 0) {
      setPayErrors(errors);
      return;
    }

    const employeeObj = employees.find(emp => emp.id === payEmployeeId);
    if (!employeeObj) return;

    addEmployeePayment({
      employeeId: payEmployeeId,
      employeeName: employeeObj.name,
      amount: amountNum,
      type: payType,
      paymentSource: paySource as any,
      notes: payNotes.trim() || undefined
    });

    if (paySource === "check") {
        transferCheck(paySelectedCheckId, `موظف: ${employeeObj.name} - رتبة/سلفة`);
    }

    setIsPaymentModalOpen(false);
  };

  const handleDeleteEmployeeClick = (id: string) => {
    const confirmation = window.confirm(
      isAr 
        ? "هل أنت متأكد من حذف هذا الموظف نهائياً؟ لن يؤثر الحذف على سجل المدفوعات السابقة." 
        : "Are you sure you want to delete this employee? Past records of salary payments won't be deleted."
    );
    if (confirmation) {
      deleteEmployee(id);
    }
  };

  const handleDeletePaymentClick = (id: string) => {
    const confirmation = window.confirm(
      isAr 
        ? "هل أنت متأكد من حذف هذه الدفعة المالية؟ سيؤدي ذلك أيضاً إلى إلغاء السحب والمصروف المرتبط بها تلقائياً لإعادة الأموال لمكان السحب!" 
        : "Are you sure you want to delete this payment? Deleting will automatically cancel the associated ledger expense and refund the specific fund source!"
    );
    if (confirmation) {
      deleteEmployeePayment(id);
    }
  };

  // -------------------------
  // Calculations & Analytics
  // -------------------------
  const totalEmployeesCount = employees.length;
  const activeEmployeesCount = employees.filter(emp => emp.status === "active").length;
  const totalMonthlyPayrollRun = employees
    .filter(emp => emp.status === "active")
    .reduce((sum, emp) => sum + emp.baseSalary, 0);

  // Total actual paid last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const actualPaid30Days = employeePayments
    .filter(pay => new Date(pay.date) >= thirtyDaysAgo)
    .reduce((sum, pay) => sum + pay.amount, 0);

  // Filter listings
  const filteredEmployees = employees.filter(emp => {
    const query = searchTerm.toLowerCase();
    return (
      emp.name.toLowerCase().includes(query) ||
      emp.role.toLowerCase().includes(query) ||
      emp.phone.includes(query) ||
      (emp.email && emp.email.toLowerCase().includes(query))
    );
  });

  const filteredPayments = employeePayments.filter(pay => {
    const query = ledgerSearchTerm.toLowerCase();
    const nameMatches = pay.employeeName.toLowerCase().includes(query) || (pay.notes && pay.notes.toLowerCase().includes(query));
    const employeeFilterMatches = !ledgerEmployeeFilter || pay.employeeId === ledgerEmployeeFilter;
    const typeFilterMatches = !ledgerTypeFilter || pay.type === ledgerTypeFilter;
    return nameMatches && employeeFilterMatches && typeFilterMatches;
  });

  // Source translator helper
  const getSourceLabel = (src: "cashier" | "vault" | "bank" | "check") => {
    if (src === "cashier") return isAr ? "💵 درج الكاشير" : "💵 Cashier Drawer";
    if (src === "vault") return isAr ? "🔒 صندوق الخزنة" : "🔒 Safe Vault";
    if (src === "check") return isAr ? "📜 شيك وارد" : "📜 Incoming Check";
    return "🏦 الحساب البنكي";
  };

  const getTypeLabel = (type: "salary" | "advance" | "bonus" | "deduction") => {
    if (type === "salary") return isAr ? "راتب شهري" : "Monthly Salary";
    if (type === "advance") return isAr ? "سلفة مالية" : "Salary Advance";
    if (type === "bonus") return isAr ? "مكافأة / حافز" : "Bonus / Incentive";
    return isAr ? "خصم مالي" : "Deduction";
  };

  const getTypeBadgeClass = (type: "salary" | "advance" | "bonus" | "deduction") => {
    if (type === "salary") return "bg-emerald-50 text-emerald-700 border-emerald-100";
    if (type === "advance") return "bg-amber-50 text-amber-700 border-amber-100";
    if (type === "bonus") return "bg-purple-50 text-purple-700 border-purple-100";
    return "bg-rose-50 text-rose-700 border-rose-100";
  };

  return (
    <div className="flex flex-col gap-6 w-full animate-fade-in font-sans text-right" dir={isAr ? "rtl" : "ltr"}>
      {/* Title Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200/55 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-800">
            {isAr ? "شؤون الموظفين والرواتب وعمليات الصرف" : "Employee Management & Payroll"}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {isAr 
              ? "متابعة الموظفين النشطين ودراسة الرواتب الأساسية وجدولة سحب السلف والمكافآت المرتبطة بالقيود الحسابية"
              : "Track employees folder, audit payroll budgets, register loans and record withdrawals tied directly to cash registers"
            }
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <GlassButton id="record-payment-trigger" variant="primary" onClick={() => openAddPaymentModal()} className="flex gap-2 items-center !px-5">
            <DollarSign className="w-4 h-4" />
            <span>{isAr ? "صرف دفعة / راتب / سلفة للموظف" : "Disburse Wage / Advance"}</span>
          </GlassButton>
          
          <GlassButton id="add-employee-trigger" variant="secondary" onClick={openAddEmployeeModal} className="flex gap-2 items-center !px-5 bg-white border border-slate-200">
            <Plus className="w-4 h-4" />
            <span>{isAr ? "إضافة موظف جديد" : "Add New Employee"}</span>
          </GlassButton>
        </div>
      </div>

      {/* Analytics Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Employees */}
        <GlassCard id="stat-total-employees" className="p-5 flex items-center justify-between backdrop-blur-md bg-white/40 border border-slate-200-50">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-500 font-semibold">{isAr ? "إجمالي الموظفين" : "Total Employees"}</span>
            <span className="text-2xl font-bold text-slate-800">{totalEmployeesCount}</span>
            <span className="text-[10px] text-slate-400 font-medium">
              {isAr ? `منهم ${activeEmployeesCount} على رأس عملهم` : `${activeEmployeesCount} are active`}
            </span>
          </div>
          <div className="p-3.5 bg-blue-100/60 text-blue-700 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
        </GlassCard>

        {/* Active Employees */}
        <GlassCard id="stat-active-employees" className="p-5 flex items-center justify-between backdrop-blur-md bg-white/40 border border-slate-200-50">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-500 font-semibold">{isAr ? "الموظفون النشطون" : "Active Roster"}</span>
            <span className="text-2xl font-bold text-emerald-700">{activeEmployeesCount}</span>
            <span className="text-[10px] text-slate-400 font-medium">
              {isAr ? "مؤهلين لاستلام الرواتب هذا الشهر" : "Eligible for monthly salaries"}
            </span>
          </div>
          <div className="p-3.5 bg-emerald-100/60 text-emerald-700 rounded-xl">
            <Briefcase className="w-6 h-6" />
          </div>
        </GlassCard>

        {/* Base Monthly Payroll Run */}
        <GlassCard id="stat-payroll-budget" className="p-5 flex items-center justify-between backdrop-blur-md bg-white/40 border border-slate-200-50">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-500 font-semibold">{isAr ? "مشغل الرواتب الشهري الأساسي" : "Monthly Payroll Budget"}</span>
            <span className="text-2xl font-bold text-slate-800">
              {totalMonthlyPayrollRun.toLocaleString()} <span className="text-sm font-semibold">{settings.currency}</span>
            </span>
            <span className="text-[10px] text-slate-400 font-medium">
              {isAr ? "مجموع الرواتب الثابتة النشطة" : "Total standard base wages"}
            </span>
          </div>
          <div className="p-3.5 bg-purple-100/60 text-purple-700 rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
        </GlassCard>

        {/* Actual paid last 30 days */}
        <GlassCard id="stat-actual-disbursed" className="p-5 flex items-center justify-between backdrop-blur-md bg-white/40 border border-slate-200-50">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-500 font-semibold">{isAr ? "المدفوع الفعلي (30 يوم)" : "Actual Paid (Last 30 Days)"}</span>
            <span className="text-2xl font-bold text-amber-700">
              {actualPaid30Days.toLocaleString()} <span className="text-sm font-semibold">{settings.currency}</span>
            </span>
            <span className="text-[10px] text-slate-400 font-medium font-mono text-center">
              {isAr ? "رواتب + سلف ومكافآت مخصومة" : "Wages, advances & bonuses"}
            </span>
          </div>
          <div className="p-3.5 bg-amber-100/60 text-amber-700 rounded-xl">
            <Coins className="w-6 h-6" />
          </div>
        </GlassCard>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200/60">
        <button
          onClick={() => setActiveTab("directory")}
          className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 -mb-px ${
            activeTab === "directory"
              ? "border-emerald-600 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {isAr ? "🗂️ ملف الموظفين والوظائف" : "🗂️ Employee Directory"}
        </button>
        <button
          onClick={() => setActiveTab("ledger")}
          className={`px-5 py-3 font-semibold text-sm transition-all border-b-2 -mb-px ${
            activeTab === "ledger"
              ? "border-emerald-600 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {isAr ? "💸 كشف المقبوضات وصرف الرواتب والسلف" : "💸 Salaries & Advance Ledger"}
        </button>
      </div>

      {/* TAB 1: Employees Directory */}
      {activeTab === "directory" && (
        <div className="flex flex-col gap-4">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className={`absolute ${isAr ? "right-3" : "left-3"} top-3.5 w-4 h-4 text-slate-400`} />
              <input
                type="text"
                className={`w-full bg-white/85 border border-slate-200/80 rounded-xl ${isAr ? "pr-10 pl-4" : "pl-10 pr-4"} py-3 text-sm focus:outline-none focus:border-emerald-500`}
                placeholder={isAr ? "البحث بالاسم، الهاتف، المسمى الوظيفي..." : "Search by name, phone, title..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Table Container */}
          <GlassCard id="employees-grid-wrapper" className="overflow-x-auto bg-white/70 shadow-sm border border-slate-200/50 rounded-2xl w-full">
            <table className="w-full min-w-[950px] text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="px-5 py-3.5 pr-6 whitespace-nowrap">{isAr ? "اسم الموظف" : "Name"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "الوظيفة / المسمى الوظيفي" : "Role"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "الهاتف" : "Phone"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "الراتب الأساسي" : "Base Salary"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "تاريخ التعيين" : "Hire Date"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "الحالة" : "Status"}</th>
                  <th className="px-5 py-3.5 pl-6 text-center whitespace-nowrap">{isAr ? "الإجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                      {isAr ? "لا يوجد موظفون بالمعايير المحددة." : "No employees found with the criteria specified."}
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-white/50 transition-colors">
                      <td className="px-5 py-4 pr-6 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 text-sm">{emp.name}</span>
                          {emp.email && <span className="text-[10px] font-mono font-medium text-slate-400 mt-0.5">{emp.email}</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-700 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-emerald-600/70 shrink-0" />
                          <span>{emp.role}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-600 font-medium whitespace-nowrap">{emp.phone}</td>
                      <td className="px-5 py-4 text-slate-950 font-bold whitespace-nowrap">
                        {emp.baseSalary.toLocaleString()} {settings.currency}
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-500 font-medium whitespace-nowrap">{emp.hireDate}</td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          emp.status === "active" 
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/50" 
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}>
                          {emp.status === "active" ? (
                            <>
                              <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? "نشط" : "Active"}</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? "موقف" : "Inactive"}</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-4 pl-6 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openAddPaymentModal(emp.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-bold transition-all border border-emerald-200 whitespace-nowrap"
                            title={isAr ? "صرف راتب أو سلفة مالية" : "Disburse payment or advance"}
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            <span>{isAr ? "صرف مالي" : "Disburse"}</span>
                          </button>
                          
                          <button
                            onClick={() => openEditEmployeeModal(emp)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-200"
                            title={isAr ? "تعديل البيانات" : "Edit File"}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          
                          <button
                            onClick={() => handleDeleteEmployeeClick(emp.id)}
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200"
                            title={isAr ? "حذف الموظف" : "Delete Employee"}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </GlassCard>
        </div>
      )}

      {/* TAB 2: Salaries & Advance Ledger */}
      {activeTab === "ledger" && (
        <div className="flex flex-col gap-4 animate-fade-in text-right">
          {/* Controls & Helpers Row */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-white/40 p-4 border border-slate-200/40 rounded-2xl">
            <div className="relative">
              <Search className={`absolute ${isAr ? "right-3" : "left-3"} top-3 w-4 h-4 text-slate-400`} />
              <input
                type="text"
                className={`w-full bg-white border border-slate-200/80 rounded-xl ${isAr ? "pr-10 pl-4" : "pl-10 pr-4"} py-2 text-xs focus:outline-none focus:border-emerald-500`}
                placeholder={isAr ? "البحث باسم الموظف أو الملاحظات..." : "Search employee or notes..."}
                value={ledgerSearchTerm}
                onChange={(e) => setLedgerSearchTerm(e.target.value)}
              />
            </div>

            <div>
              <select
                className="w-full bg-white border border-slate-200/80 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-emerald-500 text-slate-700"
                value={ledgerEmployeeFilter}
                onChange={(e) => setLedgerEmployeeFilter(e.target.value)}
              >
                <option value="">{isAr ? "حسب الموظف (الكل)" : "Filter by Employee (All)"}</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
            </div>

            <div>
              <select
                className="w-full bg-white border border-slate-200/80 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-emerald-500 text-slate-700"
                value={ledgerTypeFilter}
                onChange={(e) => setLedgerTypeFilter(e.target.value)}
              >
                <option value="">{isAr ? "بند الصرف (الكل)" : "Payment Type (All)"}</option>
                <option value="salary">{isAr ? "راتب شهري" : "Monthly Salary"}</option>
                <option value="advance">{isAr ? "سلفة مالية" : "Salary Advance"}</option>
                <option value="bonus">{isAr ? "مكافأة / حافز" : "Bonus / Incentive"}</option>
                <option value="deduction">{isAr ? "خصم مالي" : "Deduction"}</option>
              </select>
            </div>

            <div className="flex items-center justify-end font-semibold text-xs text-slate-500 font-mono">
              {isAr ? `مطابقة ${filteredPayments.length} قيد محاسبي` : `Matched ${filteredPayments.length} entries`}
            </div>
          </div>

          {/* Ledger Table Wrapper */}
          <GlassCard id="ledger-table-wrapper" className="overflow-x-auto bg-white/70 shadow-sm border border-slate-200/50 rounded-2xl w-full">
            <table className="w-full min-w-[1100px] text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="px-5 py-3.5 pr-6 whitespace-nowrap">{isAr ? "مستلم الدفعة (الموظف)" : "Employee Name"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "نوع الدفعة" : "Payment Type"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "المبلغ المتلقى" : "Amount Paid"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "مكان السحب (مصدر التمويل)" : "Payment Source"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "التاريخ والوقت" : "Disbursement Date"}</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">{isAr ? "ملاحظات وتفاصيل الصرف" : "Notes"}</th>
                  <th className="px-5 py-3.5 pl-6 text-center whitespace-nowrap">{isAr ? "الإجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                      {isAr 
                        ? "لم يتم تسجيل أي عمليات رواتب أو سلف للمطابقة حسب الفلاتر الحالية." 
                        : "No wage disbursments logged according to current filters."
                      }
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-white/50 transition-colors">
                      <td className="px-5 py-4 pr-6 whitespace-nowrap">
                        <span className="font-bold text-slate-800">{pay.employeeName}</span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-0.5 border rounded-lg text-xs font-semibold ${getTypeBadgeClass(pay.type)}`}>
                          {getTypeLabel(pay.type)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-emerald-800 font-bold text-base whitespace-nowrap">
                        {pay.amount.toLocaleString()} {settings.currency}
                      </td>
                      <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                        <span className="px-2.5 py-1 bg-slate-100/80 rounded-xl text-xs font-medium border border-slate-200">
                          {getSourceLabel(pay.paymentSource)}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-slate-500 font-medium text-xs whitespace-nowrap">
                        {new Date(pay.date).toLocaleString(isAr ? "ar-EG" : "en-US")}
                      </td>
                      <td className="px-5 py-4 text-slate-500 font-medium max-w-xs truncate" title={pay.notes}>
                        {pay.notes || <span className="text-slate-300">---</span>}
                      </td>
                      <td className="px-5 py-4 pl-6 text-center whitespace-nowrap">
                        <button
                          onClick={() => handleDeletePaymentClick(pay.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200"
                          title={isAr ? "حذف القيد المالي واللغاء السحب" : "Delete and Refund Ledger"}
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </GlassCard>
        </div>
      )}

      {/* ---------------------------
          MODAL 1: Add/Edit Employee
         --------------------------- */}
      {isEmployeeModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-6 shadow-2xl w-full max-w-lg border border-slate-150 relative text-right font-sans"
            dir={isAr ? "rtl" : "ltr"}
          >
            <div className="flex justify-between items-center border-b pb-4 mb-4">
              <h3 className="text-lg font-bold text-slate-800">
                {selectedEmployeeForEdit 
                  ? (isAr ? "📝 تعديل بيانات الموظف" : "📝 Edit Employee Details")
                  : (isAr ? "👤 إضافة موظف جديد للمشتل" : "👤 Add New nursery Employee")
                }
              </h3>
              <button 
                onClick={() => setIsEmployeeModalOpen(false)}
                className="p-1 px-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="flex flex-col gap-4">
              <div>
                <GlassInput
                  id="emp-name-input"
                  label={isAr ? "اسم الموظف الكامل" : "Full Employee Name"}
                  placeholder={isAr ? "مثال: عبدالمحسن الحربي" : "e.g. John Doe"}
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  error={formErrors.name}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <GlassInput
                  id="emp-phone-input"
                  label={isAr ? "رقم الجوال" : "Mobile Phone"}
                  placeholder="e.g. 055xxxxxxx"
                  value={empPhone}
                  onChange={(e) => setEmpPhone(e.target.value)}
                  error={formErrors.phone}
                  required
                />
                <GlassInput
                  id="emp-email-input"
                  label={isAr ? "البريد الإلكتروني (اختياري)" : "Email Address (Optional)"}
                  placeholder="e.g. name@example.com"
                  value={empEmail}
                  type="email"
                  onChange={(e) => setEmpEmail(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <GlassInput
                  id="emp-role-input"
                  label={isAr ? "المسمى الوظيفي والمسؤولية" : "Job Role / Responsibility"}
                  placeholder={isAr ? "مثال: مهندس زراعي، كاشير، حارس..." : "e.g. Agronomist, Cashier"}
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  error={formErrors.role}
                  required
                />
                
                <GlassInput
                  id="emp-salary-input"
                  label={isAr ? "الراتب الأساسي الشهري ثابت" : "Monthly Fixed Base Salary"}
                  placeholder="e.g. 5000"
                  type="number"
                  value={empBaseSalary}
                  onChange={(e) => setEmpBaseSalary(e.target.value)}
                  error={formErrors.salary}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <GlassInput
                  id="emp-hiredate-input"
                  label={isAr ? "تاريخ مباشرة العمل والتعيين" : "Hire & Start Date"}
                  type="date"
                  value={empHireDate}
                  onChange={(e) => setEmpHireDate(e.target.value)}
                  required
                />

                <div className="flex flex-col gap-1.5 w-full">
                  <label className="text-xs font-semibold text-slate-700 px-1">
                    {isAr ? "حالة العمل" : "Employment Status"}
                  </label>
                  <select
                    className="w-full bg-slate-100/50 hover:bg-slate-100/80 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none"
                    value={empStatus}
                    onChange={(e) => setEmpStatus(e.target.value as any)}
                  >
                    <option value="active">{isAr ? "نشط ومداوم" : "Active & Working"}</option>
                    <option value="inactive">{isAr ? "موقوف أو مغادر" : "Suspended / Left"}</option>
                  </select>
                </div>
              </div>

              {/* Action layout */}
              <div className="flex justify-end gap-3 border-t pt-4 mt-2">
                <GlassButton id="emp-form-cancel" type="button" onClick={() => setIsEmployeeModalOpen(false)}>
                  {t("cancel")}
                </GlassButton>
                <GlassButton id="emp-form-save" type="submit" variant="primary">
                  {t("save")}
                </GlassButton>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ---------------------------
          MODAL 2: Add Salary/Loan Payment
         --------------------------- */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-6 shadow-2xl w-full max-w-lg border border-slate-150 relative text-right font-sans"
            dir={isAr ? "rtl" : "ltr"}
          >
            <div className="flex justify-between items-center border-b pb-4 mb-4">
              <h3 className="text-lg font-bold text-slate-800">
                {isAr ? "💸 صرف دفعة مالية وسحوبات موظف" : "💸 Disburse salary / Payment Loan"}
              </h3>
              <button 
                onClick={() => setIsPaymentModalOpen(false)}
                className="p-1 px-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            {employees.length === 0 ? (
              <div className="py-6 text-center text-slate-500 text-sm">
                {isAr 
                  ? "⚠️ يجب عليك إضافة موظف واحد على الأقل أولاً لتتمكن من صرف الرواتب والسلف!" 
                  : "⚠️ Please register an employee first to disburse salaries or loans!"
                }
              </div>
            ) : (
              <form onSubmit={handleSavePayment} className="flex flex-col gap-4">
                {/* Employee select */}
                <div className="flex flex-col gap-1.5 w-full">
                  <label className="text-xs font-semibold text-slate-700 px-1">
                    {isAr ? "الموظف المستفيد" : "Beneficiary Employee"}
                  </label>
                  <select
                    className="w-full bg-slate-100/50 hover:bg-slate-100/80 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none"
                    value={payEmployeeId}
                    onChange={(e) => setPayEmployeeId(e.target.value)}
                    required
                  >
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.role}) - {isAr ? "الراتب" : "Salary"}: {emp.baseSalary} {settings.currency}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Amount */}
                  <GlassInput
                    id="pay-amount-input"
                    label={isAr ? "المبلغ المصروف" : "Amount to Disburse"}
                    placeholder="e.g. 2500"
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    error={payErrors.amount}
                    required
                  />

                  {/* Payment Type */}
                  <div className="flex flex-col gap-1.5 w-full">
                    <label className="text-xs font-semibold text-slate-700 px-1">
                      {isAr ? "نوع الصرف / البند" : "Payment Disbursement Type"}
                    </label>
                    <select
                      className="w-full bg-slate-100/50 hover:bg-slate-100/80 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none"
                      value={payType}
                      onChange={(e) => setPayType(e.target.value as any)}
                    >
                      <option value="salary">{isAr ? "راتب شهري" : "Monthly Salary"}</option>
                      <option value="advance">{isAr ? "سلفة مالية" : "Salary Advance"}</option>
                      <option value="bonus">{isAr ? "مكافأة / حافز" : "Bonus / Incentive"}</option>
                      <option value="deduction">{isAr ? "خصم مالي" : "Deduction"}</option>
                    </select>
                  </div>
                </div>

                {/* CRITICAL: Payment Source Choice */}
                <div className="flex flex-col gap-1.5 w-full border border-slate-100 p-3 bg-slate-50/50 rounded-2xl">
                  <label className="text-xs font-bold text-slate-700 px-1 mb-1 flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-emerald-600" />
                    <span>{isAr ? "مكان السحب (مصدر تمويل الدفعة)" : "Fund Resource (Deduct balance from)"}</span>
                  </label>
                  <select
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none font-semibold text-emerald-800"
                    value={paySource}
                    onChange={(e) => setPaySource(e.target.value as any)}
                  >
                    <option value="cashier">💵 {isAr ? "درج الكاشير (الكاش المتوفر)" : "Cashier Register Drawer"}</option>
                    <option value="vault">🔒 {isAr ? "صندوق الخزنة (الخزنة الفرعية/الرئيسية)" : "Main Safe Vault Room"}</option>
                    <option value="bank">🏦 {isAr ? "الحساب البنكي (البنك / الشبكة)" : "Active Bank Account"}</option>
                    <option value="check">📜 {isAr ? "شيك وارد (تظهير شيك)" : "Endorse Income Check"}</option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 px-1 font-medium">
                    {isAr 
                      ? "⚠️ سيؤدي اختيار مصدر التمويل إلى خصم المبلغ المصروف تلقائياً من تقرير تصفية الكاش أو رصيد الخزنة أو البنك أو الشيكات في كشف الجرد والمطابقة!"
                      : "⚠️ Choosing the payment source will automatically deduct other balances when reconciling!"
                    }
                  </span>
                </div>

                {paySource === "check" && (
                  <div className="flex flex-col gap-1 w-full text-xs font-bold text-slate-500 text-right">
                    <label className="mb-1 px-1">{isAr ? "اختر الشيك الوارد: *" : "Select Check: *"}</label>
                    <select
                      value={paySelectedCheckId}
                      onChange={(e) => setPaySelectedCheckId(e.target.value)}
                      className="w-full p-2.5 border border-blue-200 bg-blue-50 focus:border-blue-500 rounded-xl text-xs font-bold outline-none"
                    >
                      <option value="">{isAr ? "-- اختر شيك --" : "-- Select --"}</option>
                      {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING").map(c => (
                        <option key={c.id} value={c.id}>
                          شيك رقم: {c.checkNumber} | بنك: {c.bankName} | مبلغ: {c.amount}
                        </option>
                      ))}
                    </select>
                    {payErrors.paySource && <span className="text-rose-500 text-[10px] px-1">{payErrors.paySource}</span>}
                    {checks.filter(c => c.type === "INCOMING" && c.status === "PENDING" && c.amount >= (parseFloat(payAmount) || 0)).length === 0 && (
                        <span className="text-rose-500 text-[10px] font-bold px-1">{isAr ? "لا توجد شيكات واردة معلقة تغطي هذا المبلغ." : "No incoming pending checks cover this amount."}</span>
                    )}
                  </div>
                )}

                {/* Notes */}
                <GlassInput
                  id="pay-notes-input"
                  label={isAr ? "ملاحظات وتفاصيل الدفعة" : "Disbursement Details & Notes"}
                  placeholder={isAr ? "مثال: دفعة راتب شهر يونيو 2026، سلفة طارئة لشراء أغراض..." : "e.g. Salary pay of June 2026..."}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />

                {/* Action layout */}
                <div className="flex justify-end gap-3 border-t pt-4 mt-2">
                  <GlassButton id="pay-form-cancel" type="button" onClick={() => setIsPaymentModalOpen(false)}>
                    {t("cancel")}
                  </GlassButton>
                  <GlassButton id="pay-form-save" type="submit" variant="primary">
                    {isAr ? "خصم وصرف الدفعة" : "Deduct & Disburse"}
                  </GlassButton>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </div>
  );
};
