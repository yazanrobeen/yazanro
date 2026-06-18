/**
 * SMART POS - GOOGLE APPS SCRIPT
 * For "Products" and "Bundle_Components" Synchronization & Stock Management
 * 
 * INSTRUCTIONS:
 * 1. Open your generated Google Sheet.
 * 2. Click "Extensions" in the top menu, then select "Apps Script".
 * 3. Delete any default code in Code.gs, paste this script below, and save (Ctrl+S / Cmd+S).
 * 4. You can use/invoke this function when recording/processing a sell transaction,
 *    or trigger it programmatically when the "Products" sheet is updated or via custom menu.
 */

/**
 * Creates a Custom Menu in the Google Spreadsheet to easily execute the script manually or test deductions.
 */
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("Smart POS Operations")
    .addItem("خصم كميات حزمة يدوياً للتجربة (Deduct Bundle Stock)", "promptAndDeductBundle")
    .addToUi();
}

/**
 * Iterates through the 'Bundle_Components' and 'Products' sheets
 * to deduct the stock levels of the individual components whenever a bundle is sold.
 * 
 * @param {string} bundleId - The ID of the composite bundle product sold.
 * @param {number} bundleQtySold - The volume/quantity of bundles purchased.
 */
function deductComponentStocks(bundleId, bundleQtySold) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var productsSheet = ss.getSheetByName("Products");
  var componentsSheet = ss.getSheetByName("Bundle_Components");
  
  if (!productsSheet) {
    throw new Error("⚠️ ورقة العمل 'Products' غير موجودة في هذا الملف.");
  }
  if (!componentsSheet) {
    throw new Error("⚠️ ورقة العمل 'Bundle_Components' غير موجودة في هذا الملف.");
  }
  
  // 1. Get raw data from Bundle_Components
  var componentsData = componentsSheet.getDataRange().getValues();
  if (componentsData.length <= 1) {
    Logger.log("لا توجد مكونات مسجلة في ورقة Bundle_Components.");
    return false;
  }
  
  // Read headers to determine column indices dynamically
  var compHeaders = componentsData[0];
  var colBundleId = compHeaders.indexOf("Bundle_ID");
  var colCompProdId = compHeaders.indexOf("Component_Product_ID");
  var colCompQty = compHeaders.indexOf("Component_Qty");
  
  if (colBundleId === -1 || colCompProdId === -1 || colCompQty === -1) {
    // Fallback search in case column names differ slightly
    colBundleId = 0;
    colCompProdId = 1;
    colCompQty = 2;
  }
  
  // Find all components linked to this bundle ID
  var componentsToDeduct = [];
  for (var i = 1; i < componentsData.length; i++) {
    var bId = componentsData[i][colBundleId].toString().trim();
    if (bId === bundleId.toString().trim()) {
      var prodId = componentsData[i][colCompProdId].toString().trim();
      var qtyNeeded = Number(componentsData[i][colCompQty]);
      
      if (prodId && !isNaN(qtyNeeded)) {
        componentsToDeduct.push({
          id: prodId,
          qtyToDeduct: qtyNeeded * bundleQtySold
        });
      }
    }
  }
  
  if (componentsToDeduct.length === 0) {
    Logger.log("❌ لم يتم العثور على أي مكونات فرعية مرتبطة بالمعرف: " + bundleId);
    return false;
  }
  
  // 2. Iterate and deduct from Products sheet
  var productsData = productsSheet.getDataRange().getValues();
  var prodHeaders = productsData[0];
  var colProductId = prodHeaders.indexOf("Product_ID");
  var colStock = prodHeaders.indexOf("Stock");
  
  if (colProductId === -1 || colStock === -1) {
    colProductId = 0;
    colStock = 7; // default 8th column index (0-based)
  }
  
  var successfullyUpdated = 0;
  
  // For each component item, look up the target row and update its Stock cell
  for (var j = 0; j < componentsToDeduct.length; j++) {
    var component = componentsToDeduct[j];
    var found = false;
    
    for (var r = 1; r < productsData.length; r++) {
      var currentProdId = productsData[r][colProductId].toString().trim();
      
      if (currentProdId === component.id) {
        var currentStock = Number(productsData[r][colStock]);
        if (isNaN(currentStock)) currentStock = 0;
        
        var newStock = Math.max(0, currentStock - component.qtyToDeduct);
        
        // Update both local replica for loops & write directly to spreadsheet cell
        productsData[r][colStock] = newStock;
        productsSheet.getRange(r + 1, colStock + 1).setValue(newStock);
        
        Logger.log("✅ تم تحديث المنتج الفرعي [" + component.id + "]: المخزون القديم " + currentStock + " | المخزون الجديد " + newStock);
        found = true;
        successfullyUpdated++;
        break;
      }
    }
    
    if (!found) {
      Logger.log("⚠️ تحذير: المعرف الفرعي [" + component.id + "] غير موجود في قائمة المنتجات.");
    }
  }
  
  return successfullyUpdated > 0;
}

/**
 * Helper interactive function that prompts the owner for Bundle_ID and Quantity sold.
 * Accessible from the Custom Menu ("Smart POS Operations").
 */
function promptAndDeductBundle() {
  var ui = SpreadsheetApp.getUi();
  
  // 1. Prompt for Bundle ID
  var responseId = ui.prompt(
    "طلب حزمة جديدة",
    "فضلاً أدخل كود المعرف للحزمة (Bundle_ID) التي تريد خصم مكوناتها:",
    ui.ButtonSet.OK_CANCEL
  );
  
  if (responseId.getSelectedButton() !== ui.Button.OK) return;
  var bundleId = responseId.getResponseText().trim();
  if (!bundleId) {
    ui.alert("⚠️ يجب تزويد كود الحزمة للمتابعة.");
    return;
  }
  
  // 2. Prompt for Qty sold
  var responseQty = ui.prompt(
    "كمية المبيعات",
    "أدخل كمية مبيعات الحزمة المركبة (العدد المباع):",
    ui.ButtonSet.OK_CANCEL
  );
  
  if (responseQty.getSelectedButton() !== ui.Button.OK) return;
  var qtySold = Number(responseQty.getResponseText().trim());
  if (isNaN(qtySold) || qtySold <= 0) {
    ui.alert("⚠️ يرجى إدخال كمية صحيحة أكبر من الصفر.");
    return;
  }
  
  // Execute stock subtraction
  try {
    var success = deductComponentStocks(bundleId, qtySold);
    if (success) {
      ui.alert("🎉 تم خصم كميات المكونات الفرعية بنجاح من ورقة 'Products'!");
    } else {
      ui.alert("⚠️ لم يتم تحديث أي مخزون. يرجى التأكد من مطابقة كود الحزمة (Bundle_ID) في كلا الورقتين.");
    }
  } catch (err) {
    ui.alert("❌ حدث خطأ غير متوقع:\n" + err.message);
  }
}
