import * as XLSX from "xlsx";
import path from "path";

const cols = [
  "ID",
  "Module",
  "Priority",
  "Type",
  "Given",
  "When",
  "Then (Frontend)",
  "Then (Backend / Finance)",
  "Status",
  "Notes",
];

const rows = (arr) =>
  arr.map((r) => {
    const o = {};
    cols.forEach((c, i) => {
      o[c] = r[i] ?? "";
    });
    return o;
  });

const sheets = {};

sheets["00_Smoke_Order"] = rows([
  ["S01", "Smoke", "P0", "Positive", "Fresh tenant / test company", "Run flows in order 1→7", "Each step passes UI", "Journals + stock match at each step", "", "Do not skip order"],
  ["S02", "Smoke", "P0", "Positive", "After setup", "1) Opening stock import", "Import success; POs Received", "Dr Inv 1300 / Cr AP 2000", "", "Tax 0 non-recoverable"],
  ["S03", "Smoke", "P0", "Positive", "Stock available", "2) Purchase Received (VAT recoverable)", "Status Received; stock ↑", "Dr Inv + Dr VAT Rec 1150 / Cr AP", "", "Check WAVG"],
  ["S04", "Smoke", "P0", "Positive", "Customer + stock", "3) Sale create → Delivered → Payment", "AR then Paid; stock ↓ on Delivered", "Create: Dr AR/Cr Rev/Cr VAT2050; Delivered: Dr COGS/Cr Inv; Pay: Dr Bank/Cr AR", "", ""],
  ["S05", "Smoke", "P0", "Positive", "Posted sale + purchase", "4) Credit note (return) + Debit note (return)", "Both Applied", "CN: AR↓ + restock COGS; DN: AP↓ + Inv↓", "", ""],
  ["S06", "Smoke", "P0", "Positive", "Two warehouses + stock", "5) Transfer Complete + Issue Damage", "Qty moved; issue qty ↓", "Transfer: no JE; Issue: Dr 5310 / Cr Inv", "", ""],
  ["S07", "Smoke", "P0", "Positive", "BOM + warehouse", "6) Production Complete (+ other cost)", "FG ↑ raw ↓", "Other cost only: Dr Inv / Cr AP", "", ""],
  ["S08", "Smoke", "P0", "Positive", "After all above", "7) Finance checks", "Ledger/AR/AP/Tax/Bank consistent", "All expected accounts move", "", "See Finance_UI"],
]);

sheets["01_Master_Data"] = rows([
  ["M01", "Category", "P2", "Positive", "Auth: inventory-category.create", "Add category", "Saved; list shows", "API 201; no journal", "", ""],
  ["M02", "Product", "P2", "Positive", "Category exists", "Add product + variant", "Detail OK", "No journal", "", ""],
  ["M03", "Warehouse", "P2", "Positive", "Auth: warehouse.create", "Add warehouse", "List shows", "No journal", "", ""],
  ["M04", "Quotation", "P1", "Positive", "Customer + variants", "Create quotation → Convert to sale", "Quotation Converted; sale opens", "No JE on quotation; sale JE on create", "", ""],
  ["M05", "Category", "P2", "Negative", "Duplicate code", "Save same code again", "Validation / error toast", "409 or business error; no dup", "", ""],
  ["M06", "Variant", "P2", "Negative", "Missing required fields", "Submit empty form", "Inline validation", "No API call / 400", "", ""],
  ["M07", "Warehouse", "P2", "Negative", "View-only role", "Open Add Warehouse", "Button hidden / redirect", "API 403", "", ""],
]);

