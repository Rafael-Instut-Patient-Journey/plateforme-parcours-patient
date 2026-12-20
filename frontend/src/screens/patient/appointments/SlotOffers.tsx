import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../../api/core/client";
import { useAnswerSlotOffer, useMySlotOffers, type SlotOffer } from "../../../api/scheduling";
import { Button } from "../../../components/forms/Button";
import { FieldError } from "@/components/ui/field";
import { formatDate, formatTime } from "../../../lib/format";

type Outcome = "accepted" | "taken" | null;

/**
 * Freed times offered to a patient on a waiting list. Several patients may be offered the same
 * time, so the answer says plainly when someone else was faster. Nothing shows when there are none.
 */
export function SlotOffers() {
  const { t } = useTranslation();
  const offers = useMySlotOffers();
  // Kept here, not in the card: the card disappears once the offer is answered.
  const [outcome, setOutcome] = useState<Outcome>(null);
  const list = offers.data ?? [];

  if (list.length === 0 && !outcome) return null;
  return (
    <section className="mb-8 flex flex-col gap-4" aria-labelledby="offers-title">
      <h2 id="offers-title" className="sr-only">
        {t("slotOffers.title")}
      </h2>
      {outcome && (
        <p className="rounded-lg bg-primary-soft px-4 py-3" role="status">
          {t(`slotOffers.${outcome}`)}
        </p>
      )}
      {list.map((offer) => (
        <OfferCard key={offer.id} offer={offer} onAnswered={setOutcome} />
      ))}
    </section>
  );
}

function OfferCard({ offer, onAnswered }: { offer: SlotOffer; onAnswered: (outcome: Outcome) => void }) {
  const { t } = useTranslation();
  const answer = useAnswerSlotOffer();
  const when = { date: formatDate(offer.starts_at), time: formatTime(offer.starts_at) };

  function reply(accept: boolean) {
    answer.mutate(
      { offerId: offer.id, accept },
      {
        onSuccess: () => onAnswered(accept ? "accepted" : null),
        onError: (error) => {
          if (error instanceof ApiError && error.status === 409) onAnswered("taken");
        },
      },
    );
  }

  const failed = answer.isError && !(answer.error instanceof ApiError && answer.error.status === 409);

  return (
    <article className="flex flex-col gap-4 rounded-card border border-selected-border bg-card p-5 shadow-card sm:flex-row sm:items-start sm:gap-5 md:p-6">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
        <CalendarPlus size={20} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold tracking-tight">{t("slotOffers.title")}</p>
          <p className="text-lg tabular-nums">
            {t("slotOffers.when", when)}{" "}
            <span className="text-muted-foreground">
              {t("slotOffers.with", { name: offer.professional_name })}
              {offer.professional_discipline && ` · ${offer.professional_discipline}`}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">{t("slotOffers.intro")}</p>
        </div>
        {failed && <FieldError role="alert">{t("slotOffers.failed")}</FieldError>}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" className="max-sm:flex-1" pending={answer.isPending} onClick={() => reply(true)}>
            {t("slotOffers.accept")}
            <span className="sr-only"> {t("slotOffers.acceptFor", when)}</span>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="max-sm:flex-1"
            disabled={answer.isPending}
            onClick={() => reply(false)}
          >
            {t("slotOffers.decline")}
            <span className="sr-only"> {t("slotOffers.acceptFor", when)}</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
