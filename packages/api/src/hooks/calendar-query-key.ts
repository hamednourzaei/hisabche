// The operational calendar's query-key root, in a file with no imports so any
// hook can refresh the calendar without importing the calendar hooks (which
// import universal-core — a cycle the other way round).
export const CALENDAR_QUERY_ROOT = ['operational-calendar'] as const