sheets["02_Customers_Suppliers"] = rows([
  ["C01", "Customer", "P0", "Positive", "New customer", "Create with opening balance 1000", "OB on Debit/Credit tab", "JE: Dr AR 1100 / Cr RE 3000", "", ""],
  ["C02", "Customer", "P0", "Positive", "OB unpaid", "Collect OB via cash/bank", "Paid ↑ balance ↓", "Dr Cash|Bank / Cr AR", "", ""],
  ["C03", "Customer", "P0", "Positive", "Has invoices + OB", "Open Ledger tab", "Running balance matches", "ledger_line sum = AR movement", "", ""],
  ["C04", "Supplier", "P0", "Positive", "New supplier OB 2000", "Create + pay OB", "AP due then paid", "Dr RE/Cr AP; pay Dr AP/Cr Bank", "", ""],
  ["C05", "Customer", "P0", "Negative", "OB 1000, paid 600 already", "Edit OB down to 400", "Error shown", "opening_balance_below_paid; no JE", "", ""],
  ["C06", "Customer", "P0", "Negative", "OB locked after payment rules", "Edit OB improperly", "Blocked", "opening_balance_locked", "", ""],
  ["C07", "Customer", "P1", "Negative", "Invalid phone / duplicate", "Create invalid", "Validation", "No customer; no OB JE", "", ""],
  ["C08", "Supplier", "P1", "Negative", "Pay OB > remaining OB", "Overpay", "Error", "No overpayment JE", "", ""],
  ["C09", "Customer", "P1", "Negative", "No bank/cash permission", "Collect OB", "Payment UI gated or 403", "No JE", "", ""],
  ["C10", "Both", "P1", "Negative", "Delete customer/supplier with open AR/AP", "Delete", "Blocked", "Cascade prevented", "", ""],
]);

sheets["03_Sales"] = rows([
  ["SA01", "Sale", "P0", "Positive", "Customer + stocked variant + tax", "Create sale", "Invoice created Unpaid", "Dr AR total / Cr Revenue / Cr VAT Payable 2050; stock unchanged", "", ""],
  ["SA02", "Sale", "P0", "Positive", "Sale Pending", "Mark delivery Delivered", "Status Delivered; stock ↓", "Dr COGS 5300 / Cr Inventory 1300; batches ↓", "", "Once only"],
  ["SA03", "Sale", "P0", "Positive", "Unpaid delivered sale", "Record full payment", "Paid", "Dr Bank|Cash / Cr AR", "", ""],
  ["SA04", "Sale", "P1", "Positive", "Partial pay then remainder", "Two payments", "Partial → Paid", "Two payment JEs; AR clears", "", ""],
  ["SA05", "Sale", "P1", "Positive", "Paid sale", "Refund", "Balance restores", "Dr AR / Cr Bank", "", ""],
  ["SA06", "Sale", "P0", "Negative", "Insufficient stock", "Deliver", "Error toast; status not Delivered", "No COGS JE; stock unchanged", "", "Critical"],
  ["SA07", "Sale", "P0", "Negative", "Already Delivered", "Deliver again", "No double apply", "No second COGS JE", "", "Idempotent"],
  ["SA08", "Sale", "P0", "Negative", "Delivered sale", "Cancel", "Blocked", "No reverse", "", ""],
  ["SA09", "Sale", "P0", "Negative", "Pending sale", "Cancel", "Cancelled", "Reverse AR/Rev/VAT; no COGS if not stockApplied", "", ""],
  ["SA10", "Sale", "P1", "Negative", "InTransit", "Cancel", "Cancelled OK", "Same as Pending cancel rules", "", ""],
  ["SA11", "Sale", "P1", "Negative", "Zero / negative qty lines", "Save", "Validation", "No invoice", "", ""],
  ["SA12", "Sale", "P1", "Negative", "Inactive customer", "Select & save", "Blocked or warning", "No JE", "", ""],
  ["SA13", "Sale", "P1", "Negative", "Pay more than balance due", "Overpay", "Error", "No excess JE", "", ""],
  ["SA14", "Sale", "P1", "Negative", "Refund > paid", "Refund excess", "Error", "No JE", "", ""],
  ["SA15", "Sale", "P1", "Negative", "sales-invoice.create missing", "Open Add Sale", "Hidden / 403", "403", "", ""],
  ["SA16", "Sale", "P1", "Negative", "Concurrent deliver two tabs", "Both click Delivered", "One success one fail", "Single COGS JE", "", "Race"],
  ["SA17", "Sale", "P2", "Negative", "Wrong warehouse / no batch", "Deliver", "Error", "No stock/COGS", "", ""],
]);

