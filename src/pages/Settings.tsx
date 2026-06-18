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
import { 
  Settings as SettingsIcon, Store, Phone, MapPin, 
  Percent, DollarSign, Printer, Check, Upload, Trash2, AlertTriangle, Database,
  Monitor, RefreshCw, LayoutGrid, Columns, Coins, User, Cloud, Cpu, Smartphone, HardDrive, Download, CheckCircle
} from "lucide-react";

export const Settings: React.FC = () => {
  const { settings, updateSettings, resetSystemForTesting, currentUser, updateUser } = usePos();
  const { t, language } = useLanguage();

  // Database encryption key (simple)
  const ENC_KEY = "pos_data_secret_2026";
  const encrypt = (str: string) => {
    try {
      const encoder = new TextEncoder();
      const utf8Bytes = encoder.encode(str);
      const encKeyBytes = encoder.encode(ENC_KEY);
      let binaryStr = '';
      for (let i = 0; i < utf8Bytes.length; i++) {
        const XORed = utf8Bytes[i] ^ encKeyBytes[i % encKeyBytes.length];
        binaryStr += String.fromCharCode(XORed);
      }
      return btoa(binaryStr);
    } catch (e) {
      console.error("Encryption error:", e);
      return "";
    }
  };
  const decrypt = (encryptedStr: string) => {
    try {
      const binaryStr = atob(encryptedStr);
      const encoder = new TextEncoder();
      const encKeyBytes = encoder.encode(ENC_KEY);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i) ^ encKeyBytes[i % encKeyBytes.length];
      }
      const decoder = new TextDecoder();
      return decoder.decode(bytes);
    } catch (e) {
      console.error("Decryption error:", e);
      return "";
    }
  };

  const backupKeys = [
    "pos_products", "pos_customers", "pos_suppliers", "pos_expenses", 
    "pos_sales", "pos_purchase_orders", "pos_settings", "pos_damaged_items", 
    "pos_users", "pos_shipping_orders", "pos_shipping_companies", 
    "pos_custom_categories", "pos_expense_categories"
  ];

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  const triggerToast = (message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Export JSON backup
  const handleBackup = () => {
    try {
      const backupData: any = {};
      backupKeys.forEach(key => {
        const item = localStorage.getItem(key);
        if (item) backupData[key] = JSON.parse(item);
      });

      const encryptedData = encrypt(JSON.stringify(backupData));
      if (!encryptedData) throw new Error("Failed to encrypt");
      const blob = new Blob([encryptedData], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `pos_backup_${new Date().toISOString().slice(0, 10)}.enc`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      // Save backup date
      localStorage.setItem('last_backup_date', new Date().toISOString());
      triggerToast("تم أخذ نسخة احتياطية وتصديرها بنجاح واكتمل حفظها كملف مشفر!", "success");
    } catch (e) {
      console.error("Backup failed:", e);
      triggerToast("عذراً، فشل تصدير النسخة الاحتياطية تلقائياً.", "error");
    }
  };

  // Import JSON backup
  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        let rawContent = (event.target?.result as string || "").trim();
        
        // Remove Byte Order Mark (BOM) if present
        if (rawContent.charCodeAt(0) === 0xFEFF) {
          rawContent = rawContent.slice(1);
        }
        rawContent = rawContent.trim();

        let backupData: any = null;

        // 1. محاولة قراءة الملف مباشرة كـ JSON غير مشفر
        if (rawContent.startsWith("{")) {
          try {
            backupData = JSON.parse(rawContent);
            console.log("Parsed raw JSON backup successfully.");
          } catch (e) {
            console.log("Not raw JSON, trying encryption check...");
          }
        }

        // 2. محاولة فك التشفير بالمفتاح الحالي
        if (!backupData) {
          const decryptedStr = decrypt(rawContent);
          if (decryptedStr) {
            try {
              let cleanedDec = decryptedStr.trim();
              if (cleanedDec.charCodeAt(0) === 0xFEFF) {
                cleanedDec = cleanedDec.slice(1);
              }
              backupData = JSON.parse(cleanedDec);
              console.log("Decrypted with main key successfully.");
            } catch (e) {
              console.log("Decryption succeeded but couldn't parse JSON, trying older keys...");
            }
          }
        }

        // 3. المحاولة الاحتياطية بمفاتيح التشفير القديمة (المفتاح القديم أو النسخ الأخرى)
        if (!backupData) {
          const tryDecryptWithKey = (str: string, key: string) => {
            try {
              const binaryStr = atob(str);
              const encoder = new TextEncoder();
              const encKeyBytes = encoder.encode(key);
              const bytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) {
                bytes[i] = binaryStr.charCodeAt(i) ^ encKeyBytes[i % encKeyBytes.length];
              }
              const decoder = new TextDecoder();
              return decoder.decode(bytes);
            } catch (e) {
              return "";
            }
          };

          const keysToTry = ["pos_data_secret_2026", "pos_data_secret", "pos_data_secret_2025", "pos_secret", "alhakora_secret", "secret", "pos_system"];
          for (const key of keysToTry) {
            const dec = tryDecryptWithKey(rawContent, key);
            if (dec && dec.trim().startsWith("{")) {
              try {
                let cleanedDec = dec.trim();
                if (cleanedDec.charCodeAt(0) === 0xFEFF) {
                  cleanedDec = cleanedDec.slice(1);
                }
                backupData = JSON.parse(cleanedDec);
                console.log(`Successfully parsed with backup key: ${key}`);
                break;
              } catch (e) {
                // Continue checking other keys
              }
            }
          }
        }

        if (!backupData) {
          throw new Error("تعذر فك تشفير الملف أو قراءته كملف صحيح. قد يكون مشفراً بمفتاح غير معروف.");
        }

        // استخراج البيانات المضمنة داخل ICD (لو توفرت) لضمان التوافق التام مع النسخة القديمة للتطبيق
        if (backupData && backupData.ICD) {
          let icdData = backupData.ICD;
          if (typeof icdData === "string") {
            try {
              icdData = JSON.parse(icdData);
            } catch (e) {
              console.log("Could not parse ICD string as JSON, trying decryption...");
              const decryptedIcd = decrypt(icdData);
              if (decryptedIcd) {
                try {
                  icdData = JSON.parse(decryptedIcd);
                } catch (e2) {}
              }
            }
          }
          if (icdData && typeof icdData === "object") {
            backupData = { ...backupData, ...icdData };
            console.log("Successfully extracted nested data from ICD container.");
          }
        }
        
        // Validate structure after unpacking ICD
        const keysFound = Object.keys(backupData);
        const isValid = keysFound.some(key => backupKeys.includes(key));
        if (!isValid) {
          throw new Error(`الملف لا يحتوي على مفاتيح النظام المطلوبة. المفاتيح المتوفرة فيه: [${keysFound.slice(0, 3).join(", ")}]`);
        }

        // حفظ البيانات المسترجعة في localStorage بشكل ذكي لمنع الفساد أو التكرار غير المرغوب
        Object.keys(backupData).forEach(key => {
          if (backupKeys.includes(key)) {
            const val = backupData[key];
            if (typeof val === "string") {
              const trimmed = val.trim();
              if ((trimmed.startsWith("[") && trimmed.endsWith("]")) || (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
                localStorage.setItem(key, trimmed);
              } else {
                localStorage.setItem(key, val);
              }
            } else if (val !== undefined && val !== null) {
              localStorage.setItem(key, JSON.stringify(val));
            }
          }
        });
        triggerToast("تم استعادة النسخة الاحتياطية بنجاح! سيتم إعادة تحميل الصفحة للتطبيق حالاً.", "success");
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } catch (err: any) {
        console.error("Restore failed:", err);
        const errorMsg = err?.message || "تنسيق غير مدعوم أو تالف";
        triggerToast(`عذراً، فشل استعادة البيانات: ${errorMsg}`, "error");
      }
    };
    reader.readAsText(file);
  };

  const getLocalStorageUsageForUI = () => {
    let totalBytes = 0;
    const details: { label: string; key: string; sizeKb: number }[] = [];
    const keysMap: { [key: string]: string } = {
      "pos_products": "المنتجات والمخزون",
      "pos_sales": "المبيعات والفواتير",
      "pos_expenses": "سجل المصاريف",
      "pos_customers": "قاعدة العملاء والديون",
      "pos_suppliers": "الموردين والمدفوعات",
      "pos_purchase_orders": "طلبات الشراء والمخزن",
      "pos_damaged_items": "التالف والمفقود",
      "pos_settings": "إعدادات النظام العامة",
      "pos_users": "حسابات الكاشير والموظفين",
      "pos_shipping_orders": "شحنات بوالص التوصيل",
      "pos_shipping_companies": "شركات الشحن والمطابقة",
      "pos_custom_categories": "التصنيفات المخصصة",
      "pos_expense_categories": "تصنيفات المصاريف",
      "pos_checks": "الشيكات والأوراق المالية",
      "pos_employee_payments": "رواتب ومستحقات الموظفين"
    };

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("pos_") || key === "last_backup_date")) {
        const val = localStorage.getItem(key) || "";
        const size = (key.length + val.length) * 2;
        totalBytes += size;
        if (keysMap[key]) {
          details.push({
            label: keysMap[key],
            key,
            sizeKb: parseFloat((size / 1024).toFixed(1))
          });
        }
      }
    }

    details.sort((a, b) => b.sizeKb - a.sizeKb);
    return {
      totalMb: parseFloat((totalBytes / (1024 * 1024)).toFixed(3)),
      totalKb: parseFloat((totalBytes / 1024).toFixed(1)),
      percent: Math.min(100, parseFloat(((totalBytes / (5 * 1024 * 1024)) * 100).toFixed(2))),
      details
    };
  };

  const [activePortabilityTab, setActivePortabilityTab] = useState<"diagnostic" | "packaging" | "sync">("diagnostic");
  const [storageStats, setStorageStats] = useState(getLocalStorageUsageForUI);

  const refreshStorageStats = () => {
    setStorageStats(getLocalStorageUsageForUI());
  };

  // Settings states
  const [storeName, setStoreName] = useState(settings.storeName);
  const [storePhone, setStorePhone] = useState(settings.storePhone);
  const [storeAddress, setStoreAddress] = useState(settings.storeAddress);
  const [taxRate, setTaxRate] = useState(settings.taxRate.toString());
  const [currency, setCurrency] = useState(settings.currency);
  const [printMode, setPrintMode] = useState(settings.printMode);
  const [logo, setLogo] = useState(settings.storeLogo || "");
  const [googleSheetIdInput, setGoogleSheetIdInput] = useState(settings.googleSheetId || "");
  const [enableCloudSync, setEnableCloudSync] = useState(!!settings.enableCloudSync);
  const [cloudSyncCode, setCloudSyncCode] = useState(settings.cloudSyncCode || "");
  const [currentUserFullName, setCurrentUserFullName] = useState(currentUser?.fullName || "");

  // Multi-currency auxiliary states
  const [enableMultiCurrency, setEnableMultiCurrency] = useState(!!settings.enableMultiCurrency);
  const [foreignCurrency, setForeignCurrency] = useState(settings.foreignCurrency || "USD");
  const [exchangeRate, setExchangeRate] = useState((settings.exchangeRate || 3.75).toString());
  const [foreignCurrenciesList, setForeignCurrenciesList] = useState(() => {
    if (settings.foreignCurrenciesList && settings.foreignCurrenciesList.length > 0) {
      return settings.foreignCurrenciesList;
    }
    return [
      { code: "JOD", symbol: "JD", nameAr: "دينار أردني", rate: 5.15, enabled: true },
      { code: "USD", symbol: "$", nameAr: "دولار أمريكي", rate: 3.65, enabled: true },
      { code: "EUR", symbol: "€", nameAr: "يورو أوروبي", rate: 3.90, enabled: true }
    ];
  });
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [rateError, setRateError] = useState("");

  const handleFetchExchangeRate = async () => {
    setIsFetchingRate(true);
    setRateError("");
    try {
      const fromCurr = foreignCurrency.trim().toUpperCase();
      const toCurr = currency.trim().toUpperCase();
      
      const response = await fetch(`https://open.er-api.com/v6/latest/${fromCurr}`);
      if (!response.ok) {
        throw new Error("فشل الاتصال بخادم أسعار الصرف الإلكتروني");
      }
      const data = await response.json();
      if (data && data.rates && data.rates[toCurr]) {
        const rate = data.rates[toCurr];
        setExchangeRate(rate.toString());
        triggerToast(`تم تحديث السعر تلقائياً: 1 ${fromCurr} = ${rate} ${toCurr}`, "success");
      } else {
        throw new Error(`تعذر العثور على سعر للأزواج ${fromCurr}/${toCurr}`);
      }
    } catch (err: any) {
      console.error(err);
      setRateError(err.message || "فشل الاتصال بالإنترنت.");
      triggerToast("حدث خطأ أثناء الاتصال بالإنترنت لجلب سعر الصرف اللحظي.", "error");
    } finally {
      setIsFetchingRate(false);
    }
  };

  const handleFetchAllRates = async () => {
    setIsFetchingRate(true);
    setRateError("");
    try {
      const mainCurr = currency.trim().toUpperCase();
      const response = await fetch(`https://open.er-api.com/v6/latest/${mainCurr}`);
      if (!response.ok) {
        throw new Error("فشل الاتصال بخادم أسعار الصرف الإلكتروني");
      }
      const data = await response.json();
      if (data && data.rates) {
        const updatedList = foreignCurrenciesList.map(item => {
          const rateFromMain = data.rates[item.code];
          if (rateFromMain) {
            const rawRate = 1 / rateFromMain;
            const roundedRate = Math.round(rawRate * 1000) / 1000; // 3 decimal places
            return { ...item, rate: roundedRate };
          }
          return item;
        });
        setForeignCurrenciesList(updatedList);
        triggerToast("تم تحديث أسعار التحويل الفعليّة لكل العملات بنجاح من الإنترنت!", "success");
      } else {
        throw new Error("تعذر قراءة أسعار الصرف للعملة المحددة.");
      }
    } catch (err: any) {
      console.error(err);
      setRateError(err.message || "فشل الاتصال بالإنترنت.");
      triggerToast("حدث خطأ أثناء الاتصال بالإنترنت لجلب أسعار التحويل اللحظية.", "error");
    } finally {
      setIsFetchingRate(false);
    }
  };

  const extractSheetId = (input: string): string => {
    if (!input) return "";
    const trimmed = input.trim();
    const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (match && match[1]) {
      return match[1];
    }
    return trimmed;
  };

  // Custom rich modal states for iframe compatibility
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showResetSuccess, setShowResetSuccess] = useState(false);
  const [resetPassword, setResetPassword] = useState("");
  const [resetError, setResetError] = useState("");

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogo(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeLogo = () => {
    setLogo("");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSheetId = extractSheetId(googleSheetIdInput);
    updateSettings({
      ...settings,
      storeName: storeName.trim(),
      storePhone: storePhone.trim(),
      storeAddress: storeAddress.trim(),
      taxRate: Number(taxRate),
      currency: currency.trim() || "ILS",
      printMode,
      storeLogo: logo || undefined,
      googleSheetId: cleanSheetId,
      enableMultiCurrency,
      enableCloudSync,
      cloudSyncCode: cloudSyncCode.trim(),
      foreignCurrency: foreignCurrency.trim() || "USD",
      exchangeRate: parseFloat(exchangeRate) || 1,
      foreignCurrenciesList
    });
    setGoogleSheetIdInput(cleanSheetId); // عرض المعرّف النظيف فقط للمستخدم للتأكيد
    triggerToast(t("success") || "تم حفظ جميع الإعدادات وتحديث رابط التزامن بنجاح!", "success");
  };

  return (
    <>
      <form onSubmit={handleSave} className="flex flex-col gap-6 p-1">
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* LEFT COLUMN: Store Identity Form (2 Columns) */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <GlassCard id="settings-store-details-card" className="flex flex-col gap-5">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <Store className="w-5 h-5 text-blue-500" />
              <h3 className="text-base font-bold text-slate-800">{t("setStoreDetails")}</h3>
            </div>

            <div className="flex flex-col gap-4">
              <GlassInput 
                id="setting-store-name-input"
                label={t("setStoreName")}
                placeholder="مثال: بقالة وصيدلية المبيعات الذهبية"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <GlassInput 
                  id="setting-store-phone-input"
                  label={t("setStorePhone")}
                  placeholder="e.g. +966..."
                  value={storePhone}
                  onChange={(e) => setStorePhone(e.target.value)}
                  required
                />
                
                <GlassInput 
                  id="setting-store-address-input"
                  label={t("setStoreAddress")}
                  placeholder="e.g. الرياض..."
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  required
                />
              </div>
            </div>
          </GlassCard>

          {/* Active User Settings */}
          <GlassCard id="settings-user-profile-card" className="flex flex-col gap-5">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <User className="w-5 h-5 text-emerald-500" />
              <h3 className="text-base font-bold text-slate-800">تعديل اسم المستخدم الحالي (Active User Profile)</h3>
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <GlassInput 
                  id="setting-user-fullname-input"
                  label={language === "ar" ? "الاسم الحالي بالكامل للموظف" : "Current Employee Full Name"}
                  placeholder="مثال: عبدالرحمن الحربي"
                  value={currentUserFullName}
                  onChange={(e) => setCurrentUserFullName(e.target.value)}
                />
                <GlassButton
                  id="save-user-profile"
                  type="button"
                  onClick={() => {
                    if (currentUserFullName.trim() && currentUser) {
                      updateUser({
                        ...currentUser,
                        fullName: currentUserFullName.trim()
                      });
                      triggerToast(language === "ar" ? "تم تحديث اسم الموظف الحالي بنجاح!" : "Employee name updated successfully!", "success");
                    }
                  }}
                  variant="secondary"
                  className="h-11 font-bold flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4 text-emerald-500" />
                  <span>{language === "ar" ? "تحديث الاسم" : "Update Name"}</span>
                </GlassButton>
              </div>
            </div>
          </GlassCard>

          {/* System Tax Rules, Currency Configurations */}
          <GlassCard id="settings-financials-card" className="flex flex-col gap-5">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <Percent className="w-5 h-5 text-indigo-500" />
              <h3 className="text-base font-bold text-slate-800">الضوابط والعملة (System Compliance & Currencies)</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <GlassInput 
                id="setting-tax-rate-input"
                type="text"
                inputMode="decimal"
                label={t("setTaxDefaultRate")}
                value={taxRate}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "" || /^\d*\.?\d*$/.test(val)) {
                    setTaxRate(val);
                  }
                }}
                required
              />

              <div className="flex flex-col gap-1.5 text-xs font-bold text-slate-500">
                <label className="px-1">{t("currency")}</label>
                <select
                  id="setting-currency-selector"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full bg-slate-100/40 hover:bg-slate-100/60 border border-slate-200/50 rounded-xl px-4 py-2 text-slate-700 outline-none focus:bg-white focus:border-blue-400 transition-all font-bold text-xs"
                >
                  <option value="SAR">SAR (ريال سعودي)</option>
                  <option value="USD">USD ($ دولار أمريكي)</option>
                  <option value="EGP">EGP (جنية مصري)</option>
                  <option value="AED">AED (درهم إماراتي)</option>
                  <option value="ILS">ILS (شيكل جديد)</option>
                  <option value="JOD">JOD (دينار أردني)</option>
                </select>
              </div>
            </div>

            {/* Multi-currency custom settings */}
            <div className="mt-2 pt-4 border-t border-slate-100 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-500" />
                    <span>تفعيل تعدد العملات (Multi-Currency Support)</span>
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">تحويل وعرض قيم المبيعات والسلة بعدة عملات أجنبية مفعلة بشكل لحظي</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input 
                    id="enable-multi-currency-switch"
                    type="checkbox" 
                    className="sr-only peer"
                    checked={enableMultiCurrency}
                    onChange={(e) => setEnableMultiCurrency(e.target.checked)}
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {enableMultiCurrency && (
                <div className="flex flex-col gap-4 p-4 bg-slate-100/30 rounded-2xl border border-slate-200/50" dir="rtl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 border-slate-200/50">
                    <span className="text-xs font-black text-slate-700">إدارة العملات الإضافية المدعومة ومعدلات التحويل</span>
                    <button
                      type="button"
                      onClick={handleFetchAllRates}
                      disabled={isFetchingRate}
                      className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-800 flex items-center gap-1.5 text-[11px] font-black transition-all disabled:opacity-50 cursor-pointer shadow-3xs"
                      title="جلب وتحديث أسعار الصرف لكل عملة مقابل الشيكل من خادم الأسعار العالمي"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isFetchingRate ? "animate-spin" : ""}`} />
                      <span>{isFetchingRate ? "جاري التحديث تلقائياً..." : "تحديث كافة الأسعار من الإنترنت تلقائياً"}</span>
                    </button>
                  </div>

                  {rateError && (
                    <div className="text-[11px] text-rose-600 font-extrabold bg-rose-50 p-2 rounded-xl border border-rose-100/50 flex items-center gap-1.5">
                      ⚠️ فشل جلب أسعار التحويل الفورية: {rateError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {foreignCurrenciesList.map((item, index) => (
                      <div 
                        key={item.code} 
                        className={`p-4 rounded-xl border transition-all duration-250 flex flex-col gap-3 ${
                          item.enabled 
                            ? 'bg-white border-blue-200/80 shadow-3xs' 
                            : 'bg-slate-50/75 border-slate-100/80 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={item.enabled}
                              onChange={(e) => {
                                const updated = [...foreignCurrenciesList];
                                updated[index] = { ...updated[index], enabled: e.target.checked };
                                setForeignCurrenciesList(updated);
                              }}
                              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                            />
                            <span className="text-xs font-black text-slate-800">{item.nameAr} ({item.code})</span>
                          </label>
                          <span className="text-sm font-bold text-slate-400">{item.symbol}</span>
                        </div>

                        {item.enabled && (
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[10px] font-bold text-slate-500">سعر الصرف لـ 1 {item.code} بـ {currency || "ILS"}</span>
                            <div className="relative flex items-center">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.rate}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                    const updated = [...foreignCurrenciesList];
                                    updated[index] = { ...updated[index], rate: parseFloat(val) || 0 };
                                    setForeignCurrenciesList(updated);
                                  }
                                }}
                                className="w-full bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-1.5 text-xs font-black text-slate-800 text-center outline-none focus:border-blue-400 focus:bg-white"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Complete System Database Reset Flow for Sandbox Testing */}
          <GlassCard id="settings-reset-card" className="flex flex-col gap-4 border border-rose-100 bg-rose-50/10">
            <div className="flex items-center gap-2.5 border-b border-rose-150 pb-3">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <h3 className="text-xs font-black text-rose-950 font-sans">أدوات فحص النظام وإعادة التهيئة (Advanced Database Sandbox)</h3>
            </div>
            
            <p className="text-[11px] text-rose-700 leading-relaxed font-sans">
              تهيئة النظام وتصفير الحسابات والكميات: تسمح لك هذه الأداة بمسح وتصفير كافة العمليات المسجلة محلياً (المبيعات، المشتريات، المصروفات، فواتير التوصيل، الخزنة الرئيسية) وإرجاع كميات المخزون للسلع بنسبة 0% لتتمكن من تجربة دورة المبيعات والتحصيل والشراء الجديدة بالكامل من الصفر دون أي بيانات متراكمة.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                id="reset-for-testing-btn"
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-black text-xs px-4 py-2.5 rounded-xl cursor-pointer shadow-sm shadow-rose-600/20 active:scale-95 transition-all text-center flex items-center gap-1.5 self-start font-sans"
              >
                <span>⚠️ إعادة تهيئة وتصفير النظام بالكامل</span>
              </button>
              <span className="text-[10px] text-slate-400 font-bold font-sans">يؤثر على: المبيعات، المشتريات، المصروفات، الخزائن، درج الكاشير والكميات.</span>
            </div>
          </GlassCard>

          <GlassCard id="settings-theme-card" className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <div className="w-5 h-5 rounded-full bg-indigo-500" />
              <h3 className="text-base font-bold text-slate-800">تخصيص المظهر (Theme)</h3>
            </div>
            
            <div className="flex gap-4">
              <label className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all ${settings.theme === 'classic' ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200'}`}>
                <input type="radio" name="theme" value="classic" checked={settings.theme === 'classic'} onChange={(e) => updateSettings({...settings, theme: 'classic'})} className="hidden"/>
                <div className="w-8 h-8 rounded-full bg-slate-800" />
                <span className="text-xs font-bold">كلاسيكي</span>
              </label>
              
              <label className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all ${settings.theme === 'earthy' ? 'border-amber-500 bg-amber-50' : 'border-slate-200'}`}>
                <input type="radio" name="theme" value="earthy" checked={settings.theme === 'earthy'} onChange={(e) => updateSettings({...settings, theme: 'earthy'})} className="hidden"/>
                <div className="w-8 h-8 rounded-full bg-amber-700" />
                <span className="text-xs font-bold">ترابي (Earthy)</span>
              </label>

              <label className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all ${settings.theme === 'acid' ? 'border-[#A3FF00] bg-slate-900' : 'border-slate-200'}`}>
                <input type="radio" name="theme" value="acid" checked={settings.theme === 'acid'} onChange={(e) => updateSettings({...settings, theme: 'acid'})} className="hidden"/>
                <div className="w-8 h-8 rounded-full bg-[#A3FF00]" />
                <span className={`text-xs font-bold ${settings.theme === 'acid' ? 'text-white' : ''}`}>حمضي (Acid)</span>
              </label>

              <label className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all ${settings.theme === 'dark' ? 'border-blue-500 bg-slate-900/40' : 'border-slate-200'}`}>
                <input type="radio" name="theme" value="dark" checked={settings.theme === 'dark'} onChange={(e) => updateSettings({...settings, theme: 'dark'})} className="hidden"/>
                <div className="w-8 h-8 rounded-full bg-slate-950 border border-slate-700" />
                <span className={`text-xs font-bold ${settings.theme === 'dark' ? 'text-slate-100' : ''}`}>داكن (Dark)</span>
              </label>
            </div>
          </GlassCard>

          <GlassCard id="settings-pos-style-card" className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <LayoutGrid className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-800">مظهر كروت السلع في نقطة البيع (POS Card Layout)</h3>
            </div>
            
            <p className="text-[11px] text-slate-500 leading-relaxed font-sans">
              اختر طريقة عرض المنتجات المفضلة لديك في شاشة الكاشير (POS):
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className={`flex gap-3.5 items-start p-4 rounded-2xl border-2 cursor-pointer transition-all ${(!settings.posViewStyle || settings.posViewStyle === 'classic') ? 'border-emerald-600 bg-emerald-500/5 shadow-xs' : 'border-slate-200 hover:bg-slate-50/50'}`}>
                <input 
                  type="radio" 
                  name="posViewStyle" 
                  value="classic" 
                  checked={!settings.posViewStyle || settings.posViewStyle === 'classic'} 
                  onChange={() => updateSettings({...settings, posViewStyle: 'classic'})} 
                  className="mt-1"
                />
                <div className="flex flex-col gap-1 text-right">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 font-sans">
                    <Columns className="w-4 h-4 text-emerald-600 shrink-0" />
                    كلاسيكي مع صور مصغرة (Classic Thumbnail)
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold leading-relaxed font-sans mt-1">
                    عرض المظهر السابق الجدير بالثقة: يعرض السلع بجانب صورتها المصغرة أو الرمز التعبيري والاسم والبيانات جنباً إلى جنب لتأكيد سريع وبصري.
                  </span>
                </div>
              </label>
              
              <label className={`flex gap-3.5 items-start p-4 rounded-2xl border-2 cursor-pointer transition-all ${(settings.posViewStyle === 'compact') ? 'border-emerald-600 bg-emerald-500/5 shadow-xs' : 'border-slate-200 hover:bg-slate-50/50'}`}>
                <input 
                  type="radio" 
                  name="posViewStyle" 
                  value="compact" 
                  checked={settings.posViewStyle === 'compact'} 
                  onChange={() => updateSettings({...settings, posViewStyle: 'compact'})} 
                  className="mt-1"
                />
                <div className="flex flex-col gap-1 text-right">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5 font-sans">
                    <LayoutGrid className="w-4 h-4 text-emerald-600 shrink-0" />
                    مدمج وأنيق بدون صور (Minimalist Grid)
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold leading-relaxed font-sans mt-1">
                    عرض السلعة بجمالية مبهرة ومساحة أوسع للاسم والسعر: يخفي كافة الصور بالكامل، ويركز على مظهر البيانات والخصائص مع زوايا زجاجية أنيقة.
                  </span>
                </div>
              </label>
            </div>
          </GlassCard>

          <GlassCard id="settings-google-sheets-card" className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <Database className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-800">مزامنة جوجل شيت (Google Sheets Sync)</h3>
            </div>
            
            <GlassInput
              label="رابط أو معرف ملف جوجل شيت (Spreadsheet Link or ID)"
              value={googleSheetIdInput}
              onChange={(e) => setGoogleSheetIdInput(e.target.value)}
              placeholder="ضع رابط ملف جدول البيانات أو الـ ID هنا..."
            />
            <p className="text-[11px] text-slate-500">
              * إذا وضعت رابط الملف كاملاً (URL)، سيقوم النظام باستخلاص الـ ID الخاص به تلقائياً عند حفظ الإعدادات.
            </p>
          </GlassCard>

          {/* Real-time Cloud Firestore Sync Card */}
          <GlassCard id="settings-cloud-sync-card" className="flex flex-col gap-4 border border-rose-100 bg-rose-50/5">
            <div className="flex items-center justify-between border-b border-rose-100 pb-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-5 h-5 text-rose-500 animate-pulse" />
                <h3 className="text-base font-bold text-slate-800">المزامنة السحابية الفورية (Real-time Cloud Sync)</h3>
              </div>
              <span className="bg-rose-500/10 text-rose-600 border border-rose-200/50 text-[10px] font-bold px-2 py-0.5 rounded-full font-mono">
                Firestore Engine
              </span>
            </div>

            <div className="flex flex-col gap-4">
              <label className="flex items-start gap-3 cursor-pointer py-1">
                <input
                  type="checkbox"
                  className="rounded border-slate-350 text-rose-600 focus:ring-rose-500 w-4 h-4 mt-0.5"
                  checked={enableCloudSync}
                  onChange={(e) => {
                    setEnableCloudSync(e.target.checked);
                    if (e.target.checked && !cloudSyncCode) {
                      // Autogenerate a secure neat code if empty
                      const randCode = "BOSTAN-" + Math.floor(1000 + Math.random() * 9000);
                      setCloudSyncCode(randCode);
                    }
                  }}
                />
                <div className="flex flex-col">
                  <span className="text-[13px] font-bold text-slate-700 leading-none">
                    تفعيل المزامنة الفورية مع الهواتف والأجهزة الأخرى
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium leading-relaxed font-sans mt-1">
                    بث واستقبال فوري لكافة المبيعات، المنتجات، المصاريف، والمخزون في جزء من الثانية مع الهواتف والأجهزة المحمولة المتصلة.
                  </span>
                </div>
              </label>

              {enableCloudSync && (
                <div className="flex flex-col gap-3.5 p-3 rounded-xl bg-orange-500/5 border border-orange-200/20">
                  <div className="flex flex-col md:flex-row gap-3 items-end">
                    <div className="flex-1">
                      <GlassInput
                        label="رمز المزامنة السحابية الموحد (Cloud Sync Code)"
                        value={cloudSyncCode}
                        onChange={(e) => setCloudSyncCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                        placeholder="ضع رمزاً موحداً مثلاً: BOSTAN-1234"
                      />
                    </div>
                    <GlassButton
                      type="button"
                      variant="secondary"
                      className="text-xs h-10 px-3 w-full md:w-auto"
                      onClick={() => {
                        const rand = "BOSTAN-" + Math.floor(10000 + Math.random() * 90000);
                        setCloudSyncCode(rand);
                      }}
                    >
                      توليد رمز عشوائي
                    </GlassButton>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed font-sans">
                    💡 **طريقة الربط الفوري**: انسخ هذا الرمز وافتح نفس لوحة الإعدادات هذه على هاتفك الذكي، ثم فعّل المزامنة السحابية الموحدة واكتب نفس هذا الرمز بدقة، ثم اضغط حفظ. ستصبح النسختان متزامنتين بلحظة واحدة!
                  </p>

                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100 mt-1 self-start font-sans">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    المحرك مستعد للاتصال والبث الفوري الآمن على قنوات Firestore
                  </div>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Desktop Instant Update & Sync Management */}
          <GlassCard id="settings-desktop-sync-card" className="flex flex-col gap-4 border border-indigo-100 bg-indigo-50/15">
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-indigo-100 pb-3 gap-2">
              <div className="flex items-center gap-2.5">
                <Monitor className="w-5 h-5 text-indigo-600 animate-pulse" />
                <h3 className="text-base font-bold text-slate-800">برنامج سطح المكتب وتطبيق الأندرويد (Portability & Hybrid Hub)</h3>
              </div>
              <div className="flex bg-slate-100/80 p-0.5 rounded-lg border border-slate-200/50 text-xs font-bold gap-1 font-sans">
                <button
                  type="button"
                  onClick={() => setActivePortabilityTab("diagnostic")}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${activePortabilityTab === "diagnostic" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
                >
                  📊 فحص التخزين
                </button>
                <button
                  type="button"
                  onClick={() => setActivePortabilityTab("packaging")}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${activePortabilityTab === "packaging" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
                >
                  💻 تصدير EXE
                </button>
                <button
                  type="button"
                  onClick={() => setActivePortabilityTab("sync")}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${activePortabilityTab === "sync" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
                >
                  📱 تطبيق الأندرويد
                </button>
              </div>
            </div>

            {activePortabilityTab === "diagnostic" && (
              <div className="flex flex-col gap-4.5 animate-fadeIn">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-700 font-bold">
                    <span className="flex items-center gap-1.5">
                      <HardDrive className="w-4 h-4 text-indigo-500 shrink-0" />
                      مؤشر صحة ومساحة التخزين المحلي (LocalStorage Health)
                    </span>
                    <span className="font-mono text-[11px] bg-slate-150 px-2 py-0.5 rounded-full text-indigo-800 font-bold">
                      {storageStats.totalMb > 0 ? `${storageStats.totalMb} MB` : `${storageStats.totalKb} KB`} / 5.0 MB
                    </span>
                  </div>
                  
                  {/* Dynamic Storage Bar */}
                  <div className="h-3 w-full bg-slate-150 rounded-full overflow-hidden p-0.5 border border-slate-200/40">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        storageStats.percent > 80 ? "bg-rose-500" : storageStats.percent > 50 ? "bg-amber-500" : "bg-emerald-500"
                      }`} 
                      style={{ width: `${storageStats.percent}%` }} 
                    />
                  </div>
                  
                  <div className="flex justify-between items-center text-[10px] font-sans text-slate-400 mt-0.5">
                    <span>نسبة الاستهلاك الحالية: <b className="text-slate-600 font-mono font-black">{storageStats.percent}%</b></span>
                    <button 
                      type="button" 
                      onClick={refreshStorageStats}
                      className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-bold cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3 h-3 animate-spin" /> تحديث الفحص
                    </button>
                  </div>
                </div>

                {storageStats.percent > 85 ? (
                  <div className="p-3 bg-rose-50 border border-rose-200/40 rounded-xl flex gap-2.5 items-start">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-1 text-[11px] text-rose-950 font-sans leading-relaxed">
                      <span className="font-bold">⚠️ تحذير: مساحة التخزين منخفضة جداً على المتصفح الحالي!</span>
                      <span>اقتربت قاعدة البيانات المحلية من الحد الأقصى للمتصفحات العادية (5 ميغابايت). ننصح بتنزيل نسخة احتياطية فورية كملف مشفر، بالإضافة إلى تثبيت التطبيق كـ EXE لسطح المكتب حيث يرتفع هذا الحد تلقائياً ويمتد إلى ما لا نهاية.</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl flex gap-2.5 items-start">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-0.5 text-[10px] text-emerald-900 font-sans leading-relaxed">
                      <span className="font-bold">مساحة التخزين آمنة ومثالية تماماً</span>
                      <span>لقد صممنا قاعدة البيانات بهندسة رشيقة لتوفير المساحة ومقاومة تآكل الذاكرة.</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 bg-slate-50 border border-slate-200/40 p-3 rounded-xl">
                  <span className="text-[11px] font-bold text-slate-700 font-sans block mb-1">🔍 توزيع وحجم الجداول الداخلية (Internal Schema Size)</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-[10px]">
                    {storageStats.details.slice(0, 9).map((tbl, idx) => (
                      <div key={tbl.key || idx} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200/40 font-mono shadow-xs">
                        <span className="font-sans font-bold text-slate-650 truncate max-w-[120px]">{tbl.label}</span>
                        <span className="font-extrabold text-indigo-800">{tbl.sizeKb} KB</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="text-[10px] text-slate-500 leading-normal font-sans border-r-2 border-slate-200 pr-2.5 flex flex-col gap-1">
                  <span className="font-bold text-slate-700">💡 كيف تتجنب مخاطر فقدان البيانات في بيئة الهاتف أو الكاشير؟</span>
                  <span>1. **المزامنة السحابية السلسة (Real-Time Cloud Sync)**: تفعيل هذه الخاصية يضمن بقاء أجهزة الموظفين وهواتفهم متزامنةً معاً، فلو مسح الكاشير متصفحه بالكامل، تُسترد كافة المنتجات والمبيعات تلقائياً وثوانياً مجرد إدخال رمز المزامنة الموحد.</span>
                  <span>2. **الأتمتة وميزة تصفية الأقراص**: عند تحويل النظام إلى تطبيق سطح مكتب مستقل، يعيش التطبيق داخل صندوق معزول خاص به (Sandbox)، مما يجعل البيانات دائمة بشكل مطلق وتستمر دون أي خوف من التصفية المفاجئة للمتصفحات.</span>
                </div>
              </div>
            )}

            {activePortabilityTab === "packaging" && (
              <div className="flex flex-col gap-3.5 animate-fadeIn">
                <div className="bg-indigo-950/5 p-3 rounded-xl border border-indigo-100/40 flex flex-col gap-1">
                  <span className="text-[11px] font-black text-indigo-900 font-sans flex items-center gap-1">
                    <Cpu className="w-4 h-4 text-indigo-650" />
                    دليل تحويل Alhakora POS الحالي لسطح المكتب EXE
                  </span>
                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    البرنامج مهيأ مسبقاً وبكفاءة عالية ليعمل كملف تنفيذي مستقل. بفضل وضع العنونة النسبية <code className="bg-white/80 px-1 py-0.5 rounded text-indigo-700 font-mono">base: "./"</code> الذي تم تهيئته في محرك البناء <code className="bg-white/80 px-1 rounded text-slate-800 font-mono">vite.config.ts</code>، ستعمل جميع الروابط، الصور، والوظائف محلياً دون الحاجة لاتصال إنترنت.
                  </p>
                </div>

                <div className="flex flex-col gap-2 bg-white/70 border border-slate-200/40 p-3.5 rounded-xl font-sans text-[11px]">
                  <span className="font-black text-slate-800 mb-1 block">🛠️ خطوات البناء باستخدام Electron.js:</span>
                  <ul className="list-decimal list-inside flex flex-col gap-2 text-slate-650 whitespace-normal leading-relaxed">
                    <li>
                      قم ببناء ملفات التطبيق الثابتة محلياً عبر تشغيل هذا الأمر بالترمينال:
                      <pre className="bg-slate-900 text-slate-100 p-2 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npm run build</pre>
                    </li>
                    <li>
                      قم بإنشاء ملف باسم <code className="bg-slate-100 px-1 text-slate-800 font-mono">electron.js</code> بجوار ملف <code className="bg-slate-100 px-1 text-slate-800 font-mono">package.json</code> بالمسار الرئيسي واستخدم كود التشغيل المثالي التالي:
                      <div className="bg-slate-900 text-slate-100 p-2.5 rounded-lg font-mono text-[9px] mt-1.5 text-right overflow-x-auto max-h-[160px] select-all leading-normal relative">
                        <span className="absolute top-1.5 left-2.5 text-[8px] bg-slate-850 text-indigo-300 font-mono px-1 rounded">كود تشغيل إلكترون</span>
                        {`const { app, BrowserWindow, nativeImage } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Alhakora System POS",
    icon: path.join(__dirname, 'dist', 'favicon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Load the built index file
  win.loadFile(path.join(__dirname, 'dist', 'index.html'));
  win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);`}
                      </div>
                    </li>
                    <li>
                      قم بإضافة حزم البناء لملف <code className="bg-slate-100 px-1 text-slate-800 font-mono">package.json</code> لإنتاج ملف EXE بضغطة زر واحدة:
                      <pre className="bg-slate-900 text-slate-100 p-2 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npm install --save-dev electron electron-builder</pre>
                    </li>
                    <li>
                      قم بإدراج أمر البناء <code className="bg-slate-150 px-1 font-mono text-indigo-700">"dist": "electron-builder"</code> في قائمة السكريبتات، ثم شغل <code className="bg-slate-150 px-1 font-mono text-emerald-700">npm run dist</code> ليقوم بإنتاج مجلد خارجي يحتوي على نسخة الـ EXE الجاهزة للتنصيب فوراً وزرعها على أجهزة الكاشيرات!
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {activePortabilityTab === "sync" && (
              <div className="flex flex-col gap-3.5 animate-fadeIn">
                <div className="bg-emerald-950/5 p-3 rounded-xl border border-emerald-100/40 flex flex-col gap-1">
                  <span className="text-[11px] font-black text-emerald-900 font-sans flex items-center gap-1">
                    <Smartphone className="w-4 h-4 text-emerald-650" />
                    تصدير النظام وتجميعه كتطبيق أندرويد APK للموبايل والتابلت
                  </span>
                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    يمكن للمستخدمين والمشرفين تشغيل التطبيق بالكامل من هواتفهم ومتابعة حركة الخزينة وتدقيق الصناديق والمخزون بلحظتها. يدعم البرنامج بالكامل المزامنة الفورية ثنائية الاتجاه مع قاعدة بيانات Firestore المدمجة.
                  </p>
                </div>

                <div className="flex flex-col gap-2 bg-white/70 border border-slate-200/40 p-3.5 rounded-xl font-sans text-[11px]">
                  <span className="font-black text-slate-800 mb-1 block">📱 خطوات البناء السريعة باستخدام Capacitor.js للأندرويد:</span>
                  <ul className="list-decimal list-inside flex flex-col gap-2 text-slate-650 whitespace-normal leading-relaxed">
                    <li>
                      قم بتكامل الحزم المخصصة لمحرك الكاباسيتور بداخل مجلد المشروع عبر تنفيذ:
                      <pre className="bg-slate-900 text-slate-100 p-2 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npm install @capacitor/core @capacitor/cli</pre>
                    </li>
                    <li>
                      ابدأ تهيئة إعداد الكاباسيتور وحدد مجلد البناء كـ <code className="bg-slate-100 px-1 text-slate-800 font-mono">dist</code>:
                      <pre className="bg-slate-900 text-slate-100 p-2.5 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npx cap init "Alhakora POS" "com.alhakora.pos" --web-dir=dist</pre>
                    </li>
                    <li>
                      ثبّت حزمة نظام الأندرويد وقم بإنشاء الكود المصدري الأصلي لـ Android Studio:
                      <pre className="bg-slate-900 text-slate-100 p-2 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npm install @capacitor/android && npx cap add android</pre>
                    </li>
                    <li>
                      عند إجراء أي تعديل مستقبلي هنا والحصول على بناء جاهز، قم ببث التعديلات المحدثة للأندرويد واستعرضها عن طريق:
                      <pre className="bg-slate-900 text-slate-100 p-2 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npm run build && npx cap sync</pre>
                    </li>
                    <li>
                      افتح التطبيق في أندرويد ستوديو الشهير للتحزيم النهائي وإنتاج المخرج APK:
                      <pre className="bg-slate-900 text-slate-100 p-2 rounded-lg font-mono text-[9px] mt-1.5 text-right cursor-pointer select-all font-bold">npx cap open android</pre>
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </GlassCard>

          {/* Database Backup / Restore Management */}
          <GlassCard id="settings-database-management-card" className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 border-b pb-3.5">
              <Database className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-800">إدارة قاعدة البيانات (Backup & Restore)</h3>
            </div>
            
            <p className="text-[11px] text-slate-600 leading-relaxed">
              يمكنك تصدير نسخة احتياطية من جميع بيانات النظام الحالية (json) لحفظها، أو استعادتها لاحقاً.
            </p>
            
            <p className="text-[10px] text-emerald-700 font-bold">
              آخر نسخة احتياطية: {localStorage.getItem('last_backup_date') ? new Date(localStorage.getItem('last_backup_date')!).toLocaleDateString() : "لم يتم أخذ نسخة بعد"}
            </p>

            <div className="flex items-center gap-3">
              <GlassButton 
                id="setting-backup-btn"
                variant="primary"
                onClick={handleBackup}
                className="!text-xs flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" />
                تصدير نسخة احتياطية
              </GlassButton>

              <input 
                id="setting-restore-input"
                type="file" 
                accept=".json,.enc" 
                onChange={handleRestore} 
                className="hidden" 
              />
              <GlassButton 
                id="setting-restore-trigger"
                variant="secondary"
                onClick={() => document.getElementById("setting-restore-input")?.click()}
                className="!text-xs flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                استعادة نسخة احتياطية
              </GlassButton>
            </div>
          </GlassCard>

          {/* Custom Rich Modals to Bypass Iframe Sandboxing Limitations */}
          {showResetConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md font-sans">
              <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-rose-100 flex flex-col gap-4 text-slate-800 text-right leading-relaxed animate-fade-in">
                <div className="flex items-center gap-3 border-b pb-3 border-rose-50">
                  <AlertTriangle className="w-8 h-8 text-rose-500 shrink-0" />
                  <div>
                    <h3 className="text-sm font-black text-slate-850">⚠️ تأكيد تصفير النظام لمستوى البداية</h3>
                    <p className="text-[10px] text-slate-450 font-bold">بوابة إعادة تهيئة وإخلاء قاعدة البيانات</p>
                  </div>
                </div>

                <div className="text-xs text-slate-600 flex flex-col gap-2">
                  <p className="font-bold text-rose-700 bg-rose-50/50 p-2.5 rounded-xl border border-rose-100/50">
                    هل أنت متأكد من رغبتك في تصفير كل المبيعات والمشتريات وباقي الحسابات المودعة وتصفير كميات السلع بالكامل للبدء من الصفر؟
                  </p>
                  <p className="font-medium text-slate-500">
                    - سيتم تصفير محتويات كاشير المعرض، وصندوق الخزنة، وحساب الشبكة بنسبة 100%.
                  </p>
                  <p className="font-medium text-slate-500">
                    - سيتم إفراغ أرشيف المبيعات والمشتريات والمصروفات والطلبيات مع تصفير كميات كافة السلع.
                  </p>

                  <div className="mt-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">يرجى إدخال كلمة مرور المدير لتأكيد التصفير:</label>
                    <input 
                      type="password" 
                      value={resetPassword}
                      onChange={(e) => { setResetPassword(e.target.value); setResetError(""); }}
                      className="w-full bg-slate-50 flex-row border border-slate-200 rounded-xl p-3 text-xs font-sans outline-none focus:border-rose-500"
                      placeholder="كلمة المرور..."
                    />
                    {resetError && <p className="text-[10px] text-rose-600 font-bold mt-1">{resetError}</p>}
                  </div>
                </div>

                <div className="flex gap-2 justify-end mt-2">
                  <button
                    type="button"
                    onClick={() => {
                        setShowResetConfirm(false);
                        setResetPassword("");
                        setResetError("");
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer transition-all active:scale-95"
                  >
                    إلغاء التراجع
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (resetPassword !== currentUser?.password) {
                        setResetError("كلمة المرور غير صحيحة");
                        return;
                      }
                      resetSystemForTesting();
                      setShowResetConfirm(false);
                      setResetPassword("");
                      setShowResetSuccess(true);
                    }}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-black text-xs px-5 py-2.5 rounded-xl cursor-pointer shadow-lg shadow-rose-600/20 transition-all active:scale-95"
                  >
                    نعم، صفّر النظام بالكامل
                  </button>
                </div>
              </div>
            </div>
          )}

          {showResetSuccess && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md font-sans">
              <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-emerald-100 flex flex-col gap-4 text-slate-800 text-right leading-relaxed animate-fade-in">
                <div className="flex items-center gap-3 border-b pb-3 border-emerald-50">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-black text-sm shrink-0">✓</div>
                  <div>
                    <h3 className="text-sm font-black text-emerald-950">💸 تم التصفير بنجاح!</h3>
                    <p className="text-[10px] text-slate-450 font-bold">تمت إعادة تهيئة المخازن والكاشيرات</p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 font-medium">
                  تم تصفير العمليات، والمدفوعات، والمشتريات، والمصروفات، وتصفير كميات البضاعة بنجاح بنسبة 100%. تم تهيئة البيئة لتجربة آلية البيع والشراء من نقطة الصفر.
                </p>

                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowResetSuccess(false);
                      window.location.reload();
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-6 py-2.5 rounded-xl cursor-pointer shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
                  >
                    أعد تحميل الصفحة وباشر التجربة 🚀
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Brand Logo, Printer Output Layout selection */}
        <div className="flex flex-col gap-6">
          
          {/* Base64 Logo wrapper */}
          <GlassCard id="settings-brand-logo-card" className="flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b pb-3.5">
              <Upload className="w-5 h-5 text-emerald-500" />
              <h3 className="text-base font-bold text-slate-800">{t("setStoreLogoLabel")}</h3>
            </div>

            <div className="flex flex-col items-center gap-4 py-2 border border-dashed border-slate-200/80 rounded-xl bg-slate-50/40">
              {logo ? (
                <div className="text-center flex flex-col items-center gap-3">
                  <img src={logo} alt="Store Logo" className="w-24 h-24 object-contain rounded-xl border bg-white shadow-sm" />
                  <GlassButton id="setting-remove-logo-btn" onClick={removeLogo} variant="danger" className="!px-3 !py-1.5 text-xs">
                    <Trash2 className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>
              ) : (
                <div className="text-center py-6 flex flex-col items-center">
                  <Store className="w-12 h-12 text-slate-300 mb-2" />
                  <input 
                    id="logo-image-uploader"
                    type="file" 
                    accept="image/*" 
                    onChange={handleLogoUpload} 
                    className="hidden" 
                  />
                  <GlassButton 
                    id="logo-image-trigger"
                    type="button"
                    onClick={() => document.getElementById("logo-image-uploader")?.click()}
                    className="text-xs"
                  >
                    Select Logo Image
                  </GlassButton>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Paper Sizes */}
          <GlassCard id="settings-printer-mode-card" className="flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b pb-3.5">
              <Printer className="w-5 h-5 text-violet-500" />
              <h3 className="text-base font-bold text-slate-800">{t("setPaperPrintMode")}</h3>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                id="setting-paper-thermal-btn"
                type="button"
                onClick={() => setPrintMode("thermal")}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                  printMode === "thermal" 
                    ? "bg-slate-800 text-white border-slate-900 shadow-sm" 
                    : "bg-white/50 border-slate-200 text-slate-600 hover:bg-white"
                }`}
              >
                <span>{t("setPaperThermal")}</span>
                {printMode === "thermal" && <Check className="w-4 h-4 text-emerald-400" />}
              </button>

              <button
                id="setting-paper-a4-btn"
                type="button"
                onClick={() => setPrintMode("a4")}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                  printMode === "a4" 
                    ? "bg-slate-800 text-white border-slate-900 shadow-sm" 
                    : "bg-white/50 border-slate-200 text-slate-600 hover:bg-white"
                }`}
              >
                <span>{t("setPaperA4")}</span>
                {printMode === "a4" && <Check className="w-4 h-4 text-emerald-400" />}
              </button>
            </div>
          </GlassCard>

        </div>

      </div>

      {/* Global save button */}
      <div className="flex justify-end gap-3 mt-4 print:hidden">
        <GlassButton 
          id="setting-save-all-btn"
          type="submit" 
          variant="success" 
          className="font-bold text-sm px-8 py-3 shadow-[4px_4px_16px_rgba(16,185,129,0.3)] hover:scale-105 active:scale-95 duration-200"
        >
          <Check className="w-4 h-4" />
          <span>{t("setSaveAll")}</span>
        </GlassButton>
      </div>

    </form>

    {/* Custom Frame-Resilient Toast Notification */}
    {toast && (
      <>
        <style>{`
          @keyframes slideUp {
            from { transform: translateY(1.5rem); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
        `}</style>
        <div 
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-2xl shadow-xl border backdrop-blur-md max-w-md ${
            toast.type === "success" 
              ? "bg-emerald-50/95 border-emerald-500/30 text-emerald-950 shadow-emerald-500/10" 
              : toast.type === "error"
              ? "bg-rose-50/95 border-rose-500/30 text-rose-950 shadow-rose-500/10"
              : "bg-indigo-50/95 border-indigo-500/30 text-indigo-950 shadow-indigo-500/10"
          }`}
          style={{ animation: "slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards" }}
        >
          {toast.type === "success" && (
            <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-md">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          )}
          {toast.type === "error" && (
            <div className="w-6 h-6 rounded-full bg-rose-500 flex items-center justify-center text-white shrink-0 shadow-md">
              <span className="text-sm font-bold font-sans">!</span>
            </div>
          )}
          <p className="text-xs font-bold leading-normal font-sans">{toast.message}</p>
        </div>
      </>
    )}
    </>
  );
};
