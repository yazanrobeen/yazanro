import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";
import { Product } from "../types";

// Ensure Firebase is only initialized once
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope("https://www.googleapis.com/auth/spreadsheets");
provider.addScope("https://www.googleapis.com/auth/drive.file");

let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Initialize observer
export const initAuth = (
  onAuthSuccess: (user: User, token: string) => void,
  onAuthFailure: () => void
) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Token might have expired or wasn't saved.
        cachedAccessToken = null;
        onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
};

// Sign in with Google provider
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to get Google Sheets accessToken from Auth Credentials");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error("Firebase Google Sign-In error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const googleSignOut = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

/**
 * Creates a brand new Google Spreadsheet with the "Bundle_Components" sheet structure.
 * Then, uploads any composite products (bundles) defined in the system.
 */
export const syncBundleComponentsToGoogleSheets = async (
  products: Product[],
  onProgress: (statusText: string) => void
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error("⚠️ يرجى تسجيل الدخول بحساب جوجل أولاً للحصول على الصلاحيات.");
  }

  onProgress("جاري إنشاء جدول Google Sheet جديد يحتوي على أوراق (Products) و (Bundle_Components)...");

  // 1. Create Spreadsheet with "Products" and "Bundle_Components" sheets
  const createResponse = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      properties: {
        title: "إدارة المخزون ومكونات الحزم المركبة - Smart POS"
      },
      sheets: [
        {
          properties: {
            title: "Products",
            gridProperties: {
              frozenRowCount: 1
            }
          }
        },
        {
          properties: {
            title: "Bundle_Components",
            gridProperties: {
              frozenRowCount: 1
            }
          }
        }
      ]
    })
  });

  if (!createResponse.ok) {
    const errText = await createResponse.text();
    console.error("Sheets Creation failed:", errText);
    throw new Error(`تعذر إنشاء الملف في جوجل شيتس (كود: ${createResponse.status})`);
  }

  const sheetData = await createResponse.json();
  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl = sheetData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;

  // 2. Prepare "Products" sheet data
  onProgress("تم إنشاء الملف. جاري صياغة بيانات المنتجات والمخزون المتاحة...");
  const productHeaders = [
    "Product_ID", 
    "Barcode", 
    "Name_Arabic", 
    "Name_English", 
    "Category", 
    "Price", 
    "Cost", 
    "Stock"
  ];
  const productValues: any[][] = [productHeaders];
  products.forEach((p) => {
    productValues.push([
      p.id,
      p.barcode,
      p.nameAr,
      p.nameEn,
      p.category,
      p.price,
      p.cost,
      p.stock
    ]);
  });

  // 3. Prepare "Bundle_Components" sheet data
  const bundleHeaders = [
    "Bundle_ID", 
    "Component_Product_ID", 
    "Component_Qty",
    "Bundle_Name (Arabic)",
    "Component_Name (Arabic)"
  ];
  const bundleValues: any[][] = [bundleHeaders];

  // Filter products that are bundles
  const bundles = products.filter(p => p.isBundle && p.bundleComponents && p.bundleComponents.length > 0);
  bundles.forEach((bundle) => {
    bundle.bundleComponents?.forEach((comp) => {
      const compProd = products.find(p => p.id === comp.productId);
      bundleValues.push([
        bundle.id,
        comp.productId,
        comp.quantity,
        bundle.nameAr,
        compProd ? compProd.nameAr : "غير معروف"
      ]);
    });
  });

  onProgress("جاري تعبئة بيانات المنتجات في ورقة العمل 'Products'...");

  // Write Products to Products!A1
  const updateProdResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Products!A1?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        range: "Products!A1",
        majorDimension: "ROWS",
        values: productValues
      })
    }
  );

  if (!updateProdResponse.ok) {
    const errText = await updateProdResponse.text();
    console.error("Products sheet write failed:", errText);
    throw new Error("فشلت عملية كتابة قائمة المنتجات في ورقة العمل.");
  }

  onProgress(`جاري كتابة مكونات الحزم لعدد ${bundles.length} باقة في 'Bundle_Components'...`);

  // Write Bundle Components to Bundle_Components!A1
  const updateBundleResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Bundle_Components!A1?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        range: "Bundle_Components!A1",
        majorDimension: "ROWS",
        values: bundleValues
      })
    }
  );

  if (!updateBundleResponse.ok) {
    const errText = await updateBundleResponse.text();
    console.error("Bundle components sheet write failed:", errText);
    throw new Error("فشلت عملية كتابة هيكل مكونات الحزم في ورقة العمل.");
  }

  onProgress("تمت مزامنة وبناء جدول المنتجات ومكونات الحزم المركبة بنجاح سحابياً!");
  return { spreadsheetId, spreadsheetUrl };
};

/**
 * Appends a row to a Google Sheet.
 */
export const appendRowToSheet = async (
  spreadsheetId: string,
  sheetName: string,
  values: any[]
): Promise<void> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error("⚠️ يرجى تسجيل الدخول بحساب جوجل أولاً.");
  }

  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}!A1:append?valueInputOption=USER_ENTERED`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        values: [values]
      })
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    console.error("Sheets Append failed:", errText);
    throw new Error(`فشلت عملية الإضافة لمستند جوجل شيتس (كود: ${response.status})`);
  }
};