sheets["04_Purchases"] = rows([
  ["PU01", "Purchase", "P0", "Positive", "Supplier + variant", "Create Draft → Ordered → Transit", "Statuses update", "No JE until Received", "", ""],
  ["PU02", "Purchase", "P0", "Positive", "Tax recoverable ON", "Mark Received", "Stock ↑; cost WAVG", "Dr Inv / Dr VAT Rec 1150 / Cr AP total", "", ""],
  ["PU03", "Purchase", "P0", "Positive", "Tax recoverable OFF", "Received", "Stock ↑", "Tax in inventory cost; no 1150", "", ""],
  ["PU04", "Purchase", "P0", "Positive", "Open AP", "Pay full", "Paid", "Dr AP / Cr Bank", "", ""],
  ["PU05", "Purchase", "P1", "Positive", "Paid PO", "Refund", "AP back", "Dr Bank / Cr AP", "", ""],
  ["PU06", "Purchase", "P0", "Negative", "Already Received", "Receive again", "Blocked", "No double stock/JE", "", "Critical"],
  ["PU07", "Purchase", "P1", "Negative", "Pay > balance", "Overpay", "Error", "No JE", "", ""],
  ["PU08", "Purchase", "P1", "Negative", "Cancel after Received", "Cancel", "Blocked", "Stock/JE intact", "", ""],
  ["PU09", "Purchase", "P1", "Negative", "Negative qty / zero price", "Save", "Validation", "No doc", "", ""],
  ["PU10", "Purchase", "P1", "Negative", "purchase-invoice.create denied", "Add", "403 / hidden", "No JE", "", ""],
  ["PU11", "Purchase", "P2", "Negative", "Supplier deleted mid-flow", "Receive", "Error handled", "No corrupt JE", "", ""],
]);

sheets["05_Opening_Stock"] = rows([
  ["OS01", "Opening Stock", "P0", "Positive", "Never imported; variants+WH exist", "Upload valid Excel", "Success; status imported", "Auto POs Received; Dr Inv/Cr AP; account.openingStockImported", "", ""],
  ["OS02", "Opening Stock", "P0", "Negative", "Already imported", "Upload again", "Blocked message", "No new POs/JEs", "", ""],
  ["OS03", "Opening Stock", "P0", "Negative", "Unknown SKU rows", "Import", "Row errors", "Only valid rows or all-or-nothing per rule", "", "Confirm product rule"],
  ["OS04", "Opening Stock", "P1", "Negative", "Bad warehouseCode", "Import", "Error per row", "No orphan stock", "", ""],
  ["OS05", "Opening Stock", "P1", "Negative", "Negative qty", "Import", "Rejected", "No JE", "", ""],
  ["OS06", "Opening Stock", "P1", "Negative", "Missing permission", "Open page", "Hidden / 403", "No import", "", ""],
  ["OS07", "Opening Stock", "P1", "Negative", "Corrupt file / wrong headers", "Upload", "Parse error", "No JE", "", ""],
]);

