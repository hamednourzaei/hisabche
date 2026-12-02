// Deterministic baseline dataset generator for UI/UX stress testing:
// 500 invoices, 2,000 products, long Persian names, 10-digit minor-unit amounts.
// Writes JSON fixture to docs/ui-refactor/shots/baseline/seed-fixture.json (no live DB writes).
import fs from 'node:fs'
import path from 'node:path'

const outDir = path.resolve('docs/ui-refactor/shots/baseline')
fs.mkdirSync(outDir, { recursive: true })

const LONG_PERSIAN_PREFIXES = [
  'تجهیزات تخصصی صنعتی و ساختمانی فوق‌سنگین شرکت',
  'محصولات دارویی و مکمل‌های تغذیه‌ای استاندارد بین‌المللی',
  'قطعات یدکی اصلی خودروهای سنگین و راهسازی وارداتی',
  'پارچه و منسوجات ابریشمی دست‌بافت صادراتی ممتاز',
  'مواد غذایی ارگانیک بسته‌بندی‌شده ویژه رستوران‌ها و هتل‌ها',
]

const CURRENCIES = ['AFN', 'IRR', 'USD']

const products = Array.from({ length: 2000 }, (_, idx) => {
  const i = idx + 1
  const prefix = LONG_PERSIAN_PREFIXES[idx % LONG_PERSIAN_PREFIXES.length]
  return {
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    sku: `SKU-${String(i).padStart(5, '0')}`,
    name: `${prefix} مدل پیشرفته شماره ${i} سری صادراتی`,
    unitPriceMinor: 1_000_000_000 + (idx % 97) * 12_345_678, // 10-digit+ minor units
    stockQty: (idx * 7) % 450,
    currency: CURRENCIES[idx % CURRENCIES.length],
  }
})

const invoices = Array.from({ length: 500 }, (_, idx) => {
  const i = idx + 1
  const product = products[idx % products.length]
  const qty = (idx % 12) + 1
  return {
    id: `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    invoiceNumber: `INV-1405-${String(i).padStart(4, '0')}`,
    customerName: `مشتری حقوقی بازرگانی بین‌المللی و پخش سراسری شماره ${i} هرات/تهران`,
    status: ['draft', 'issued', 'paid', 'overdue', 'void'][idx % 5],
    currency: product.currency,
    totalMinor: product.unitPriceMinor * qty,
    issuedAt: new Date(Date.UTC(2026, 0, 1 + (idx % 300))).toISOString(),
  }
})

const fixture = {
  generatedAt: new Date().toISOString(),
  counts: { products: products.length, invoices: invoices.length },
  products,
  invoices,
}

const outPath = path.join(outDir, 'seed-fixture.json')
fs.writeFileSync(outPath, JSON.stringify(fixture, null, 2))
console.log(`Seeded ${products.length} products and ${invoices.length} invoices -> ${outPath}`)
