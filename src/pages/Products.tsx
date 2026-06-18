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
import { Product, UserRole } from "../types";
import { DamagedItemsTab } from "../components/DamagedItemsTab";
import { 
  Search, Plus, Edit2, Trash2, Download, Upload, 
  X, AlertCircle, ShoppingBag, Eye, Filter, Layers, Briefcase, Flame, Calendar
} from "lucide-react";
import { 
  initAuth, googleSignIn, googleSignOut, 
  syncBundleComponentsToGoogleSheets, getAccessToken
} from "../lib/googleWorkspace";
import { User as FirebaseUser } from "firebase/auth";

export const getProductPlaceholderEmoji = (p: Product): string => {
  if (p.isService) return "🛎️";
  if (p.isBundle) return "🧩";
  const name = ((p.nameAr || "") + " " + (p.nameEn || "")).toLowerCase();
  if (name.includes("ترب") || name.includes("سماد") || name.includes("soil") || name.includes("fertiliz")) return "🟫";
  if (name.includes("مركن") || name.includes("حوض") || name.includes("pot") || name.includes("مركن")) return "🏺";
  if (name.includes("مقص") || name.includes("أداة") || name.includes("خرطوم") || name.includes("tool") || name.includes("hose") || name.includes("أداة")) return "🛠️";
  if (name.includes("بذر") || name.includes("بذور") || name.includes("seed")) return "🌰";
  return "🌱";
};

export const getProductPlaceholderBg = (p: Product): string => {
  if (p.isService) return "bg-indigo-50 text-indigo-500 border-indigo-100";
  if (p.isBundle) return "bg-blue-50 text-blue-500 border-blue-100";
  const name = ((p.nameAr || "") + " " + (p.nameEn || "")).toLowerCase();
  if (name.includes("ترب") || name.includes("سماد") || name.includes("soil") || name.includes("fertiliz")) return "bg-amber-100 text-amber-700 border-amber-250";
  if (name.includes("مركن") || name.includes("حوض") || name.includes("pot")) return "bg-orange-50 text-orange-600 border-orange-200";
  if (name.includes("مقص") || name.includes("أداة") || name.includes("tool")) return "bg-slate-100 text-slate-500 border-slate-200";
  return "bg-emerald-50 text-emerald-600 border-emerald-200";
};

export const getCategoryPrefix = (catName: string, categoryPrefixes?: Record<string, string>): string => {
  const norm = (catName || "").trim();
  if (categoryPrefixes && categoryPrefixes[norm]) {
    return categoryPrefixes[norm];
  }
  if (categoryPrefixes) {
    const foundKey = Object.keys(categoryPrefixes).find(k => k.trim().toLowerCase() === norm.trim().toLowerCase());
    if (foundKey && categoryPrefixes[foundKey]) {
      return categoryPrefixes[foundKey];
    }
  }

  const normLower = norm.toLowerCase();
  if (normLower.includes("داخل") || normLower.includes("indoor")) return "1";
  if (normLower.includes("خارج") || normLower.includes("outdoor")) return "2";
  if (normLower.includes("ترب") || normLower.includes("سماد") || normLower.includes("soil") || normLower.includes("fertiliz")) return "3";
  if (normLower.includes("مركن") || normLower.includes("حوض") || normLower.includes("pot")) return "4";
  if (normLower.includes("أداة") || normLower.includes("اداة") || normLower.includes("tool") || normLower.includes("معدات")) return "5";
  if (normLower.includes("بذر") || normLower.includes("seed")) return "6";
  if (normLower.includes("خدم") || normLower.includes("service")) return "7";
  return "9";
};

export const generateNextBarcode = (prefix: string, currentProducts: Product[], categoryName?: string): string => {
  if (categoryName) {
    const sameCatProducts = currentProducts.filter(p => (p.category || "").trim() === (categoryName || "").trim());
    let count = sameCatProducts.length;
    
    let attempts = 0;
    while (attempts < 1000) {
      const candidate = prefix + String(count + 1).padStart(3, "0");
      const exists = currentProducts.some(p => p.barcode === candidate);
      if (!exists) {
        return candidate;
      }
      count++;
      attempts++;
    }
  }

  const matchingBarcodes = currentProducts
    .map(p => p.barcode ? p.barcode.trim() : "")
    .filter(bc => bc.length === 4 && bc.startsWith(prefix));
  
  if (matchingBarcodes.length === 0) {
    return prefix + "001";
  }
  
  const seqs = matchingBarcodes.map(bc => {
    const seqStr = bc.slice(1);
    const num = parseInt(seqStr, 10);
    return isNaN(num) ? 0 : num;
  });
  
  const maxSeq = Math.max(...seqs, 0);
  const nextSeq = maxSeq + 1;
  const nextSeqStr = String(nextSeq).padStart(3, "0");
  return prefix + nextSeqStr;
};