sheets["06_Credit_Notes"] = rows([
  ["CN01", "Credit Note", "P0", "Positive", "Delivered sale; reason Customer return", "Draft→Approved→Applied", "Applied; stock ↑", "Dr Rev / Dr VAT Pay / Cr AR + Dr Inv / Cr COGS", "", "Restock"],
  ["CN02", "Credit Note", "P0", "Positive", "Damaged goods", "Applied", "Quarantine lot created", "Billing JE only; NO COGS reverse", "", ""],
  ["CN03", "Credit Note", "P1", "Positive", "Wrong entry", "Applied", "No stock change", "Billing JE only", "", ""],
  ["CN04", "Credit Note", "P1", "Positive", "Approved CN", "Void", "Voided", "No apply JE", "", ""],
  ["CN05", "Credit Note", "P0", "Negative", "Already Applied", "Apply again", "Blocked", "No double JE/stock", "", ""],
  ["CN06", "Credit Note", "P0", "Negative", "Qty > original returnable", "Apply", "Error", "No JE", "", ""],
  ["CN07", "Credit Note", "P1", "Negative", "Sale not delivered; restock reason", "Apply restock", "Error or no stock restore", "Per BE rules", "", ""],
  ["CN08", "Credit Note", "P1", "Negative", "Draft", "Apply directly", "Blocked", "Must Approve first", "", ""],
  ["CN09", "Credit Note", "P1", "Negative", "Void after Applied", "Void", "Blocked", "Applied immutable", "", ""],
  ["CN10", "Credit Note", "P1", "Negative", "No sales-credit-note.create", "Add", "403", "", "", ""],
]);

sheets["07_Debit_Notes"] = rows([
  ["DN01", "Debit Note", "P0", "Positive", "Received PO; return stock", "Approved→Applied", "Stock ↓; AP ↓", "Dr AP / Cr Inv (+ Cr VAT Rec if recoverable)", "", ""],
  ["DN02", "Debit Note", "P0", "Positive", "Price discrepancy", "Applied", "Stock same", "Billing JE only", "", ""],
  ["DN03", "Debit Note", "P0", "Negative", "Apply twice", "Second apply", "Blocked", "Single JE", "", ""],
  ["DN04", "Debit Note", "P0", "Negative", "Return qty > received remaining", "Apply", "Error", "No JE/stock", "", ""],
  ["DN05", "Debit Note", "P1", "Negative", "PO not Received", "Create/apply", "Blocked", "No JE", "", ""],
  ["DN06", "Debit Note", "P1", "Negative", "Insufficient batch after issues", "Apply return", "Error", "No partial corrupt stock", "", ""],
  ["DN07", "Debit Note", "P1", "Negative", "No permission", "Add/Apply", "403", "", "", ""],
]);

sheets["08_Warehouse"] = rows([
  ["WH01", "Transfer", "P0", "Positive", "Stock in WH-A", "Complete transfer to WH-B", "Qty A↓ B↑", "NO journal", "", "Valuation unchanged"],
  ["WH02", "Transfer", "P1", "Positive", "Pending transfer", "Cancel", "No move", "No JE", "", ""],
  ["WH03", "Transfer", "P0", "Negative", "Qty > available", "Complete", "Error", "No move; no JE", "", ""],
  ["WH04", "Transfer", "P0", "Negative", "Same from/to warehouse", "Save", "Validation", "No doc", "", ""],
  ["WH05", "Transfer", "P1", "Negative", "Complete twice", "Second complete", "Blocked", "Idempotent", "", ""],
  ["WH06", "Issue", "P0", "Positive", "Damage issue", "Create Issued", "Stock ↓", "Dr 5310 / Cr Inv 1300", "", ""],
  ["WH07", "Issue", "P0", "Positive", "Internal Use / Sample", "Create", "Stock ↓", "5320 / 5330 vs Inv", "", ""],
  ["WH08", "Issue", "P0", "Positive", "Issued doc", "Reverse", "Stock restore", "JE reversed", "", ""],
  ["WH09", "Issue", "P0", "Negative", "Issue qty > stock", "Create", "Error", "No JE", "", ""],
  ["WH10", "Issue", "P1", "Negative", "Reverse twice", "Second reverse", "Blocked", "", "", ""],
  ["WH11", "Issue", "P1", "Negative", "Reverse after production consumed batch", "Reverse", "Error or controlled", "No negative batch", "", ""],
  ["WH12", "Transfer", "P1", "Negative", "No warehouse-transfer.create", "Add", "403", "", "", ""],
]);

