// Enough Operations and Finance records that every list has a second page and
// every detail screen has something to show.
const today = () => new Date().toISOString().slice(0, 10);
// Never earlier than 1 January: a company that has just started its books
// cannot post into last year.
export const daysAgo = (n) => {
  const day = new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const first = `${today().slice(0, 4)}-01-01`;
  return day < first ? first : day;
};
const L = (i) => String.fromCharCode(65 + i);
export const MANY = 12;

export const seedOps = async (app) => {
  const post = (url, body) => app.ok("POST", url, body);
  const move = async (url, statuses) => {
    for (const status of statuses) await app.ok("PATCH", `${url}/status`, { status });
  };
  const ids = { customers: [], suppliers: [], categories: [], products: [], variants: [], warehouses: [], purchases: [], sales: [], quotations: [], creditNotes: [], debitNotes: [], transfers: [], issues: [], productions: [], assetCategories: [], assets: [], assetPurchases: [], expenses: [], incomes: [], accounts: [] };

  await app.ok("PUT", "/finance/vat-config", { vatRegistered: true, rate: 15, registrationNumber: "300000000000003" });
  for (let i = 0; i < MANY; i++) {
    ids.warehouses.push((await post("/warehouse/warehouse", { name: `Zed Store ${L(i)}`, code: `ZS-${i}` })).id);
    ids.categories.push((await post("/inventory/category", { name: `Zed Category ${L(i)}` })).id);
    ids.products.push((await post("/inventory/product", { productName: `Zed Product ${L(i)}`, categoryId: ids.categories[i] })).id);
    ids.variants.push((await post("/inventory/variant", { productId: ids.products[i], sku: `ZSKU-${L(i)}`, variantName: `Zed Size ${L(i)}`, costPrice: 40, salePrice: 100, unit: "pcs" })).id);
    ids.customers.push((await post("/sales/customer", { name: `Zed Client ${L(i)}`, phone: `+9665500000${10 + i}`, address: "Road 2" })).id);
    ids.suppliers.push((await post("/purchase/supplier", { name: `Zed Vendor ${L(i)}`, phone: `+9665600000${10 + i}`, address: "Road 1" })).id);
  }
  const line = (i, qty, price) => [{ variantId: ids.variants[i], qty, price }];
  for (let i = 0; i < MANY; i++) {
    const bought = await post("/purchase/purchase-invoice", { supplierId: ids.suppliers[i], warehouseId: ids.warehouses[0], date: today(), taxPercent: 15, status: "Received", products: line(i, 40, 40) });
    ids.purchases.push(bought.id);
    const sold = await post("/sales/sale-invoice", { customerId: ids.customers[i], warehouseId: ids.warehouses[0], deliveryDate: today(), taxPercent: 15, products: line(i, 5, 100) });
    ids.sales.push(sold.id);
    await app.ok("PATCH", `/sales/sale-invoice/${sold.id}/delivery-status`, { status: "Delivered" });
    ids.quotations.push((await post("/sales/quotation", { customerId: ids.customers[i], warehouseId: ids.warehouses[0], lines: line(i, 1, 100) })).id);
    const credit = await post("/sales/credit-note", { customerId: ids.customers[i], originalInvoiceId: sold.id, warehouseId: ids.warehouses[0], date: today(), reason: "Damaged goods", products: line(i, 1, 100) });
    ids.creditNotes.push(credit.id);
    if (i < 6) await move(`/sales/credit-note/${credit.id}`, ["Approved", "Applied"]);
    const debit = await post("/purchase/debit-note", { supplierId: ids.suppliers[i], originalInvoiceId: bought.id, warehouseId: ids.warehouses[0], date: today(), reason: "Wrong items received", products: line(i, 1, 40) });
    ids.debitNotes.push(debit.id);
    if (i < 6) await move(`/purchase/debit-note/${debit.id}`, ["Approved"]);
  }
  const batches = await app.ok("GET", `/inventory/stock-batch?variantId=${ids.variants[0]}&warehouseId=${ids.warehouses[0]}`);
  const items = [{ variantId: ids.variants[0], batchId: batches[0].id, qty: 1 }];
  for (let i = 0; i < MANY; i++) {
    const transfer = await post("/warehouse/stock-transfer", { fromWarehouseId: ids.warehouses[0], toWarehouseId: ids.warehouses[1], date: today(), items });
    ids.transfers.push(transfer.id);
    if (i < 4) await post(`/warehouse/stock-transfer/${transfer.id}/approve`, {});
    ids.issues.push((await post("/warehouse/stock-issue", { warehouseId: ids.warehouses[0], date: today(), issueType: i % 2 ? "Sample" : "Damage", items })).id);
    ids.productions.push((await post("/inventory/production", { outputVariantId: ids.variants[1], completedDate: today(), rawLines: [{ variantId: ids.variants[2], warehouseId: ids.warehouses[0], quantity: 1 }], outputLines: [{ warehouseId: ids.warehouses[0], quantity: 1 }] })).id);
  }

  for (let i = 0; i < MANY; i++) ids.assetCategories.push((await post("/asset-category", { code: `ZC${i}`, name: `Zed Group ${L(i)}` })).id);
  for (let i = 0; i < MANY; i++) {
    ids.assets.push((await post("/asset", { name: `Zed Machine ${L(i)}`, categoryId: ids.assetCategories[0], acquisitionType: "opening", purchaseDate: daysAgo(30), purchaseCost: 1000, currentValue: 1000, usefulLifeYears: 3, location: "Hall" })).id);
    const bought = await post("/asset-purchase", { supplierId: ids.suppliers[0], date: today(), lines: [{ name: `Zed Printer ${L(i)}`, categoryId: ids.assetCategories[0], qty: 1, price: 100 }] });
    ids.assetPurchases.push(bought.id);
  }

  const banks = await app.ok("GET", "/finance/bank-account?limit=100");
  const cash = banks.find((b) => b.type === "Cash");
  const chart = await app.ok("GET", "/finance/chart-of-account?limit=200");
  const expenseAccount = chart.find((a) => a.type === "Expense" && /^5[4-9]/.test(a.code)) || chart.find((a) => a.type === "Expense");
  const revenueAccount = chart.find((a) => a.type === "Revenue" && /^4[1-9]/.test(a.code)) || chart.find((a) => a.type === "Revenue");
  for (let i = 0; i < MANY; i++) {
    ids.accounts.push((await post("/finance/bank-account", { name: `Zed Account ${L(i)}`, type: "Bank" })).id);
    ids.expenses.push((await post("/finance/business-expense", { date: daysAgo(i), category: `Zed Cost ${L(i)}`, amount: 10, bankAccountId: cash.id, expenseAccountId: expenseAccount.id })).id);
    ids.incomes.push((await post("/finance/income-entry", { date: daysAgo(i), source: `Zed Fee ${L(i)}`, amount: 20, bankAccountId: cash.id, revenueAccountId: revenueAccount.id })).id);
    await post("/finance/bank-statement-line", { bankAccountId: cash.id, date: daysAgo(i), amount: 5 + i, description: `Zed Line ${L(i)}` });
  }
  return { ...ids, cash, chart, expenseAccount, revenueAccount };
};