export const Products: React.FC = () => {
  const { 
    products, addProduct, updateProduct, deleteProduct, 
    importProductsCsv, currentUser, settings, renameCategory, deleteCategory,
    customCategories, categoryPrefixes, updateCategoryPrefix, addCategory,
    damagedItems, addDamagedItem, deleteDamagedItem
  } = usePos();
  const { t, language } = useLanguage();

  // Tab Navigation State
  const [activeTab, setActiveTab] = useState<"products" | "bundles" | "services" | "damaged">("products");

  // Google Workspace/Sheets Integration States
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(true);
  const [syncProgress, setSyncProgress] = useState("");
  const [createdSheetUrl, setCreatedSheetUrl] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);

  // Bundle Builder States
  const [isAddingBundle, setIsAddingBundle] = useState(false);
  const [bundleNameAr, setBundleNameAr] = useState("");
  const [bundleNameEn, setBundleNameEn] = useState("");
  const [bundleBarcode, setBundleBarcode] = useState("");
  const [bundlePrice, setBundlePrice] = useState("0");
  const [bundleCategory, setBundleCategory] = useState("باقات مجمعة");
  const [bundleStock, setBundleStock] = useState("20");
  const [tempCompProductId, setTempCompProductId] = useState("");
  const [tempCompQty, setTempCompQty] = useState("1");
  const [newBundleComponents, setNewBundleComponents] = useState<{ productId: string; quantity: number }[]>([]);

  // Subscribe to OAuth login state changes on page load
  React.useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setNeedsGoogleAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsGoogleAuth(true);
      }
    );
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setSyncProgress("جاري فتح نافذة تسجيل الدخول الآمن بحساب Google...");
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setNeedsGoogleAuth(false);
        setSyncProgress("تم تسجيل الدخول بنجاح! حسابك متصل الآن.");
      }
    } catch (e: any) {
      console.error(e);
      setSyncProgress("فشل الاتصال: " + (e.message || "عذراً، فشل تسجيل الدخول. يرجى إعادة المحاولة."));
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await googleSignOut();
      setGoogleUser(null);
      setNeedsGoogleAuth(true);
      setSyncProgress("تم تسجيل الخروج بنجاح.");
      setCreatedSheetUrl("");
    } catch (e: any) {
      console.error(e);
    }
  };

  const handleSyncToSheets = async () => {
    setIsSyncing(true);
    setCreatedSheetUrl("");
    try {
      const result = await syncBundleComponentsToGoogleSheets(products, setSyncProgress);
      if (result && result.spreadsheetUrl) {
        setCreatedSheetUrl(result.spreadsheetUrl);
      }
    } catch (e: any) {
      console.error(e);
      setSyncProgress("حدث خطأ أثناء المزامنة: " + e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const computedBundleCost = newBundleComponents.reduce((sum, item) => {
    const prod = products.find(p => p.id === item.productId);
    return sum + (prod ? prod.cost * item.quantity : 0);
  }, 0);

  const handleAddTempComponent = () => {
    if (!tempCompProductId) {
      alert("يرجى اختيار منتج أولاً");
      return;
    }
    const qtyNum = Number(tempCompQty);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      alert("يرجى إدخال كمية صحيحة أكبر من الصفر");
      return;
    }
    
    // Check if component already added
    const existing = newBundleComponents.find(c => c.productId === tempCompProductId);
    if (existing) {
      setNewBundleComponents(prev => prev.map(c => 
        c.productId === tempCompProductId ? { ...c, quantity: c.quantity + qtyNum } : c
      ));
    } else {
      setNewBundleComponents(prev => [...prev, { productId: tempCompProductId, quantity: qtyNum }]);
    }
    
    setTempCompProductId("");
    setTempCompQty("1");
  };

  const handleRemoveTempComponent = (id: string) => {
    setNewBundleComponents(prev => prev.filter(c => c.productId !== id));
  };

  const handleSaveBundleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleNameAr.trim()) {
      alert("يرجى كتابة اسم الحزمة المركب بالعربية");
      return;
    }
    if (newBundleComponents.length === 0) {
      alert("يرجى إضافة مكون واحد على الأقل لهذه الحزمة!");
      return;
    }

    const finalBarcode = bundleBarcode.trim() || "BND-" + Date.now().toString().slice(-6);

    // Verify duplicate barcode
    const opponent = products.find(p => p.barcode === finalBarcode);
    if (opponent) {
      const errorMsg = language === "ar"
        ? `⚠️ خطأ: الباركود (${finalBarcode}) مستخدم بالفعل للمنتج: "${opponent.nameAr}". لا يمكن تكرار الباركود للحزمة المركبة.`
        : `⚠️ Error: Barcode (${finalBarcode}) is already used for product: "${opponent.nameEn}". Barcodes must be unique.`;
      setBundleBarcodeError(errorMsg);
      alert(errorMsg);
      return;
    }

    const payload: Omit<Product, "id"> = {
      barcode: finalBarcode,
      nameAr: bundleNameAr.trim(),
      nameEn: bundleNameEn.trim() || bundleNameAr.trim(),
      category: bundleCategory.trim() || "باقات وحزم مجمعة",
      price: Number(bundlePrice),
      cost: Number(computedBundleCost),
      stock: Number(bundleStock),
      minStockAlert: 2,
      isBundle: true,
      bundleComponents: newBundleComponents
    };

    addProduct(payload);
    setIsAddingBundle(false);
    setBundleNameAr("");
    setBundleNameEn("");
    setBundleBarcode("");
    setBundleBarcodeError("");
    setBundlePrice("0");
    setBundleStock("20");
    setNewBundleComponents([]);
    setSyncProgress("🎉 تم حفظ الحزمة المركبة محلياً بنجاح! اضغط على زر 'مزامنة مع Google Sheets' لتحديث الملف المشترك.");
  };

  // Search/categories
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Add/Edit modal state
  const [isOpen, setIsOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isPreCategoryModalOpen, setIsPreCategoryModalOpen] = useState(false);
  const [customPreCategoryName, setCustomPreCategoryName] = useState("");

  // Category manager state
  const [isCatManagerOpen, setIsCatManagerOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [deleteOptionProducts, setDeleteOptionProducts] = useState<"move" | "delete">("move");
  const [standaloneCategoryInput, setStandaloneCategoryInput] = useState("");

  // Custom dialog state
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [unauthorizedMessage, setUnauthorizedMessage] = useState<string | null>(null);

  // Form Fields State
  const [barcode, setBarcode] = useState("");
  const [externalBarcode, setExternalBarcode] = useState("");
  const [isBarcodeManuallyEdited, setIsBarcodeManuallyEdited] = useState(false);
  const [barcodeError, setBarcodeError] = useState("");
  const [bundleBarcodeError, setBundleBarcodeError] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("0");
  const [cost, setCost] = useState("0");
  const [stock, setStock] = useState("0");
  const [minStockAlert, setMinStockAlert] = useState("5");
  const [image, setImage] = useState(""); // base64 representation
  const [isDragging, setIsDragging] = useState(false);

  // Portioning & Unit Type States
  const [unitType, setUnitType] = useState<"kg" | "liter" | "piece">("piece");
  const [isPortion, setIsPortion] = useState(false);
  const [parentBulkId, setParentBulkId] = useState("");
  const [portionDeductionQty, setPortionDeductionQty] = useState("1");
  const [showUnitTypeColumn, setShowUnitTypeColumn] = useState(true);
  const [isService, setIsService] = useState(false);

  // Focus and Keyboard navigation refs
  const nameArInputRef = React.useRef<HTMLInputElement>(null);
  const costInputRef = React.useRef<HTMLInputElement>(null);
  const priceInputRef = React.useRef<HTMLInputElement>(null);
  const stockInputRef = React.useRef<HTMLInputElement>(null);

  // Auto-focus Name Ar input when modal opens to add
  React.useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        nameArInputRef.current?.focus();
        nameArInputRef.current?.select();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Auto-generate barcode based on selected category when adding a new product
  React.useEffect(() => {
    if (!editingProduct && category.trim() && !isBarcodeManuallyEdited) {
      const prefix = getCategoryPrefix(category, categoryPrefixes);
      const nextBarcode = generateNextBarcode(prefix, products, category);
      setBarcode(nextBarcode);
    }
  }, [category, editingProduct, products, isBarcodeManuallyEdited, categoryPrefixes]);

  const categories: string[] = ["all", ...Array.from(new Set<string>([...customCategories, ...products.map(p => p.category)]))];

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const openAddModal = () => {
    setIsPreCategoryModalOpen(true);
    setCustomPreCategoryName("");
  };

  const proceedWithAddingProduct = (selectedCatName: string) => {
    setIsPreCategoryModalOpen(false);
    setEditingProduct(null);
    setBarcodeError("");
    setNameAr("");
    setNameEn("");
    
    const trimmedCat = selectedCatName.trim() || (language === "ar" ? "نباتات داخلية" : "Indoor Plants");
    setCategory(trimmedCat);
    setExternalBarcode("");
    
    // Auto-generate barcode immediately
    const prefix = getCategoryPrefix(trimmedCat, categoryPrefixes);
    const nextBarcode = generateNextBarcode(prefix, products, trimmedCat);
    setBarcode(nextBarcode);
    setIsBarcodeManuallyEdited(false);

    setPrice("0");
    setCost("0");
    setStock("20");
    setMinStockAlert("5");
    setImage("");
    setUnitType("piece");
    setIsPortion(false);
    setParentBulkId("");
    setPortionDeductionQty("1");
    setIsService(false);
    setIsOpen(true);
  };

  const openAddServiceModal = () => {
    setEditingProduct(null);
    setBarcode("SRV-" + Date.now().toString().slice(-6));
    setBarcodeError("");
    setNameAr("");
    setNameEn("");
    setCategory(language === "ar" ? "خدمات" : "Services");
    setExternalBarcode("");
    setPrice("0");
    setCost("0");
    setStock("9999");
    setMinStockAlert("0");
    setImage("");
    setUnitType("piece");
    setIsPortion(false);
    setParentBulkId("");
    setPortionDeductionQty("1");
    setIsService(true);
    setIsBarcodeManuallyEdited(true);
    setIsOpen(true);
  };

  const openEditModal = (prod: Product) => {
    if (currentUser?.role === UserRole.CASHIER) {
      alert("⚠️ غير مصرح لمساعد كاشير تعديل المنتجات");
      return;
    }
    setEditingProduct(prod);
    setBarcode(prod.barcode);
    setExternalBarcode(prod.externalBarcode || "");
    setBarcodeError("");
    setNameAr(prod.nameAr);
    setNameEn(prod.nameEn);
    setCategory(prod.category);
    setPrice(String(prod.price));
    setCost(String(prod.cost));
    setStock(String(prod.stock));
    setMinStockAlert(String(prod.minStockAlert));
    setImage(prod.image || "");
    setUnitType(prod.unitType || "piece");
    setIsPortion(!!prod.isPortion);
    setParentBulkId(prod.parentBulkId || "");
    setPortionDeductionQty(String(prod.portionDeductionQty || "1"));
    setIsService(!!prod.isService);
    setIsBarcodeManuallyEdited(true);
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNameAr = nameAr.trim();
    const cleanNameEn = nameEn.trim() || cleanNameAr;
    const finalBarcode = barcode.trim() || "BAR-" + Date.now().toString().slice(-6);

    // Verify duplicate barcode
    const opponent = products.find(p => p.barcode === finalBarcode && (!editingProduct || p.id !== editingProduct.id));
    if (opponent) {
      const errorMsg = language === "ar"
        ? `⚠️ خطأ: رقم الصنف (${finalBarcode}) مستخدم بالفعل للمنتج: "${opponent.nameAr}". لا يمكن تكراره.`
        : `⚠️ Error: Item number (${finalBarcode}) is already used for product: "${opponent.nameEn}". It must be unique.`;
      setBarcodeError(errorMsg);
      alert(errorMsg);
      return;
    }

    if (externalBarcode.trim()) {
      const extOpponent = products.find(p => p.externalBarcode === externalBarcode.trim() && (!editingProduct || p.id !== editingProduct.id));
      if (extOpponent) {
        const errorMsg = language === "ar"
          ? `⚠️ خطأ: الباركود (${externalBarcode.trim()}) مستخدم بالفعل للصنف: "${extOpponent.nameAr}".`
          : `⚠️ Error: Barcode (${externalBarcode.trim()}) is already used for item: "${extOpponent.nameEn}".`;
        setBarcodeError(errorMsg);
        alert(errorMsg);
        return;
      }
    }

    const payload = {
      barcode: finalBarcode,
      externalBarcode: externalBarcode.trim() || undefined,
      nameAr: cleanNameAr,
      nameEn: cleanNameEn,
      category: category.trim() || "خدمات",
      price: Number(price),
      cost: Number(cost),
      stock: isService ? 9999 : Number(stock),
      minStockAlert: isService ? 0 : Number(minStockAlert),
      image: image || undefined,
      unitType,
      isPortion: isService ? false : isPortion,
      parentBulkId: (!isService && isPortion) ? parentBulkId : undefined,
      portionDeductionQty: (!isService && isPortion) ? Number(portionDeductionQty) : undefined,
      isService: isService
    };

    if (editingProduct) {
      updateProduct({ ...payload, id: editingProduct.id });
      setIsOpen(false);
    } else {
      addProduct(payload);

      // Reset fields for the next product insertion loop
      setNameAr("");
      setNameEn("");
      setBarcodeError("");
      setExternalBarcode("");
      setPrice("0");
      setCost("0");
      setStock("20");
      setMinStockAlert("5");
      setImage("");
      setIsBarcodeManuallyEdited(false);

      // Auto-generate the next barcode on the current category name instantly
      const categoryName = category.trim() || (language === "ar" ? "نباتات داخلية" : "Indoor Plants");
      const prefix = getCategoryPrefix(categoryName, categoryPrefixes);
      const nextBarcode = generateNextBarcode(prefix, [...products, { ...payload, id: "simulated-id-" + Date.now() }], categoryName);
      setBarcode(nextBarcode);

      // Re-focus nameAr field so they can type immediately
      setTimeout(() => {
        nameArInputRef.current?.focus();
        nameArInputRef.current?.select();
      }, 80);
    }
  };

  const handleDelete = (id: string) => {
    if (currentUser?.role === UserRole.CASHIER) {
      setUnauthorizedMessage(language === "ar" ? "⚠️ غير مصرح لمساعد كاشير حذف المنتجات" : "⚠️ Cashier assistants are not authorized to delete products");
      return;
    }
    const found = products.find(p => p.id === id);
    if (found) {
      setProductToDelete(found);
    }
  };

  // CSV Exporter
  const handleExportCsv = () => {
    const headers = "Barcode,NameAr,NameEn,Category,Price,Cost,Stock,MinStockAlert\n";
    const bodyStr = products.map((p) => (
      `${p.barcode},"${p.nameAr}","${p.nameEn}","${p.category}",${p.price},${p.cost},${p.stock},${p.minStockAlert}`
    )).join("\n");
    
    // Trigger download
    const blob = new Blob([headers + bodyStr], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `products_ledger_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Importer file handler
  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (text) {
          importProductsCsv(text);
          alert(t("success"));
        }
      };
      reader.readAsText(file);
    }
  };

  // Filtered lists
  const filtered = products.filter((p) => {
    const matchesSearch = 
      p.nameAr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.nameEn.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.barcode.includes(searchTerm);
    const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredProductsOnly = filtered.filter(p => !p.isService);
  const filteredServicesOnly = products.filter(p => p.isService).filter((p) => {
    return p.nameAr.toLowerCase().includes(searchTerm.toLowerCase()) ||
           p.nameEn.toLowerCase().includes(searchTerm.toLowerCase()) ||
           p.barcode.includes(searchTerm);
  });

  return (
    <div className="flex flex-col gap-6 p-1">
      
      {/* 🧭 Navigation tabs for products and bundles */}
      <div className="flex border-b border-slate-250/60 pb-1 gap-6 select-none">
        <button
          id="products-tab-trigger-main"
          onClick={() => setActiveTab("products")}
          className={`pb-2.5 px-4 text-sm font-extrabold cursor-pointer transition-all ${
            activeTab === "products" 
              ? "border-b-2 border-slate-800 text-slate-800 scale-[1.01]" 
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          {language === "ar" ? "📦 قائمة ومخزن المنتجات" : "📦 Products Inventory"}
        </button>
        <button
          id="products-tab-trigger-services"
          onClick={() => setActiveTab("services")}
          className={`pb-2.5 px-4 text-sm font-extrabold cursor-pointer transition-all flex items-center gap-2 ${
            activeTab === "services" 
              ? "border-b-2 border-slate-800 text-slate-800 scale-[1.01]" 
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          <Briefcase className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>{language === "ar" ? "🛎️ إدارة الخدمات المدفوعة" : "🛎️ Paid Services"}</span>
        </button>
        <button
          id="products-tab-trigger-bundles"
          onClick={() => setActiveTab("bundles")}
          className={`pb-2.5 px-4 text-sm font-extrabold cursor-pointer transition-all flex items-center gap-2 ${
            activeTab === "bundles" 
              ? "border-b-2 border-slate-800 text-slate-800 scale-[1.01]" 
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          <Layers className="w-4 h-4 text-blue-500 shrink-0" />
          <span>{language === "ar" ? "🧩 المنتجات المركبة وحسابات الحزم (Sheets)" : "🧩 Compound Bundles & Google Sheets"}</span>
        </button>
        <button
          id="products-tab-trigger-damaged"
          onClick={() => setActiveTab("damaged")}
          className={`pb-2.5 px-4 text-sm font-extrabold cursor-pointer transition-all flex items-center gap-2 ${
            activeTab === "damaged" 
              ? "border-b-2 border-slate-800 text-slate-800 scale-[1.01]" 
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          <Flame className="w-4 h-4 text-red-500 shrink-0" />
          <span>{language === "ar" ? "🔥 التوالف والفاقد" : "🔥 Damaged & Wastage"}</span>
        </button>
      </div>

      {activeTab === "products" ? (
        <>
          {/* Upper action rail & search dashboard */}
          <div className="flex flex-col lg:flex-row justify-between gap-4 items-center">
            <div className="w-full lg:w-1/3 relative">
              <GlassInput 
                id="product-search-input"
                placeholder={t("posSearchPlaceholder")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Search className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
            </div>

            {/* Categories toggler pills */}
            <div className="flex gap-2 overflow-x-auto w-full lg:w-auto selection:bg-transparent pb-1">
              {categories.map(cat => (
                <button
                   id={`prod-cat-pill-${cat}`}
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-all ${
                    selectedCategory === cat 
                      ? "bg-slate-800 text-white border-slate-900" 
                      : "bg-white/60 text-slate-600 border-slate-200 hover:bg-white"
                  }`}
                >
                  {cat === "all" ? t("all") : cat}
                </button>
              ))}
            </div>

            {/* Command Buttons */}
            <div className="flex gap-2.5 w-full lg:w-auto">
              {currentUser?.role !== UserRole.CASHIER && (
                <>
                  <GlassButton id="prod-add-trigger-btn" onClick={openAddModal} variant="primary" className="flex items-center gap-1.5 shrink-0 text-xs">
                    <Plus className="w-4 h-4" />
                    <span>{t("add")}</span>
                  </GlassButton>
                  
                  <GlassButton 
                    id="prod-cat-manager-trigger" 
                    onClick={() => setIsCatManagerOpen(true)} 
                    className="flex items-center gap-1.5 shrink-0 text-xs text-indigo-700 bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-200"
                  >
                    <Layers className="w-4 h-4" />
                    <span>{t("categoryManager")}</span>
                  </GlassButton>
                </>
              )}

              <GlassButton id="prod-export-csv-btn" onClick={handleExportCsv} className="flex items-center gap-1.5 shrink-0 text-xs">
                <Download className="w-4 h-4" />
                <span>{t("exportCsv")}</span>
              </GlassButton>

              {currentUser?.role !== UserRole.CASHIER && (
                <div className="relative shrink-0">
                  <input 
                    id="csv-file-importer"
                    type="file" 
                    accept=".csv" 
                    onChange={handleImportCsv} 
                    className="hidden" 
                  />
                  <GlassButton 
                    id="prod-import-csv-trigger"
                    onClick={() => document.getElementById("csv-file-importer")?.click()}
                    className="flex items-center gap-1.5 text-xs"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{t("importCsv")}</span>
                  </GlassButton>
                </div>
              )}
            </div>
          </div>

          {/* CSV instructions warning banner if applicable */}
          {currentUser?.role !== UserRole.CASHIER && (
            <div id="csv-instructions-banner" className="bg-blue-500/10 border border-blue-500/20 text-slate-700 p-4 rounded-xl text-xs font-semibold">
              💡 {t("prodCsvPatternNotice")}
            </div>
          )}

          {/* خيار التحكم في إظهار عمود نوع الوحدة */}
          <div className="flex justify-end items-center gap-2 my-1 select-none">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-600 bg-white/50 backdrop-blur border border-slate-200/60 rounded-xl px-3 py-1.5 hover:bg-white/80 transition-all shadow-[2px_2px_5px_rgba(0,0,0,0.02)]">
              <input
                id="optional-unit-col-toggle"
                type="checkbox"
                checked={showUnitTypeColumn}
                onChange={(e) => setShowUnitTypeColumn(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <span>{language === "ar" ? "عرض عمود نوع الوحدة" : "Show Unit Type Column"}</span>
            </label>
          </div>

          {/* Core Inventory items table listing */}
          <GlassCard id="products-table-container">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">Barcode/Image</th>
                    <th className="py-3 px-4 text-right ltr:text-left">Name (Ar / En)</th>
                    <th className="py-3 px-4 text-right ltr:text-left">Category</th>
                    {showUnitTypeColumn && (
                      <th className="py-3 px-4 text-right ltr:text-left">
                        {language === "ar" ? "نوع الوحدة (سريع)" : "Unit Type (Quick)"}
                      </th>
                    )}
                    <th className="py-3 px-4 text-right">Cost Price</th>
                    <th className="py-3 px-4 text-right">Sell Price</th>
                    <th className="py-3 px-4 text-center">Remaining Stock</th>
                    <th className="py-3 px-4 text-center">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProductsOnly.map((p) => {
                    let isUnderlimit = p.stock <= p.minStockAlert;
                    if (p.isService) {
                      isUnderlimit = false;
                    } else if (p.isPortion && p.parentBulkId) {
                      const parent = products.find(parentP => parentP.id === p.parentBulkId);
                      if (parent) {
                        isUnderlimit = p.stock <= p.minStockAlert && parent.stock <= parent.minStockAlert;
                      }
                    }
                    return (
                      <tr id={`product-row-${p.id}`} key={p.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-lg border flex items-center justify-center text-sm font-bold shadow-sm select-none shrink-0 overflow-hidden ${
                              (p.image && p.image.trim() !== "" && p.image !== "POS ITEM IMG" && p.image !== "null" && p.image !== "undefined") ? "border-slate-200 bg-slate-50" : getProductPlaceholderBg(p)
                            }`}>
                              {(p.image && p.image.trim() !== "" && p.image !== "POS ITEM IMG" && p.image !== "null" && p.image !== "undefined") ? (
                                <img src={p.image} alt={p.nameAr} className="w-full h-full object-cover" />
                              ) : (
                                <span>{getProductPlaceholderEmoji(p)}</span>
                              )}
                            </div>
                            <div className="flex flex-col text-right">
                              <span className="font-mono text-slate-900 font-bold" title={language === "ar" ? "رقم الصنف" : "Item Number"}>{p.barcode}</span>
                              {p.externalBarcode && (
                                <span className="font-mono text-slate-400 text-[10px] font-bold block" title={language === "ar" ? "الباركود" : "Barcode"}>📷 {p.externalBarcode}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          <div className="flex flex-col gap-0.5">
                            <span className="flex items-center gap-1.5 flex-wrap">
                              <span>{p.nameAr}</span>
                              {p.isBundle && (
                                <span className="bg-blue-100 text-blue-700 text-[9px] px-1.5 py-0.5 rounded-full font-extrabold shrink-0">حزمة مركبة</span>
                              )}
                              
                              {/* ⚖️ شارة نوع وحدة القياس */}
                              <span className="bg-slate-100 text-slate-600 text-[9px] px-1.5 py-0.5 rounded-md font-extrabold shrink-0">
                                {p.isService ? (language === "ar" ? "خدمة" : "Service") : p.unitType === "kg" ? "كيلو" : p.unitType === "liter" ? "لتر" : "عدد"}
                              </span>

                              {/* 🧩 شارة التجزئة */}
                              {p.isPortion && p.parentBulkId && (
                                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 text-[9px] px-1.5 py-0.5 rounded-md font-extrabold shrink-0">
                                  {language === "ar" ? "مجزأ" : "Portioned"}
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-slate-400 font-normal flex flex-col gap-0.5 mt-0.5">
                              <span>{p.nameEn}</span>
                              {p.isPortion && p.parentBulkId && (
                                <span className="text-[9px] text-indigo-500 font-medium bg-indigo-500/5 px-1.5 py-0.5 rounded border border-indigo-500/10 inline-block w-fit">
                                  {(() => {
                                    const parent = products.find(parentP => parentP.id === p.parentBulkId);
                                    return language === "ar"
                                      ? `↳ يخصم ${p.portionDeductionQty} وحدة من الكلي: "${parent ? parent.nameAr : 'غير معروف'}"`
                                      : `↳ Deducts ${p.portionDeductionQty} unit(s) from bulk: "${parent ? parent.nameEn : 'Unknown'}"`;
                                  })()}
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">{p.category}</td>
                        {showUnitTypeColumn && (
                          <td className="py-3.5 px-4 text-slate-800">
                            {p.isService ? (
                              <span className="text-[11px] font-extrabold text-indigo-700 bg-indigo-50 px-2 py-1 rounded border border-indigo-100 font-sans">
                                {language === "ar" ? "خدمة مدفوعة" : "Paid Service"}
                              </span>
                            ) : (
                              <select
                                id={`inline-unit-type-select-${p.id}`}
                                value={p.unitType || "piece"}
                                onChange={(e) => {
                                  const newUnit = e.target.value as "piece" | "kg" | "liter";
                                  updateProduct({
                                    ...p,
                                    unitType: newUnit
                                  });
                                }}
                                className="text-[11px] font-bold bg-white text-slate-700 bg-transparent border border-slate-200 rounded-lg py-1 px-1.5 focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 shadow-[inset_1px_1px_2px_rgba(0,0,0,0.02)] cursor-pointer outline-none font-sans"
                              >
                                <option value="piece">{language === "ar" ? "قطعة (عدد)" : "Piece"}</option>
                                <option value="kg">{language === "ar" ? "كجم (كيلو)" : "Kg (Kilogram)"}</option>
                                <option value="liter">{language === "ar" ? "لتر" : "Liter"}</option>
                              </select>
                            )}
                          </td>
                        )}
                        <td className="py-3.5 px-4 text-right font-mono">{(p.cost).toFixed(2)} {settings.currency}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-blue-600">{(p.price).toFixed(2)} {settings.currency}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded font-bold ${
                            p.isService ? "bg-indigo-50 text-indigo-700 border border-indigo-100" :
                            isUnderlimit ? "bg-rose-50 text-rose-600 border border-rose-100" : "bg-emerald-50 text-emerald-600"
                          }`}>
                            {p.isService ? (language === "ar" ? "متاحة دائماً" : "Unlimited") : p.stock}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex justify-center gap-1.5">
                            {currentUser?.role !== UserRole.CASHIER ? (
                              <>
                                <button 
                                  id={`product-edit-btn-${p.id}`}
                                  onClick={() => openEditModal(p)} 
                                  className="p-1 px-2.5 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 rounded transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  id={`product-delete-btn-${p.id}`}
                                  onClick={() => handleDelete(p.id)} 
                                  className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 rounded transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-400">Restricted</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredProductsOnly.length === 0 && (
                    <tr>
                      <td colSpan={showUnitTypeColumn ? 8 : 7} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      ) : activeTab === "services" ? (
        <>
          {/* Services Tab Upper action rail & search */}
          <div className="flex flex-col lg:flex-row justify-between gap-4 items-center select-none">
            <div className="w-full lg:w-1/3 relative">
              <GlassInput 
                id="service-search-input"
                placeholder={language === "ar" ? "ابحث عن خدمة بالاسم أو الرمز..." : "Search services by name or code..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Search className="absolute right-3.5 bottom-3.5 w-4 h-4 text-slate-400 ltr:right-auto ltr:left-3.5" />
            </div>

            {/* Command Buttons */}
            <div className="flex gap-2.5 w-full lg:w-auto">
              {currentUser?.role !== UserRole.CASHIER && (
                <GlassButton id="service-add-trigger-btn" onClick={openAddServiceModal} variant="primary" className="flex items-center gap-1.5 shrink-0 text-xs bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700">
                  <Plus className="w-4 h-4" />
                  <span>{language === "ar" ? "إضافة خدمة جديدة 🛎️" : "Add New Service 🛎️"}</span>
                </GlassButton>
              )}
            </div>
          </div>

          {/* Info notification */}
          <div className="bg-indigo-50 border border-indigo-100 text-indigo-950 p-4 rounded-xl text-xs font-semibold select-none flex items-start gap-2.5">
            <Briefcase className="w-4 h-4 shrink-0 text-indigo-600 mt-0.5" />
            <div>
              <span className="block font-extrabold text-indigo-900 mb-0.5">{language === "ar" ? "حول الخدمات المدفوعة والأنشطة اللاملموسة" : "About Paid Services & Intangible Activities"}</span>
              <p className="font-normal opacity-90 leading-relaxed">
                {language === "ar" 
                  ? "الخدمات هي أعمال أو اشتراكات أو أنشطة استشارية وزراعية يقدمها المشتل للعميل (مثل تقليم الحديقة، استشارات زراعية، تنسيق حدائق). لكونها خدمات رقمية/معنوية، فإنها تُباع بكميات غير محدودة ولا تتطلب مستويات خفض أو تحذيرات نقص مخزون." 
                  : "Services represent billable labor, advice, or advisory offerings (e.g. tree pruning, advice, landscape styling). Because they are non-material, they have unlimited stock, do not trigger low-stock alerts, and skip inventory reduction checks."}
              </p>
            </div>
          </div>

          {/* Services Database Table */}
          <GlassCard id="services-table-container">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/50 text-slate-400 font-bold">
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "رمز الخدمة / الصورة" : "Code / Image"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "اسم الخدمة" : "Service Name"}</th>
                    <th className="py-3 px-4 text-right ltr:text-left">{language === "ar" ? "الفئة" : "Category"}</th>
                    <th className="py-3 px-4 text-right">{language === "ar" ? "التكلفة الأساسية" : "Base Cost"}</th>
                    <th className="py-3 px-4 text-right">{language === "ar" ? "سعر البيع" : "Selling Price"}</th>
                    <th className="py-3 px-4 text-center">{language === "ar" ? "حالة المخزون" : "Availability Status"}</th>
                    <th className="py-3 px-4 text-center">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredServicesOnly.map((p) => {
                    return (
                      <tr id={`service-row-${p.id}`} key={p.id} className="border-b border-slate-200/20 hover:bg-white/30 text-slate-700 font-semibold">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-lg border flex items-center justify-center text-sm font-bold shadow-sm select-none shrink-0 overflow-hidden ${
                              (p.image && p.image.trim() !== "" && p.image !== "POS ITEM IMG" && p.image !== "null" && p.image !== "undefined") ? "border-slate-200 bg-slate-50" : getProductPlaceholderBg(p)
                            }`}>
                              {(p.image && p.image.trim() !== "" && p.image !== "POS ITEM IMG" && p.image !== "null" && p.image !== "undefined") ? (
                                <img src={p.image} alt={p.nameAr} className="w-full h-full object-cover" />
                              ) : (
                                <span>{getProductPlaceholderEmoji(p)}</span>
                              )}
                            </div>
                            <div className="flex flex-col text-right">
                              <span className="text-xs font-mono font-bold text-slate-500" title={language === "ar" ? "رقم الصنف" : "Item Number"}>{p.barcode}</span>
                              {p.externalBarcode && (
                                <span className="font-mono text-slate-400 text-[10px] font-bold block" title={language === "ar" ? "الباركود" : "Barcode"}>📷 {p.externalBarcode}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right ltr:text-left">
                          <div className="flex flex-col">
                            <span className="font-extrabold text-slate-800 text-sm">{p.nameAr}</span>
                            {p.nameEn && <span className="text-[10px] text-slate-400 font-normal">{p.nameEn}</span>}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">{p.category}</td>
                        <td className="py-3.5 px-4 text-right font-mono">{(p.cost).toFixed(2)} {settings.currency}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-indigo-600">{(p.price).toFixed(2)} {settings.currency}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-block px-2.5 py-1 rounded font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px]">
                            {language === "ar" ? "متاحة دائماً (غير ملموسة)" : "Always Available (Intangible)"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex justify-center gap-1.5">
                            {currentUser?.role !== UserRole.CASHIER ? (
                              <>
                                <button 
                                  id={`service-edit-btn-${p.id}`}
                                  onClick={() => openEditModal(p)} 
                                  className="p-1 px-2.5 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 rounded transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  id={`service-delete-btn-${p.id}`}
                                  onClick={() => handleDelete(p.id)} 
                                  className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 rounded transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-400">Restricted</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredServicesOnly.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 font-bold">{t("noData")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      ) : activeTab === "bundles" ? (
        /* 🧩 Tab 2: Custom Bundles / Compound Products sync database with Google Sheets */
        <div id="bundles-sheets-view" className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-sans">
          
          {/* Left Column: Bundles Builder & Database (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            
            {isAddingBundle ? (
              <GlassCard id="add-bundle-card" className="p-6 bg-white/95 border border-slate-200">
                <div className="flex justify-between items-center border-b pb-3 mb-5">
                  <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                    <Layers className="w-4.5 h-4.5 text-blue-600" />
                    <span>تأليف حزمة مركبة جديدة (Compound Bundle)</span>
                  </h3>
                  <button 
                    id="cancel-add-bundle-x"
                    onClick={() => setIsAddingBundle(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveBundleSubmit} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <GlassInput 
                      id="bundle-name-ar-input"
                      label="اسم الحزمة بالتفصيل (العربية) *"
                      placeholder="مثال: باقة نبتتين داخليتين لغرفة المعيشة"
                      value={bundleNameAr}
                      onChange={(e) => setBundleNameAr(e.target.value)}
                      required
                    />
                    <GlassInput 
                      id="bundle-name-en-input"
                      label="اسم الحزمة بالتفصيل (English)"
                      placeholder="e.g. Twin Livingroom Plants Pack"
                      value={bundleNameEn}
                      onChange={(e) => setBundleNameEn(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <GlassInput 
                      id="bundle-barcode-input"
                      label="الباركود (توليد تلقائي)"
                      placeholder="مثال: BND-123"
                      value={bundleBarcode}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBundleBarcode(val);
                        if (val.trim()) {
                          const opponent = products.find(p => p.barcode === val.trim());
                          if (opponent) {
                            setBundleBarcodeError(language === "ar"
                              ? `⚠️ الباركود مستخدم بالفعل لصنف: "${opponent.nameAr}"`
                              : `⚠️ Barcode already used for: "${opponent.nameEn}"`
                            );
                          } else {
                            setBundleBarcodeError("");
                          }
                        } else {
                          setBundleBarcodeError("");
                        }
                      }}
                      error={bundleBarcodeError}
                    />
                    <GlassInput 
                      id="bundle-category-input"
                      label="القسم الافتراضي للحزمة"
                      value={bundleCategory}
                      onChange={(e) => setBundleCategory(e.target.value)}
                    />
                    <GlassInput 
                      id="bundle-price-input"
                      label="سعر البيع النهائي للعميل *"
                      type="text"
                      inputMode="decimal"
                      value={bundlePrice}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) setBundlePrice(val);
                      }}
                      required
                    />
                    <GlassInput 
                      id="bundle-stock-input"
                      label="كمية المخزون الابتدائية للحزم"
                      type="text"
                      inputMode="decimal"
                      value={bundleStock}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) setBundleStock(val);
                      }}
                      required
                    />
                  </div>

                  {/* Component adding sub-form block */}
                  <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 mt-2">
                    <h4 className="text-xs font-extrabold text-slate-800 mb-3 block">📍 ربط وإضافة المكونات الفردية للحزمة</h4>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      
                      <div className="md:col-span-8 flex flex-col gap-1.5 w-full">
                        <label className="text-[10px] font-bold text-slate-400">اختر المنتج الفردي من المكونات المتوفرة بالمخزن</label>
                        <select
                          id="bundle-component-picker-select"
                          value={tempCompProductId}
                          onChange={(e) => setTempCompProductId(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-700 font-semibold focus:outline-hidden cursor-pointer"
                        >
                          <option value="">-- اختر منتجاً --</option>
                          {products.filter(p => !p.isBundle).map(p => (
                            <option key={p.id} value={p.id}>
                              {p.nameAr} - [سعر البيع: {p.price} {settings.currency} | المخزون المتبقي: {p.stock}]
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <GlassInput 
                          id="bundle-component-qty-field"
                          label="الكمية المطلوبة"
                          type="text"
                          inputMode="decimal"
                          value={tempCompQty}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "" || /^\d*\.?\d*$/.test(val)) setTempCompQty(val);
                          }}
                        />
                      </div>

                      <div className="md:col-span-2">
                        <button
                          id="submit-add-comp-to-list"
                          type="button"
                          onClick={handleAddTempComponent}
                          className="w-full bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-xs py-3 px-3 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة</span>
                        </button>
                      </div>

                    </div>

                    {/* Temporary listing table of components for this bundle */}
                    <div className="mt-4 border rounded-lg bg-white overflow-hidden">
                      <table className="w-full text-right border-collapse text-[11px] font-semibold text-slate-700">
                        <thead>
                          <tr className="bg-slate-100/80 text-slate-500 font-bold border-b border-slate-200/50">
                            <th className="py-2.5 px-3">اسم المنتج الفرعي</th>
                            <th className="py-2.5 px-3 text-center">تكلفة الوحدة</th>
                            <th className="py-2.5 px-3 text-center">الكمية المطلوبة</th>
                            <th className="py-2.5 px-3 text-center">التكلفة المتراكمة</th>
                            <th className="py-2.5 px-3 text-center">إجراء</th>
                          </tr>
                        </thead>
                        <tbody>
                          {newBundleComponents.map((item) => {
                            const p = products.find(prod => prod.id === item.productId);
                            if (!p) return null;
                            const itemCostTotal = p.cost * item.quantity;
                            return (
                              <tr key={item.productId} className="border-b border-slate-100 last:border-0">
                                <td className="py-2.5 px-3">{p.nameAr}</td>
                                <td className="py-2.5 px-3 text-center font-mono">{p.cost.toFixed(2)}</td>
                                <td className="py-2.5 px-3 text-center text-blue-600 font-black">{item.quantity}</td>
                                <td className="py-2.5 px-3 text-center font-mono text-emerald-600">{(itemCostTotal).toFixed(2)}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    id={`remove-temp-comp-row-${item.productId}`}
                                    type="button"
                                    onClick={() => handleRemoveTempComponent(item.productId)}
                                    className="p-1 px-2.5 bg-rose-50 text-rose-600 rounded-md hover:bg-rose-100 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3 block mx-auto" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {newBundleComponents.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-slate-400 font-bold">لم تقم بإضافة مكونات لهذه الحزمة بعد. يرجى اختيار مكونات من الحقل أعلاه.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Automatic Cost Summation Indicator */}
                    <div className="flex justify-between items-center mt-3 p-1.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-lg text-xs font-extrabold font-mono">
                      <span>إجمالي تكلفة المكونات الفردية للحزمة:</span>
                      <span>{computedBundleCost.toFixed(2)} {settings.currency}</span>
                    </div>

                  </div>

                  <div className="flex justify-end gap-3.5 border-t pt-4">
                    <GlassButton id="add-bundle-cancel" type="button" onClick={() => setIsAddingBundle(false)}>إلغاء</GlassButton>
                    <GlassButton id="add-bundle-save" type="submit" variant="primary">حفظ واعتماد الحزمة محلياً</GlassButton>
                  </div>
                </form>
              </GlassCard>
            ) : (
              <GlassCard id="bundles-list-card" className="p-6 bg-white/90 border border-slate-200">
                <div className="flex justify-between items-center mb-5 border-b pb-3">
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-800">الأطقم والحزم المركبة النشطة بالمخزن</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">المنتجات التي تتكون من عدة سلع فرعية ويتم خصم مخزون مكوناتها تلقائياً عند بيع الحزمة</p>
                  </div>
                  {currentUser?.role !== UserRole.CASHIER && (
                    <GlassButton 
                      id="add-new-bundle-trigger"
                      onClick={() => setIsAddingBundle(true)}
                      variant="primary"
                      className="flex items-center gap-1 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>تأليف حزمة مركبة</span>
                    </GlassButton>
                  )}
                </div>

                <div className="flex flex-col gap-4">
                  {products.filter(p => p.isBundle).map((b) => (
                    <div id={`bundle-rendered-card-${b.id}`} key={b.id} className="border border-slate-200/70 p-4 bg-slate-50/20 rounded-2xl shadow-xs hover:border-slate-300 transition-all">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <span className="text-[10px] bg-blue-100 hover:bg-blue-200 text-blue-800 font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                            Composite Bundle
                          </span>
                          <h4 className="font-extrabold text-xs text-slate-900 mt-1.5">{b.nameAr}</h4>
                          <span className="text-[9px] font-mono text-slate-400 mt-0.5 block">معرف الحزمة (Bundle_ID): <b className="font-bold text-slate-500">{b.id}</b> | الباركود: {b.barcode}</span>
                        </div>
                        <div className="text-left font-mono shrink-0">
                          <span className="text-xs font-black text-blue-600 block">سعر البيع: {b.price.toFixed(2)} {settings.currency}</span>
                          <span className="text-[10px] font-bold text-emerald-500 block">تكلفة المكونات: {b.cost.toFixed(2)} {settings.currency}</span>
                          <span className="text-[10px] block mt-1 text-slate-500">حزم المخزون: <b className="font-bold">{b.stock}</b></span>
                        </div>
                      </div>

                      {/* Display Components bound to this product */}
                      <div className="mt-3 bg-white/70 border border-dashed rounded-lg p-3">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1.5">مكونات ورابط هذه الحزمة:</span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {b.bundleComponents?.map((comp, idx) => {
                            const subProductObj = products.find(p => p.id === comp.productId);
                            return (
                              <div key={idx} className="flex justify-between items-center bg-slate-100/50 p-2 rounded-lg text-[10px] font-semibold text-slate-700">
                                <span className="truncate">{subProductObj ? subProductObj.nameAr : "منتج فرعي تم إزالته"}</span>
                                <span className="text-blue-700 font-black shrink-0 px-2.5 py-0.5 bg-blue-50 border border-blue-100 rounded-md">
                                  {comp.quantity} وحدات
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {currentUser?.role !== UserRole.CASHIER && (
                        <div className="flex justify-end gap-2 mt-3.5 border-t border-dashed pt-3">
                          <button
                            id={`delete-bundle-btn-row-${b.id}`}
                            onClick={() => handleDelete(b.id)}
                            className="text-[10px] font-extrabold text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 px-3 py-1.5 rounded-lg border border-rose-100/50 transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>تفكيك وحذف الحزمة مركبة</span>
                          </button>
                        </div>
                      )}

                    </div>
                  ))}

                  {products.filter(p => p.isBundle).length === 0 && (
                    <div className="py-12 text-center text-slate-400 font-bold flex flex-col items-center justify-center gap-2">
                      <Layers className="w-8 h-8 text-slate-300" />
                      <span>لا توجد منتجات مركبة أو حزم مسجلة في النظام بعد.</span>
                      <span className="text-[10px] font-medium text-slate-400">انقر على زر "تأليف حزمة مركبة" بالأعلى لإضافة الحزمة الأولى!</span>
                    </div>
                  )}

                </div>
              </GlassCard>
            )}

          </div>

          {/* Right Column: Google Sheets Integration panel (4 cols) */}
          <div className="lg:col-span-4">
            <GlassCard id="sheets-integration-panel" className="p-5 bg-white/95 border border-slate-200 h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 border-b pb-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-emerald-600" fill="currentColor">
                      <path d="M19,3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M19,7.5H14V5H19V7.5M12.5,5V7.5H5V5H12.5M5,9H12.5V11.5H5V9M14,9H19V11.5H14V9M14,13H19V15.5H14V13M12.5,13V15.5H5V13H12.5M5,17H12.5V19.5H5V17M14,17H19V19.5H14V17Z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-extrabold text-xs text-slate-900 block">ربط وبناء جدول Google Sheets</h3>
                    <span className="text-[9px] text-slate-400 block mt-0.5">مزامنة هيكل Bundle_Components سحابياً</span>
                  </div>
                </div>

                <p className="text-[11px] font-semibold text-slate-600 leading-relaxed mb-4">
                  يقوم هذا المعالج بإنشاء هيكل جدول مكونات الحزم المشتركة لقواعد البيانات <b className="text-slate-800">Bundle_Components</b> في Google Sheets بحسابك، لتربط الحزمة بمعرفاتها ومكوناتها التفردية والكميات المطلوبة لكل مكون.
                </p>

                {/* Google user account state representation */}
                {needsGoogleAuth ? (
                  <div className="p-4 bg-slate-50 border rounded-xl text-center flex flex-col items-center gap-3.5 my-4">
                    <span className="text-[10px] font-bold text-slate-500">يتطلب هذا الإجراء صلاحيات كتابة في Google Drive & Sheets للملف الخاص بك:</span>
                    
                    {/* Google GSI-button */}
                    <button
                      id="google-sheets-signin-btn"
                      type="button"
                      onClick={handleGoogleLogin}
                      className="w-full flex items-center justify-center gap-2.5 bg-white hover:bg-slate-50 text-slate-700 font-extrabold text-xs px-4 py-2.5 border border-slate-200 rounded-lg shadow-xs cursor-pointer transition-all duration-250 select-none"
                    >
                      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                        <path fill="none" d="M0 0h48v48H0z"></path>
                      </svg>
                      <span>ربط وتسجيل دخول Google</span>
                    </button>
                    <span className="text-[9px] text-slate-400 font-bold block">ملاحظة: يتم تخزين رمز الوصول بالجلسة المؤقتة للمتصفح حماية لخصوصيتك.</span>
                  </div>
                ) : (
                  <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/25 rounded-xl flex flex-col gap-3 my-4">
                    <div className="flex items-center gap-2">
                       <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-ping" />
                       <span className="text-[10px] text-emerald-700 font-extrabold font-sans">أنت متصل الآن بحساب Google بنجاح</span>
                    </div>
                    {googleUser && (
                       <div className="flex items-center gap-2 text-right bg-white/60 p-2 rounded-lg border">
                          <div className="w-8 h-8 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-xs select-none">
                            {googleUser.displayName ? googleUser.displayName.slice(0, 1) : "G"}
                          </div>
                          <div className="truncate flex-1">
                             <span className="text-[10px] font-extrabold text-slate-800 block leading-tight">{googleUser.displayName || "مستعمل جوجل"}</span>
                             <span className="text-[9px] font-bold text-slate-400 block truncate leading-tight">{googleUser.email}</span>
                          </div>
                       </div>
                    )}
                    <button
                      id="google-sheets-signout-btn"
                      onClick={handleGoogleLogout}
                      className="w-full bg-slate-200 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-bold text-[10px] py-1.5 rounded-lg border transition-all cursor-pointer"
                    >
                      فصل وقطع اتصال حساب Google
                    </button>
                  </div>
                )}

                {/* Database Synchronization Action Container */}
                <div className="mt-4 flex flex-col gap-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">إجراء المزامنة والبناء:</span>
                  
                  <button
                    id="sync-sheets-main-btn"
                    onClick={handleSyncToSheets}
                    disabled={needsGoogleAuth || isSyncing}
                    className={`
                      w-full py-3 px-4 rounded-xl font-extrabold text-xs transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer
                      ${needsGoogleAuth || isSyncing
                        ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                        : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-md scale-[1.01]"
                      }
                    `}
                  >
                    {isSyncing ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        <span>جاري المزامنة...</span>
                      </span>
                    ) : (
                      <>
                        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
                          <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4M11,6V11H6V13H11V18H13V13H18V11H13V6H11Z" />
                        </svg>
                        <span>بناء ومزامنة الحزم بـ Google Sheets</span>
                      </>
                    )}
                  </button>

                  {/* Realtime progress tracer */}
                  {syncProgress && (
                    <div className="bg-slate-100/80 border p-3.5 rounded-lg text-right font-sans">
                      <span className="text-[10px] font-extrabold text-blue-700 uppercase block tracking-widest">تتبع حالة المعالج:</span>
                      <p className="text-[10px] font-semibold text-slate-600 mt-1.5 leading-relaxed">{syncProgress}</p>
                    </div>
                  )}

                  {/* Success spreadsheet direct blank page url anchor */}
                  {createdSheetUrl && (
                    <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl flex flex-col gap-2 shadow-xs animate-bounce">
                      <span className="text-[11px] font-bold block">🎉 تم إنشاء ورقة العمل وتعبئتها بنجاح!</span>
                      <a 
                        href={createdSheetUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-right text-xs font-extrabold text-emerald-600 hover:text-emerald-800 underline flex items-center gap-1.5"
                      >
                        <span>انقر هنا لفتح ورقة العمل في قوقل شيتس ↗</span>
                      </a>
                    </div>
                  )}

                </div>

              </div>

              {/* Bottom detail credentials */}
              <div className="border-t pt-3 mt-4 text-[9px] font-bold text-slate-400 text-center uppercase tracking-wider block">
                <span>Google REST API Integration Suite</span>
              </div>
            </GlassCard>
          </div>

        </div>
      ) : (
        <DamagedItemsTab />
      )}

      {/* 📁 PRE-CATEGORY CHOICE MODAL */}
      {isPreCategoryModalOpen && (
        <div id="pre-category-modal-overlay" className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-sm select-none">
          <div className="bg-white/95 border max-w-md w-full rounded-2xl p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-black text-slate-800">
                {language === "ar" ? "اختر قسم الصنف الجديد" : "Choose New Product Category"}
              </h3>
              <button 
                id="close-pre-category-modal" 
                onClick={() => setIsPreCategoryModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 transition-all p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-xs font-semibold text-slate-500 leading-relaxed">
              {language === "ar" 
                ? "سيتم تحديد بادئة الباركود وتوليده تلقائياً من 4 خانات بناءً على القسم وعدد الأصناف الموجودة به." 
                : "The barcode prefix and sequential 4-digit code will be generated automatically based on your chosen section and count."
              }
            </p>

            {/* Grid of categories */}
            <div className="grid grid-cols-2 gap-3.5 max-h-[220px] overflow-y-auto pr-0.5">
              {[
                { name: language === "ar" ? "نباتات داخلية" : "Indoor Plants", group: "indoor" },
                { name: language === "ar" ? "نباتات خارجية" : "Outdoor Plants", group: "outdoor" },
                { name: language === "ar" ? "تربة وأسمدة" : "Soil & Fertilizers", group: "soil" },
                { name: language === "ar" ? "مراكن وأحواض" : "Pots & Jars", group: "pots" },
                { name: language === "ar" ? "أدوات زراعية" : "Agricultural Tools", group: "tools" },
                { name: language === "ar" ? "بذور" : "Seeds", group: "seeds" },
                ...categories
                  .filter(cat => cat !== "all")
                  .filter(cat => {
                    const presetNames = ["نباتات داخلية", "Indoor Plants", "نباتات خارجية", "Outdoor Plants", "تربة وأسمدة", "Soil & Fertilizers", "مراكن وأحواض", "Pots & Jars", "أدوات زراعية", "Agricultural Tools", "بذور", "Seeds"];
                    return !presetNames.includes(cat);
                  })
                  .map(cat => ({ name: cat, group: "custom" }))
              ].map((catItem, idx) => {
                const countOfProds = products.filter(p => (p.category || "").trim() === catItem.name.trim()).length;
                return (
                  <button
                    key={`${catItem.name}-${idx}`}
                    type="button"
                    onClick={() => proceedWithAddingProduct(catItem.name)}
                    className="flex flex-col items-start p-3 bg-slate-50/55 hover:bg-emerald-50 hover:border-emerald-200 border border-slate-200/50 rounded-xl transition-all text-right group cursor-pointer"
                  >
                    <span className="font-bold text-xs text-slate-700 group-hover:text-emerald-700 block transition-colors">
                      {catItem.name}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-400 group-hover:text-emerald-600 block mt-1">
                      {language === "ar" ? `بادئة: ${getCategoryPrefix(catItem.name, categoryPrefixes)} (عدد: ${countOfProds})` : `Prefix: ${getCategoryPrefix(catItem.name, categoryPrefixes)} (${countOfProds} items)`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Input */}
            <div className="border-t border-slate-100 pt-4 flex flex-col gap-2">
              <label className="text-[11px] font-black text-slate-500">
                {language === "ar" ? "أو اكتب قسم مخصص جديد:" : "Or type a custom category name:"}
              </label>
              <div className="flex gap-2">
                <GlassInput
                  id="custom-pre-category-input"
                  placeholder={language === "ar" ? "مثال: هدايا ومستلزمات" : "e.g. Gift Wrapping"}
                  value={customPreCategoryName}
                  onChange={(e) => setCustomPreCategoryName(e.target.value)}
                  className="flex-1"
                />
                <GlassButton
                  id="submit-custom-pre-category-btn"
                  type="button"
                  onClick={() => {
                    if (customPreCategoryName.trim()) {
                      proceedWithAddingProduct(customPreCategoryName.trim());
                    }
                  }}
                  variant="primary"
                  className="shrink-0 h-10 px-4 font-bold text-xs"
                >
                  {language === "ar" ? "استمرار" : "Proceed"}
                </GlassButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 📃 DIALOG FORM MODAL FOR CRUDS */}
      {isOpen && (
        <div id="product-form-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-sm select-none">
          <div className="bg-white/95 border max-w-xl w-full rounded-2xl p-6 shadow-2xl flex flex-col gap-5 overflow-y-auto max-h-[90vh]">
            
            {/* Header info */}
            <div className="flex items-center justify-between border-b pb-3.5">
              <h3 className="text-base font-bold text-slate-800">
                {editingProduct ? t("prodEditTitle") : t("prodAddTitle")}
              </h3>
              <button id="close-product-form-modal" onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-slate-600 transition-all p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Input rows */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <GlassInput 
                  id="form-barcode-input"
                  label={t("prodBarcode")}
                  placeholder="e.g. 1001..."
                  value={barcode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBarcode(val);
                    setIsBarcodeManuallyEdited(true);
                    if (val.trim()) {
                      const opponent = products.find(p => p.barcode === val.trim() && (!editingProduct || p.id !== editingProduct.id));
                      if (opponent) {
                        setBarcodeError(language === "ar"
                          ? `⚠️ رقم الصنف مستخدم بالفعل للصنف: "${opponent.nameAr}"`
                          : `⚠️ Item number already used for item: "${opponent.nameEn}"`
                        );
                      } else {
                        setBarcodeError("");
                      }
                    } else {
                      setBarcodeError("");
                    }
                  }}
                  error={barcodeError}
                />
                
                <GlassInput 
                  id="form-external-barcode-input"
                  label={t("prodExternalBarcode")}
                  placeholder={language === "ar" ? "اضغط هنا ثم امسح بالقارئ" : "Scan item barcode"}
                  value={externalBarcode}
                  onChange={(e) => setExternalBarcode(e.target.value)}
                />

                <div className="flex flex-col gap-1.5 w-full">
                  <GlassInput 
                    id="form-category-input"
                    label={t("prodCategory")}
                    placeholder="مثال: نباتات داخلية، تربة وأسمدة"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    list="existing-product-categories"
                    required
                  />
                  <datalist id="existing-product-categories">
                    {categories.filter(cat => cat !== "all" && cat.trim() !== "").map(cat => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* 🛎️ خيار تحديد الصنف كخدمة */}
              <div className="border border-indigo-100 rounded-xl p-3 bg-indigo-50/10 flex flex-col gap-1 font-sans">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isService}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setIsService(enabled);
                      if (enabled) {
                        setIsPortion(false);
                        setCategory(language === "ar" ? "خدمات" : "Services");
                      }
                    }}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      {language === "ar" ? "هل هذا الصنف عبارة عن خدمة مدفوعة (تقليم، استشارة، إلخ)؟" : "Is this item a paid service (pruning, advisory, etc.)?"}
                    </span>
                    <span className="text-[10px] text-slate-500 block font-normal mt-0.5 leading-normal">
                      {language === "ar" ? "الخدمات ليس لها كميات مخزون ولا تؤثر على مستويات السلع المادية وتتوفر بشكل غير محدود." : "Services do not track material inventory and represent intangible offerings."}
                    </span>
                  </div>
                </label>
              </div>

              {!isService && (
                <>
                  {/* ⚖️ خيار نوع وحدة القياس (كيلو، لتر، عدد) */}
                  <div className="grid grid-cols-1 gap-4">
                    <div className="flex flex-col gap-1.5 w-full text-right">
                      <label className="text-xs font-bold text-slate-700">
                        {language === "ar" ? "نوع وحدة القياس" : "Product Measurement Unit"}
                      </label>
                      <div className="flex gap-4">
                        <label className="flex-1 flex items-center justify-between p-2 rounded-lg border bg-slate-50/50 hover:bg-slate-50 cursor-pointer select-none">
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="unitType"
                              value="piece"
                              checked={unitType === "piece"}
                              onChange={() => setUnitType("piece")}
                              className="w-4 h-4 cursor-pointer text-blue-600"
                            />
                            <span className="text-xs font-bold text-slate-700">{language === "ar" ? "عدد" : "Piece"}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-semibold">[ 1x ]</span>
                        </label>
                        <label className="flex-1 flex items-center justify-between p-2 rounded-lg border bg-slate-50/50 hover:bg-slate-50 cursor-pointer select-none">
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="unitType"
                              value="kg"
                              checked={unitType === "kg"}
                              onChange={() => setUnitType("kg")}
                              className="w-4 h-4 cursor-pointer text-blue-600"
                            />
                            <span className="text-xs font-bold text-slate-700">{language === "ar" ? "كيلو" : "Kg"}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-semibold">[ 1kg ]</span>
                        </label>
                        <label className="flex-1 flex items-center justify-between p-2 rounded-lg border bg-slate-50/50 hover:bg-slate-50 cursor-pointer select-none">
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="unitType"
                              value="liter"
                              checked={unitType === "liter"}
                              onChange={() => setUnitType("liter")}
                              className="w-4 h-4 cursor-pointer text-blue-600"
                            />
                            <span className="text-xs font-bold text-slate-700">{language === "ar" ? "لتر" : "Liter"}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-semibold">[ 1L ]</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* 🧩 قسم التجزئة لتقسيم الأسمدة والمواد الكبيرة والخصم التلقائي من الكلي */}
                  <div className="border border-indigo-100 rounded-xl p-4 bg-indigo-50/15 flex flex-col gap-3 font-sans">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isPortion}
                        onChange={(e) => setIsPortion(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        {language === "ar" 
                          ? "هل هذا المنتج مجزأ (تابع لمنتج رئيسي أكبر لتسهيل الخصم من الكلي)؟" 
                          : "Is this a portion of a larger master product (auto-deduct bulk stock)?"}
                      </span>
                    </label>

                    {isPortion && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-1">
                        <div className="flex flex-col gap-1 text-right">
                          <label className="text-[10px] font-bold text-slate-500">
                            {language === "ar" ? "اختر المنتج الرئيسي الكبير" : "Select Master Product"}
                          </label>
                          <select
                            value={parentBulkId}
                            onChange={(e) => setParentBulkId(e.target.value)}
                            className="w-full h-10 px-3.5 text-xs bg-white text-slate-800 font-extrabold border rounded-lg focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                            required={isPortion}
                          >
                            <option value="">{language === "ar" ? "-- اختر منتجاً رئيسياً --" : "-- Select Master --"}</option>
                            {products
                              .filter(p => p.id !== editingProduct?.id && !p.isBundle && !p.isPortion)
                              .map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.nameAr} ({p.unitType === "kg" ? "كيلو" : p.unitType === "liter" ? "لتر" : "عدد"}) — [رمز: {p.id}]
                                </option>
                              ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1 text-right">
                          <label className="text-[10px] font-bold text-slate-500">
                            {language === "ar" ? "مقدار الخصم من الكلي عند بيع كل وحدة" : "Deduction qty from master per unit sold"}
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="مثال: 1"
                            value={portionDeductionQty}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                setPortionDeductionQty(val);
                              }
                            }}
                            className="w-full h-10 px-3.5 text-xs font-bold font-mono bg-white text-slate-800 border rounded-lg focus:ring-2 focus:ring-indigo-500 text-center"
                            required={isPortion}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-4">
                <GlassInput 
                  id="form-name-ar-input"
                  ref={nameArInputRef}
                  label={t("prodNameAr")}
                  placeholder="مثال: حليب المراعي"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      costInputRef.current?.focus();
                      costInputRef.current?.select();
                    }
                  }}
                  required
                />
                <GlassInput 
                  id="form-name-en-input"
                  label={t("prodNameEn") + (language === 'ar' ? ' (اختياري)' : ' (Optional)')}
                  placeholder="e.g. Almarai Milk"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      costInputRef.current?.focus();
                      costInputRef.current?.select();
                    }
                  }}
                />
              </div>

              <div className={`${isService ? "grid grid-cols-2" : "grid grid-cols-4"} gap-3 font-sans`}>
                <GlassInput 
                  id="form-cost-input"
                  ref={costInputRef}
                  type="text"
                  inputMode="decimal"
                  label={t("prodCost")}
                  value={cost}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                      setCost(val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      priceInputRef.current?.focus();
                      priceInputRef.current?.select();
                    }
                  }}
                  required
                />
                <GlassInput 
                  id="form-price-input"
                  ref={priceInputRef}
                  type="text"
                  inputMode="decimal"
                  label={t("prodPrice")}
                  value={price}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                      setPrice(val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (isService) {
                        handleSubmit(e);
                      } else {
                        stockInputRef.current?.focus();
                        stockInputRef.current?.select();
                      }
                    }
                  }}
                  required
                />
                {!isService && (
                  <>
                    <GlassInput 
                      id="form-stock-input"
                      ref={stockInputRef}
                      type="text"
                      inputMode="decimal"
                      label={t("prodStock")}
                      value={stock}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) {
                          setStock(val);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSubmit(e);
                        }
                      }}
                      required
                    />
                    <GlassInput 
                      id="form-min-stock-input"
                      type="text"
                      inputMode="decimal"
                      label={t("prodMinStock")}
                      value={minStockAlert}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d*\.?\d*$/.test(val)) {
                          setMinStockAlert(val);
                        }
                      }}
                      required
                    />
                  </>
                )}
              </div>

              {/* Photo uploader base64 with drag-and-drop */}
              <div 
                id="product-image-drag-drop-zone"
                className={`border-2 border-dashed rounded-xl p-5 transition-all duration-200 text-center relative ${
                  isDragging 
                    ? "border-blue-500 bg-blue-50/20 shadow-md" 
                    : "border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-350 cursor-pointer"
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => document.getElementById("product-image-uploader-btn")?.click()}
              >
                <input 
                  id="product-image-uploader-btn"
                  type="file" 
                  accept="image/*" 
                  onChange={handleImageUpload} 
                  className="hidden"
                />
                
                <div className="flex flex-col items-center justify-center gap-2 select-none">
                  {image ? (
                    <div className="relative group/img-preview">
                      <img 
                        id="form-product-image-preview" 
                        src={image} 
                        alt="Preview" 
                        className="w-24 h-24 object-cover rounded-xl border border-slate-250 shadow-md block mx-auto transition-transform hover:scale-[1.02]" 
                        onClick={(e) => e.stopPropagation()} 
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setImage("");
                        }}
                        className="absolute -top-2 -right-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 shadow-lg transition-transform hover:scale-110 cursor-pointer"
                        title={language === "ar" ? "حذف الصورة" : "Remove Image"}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[10px] font-bold text-slate-400 mt-2 block">
                        {language === "ar" ? "صورة المنتج المحملة حالياً (انقر للتغيير)" : "Current loaded product image (click to change)"}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold text-lg shadow-[0_4px_10px_rgba(45,106,79,0.08)] animate-leaf-float">
                        🌱
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-slate-700 leading-snug">
                          {language === "ar" ? "اسحب وأفلت صورة المنتج هنا أو انقر للتصفح" : "Drag & drop product image here or click to browse"}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {language === "ar" ? "الصيغ المدعومة: PNG, JPG, WebP" : "Supported formats: PNG, JPG, WebP"}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Action layout */}
              <div className="flex justify-end gap-3 mt-2 border-t pt-4">
                <GlassButton id="form-product-cancel" type="button" onClick={() => setIsOpen(false)}>{t("cancel")}</GlassButton>
                <GlassButton id="form-product-save" type="submit" variant="primary">{t("save")}</GlassButton>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* 📂 CATEGORIES MANAGER GRAPHICAL DIALOG */}
      {isCatManagerOpen && (
        <div id="category-manager-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-sm select-none">
          <div className="bg-white border max-w-lg w-full rounded-2xl p-6 shadow-2xl flex flex-col gap-4 overflow-y-auto max-h-[85vh]">
            
            {/* Header info */}
            <div className="flex items-center justify-between border-b pb-3.5">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>{t("categoryManager")}</span>
              </h3>
              <button id="close-category-manager" onClick={() => {
                setIsCatManagerOpen(false);
                setEditingCategory(null);
                setDeletingCategory(null);
              }} className="text-slate-400 hover:text-slate-600 transition-all p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* If we are renaming a category */}
            {editingCategory ? (
              <div id="category-rename-container" className="flex flex-col gap-4">
                <span className="text-xs font-bold text-slate-500">{t("renameCategoryTitle")}: <b className="text-slate-800 font-bold">{editingCategory}</b></span>
                <GlassInput 
                  id="category-rename-input"
                  label={t("renameCategoryPrompt")}
                  placeholder="e.g. ألعاب، مجلات"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  required
                />
                <div className="flex justify-end gap-2 border-t pt-3.5">
                  <GlassButton id="category-rename-cancel" onClick={() => setEditingCategory(null)}>{t("cancel")}</GlassButton>
                  <GlassButton id="category-rename-save" onClick={() => {
                    const cleanName = newCategoryName.trim();
                    if (cleanName) {
                      renameCategory(editingCategory, cleanName);
                      // Update active page filters if renaming the currently selected filter
                      if (selectedCategory === editingCategory) {
                        setSelectedCategory(cleanName);
                      }
                      setEditingCategory(null);
                      setNewCategoryName("");
                    }
                  }} variant="primary">{t("save")}</GlassButton>
                </div>
              </div>
            ) : deletingCategory ? (
              /* If we are deleting a category */
              <div id="category-delete-container" className="flex flex-col gap-4">
                <span className="text-xs font-bold text-slate-500">{t("deleteCategoryTitle")}: <b className="text-slate-850 font-bold">{deletingCategory}</b></span>
                
                <div className="bg-amber-500/10 border border-amber-500/20 text-xs p-3 rounded-lg text-slate-700 font-semibold mb-2">
                  ⚠️ {t("deleteCategoryPrompt")}
                </div>

                <div className="flex flex-col gap-3">
                  <label id="delete-opt-move" className="flex items-start gap-2.5 p-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 cursor-pointer hover:bg-slate-100/30 transition-colors">
                    <input 
                      type="radio" 
                      name="delete-opt" 
                      value="move" 
                      checked={deleteOptionProducts === "move"} 
                      onChange={() => setDeleteOptionProducts("move")}
                      className="mt-0.5 cursor-pointer" 
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-slate-800">{t("deleteCategoryOptionMove")}</span>
                    </div>
                  </label>

                  <label id="delete-opt-delete" className="flex items-start gap-2.5 p-3 rounded-xl border border-dashed border-rose-200 bg-rose-50/20 cursor-pointer hover:bg-rose-50/40 transition-colors">
                    <input 
                      type="radio" 
                      name="delete-opt" 
                      value="delete" 
                      checked={deleteOptionProducts === "delete"} 
                      onChange={() => setDeleteOptionProducts("delete")}
                      className="mt-0.5 cursor-pointer" 
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-rose-800">{t("deleteCategoryOptionDelete")}</span>
                    </div>
                  </label>
                </div>

                <div className="flex justify-end gap-2 border-t pt-3.5">
                  <GlassButton id="category-delete-cancel" onClick={() => setDeletingCategory(null)}>{t("cancel")}</GlassButton>
                  <GlassButton id="category-delete-confirm" onClick={() => {
                    deleteCategory(deletingCategory, deleteOptionProducts === "delete");
                    // Reset selected filter if we deleted it
                    if (selectedCategory === deletingCategory) {
                      setSelectedCategory("all");
                    }
                    setDeletingCategory(null);
                  }} variant="danger">{t("actionConfirm")}</GlassButton>
                </div>
              </div>
            ) : (
              /* Normal categories list */
              <div id="categories-manager-list" className="flex flex-col gap-3 font-sans">
                {/* 🆕 Direct Addition Form for Categories */}
                <div id="add-standalone-category-form" className="flex gap-2 items-end border-b border-dashed border-slate-200 pb-3.5 mb-2">
                  <div className="flex-1">
                    <GlassInput 
                      id="standalone-category-input-field"
                      label={t("addCategoryTitle")}
                      placeholder={t("addCategoryPromptPlaceholder")}
                      value={standaloneCategoryInput}
                      onChange={(e) => setStandaloneCategoryInput(e.target.value)}
                    />
                  </div>
                  <GlassButton 
                    id="add-standalone-category-submit"
                    onClick={() => {
                      const cleanName = standaloneCategoryInput.trim();
                      if (cleanName) {
                        addCategory(cleanName);
                        setStandaloneCategoryInput("");
                      }
                    }}
                    variant="primary"
                    className="shrink-0 h-9.5 px-4 text-xs font-semibold"
                  >
                    {t("addCategoryBtn")}
                  </GlassButton>
                </div>

                <div className="overflow-y-auto max-h-[300px] divide-y divide-slate-100 flex flex-col">
                  {categories.filter(c => c !== "all").map((cat) => {
                    const count = products.filter(p => p.category === cat).length;
                    return (
                      <div key={cat} className="flex justify-between items-center py-2.5 border-b border-slate-100 last:border-0 hover:bg-slate-50/50 px-1 rounded-lg transition-colors gap-3">
                        <div className="flex flex-col flex-1 min-w-0 text-right">
                          <span className="text-xs font-bold text-slate-800 truncate" title={cat}>{cat}</span>
                          <span className="text-[10px] text-slate-400 font-semibold">{t("productCount")}: {count}</span>
                        </div>

                        {/* Editable Category Prefix */}
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/65 rounded-lg px-2.5 py-1.5 shrink-0">
                          <span className="text-[10px] text-slate-500 font-bold shrink-0">
                            {language === "ar" ? "البادئة" : "Prefix"}:
                          </span>
                          <input 
                            type="text"
                            placeholder="9"
                            maxLength={5}
                            value={categoryPrefixes[cat] || getCategoryPrefix(cat, categoryPrefixes)} 
                            onChange={(e) => {
                              const val = e.target.value.trim().replace(/\s/g, "");
                              updateCategoryPrefix(cat, val);
                            }}
                            className="w-14 h-7 text-center border border-slate-200 bg-white hover:border-slate-300 focus:border-indigo-500 rounded-md text-xs font-mono font-bold text-slate-800 transition-all outline-none"
                          />
                        </div>

                        <div className="flex gap-1.5 shrink-0">
                          <button 
                            id={`cat-edit-btn-${cat}`}
                            onClick={() => {
                              setEditingCategory(cat);
                              setNewCategoryName(cat);
                            }} 
                            className="p-1 px-2.5 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 rounded transition-colors"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button 
                            id={`cat-delete-btn-${cat}`}
                            onClick={() => {
                              setDeletingCategory(cat);
                              setDeleteOptionProducts("move");
                            }} 
                            className="p-1 px-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 rounded transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {categories.filter(c => c !== "all").length === 0 && (
                    <div className="py-8 text-center text-slate-400 font-bold">{t("noData")}</div>
                  )}
                </div>
                
                <div className="flex justify-end pt-4 border-t mt-2">
                  <GlassButton id="close-category-manager-btn" onClick={() => setIsCatManagerOpen(false)}>{t("cancel")}</GlassButton>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* ⚠️ CUSTOM WARNING DIALOG (Alternative to standard window.alert) */}
      {unauthorizedMessage && (
        <div id="product-unauthorized-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="unauthorized-dialog-panel" className="max-w-sm w-full bg-white border border-rose-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">
              {language === "ar" ? "تنبيه الصلاحيات" : "Authorization Warning"}
            </h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">{unauthorizedMessage}</p>
            <div className="flex justify-end mt-2">
              <GlassButton 
                id="close-unauthorized-btn"
                onClick={() => setUnauthorizedMessage(null)}
                variant="primary"
                className="px-6 py-2 text-xs font-bold font-sans"
              >
                {language === "ar" ? "موافق" : "OK"}
              </GlassButton>
            </div>
          </GlassCard>
        </div>
      )}

      {/* 🗑️ CUSTOM CONFIRM DELETE DIALOG */}
      {productToDelete && (
        <div id="product-delete-dialog" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
          <GlassCard id="delete-dialog-panel" className="max-w-sm w-full bg-white border border-rose-200 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-right">
            <h4 className="text-sm font-bold text-rose-600 font-sans tracking-tight">
              {language === "ar" ? "تأكيد حذف المنتج" : "Confirm Product Delete"}
            </h4>
            <p className="text-xs text-slate-600 font-medium font-sans leading-relaxed">
              {language === "ar" 
                ? `هل أنت متأكد من رغبتك في حذف المنتج "${productToDelete.nameAr}"؟ لا يمكن التراجع عن هذا الإجراء.` 
                : `Are you sure you want to delete "${productToDelete.nameEn}"? This action cannot be undone.`}
            </p>
            <div className="flex justify-end gap-2 mt-2">
              <GlassButton 
                id="cancel-delete-product-btn"
                onClick={() => setProductToDelete(null)}
                className="px-4 py-2 text-xs font-bold font-sans"
              >
                {t("cancel")}
              </GlassButton>
              <GlassButton 
                id="confirm-delete-product-btn"
                onClick={() => {
                  deleteProduct(productToDelete.id);
                  setProductToDelete(null);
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

    </div>
  );
};