sheets["09_Production_Quarantine"] = rows([
  ["PR01", "Production", "P0", "Positive", "Raw in stock; no otherCost", "Complete", "Raw↓ FG↑", "No JE; WAVG on FG", "", ""],
  ["PR02", "Production", "P0", "Positive", "otherCostLines > 0", "Complete", "Same + cost", "Dr Inv / Cr AP for overhead", "", ""],
  ["PR03", "Production", "P0", "Positive", "Completed order", "Reverse", "Undo stock", "Reverse other-cost JE if any", "", ""],
  ["PR04", "Production", "P0", "Negative", "Insufficient raw", "Complete", "Error", "No FG; no JE", "", ""],
  ["PR05", "Production", "P0", "Negative", "Complete twice", "Second", "Blocked", "Idempotent", "", ""],
  ["PR06", "Production", "P1", "Negative", "Reverse twice", "Second", "Blocked", "", "", ""],
  ["PR07", "Production", "P1", "Negative", "Reverse after FG already sold/delivered", "Reverse", "Error", "No negative FG", "", "Critical"],
  ["PR08", "Quarantine", "P1", "Positive", "CN damaged applied", "Lot appears Not for sale", "Status Open/Partial", "No quarantine JE", "", ""],
  ["PR09", "Quarantine", "P1", "Positive", "Consume lot in production", "Lot consumed", "Status Consumed", "Cost into FG via production", "", ""],
  ["PR10", "Quarantine", "P1", "Negative", "Consume more than remaining", "Consume", "Error", "", "", ""],
  ["PR11", "Production", "P1", "Negative", "No inventory-production.create", "Add", "403", "", "", ""],
]);

sheets["10_Assets"] = rows([
  ["AS01", "Asset", "P1", "Positive", "Add asset direct", "Save", "Asset created", "Dr FA 1500 / Cr AP", "", "Unless from purchase"],
  ["AS02", "Asset Purchase", "P1", "Positive", "Draft → Posted", "Posted", "FA + AP", "Dr FA / Dr VAT Rec / Cr AP", "", ""],
  ["AS03", "Asset", "P2", "Positive", "Dispose / depreciate", "Run action", "Status/value update", "FA / accum / expense JEs", "", ""],
  ["AS04", "Asset", "P1", "Negative", "Dispose already disposed", "Again", "Blocked", "No double JE", "", ""],
  ["AS05", "Asset Purchase", "P1", "Negative", "Post twice", "Second", "Blocked", "", "", ""],
  ["AS06", "Asset", "P1", "Negative", "No asset.create", "Add", "403", "", "", ""],
  ["AS07", "Asset Request", "P2", "Negative", "Approve without permission", "Approve", "403", "approve_asset_request", "", ""],
]);

sheets["11_Finance_UI"] = rows([
  ["F01", "Journal", "P0", "Positive", "After any posting flow", "Open Journal Entries", "Matching JE; debit=credit", "createJournalEntry lines balanced", "", ""],
  ["F02", "Ledger", "P0", "Positive", "After sale+purchase", "Ledger AR/AP/Inv/VAT/COGS", "Balances match docs", "ledger_line aggregates", "", ""],
  ["F03", "Receivable", "P0", "Positive", "Unpaid sale", "AR list", "Matches invoice balanceDue", "", "", ""],
  ["F04", "Payable", "P0", "Positive", "Unpaid PO Received", "AP list", "Matches", "", "", ""],
  ["F05", "Bank", "P0", "Positive", "After payments", "Bank entries", "Match payment JEs", "", "", ""],
  ["F06", "Tax", "P0", "Positive", "Sale VAT + purchase VAT", "Collected vs Recoverable", "2050 vs 1150", "", "", ""],
  ["F07", "Reports", "P1", "Positive", "Stock valuation", "Qty×cost after movements", "Matches batches", "", "", ""],
  ["F08", "Journal", "P0", "Negative", "Unbalanced manual JE", "Save", "Blocked", "No unbalanced post", "", ""],
  ["F09", "Ledger", "P1", "Negative", "Wrong account filter", "Search", "No cross-leak", "", "", ""],
]);

