"use client";

import { ArrowLeft, ChevronRight, Plus, Search, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import type { Schemas } from "../../../api/core/client";
import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { BookingForm } from "../../../components/forms/BookingForm";
import { Button } from "../../../components/forms/Button";
import { formatDate } from "../../../lib/format";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { initials } from "../../../lib/initials";
import { paths } from "@/lib/paths";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Patient = Schemas["PatientAdministrative"];

// Enough to tell namesakes apart; a longer list means the search should be narrowed.
const MAX_MATCHES = 8;

/**
 * Booking from the day's board without leaving it: find the patient, then the same booking form
 * as in the patient's file. The board behind refreshes on its own once the appointment exists.
 */
export function BookingDialog({ day }: { day: string }) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="shrink-0 max-sm:w-11 max-sm:px-0">
          <Plus aria-hidden="true" />
          <span className="max-sm:sr-only">{t("board.newAppointment")}</span>
        </Button>
      </DialogTrigger>
      {/* Straight into the search: the first thing reception does is type a name. */}
      <BookingFrame intro={t("board.book.findIntro")} startOn="input[type=search]">
        <BookingSheet day={day} />
      </BookingFrame>
    </Dialog>
  );
}

/** Booking from the patient's own page: the same dialog, already on the right patient. */
export function PatientBookingDialog({ patientId, name }: { patientId: string; name: string }) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" />
          {t("appointments.book")}
        </Button>
      </DialogTrigger>
      <BookingFrame intro={t("receptionPatient.bookIntro", { name })} startOn="select">
        <BookingForm patientId={patientId} />
      </BookingFrame>
    </Dialog>
  );
}

type FrameProps = {
  intro: string;
  /** Selector of the control that has focus when the dialog opens. */
  startOn: string;
  children: ReactNode;
};

/**
 * The booking dialog around its content. Anchored near the top so what it holds grows downwards
 * and the phone keyboard never pushes the first field out of view. It renders outside the shell,
 * so it names its space to keep CordiDesk's colours.
 */
function BookingFrame({ intro, startOn, children }: FrameProps) {
  const { t } = useTranslation();
  return (
    <DialogContent
      data-space="desk"
      showCloseButton={false}
      className="top-4 max-h-[calc(100dvh-2rem)] translate-y-0 gap-5 overflow-y-auto p-5 sm:top-16 sm:max-h-[calc(100dvh-8rem)] sm:max-w-2xl md:p-7"
      onOpenAutoFocus={(event) => {
        const first = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(startOn);
        if (first) {
          event.preventDefault();
          first.focus();
        }
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <DialogTitle className="text-xl leading-tight font-semibold tracking-tight">
            {t("board.book.title")}
          </DialogTitle>
          <DialogDescription>{intro}</DialogDescription>
        </div>
        <DialogClose asChild>
          <Button variant="quiet" size="icon" className="-mt-2 -mr-2 shrink-0" aria-label={t("board.book.close")}>
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
      </div>
      {children}
    </DialogContent>
  );
}

function BookingSheet({ day }: { day: string }) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [term, setTerm] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  function choose(next: Patient) {
    setPatient(next);
    // The chosen row disappears: focus moves on to the form's first field instead of being lost.
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("select, input")?.focus());
  }

  return (
    <>
      {patient ? (
        <>
          <ChosenPatient
            patient={patient}
            onChange={() => {
              setPatient(null);
              // Back to the search, with what was typed still there.
              requestAnimationFrame(() => searchRef.current?.focus());
            }}
          />
          <div ref={formRef}>
            <BookingForm key={patient.id} patientId={patient.id} initialDate={day} />
          </div>
        </>
      ) : (
        <PatientFinder term={term} onTermChange={setTerm} onChoose={choose} searchRef={searchRef} />
      )}
    </>
  );
}

type FinderProps = {
  term: string;
  onTermChange: (term: string) => void;
  onChoose: (patient: Patient) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
};

function PatientFinder({ term, onTermChange, onChoose, searchRef }: FinderProps) {
  const { t } = useTranslation();
  const searchId = useId();
  const hintId = useId();
  const search = useDebouncedValue(term.trim());

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-1.5">
        <label htmlFor={searchId} className="text-sm font-medium">
          {t("receptionPatients.search")}
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground"
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            ref={searchRef}
            id={searchId}
            className="h-12 pl-11"
            type="search"
            autoComplete="off"
            aria-describedby={hintId}
            value={term}
            onChange={(event) => onTermChange(event.target.value)}
          />
        </div>
        <p id={hintId} className="text-sm text-muted-foreground">
          {t("board.book.searchFirst")}
        </p>
      </div>
      {/* Mounted only once something is typed: no list of every patient by default. */}
      {search && <Matches search={search} onChoose={onChoose} />}
      <p className="text-sm text-muted-foreground">
        {t("board.book.notListed")}{" "}
        <Link
          className="inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href={paths.reception.patients}
        >
          {t("board.book.register")}
        </Link>
      </p>
    </div>
  );
}

function Matches({ search, onChoose }: { search: string; onChoose: (patient: Patient) => void }) {
  const { t } = useTranslation();
  const patients = usePatients(search);
  return (
    <QueryState
      query={patients}
      empty={{ isEmpty: (list) => list.length === 0, title: t("receptionPatients.noMatch") }}
    >
      {(list) => (
        <ul className="grid divide-y divide-border overflow-hidden rounded-card border border-border">
          {list.slice(0, MAX_MATCHES).map((patient) => (
            <li key={patient.id}>
              <PatientChoice patient={patient} onChoose={() => onChoose(patient)} />
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}

/** One match: initials, name, birth date (namesakes) and phone, chosen in one press. */
function PatientChoice({ patient, onChoose }: { patient: Patient; onChoose: () => void }) {
  const { t } = useTranslation();
  const name = `${patient.first_name} ${patient.last_name}`;
  return (
    <button
      type="button"
      onClick={onChoose}
      className="group/choice flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <Avatar className="size-10 shrink-0" aria-hidden="true">
        <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <strong className="truncate font-semibold">{name}</strong>
        <span className="text-sm text-muted-foreground">
          {t("receptionPatients.bornOn", { date: formatDate(patient.birth_date) })}
        </span>
      </span>
      <ChevronRight
        className="shrink-0 text-muted-foreground transition-transform group-hover/choice:translate-x-0.5"
        size={18}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </button>
  );
}

/** Who the appointment is for, with the way back to the search and to the full file. */
function ChosenPatient({ patient, onChange }: { patient: Patient; onChange: () => void }) {
  const { t } = useTranslation();
  const name = `${patient.first_name} ${patient.last_name}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-primary-soft py-3 pr-2 pl-3">
      <Avatar className="size-10 shrink-0" aria-hidden="true">
        <AvatarFallback className="bg-card text-sm font-semibold text-primary">{initials(name)}</AvatarFallback>
      </Avatar>
      <p className="grid min-w-0 flex-1 basis-40 gap-0.5">
        <span className="text-xs font-medium text-muted-foreground">{t("board.book.for")}</span>
        <span className="truncate font-semibold">{name}</span>
        <span className="text-sm text-muted-foreground">
          {t("receptionPatients.bornOn", { date: formatDate(patient.birth_date) })}
        </span>
      </p>
      <div className="flex w-full flex-wrap items-center gap-x-1 sm:w-auto">
        <Button variant="quiet" onClick={onChange}>
          <ArrowLeft aria-hidden="true" />
          {t("board.book.change")}
        </Button>
        <Link
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href={paths.reception.patient(patient.id)}
        >
          {t("board.book.openFile")}
        </Link>
      </div>
    </div>
  );
}
