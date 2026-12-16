const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and escapes CSV quotes/newlines.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value)
  const trimmedLeading = str.replace(/^ +/, '')
  const safe =
    FORMULA_PREFIX_REGEX.test(str) || FORMULA_PREFIX_REGEX.test(trimmedLeading) ? `'${str}` : str
  return `"${safe.replaceAll('"', '""')}"`
}

export function buildLeadsCsv(
  rows: Array<{
    id: string
    name: string
    email: string
    company?: string | null
    projectType: string
    message: string
    status: string
    createdAt: Date
  }>
): string {
  const header = [
    'ID',
    'Name',
    'Email',
    'Company',
    'Project Type',
    'Status',
    'Message',
    'Submitted At',
  ]
    .map(escapeCsvCell)
    .join(',')

  const lines = rows.map((row) =>
    [
      row.id,
      row.name,
      row.email,
      row.company ?? '',
      row.projectType,
      row.status,
      row.message,
      row.createdAt.toISOString(),
    ]
      .map(escapeCsvCell)
      .join(',')
  )

  return [header, ...lines].join('\r\n')
}
