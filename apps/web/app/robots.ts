// apps/web/app/robots.ts
import type { MetadataRoute } from 'next'
import { SITE_URL, locales } from './[lang]/i18n-config'

/**
 * Two things this file must get right, both of which it previously got wrong
 *
 * 1. `/_next/` must NOT be disallowed. Those are the JS and CSS chunks the page
 *    needs to render. Blocking them means any crawler outside the two
 *    explicitly-allowed groups below sees an empty shell, and it contradicts
 *    Google's own guidance. Only `/_next/data/` (RSC payloads, never a landing
 *    page) is excluded.
 *
 * 2. Token-gated pages that render real customer data — /public-invoice/[token],
 *    /portal/[token], /my-attendance/[token]
 *    and /public-task/[token] — are disallowed. They already emit
 *    `robots: { index: false }`, but a meta tag only takes effect *after* the
 *    crawler has fetched and parsed the page, i.e. after a shopkeeper's invoice
 *    has been served to it. A Disallow stops the fetch.
 *
 * Note the authenticated app is listed here as defence in depth only. The real
 * boundary is server-side authorization plus the per-route `noindex`; robots.txt
 * is a crawl directive, not an access control, and a disallowed URL can still be
 * indexed URL-only from an external link.
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = [
    '/api/',
    '/_next/data/',
    // Token-shared customer data — must not be fetched at all.
    '/public-invoice/',
    '/public-task/',
    '/portal/',
    '/my-attendance/',
    '/feedback/',
    '/*/public-invoice/',
    '/*/public-task/',
    '/*/portal/',
    '/*/my-attendance/',
    '/*/feedback/',
    // Authenticated surfaces.
    '/*/dashboard',
    '/*/invoices',
    '/*/customers',
    '/*/warehouse',
    '/*/advanced-engines',
    '/*/engagement',
    '/*/public-experience',
    '/*/rolls',
    '/*/table-service',
    '/*/ui-lab',
    '/*/settings',
    '/*/billing',
    '/*/wallet',
    '/*/market-seller',
    '/*/analysis',
    '/*/promotions',
    '/*/campaigns',
    '/*/crm',
    '/*/tasks',
    '/*/referrals',
    '/*/developers',
    '/*/orders',
    '/*/marketplace',
    '/oauth/',
    '/*/oauth/',
    '/*/accounting',
    '/*/purchasing',
    '/*/manufacturing',
    '/*/human-resources',
    '/*/team-and-payroll',
    '/*/permissions',
    '/*/approvals',
    '/*/activities',
    '/*/audit',
    '/*/sync-center',
    '/*/quick-invoice',
    '/*/workflow-templates',
    '/*/onboarding',
    // These 21 were missing, so crawlers reached /en/till and
    // /en/data-migration (SEMrush: noindex + nofollow + canonical-elsewhere).
    // Every folder under app/[lang]/(dashboard) must be listed — guarded by
    // packages/ui/src/__tests__/robots-dashboard-routes.test.ts.
    '/*/accounting-workspace',
    '/*/assets',
    '/*/assistant',
    '/*/bank',
    '/*/budgets',
    '/*/conflicts',
    '/*/customer-list',
    '/*/data-and-sync',
    '/*/data-migration',
    '/*/domain',
    '/*/expiry',
    '/*/governance',
    '/*/inventory-workspace',
    '/*/operations',
    '/*/people-workspace',
    '/*/product-list',
    '/*/sales-followup',
    '/*/sales-workspace',
    '/*/stock-count',
    '/*/till',
    '/*/timesheets',
    '/*/accept-invite',
    // Stray Vercel smoke-test file in public/.
    '/test.html',
  ]

  // ⚠️ THE STAR IN robots.txt MATCHES SLASHES TOO. The list above is written
  // with a leading star meaning «the locale, then invoices» — but a crawler
  // reads it as «anything, then /invoices», so it also blocked
  // /fa/docs/invoices, /fa/docs/customers, /fa/docs/accounting, … (21
  // documentation pages that the sitemap lists) and any blog article whose
  // slug starts with one of these words (/fa/blog/accounting-…). Found by a
  // real-HTTP audit, 3 Oct 2026 (BUG-085).
  //
  // So each locale rule is emitted ANCHORED to a real locale: /fa/invoices,
  // /af/invoices, /en/invoices. The list keeps its star spelling because that
  // is what a person adding a route writes (and what the guards read).
  const LOCALE_WILDCARD = '/*/'
  const anchored = disallow.flatMap((rule) =>
    rule.startsWith(LOCALE_WILDCARD)
      ? locales.map((locale) => `/${locale}/${rule.slice(LOCALE_WILDCARD.length)}`)
      : [rule],
  )

  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: anchored },
      { userAgent: 'Googlebot', allow: '/', disallow: anchored },
      { userAgent: 'Bingbot', allow: '/', disallow: anchored },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    // No `host:` directive. It is not part of the robots.txt standard — it was a
    // Yandex extension — and Search Console flags it as "Rule ignored by
    // Googlebot". Canonical host is enforced by Vercel's www→apex redirect and by the self-referencing canonical tags,
    // which is what Google actually reads.
  }
}
