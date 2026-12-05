// A status/health/reason value translated when the catalogue knows it.

export function closed(
  t: (key: string) => string,
  list: readonly string[],
  prefix: string,
  value: string,
) {
  return list.includes(value) ? t(`${prefix}.${value}`) : value
}