sheets["12_Negative_Extra"] = rows([
  ["N01", "Auth", "P0", "Negative", "Ops view-only role", "Hit create/status via UI", "Buttons hidden", "HTTP 403 on direct API", "", "All modules"],
  ["N02", "Auth", "P0", "Negative", "Finance view without ops create", "Try sale create", "Denied", "", "", "Cross-module"],
  ["N03", "Idempotency", "P0", "Negative", "Double-click Save on sale/PO/CN/DN", "Single document", "One API success", "One JE set", "", ""],
  ["N04", "Concurrency", "P0", "Negative", "Two users deliver same sale", "One wins", "One COGS JE", "", "", ""],
  ["N05", "Concurrency", "P0", "Negative", "Transfer + Issue same batch simultaneously", "One fails", "No negative batch qty", "", "", ""],
  ["N06", "Data", "P0", "Negative", "Delete warehouse with stock", "Delete", "Blocked", "", "", ""],
  ["N07", "Data", "P0", "Negative", "Delete variant with movements", "Delete", "Blocked or soft", "", "", ""],
  ["N08", "Data", "P1", "Negative", "Change tax% after Received PO", "Edit locked fields", "Disabled", "No silent JE rewrite", "", ""],
  ["N09", "Data", "P1", "Negative", "Edit Delivered sale lines", "Edit", "Locked", "No JE rewrite", "", ""],
  ["N10", "Money", "P0", "Negative", "Empty bank account / bad amount", "Pay", "Validation", "No JE", "", ""],
  ["N11", "Money", "P1", "Negative", "Payment in closed period (if supported)", "Pay", "Blocked", "", "", "If period lock exists"],
  ["N12", "Stock", "P0", "Negative", "Expired-only batch when policy forbids", "Issue/Deliver", "Error or skip expired", "", "", "Confirm expiry rules"],
  ["N13", "Stock", "P1", "Negative", "Quarantine qty as available for sale", "Create sale from quarantined", "Should not allow", "", "", "Available vs quarantine"],
  ["N14", "Stock", "P0", "Negative", "Sell last unit twice (two sessions)", "Second deliver", "Fail", "One COGS", "", ""],
  ["N15", "CN/DN", "P1", "Negative", "Apply CN then cancel original sale", "Cancel sale", "Blocked", "Invariants hold", "", ""],
  ["N16", "CN/DN", "P1", "Negative", "DN apply then unreceive PO", "Unreceive", "Blocked", "", "", ""],
  ["N17", "Opening", "P0", "Negative", "Re-import after flag set", "Upload again", "Blocked", "Server rejects", "", ""],
  ["N18", "OB", "P1", "Negative", "Delete customer with OB/AR", "Delete", "Blocked", "", "", ""],
  ["N19", "Production", "P1", "Negative", "Complete with zero output qty", "Save", "Validation", "No JE", "", ""],
  ["N20", "Production", "P1", "Negative", "otherCost without AP account", "Complete", "Error or default AP", "No half posting", "", ""],
  ["N21", "Transfer", "P1", "Negative", "Source WH deactivated", "Complete", "Error", "", "", ""],
  ["N22", "Issue", "P1", "Negative", "Reverse when locked/period closed", "Reverse", "Error if locked", "", "", ""],
  ["N23", "Sale", "P1", "Negative", "Missing COGS/Inventory COA", "Deliver", "Clear error", "No partial JE", "", "Chart setup"],
  ["N24", "Purchase", "P1", "Negative", "Missing Inventory/AP COA", "Receive", "Clear error", "Atomic: no stock without JE", "", "Transactional"],
  ["N25", "Network", "P2", "Negative", "Timeout after JE wrote", "Refresh / retry", "Final state once", "No duplicate on retry", "", "Idempotency"],
  ["N26", "i18n", "P2", "Negative", "AR locale forms", "Submit", "Same validations", "Same BE", "", ""],
  ["N27", "Merchant", "P1", "Negative", "Tenant A ids on Tenant B", "Open URLs", "404/403", "No cross-tenant JE", "", "Multi-tenant"],
  ["N28", "Reports", "P1", "Negative", "AR aging vs unpaid sales", "Compare totals", "Must match", "No ghost invoices", "", ""],
  ["N29", "Permissions", "P0", "Negative", "status_sales_invoice missing", "Try Deliver", "Hidden/403", "No COGS", "", ""],
  ["N30", "Permissions", "P0", "Negative", "status_purchase_invoice missing", "Try Receive", "Hidden/403", "No Inv JE", "", ""],
  ["N31", "Sale", "P0", "Negative", "Deliver after stock issued/transferred away", "Deliver", "Insufficient stock error", "No COGS", "", ""],
  ["N32", "Purchase", "P0", "Negative", "Receive then DN full qty then Receive again", "Second receive", "Blocked", "No double Inv", "", ""],
  ["N33", "Payment", "P0", "Negative", "Pay cancelled sale", "Payment", "Blocked", "No Bank/AR JE", "", ""],
  ["N34", "Payment", "P0", "Negative", "Pay draft/ unordered PO", "Payment before Received", "Blocked or no AP yet", "No AP payment JE before liability", "", ""],
  ["N35", "Credit Note", "P0", "Negative", "CN amount > sale remaining credit", "Apply", "Error", "AR not over-credited", "", ""],
  ["N36", "Debit Note", "P0", "Negative", "DN amount > PO remaining", "Apply", "Error", "AP not over-debited", "", ""],
  ["N37", "Stock", "P1", "Negative", "Manual batch qty API tamper", "PATCH batch if exposed", "403/rejected", "Only via services", "", ""],
  ["N38", "Journal", "P1", "Negative", "Delete system JE from sale", "Delete in UI if shown", "Blocked", "Source docs immutable link", "", ""],
  ["N39", "Warehouse", "P1", "Negative", "Transfer Pending then source stock issued", "Complete transfer", "Fail insufficient", "No ghost destination qty", "", ""],
  ["N40", "Production", "P0", "Negative", "Complete while raw reserved by another draft", "If reservation exists", "Conflict error", "No double consume", "", "If reserved"],
  ["N41", "Opening OB", "P0", "Negative", "Customer OB collect without cash/bank COA", "Pay", "Clear error", "No orphan AR credit", "", ""],
  ["N42", "Asset", "P1", "Negative", "Post asset purchase then delete asset", "Delete", "Blocked while linked", "", "", ""],
  ["N43", "Quarantine", "P1", "Negative", "Sell quarantined SKU via stock picker", "Add line", "Not listed / blocked", "", "", ""],
  ["N44", "Sale", "P1", "Negative", "Change customer after JE posted", "Edit header", "Locked", "AR party immutable", "", ""],
  ["N45", "Purchase", "P1", "Negative", "Change supplier after Received", "Edit", "Locked", "AP party immutable", "", ""],
]);

const wb = XLSX.utils.book_new();
for (const [name, data] of Object.entries(sheets)) {
  const ws = XLSX.utils.json_to_sheet(data, { header: cols });
  ws["!cols"] = [
    { wch: 8 },
    { wch: 14 },
    { wch: 8 },
    { wch: 10 },
    { wch: 36 },
    { wch: 36 },
    { wch: 40 },
    { wch: 48 },
    { wch: 10 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
}

const out = path.join("D:/start/admin", "operations-finance-test-cases.xlsx");
XLSX.writeFile(wb, out);

let pos = 0;
let neg = 0;
for (const data of Object.values(sheets)) {
  for (const r of data) {
    if (r.Type === "Positive") pos += 1;
    if (r.Type === "Negative") neg += 1;
  }
}
console.log(JSON.stringify({ out, sheets: Object.keys(sheets).length, positive: pos, negative: neg, total: pos + neg }, null, 2));
