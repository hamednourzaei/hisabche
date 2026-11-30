-- ============================================================================
-- docs/VERIFY-journal-line-currency-scale-01.sql
--
-- READ ONLY. Nothing here writes. Run after
-- docs/journal-line-currency-scale-01-migration.sql.
--
-- Post-migration verification query generated — PENDING HUMAN CONFIRMATION.
-- ============================================================================

-- 1. The helper exists and answers the ISO 4217 scale for every class of currency.
SELECT
  c AS currency,
  public.currency_minor_scale(c) AS minor_scale,
  CASE public.currency_minor_scale(c)
    WHEN 1 THEN '0 decimals'
    WHEN 100 THEN '2 decimals'
    WHEN 1000 THEN '3 decimals'
    ELSE 'UNEXPECTED'
  END AS meaning
FROM (VALUES ('AFN'), ('IRT'), ('IRR'), ('PKR'), ('JPY'),
             ('USD'), ('EUR'), ('INR'), ('SAR'),
             ('IQD'), ('XAU'), ('XAG'), ('xau')) AS t(c)
ORDER BY 2, 1;
-- Expected: AFN/IRT/IRR/PKR/JPY = 1 · USD/EUR/INR/SAR = 100 · IQD/XAU/XAG/xau = 1000.

-- 2. The FT check no longer divides by a constant.
SELECT
  p.oid::regprocedure::text AS function,
  position('/ 100.0' IN pg_get_functiondef(p.oid)) AS legacy_constant_position,
  position('currency_minor_scale' IN pg_get_functiondef(p.oid)) AS scale_helper_position
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'accounting_post_journal_entry';
-- Expected: legacy_constant_position = 0, scale_helper_position > 0.

-- 3. The helper is not executable by the anon / authenticated roles.
SELECT
  has_function_privilege('anon', 'public.currency_minor_scale(text)', 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', 'public.currency_minor_scale(text)', 'EXECUTE') AS authenticated_can_execute;
-- Expected: both false.

-- 4. How many journal lines carry a foreign currency (the rows this rule governs).
SELECT
  currency,
  COUNT(*) AS lines,
  MIN(amount_currency_minor) AS min_minor,
  MAX(amount_currency_minor) AS max_minor
FROM public.journal_lines
WHERE currency IS NOT NULL
GROUP BY currency
ORDER BY lines DESC;

-- 5. Historical rows this fix would have judged differently: 0- and 3-decimal
--    currencies whose FX product does NOT match the book amount under the new
--    scale. An empty result means no stored line contradicts the corrected rule.
SELECT
  jl.id,
  jl.currency,
  jl.amount_currency_minor,
  jl.exchange_rate,
  GREATEST(COALESCE(jl.debit, 0), COALESCE(jl.credit, 0)) AS book_amount,
  ROUND(
    (ABS(COALESCE(jl.amount_currency_minor, 0))::numeric / public.currency_minor_scale(jl.currency))
      * COALESCE(jl.exchange_rate, 0),
    2
  ) AS computed_book_amount
FROM public.journal_lines jl
WHERE jl.currency IS NOT NULL
  AND public.currency_minor_scale(jl.currency) <> 100
  AND ABS(
    (ABS(COALESCE(jl.amount_currency_minor, 0))::numeric / public.currency_minor_scale(jl.currency))
      * COALESCE(jl.exchange_rate, 0)
    - GREATEST(COALESCE(jl.debit, 0), COALESCE(jl.credit, 0))
  ) > 0.05
ORDER BY jl.currency, computed_book_amount DESC
LIMIT 200;
