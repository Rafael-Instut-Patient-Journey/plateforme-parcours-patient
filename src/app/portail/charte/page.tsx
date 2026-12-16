import type { Metadata } from "next"
import { signCharter } from "@/app/actions/charter"
import { CharterText } from "@/components/charter-text"
import { ConsentForm } from "@/components/consent-form"
import { EmptyState, Notice } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { requireProfile } from "@/lib/auth"
import { fmtDate } from "@/lib/format"
import { getT } from "@/lib/i18n/server"
import { getCharter } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.patient.charter.title }
}

export default async function CharterPage() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const { charter, consents } = await getCharter(profile)
  const signed = Object.values(consents).length > 0
  const last = Object.values(consents).sort((a, b) => b!.signed_at.localeCompare(a!.signed_at))[0]

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={t.patient.charter.title}
        lead={t.patient.charter.lead}
      />
      {!charter ? (
        <EmptyState title={t.errors.notFound} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="tag">{t.patient.charter.version(charter.version)}</Badge>
            {signed && last ? (
              <Badge variant="success">
                {t.patient.charter.signedOn(fmtDate(lang, last.signed_at), t.consents[last.method])}
              </Badge>
            ) : (
              <Badge variant="warning">{t.patient.charter.notSigned}</Badge>
            )}
          </div>
          <Card className="mb-3">
            <CardContent>
              <CharterText body={charter.body} />
            </CardContent>
          </Card>
          <p className="mb-10 text-xs text-muted-foreground">
            {t.patient.charter.draftNote}
            {lang === "en" ? ` ${t.patient.charter.frenchOnly}` : ""}
          </p>

          <section aria-labelledby="consents">
            <SectionTitle id="consents">{t.patient.charter.consentsTitle}</SectionTitle>
            <p className="-mt-1 mb-4 text-sm text-muted-foreground">{t.patient.charter.consentsLead}</p>
            {signed ? (
              <Notice tone="info" className="mb-4">
                {t.patient.charter.changeNote}
              </Notice>
            ) : null}
            <ConsentForm
              initial={Object.fromEntries(Object.entries(consents).map(([k, v]) => [k, v!.granted]))}
              submitLabel={signed ? t.patient.charter.update : t.patient.charter.sign}
              onSubmit={signCharter.bind(null, charter.id)}
            />
          </section>
        </>
      )}
    </div>
  )
}
