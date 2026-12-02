'use client'

import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

export type PageTemplateKind = 'hub' | 'list' | 'detail' | 'form' | 'report' | 'dashboard'

export interface PageShellHeaderProps {
  title: ReactNode
  subtitle?: ReactNode | undefined
  statusBadges?: ReactNode | undefined
  /** Exactly 1 primary action per view, fixed at logical end. */
  primaryAction?: ReactNode | undefined
  /** Secondary actions grouped cleanly; wraps/collapses on narrow screens. */
  secondaryActions?: ReactNode | undefined
  className?: string | undefined
}

export function PageShellHeader({
  title,
  subtitle,
  statusBadges,
  primaryAction,
  secondaryActions,
  className,
}: PageShellHeaderProps) {
  return (
    <header
      data-page-shell-header=""
      className={cn(
        'flex flex-col gap-3 border-b border-[hsl(var(--border-default))] pb-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="truncate text-xl font-bold text-[hsl(var(--fg-primary))] sm:text-2xl">
            {title}
          </h1>
          {statusBadges}
        </div>
        {subtitle ? (
          <p className="text-xs text-[hsl(var(--fg-secondary))] sm:text-sm">{subtitle}</p>
        ) : null}
      </div>
      {(primaryAction || secondaryActions) && (
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </header>
  )
}

export interface PageTemplateProps extends HTMLAttributes<HTMLDivElement> {
  template: PageTemplateKind
  children: ReactNode
}

/**
 * Canonical SaaS-Grade Page Template enforcing:
 * - Zero horizontal scroll at 360px (min-w-0 overflow-x-clip)
 * - Ultra-wide max-width (1600px) & zero dead-space grid spacing at 1366px+
 */
export function PageTemplate({ template, children, className, ...rest }: PageTemplateProps) {
  return (
    <div
      data-page-template={template}
      className={cn(
        'mx-auto flex w-full min-w-0 max-w-[1600px] flex-col gap-4 overflow-x-clip sm:gap-6',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
