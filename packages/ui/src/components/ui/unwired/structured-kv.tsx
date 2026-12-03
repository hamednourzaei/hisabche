'use client'

/**
 * Renders structured API records/objects as clean key-value rows or tables
 * instead of raw `<pre>{JSON.stringify(...)}</pre>`.
 */
export function StructuredDataView({
  data,
  emptyLabel = '—',
}: {
  data: unknown
  emptyLabel?: string
}) {
  if (data === null || data === undefined) {
    return <p className="text-xs text-[hsl(var(--fg-secondary))]">{emptyLabel}</p>
  }
  if (Array.isArray(data)) {
    if (data.length === 0) {
      return <p className="text-xs text-[hsl(var(--fg-secondary))]">{emptyLabel}</p>
    }
    return (
      <div className="space-y-1.5">
        {data.slice(0, 20).map((row, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-muted))] p-2 text-xs"
          >
            {typeof row === 'object' && row !== null ? (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                {Object.entries(row as Record<string, unknown>)
                  .slice(0, 8)
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-[hsl(var(--fg-secondary))]">{k}</dt>
                      <dd className="truncate font-medium text-[hsl(var(--fg-primary))]">
                        {v === null || v === undefined ? '—' : String(v)}
                      </dd>
                    </div>
                  ))}
              </dl>
            ) : (
              <span>{String(row)}</span>
            )}
          </div>
        ))}
      </div>
    )
  }
  if (typeof data === 'object') {
    const entries = Object.entries(data as Record<string, unknown>)
    if (entries.length === 0) {
      return <p className="text-xs text-[hsl(var(--fg-secondary))]">{emptyLabel}</p>
    }
    return (
      <dl className="grid grid-cols-1 gap-1.5 rounded-lg border border-[hsl(var(--border-default))] bg-[hsl(var(--surface-muted))] p-2.5 text-xs sm:grid-cols-2">
        {entries.slice(0, 16).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2">
            <dt className="text-[hsl(var(--fg-secondary))]">{k}</dt>
            <dd className="truncate font-medium text-[hsl(var(--fg-primary))]">
              {v === null || v === undefined
                ? '—'
                : typeof v === 'object'
                  ? Array.isArray(v)
                    ? `${v.length} items`
                    : `${Object.keys(v).length} fields`
                  : String(v)}
            </dd>
          </div>
        ))}
      </dl>
    )
  }
  return <p className="text-xs font-medium text-[hsl(var(--fg-primary))]">{String(data)}</p>
}
