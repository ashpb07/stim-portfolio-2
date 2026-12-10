import { config } from 'dotenv'
import { Resend } from 'resend'

config({ path: '.env.local', override: true })
config({ path: '.env', override: false })

function extractEmailDomain(rawEmailFrom: string | undefined): string | null {
  if (!rawEmailFrom) return null
  const angleMatch = rawEmailFrom.match(/<[^>]*@([^>\s]+)>/)
  if (angleMatch?.[1]) return angleMatch[1].trim().toLowerCase()
  const plainMatch = rawEmailFrom.match(/@([^\s>]+)/)
  return plainMatch?.[1] ? plainMatch[1].trim().toLowerCase() : null
}

async function main() {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    console.error('RESEND_API_KEY is not set in .env.local or .env.')
    process.exit(1)
  }

  const emailFromDomain = extractEmailDomain(process.env.EMAIL_FROM)
  const resend = new Resend(apiKey)

  const listResult = await resend.domains.list()
  if (listResult.error) {
    console.error('Resend domains.list failed:', listResult.error.message)
    process.exit(1)
  }

  const domainSummaries = listResult.data?.data ?? []
  const detailedDomains: Array<{
    name: string
    status: string
    region: string
    records: Array<{ record: string; type: string; name: string; status: string }>
  }> = []

  for (const domain of domainSummaries) {
    const detail = await resend.domains.get(domain.id)
    const records = (detail.data?.records ?? []).map((rec) => ({
      record: rec.record,
      type: rec.type,
      name: rec.name,
      status: rec.status,
    }))
    detailedDomains.push({
      name: domain.name,
      status: domain.status,
      region: domain.region,
      records,
    })
  }

  const anyVerified = detailedDomains.some((d) => d.status === 'verified')
  const emailFromMatchesVerifiedDomain = Boolean(
    emailFromDomain &&
    detailedDomains.some(
      (d) => d.status === 'verified' && d.name.trim().toLowerCase() === emailFromDomain
    )
  )

  console.log(
    JSON.stringify(
      {
        emailFromDomain,
        domainCount: detailedDomains.length,
        anyVerified,
        emailFromMatchesVerifiedDomain,
        domains: detailedDomains,
      },
      null,
      2
    )
  )
}

main().catch((err) => {
  console.error('Diagnose script failed:', err instanceof Error ? err.message : 'Unknown error')
  process.exit(1)
})
