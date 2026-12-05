// The actor recorded when the SYSTEM acts (a scheduled pass, a recovery tick),
// not a person. One constant, in a file with no imports, so every job that
// needs it imports this — never a service (no module cycles).
export const SYSTEM_ACTOR = '00000000-0000-0000-0000-000000000000'
