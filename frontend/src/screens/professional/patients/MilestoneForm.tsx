import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useRecordMilestone, type MilestoneCreate } from "../../../api/pathways";
import { Button } from "../../../components/forms/Button";
import { TextArea } from "../../../components/forms/TextArea";
import { TextField } from "../../../components/forms/TextField";
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import type { Goal } from "../../../lib/carePlan";
import { DIMENSIONS } from "../../../lib/labels";
import { CarePlanFields } from "./CarePlanFields";

type Kind = MilestoneCreate["kind"];
type Scores = Pick<MilestoneCreate, (typeof DIMENSIONS)[number]>;
const SCALE = [0, 1, 2, 3, 4];

/** The coordinator records a milestone with the patient: self-assessment, symptoms, goals, plan. */
export function MilestoneForm({ pathwayId, kind, onDone }: { pathwayId: string; kind: Kind; onDone: () => void }) {
  const { t } = useTranslation();
  const record = useRecordMilestone();
  const legendId = useId();
  const [scores, setScores] = useState<Partial<Scores>>({});
  const [symptoms, setSymptoms] = useState([{ name: "", intensity: 5 }]);
  const [goals, setGoals] = useState("");
  const [plan, setPlan] = useState("");
  const [note, setNote] = useState("");
  const [goalCodes, setGoalCodes] = useState<Goal[]>([]);
  const [disciplineCodes, setDisciplineCodes] = useState<string[]>([]);
  const complete = DIMENSIONS.every((key) => scores[key] !== undefined);

  function setSymptom(index: number, change: Partial<(typeof symptoms)[number]>) {
    setSymptoms(symptoms.map((s, i) => (i === index ? { ...s, ...change } : s)));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      kind,
      ...(scores as Scores),
      symptoms: symptoms.filter((s) => s.name.trim() !== "").map((s) => ({ ...s, name: s.name.trim() })),
      goals,
      plan,
      note,
      goal_codes: goalCodes,
      discipline_codes: disciplineCodes,
    };
    record.mutate({ pathwayId, body }, { onSuccess: onDone });
  }

  return (
    <form className="flex flex-col items-start gap-5 *:data-[slot=field]:w-full" onSubmit={submit}>
      <p className="text-sm text-muted-foreground">{t("milestoneForm.intro")}</p>
      {DIMENSIONS.map((key) => (
        <FieldSet key={key} className="min-w-0 gap-2">
          <FieldLegend id={`${legendId}-${key}`} className="text-base font-semibold">
            {t(`labels.dimension.${key}`)}
          </FieldLegend>
          <ChoiceChips
            name={key}
            aria-labelledby={`${legendId}-${key}`}
            value={scores[key] === undefined ? "" : String(scores[key])}
            onValueChange={(next) => setScores({ ...scores, [key]: Number(next) })}
          >
            {SCALE.map((value) => (
              <ChoiceChip key={value} value={String(value)} className="min-w-12">
                {value}
              </ChoiceChip>
            ))}
          </ChoiceChips>
        </FieldSet>
      ))}

      <FieldSet className="w-full min-w-0 gap-2">
        <FieldLegend className="text-base font-semibold">{t("milestoneForm.symptoms")}</FieldLegend>
        <div className="flex flex-col gap-5">
          {symptoms.map((symptom, index) => (
            <div key={index} className="flex w-full flex-wrap gap-4 *:flex-1 *:basis-36">
              <TextField
                label={t("milestoneForm.symptom", { number: index + 1 })}
                value={symptom.name}
                maxLength={120}
                onChange={(event) => setSymptom(index, { name: event.target.value })}
              />
              <TextField
                label={t("milestoneForm.intensity")}
                type="number"
                min={0}
                max={10}
                value={symptom.intensity}
                onChange={(event) => setSymptom(index, { intensity: Number(event.target.value) })}
              />
            </div>
          ))}
          <div>
            <Button variant="secondary" onClick={() => setSymptoms([...symptoms, { name: "", intensity: 5 }])}>
              {t("milestoneForm.addSymptom")}
            </Button>
          </div>
        </div>
      </FieldSet>

      <CarePlanFields
        goals={goalCodes}
        disciplines={disciplineCodes}
        onGoalsChange={setGoalCodes}
        onDisciplinesChange={setDisciplineCodes}
      />
      <TextArea label={t("milestoneForm.goals")} value={goals} onChange={(e) => setGoals(e.target.value)} />
      <TextArea label={t("milestoneForm.plan")} value={plan} onChange={(e) => setPlan(e.target.value)} />
      <TextArea
        label={t("milestoneForm.note")}
        hint={t("milestoneForm.noteHint")}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {record.isError && <FieldError role="alert">{t("milestoneForm.failed")}</FieldError>}
      <Button type="submit" pending={record.isPending} disabled={!complete}>
        {t("milestoneForm.submit")}
      </Button>
    </form>
  );
}
