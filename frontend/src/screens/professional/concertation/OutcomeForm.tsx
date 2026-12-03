import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/ui/field";

import { useCareTeam } from "../../../api/care_team";
import { useRecordOutcome, type ConcertationItem } from "../../../api/pathways";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextArea } from "../../../components/forms/TextArea";
import { TextField } from "../../../components/forms/TextField";

/**
 * A coordinator writes down what the meeting decided about one file and may give a follow-up task
 * to someone in the patient's care team (the server refuses anyone else).
 */
export function OutcomeForm({ item, onDone }: { item: ConcertationItem; onDone: () => void }) {
  const { t } = useTranslation();
  const record = useRecordOutcome();
  const [decision, setDecision] = useState(item.outcome ?? "");
  const [withTask, setWithTask] = useState(false);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const team = useCareTeam(item.patient_id, withTask);
  const taskReady = !withTask || (title.trim() !== "" && assignee !== "");

  function save(event: FormEvent) {
    event.preventDefault();
    record.mutate(
      {
        itemId: item.id,
        body: {
          decision: decision.trim(),
          task: withTask ? { title: title.trim(), assigned_to: assignee, due_on: due || null } : null,
        },
      },
      { onSuccess: onDone },
    );
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={save}>
      <TextArea
        label={t("concertation.outcomeLabel", { name: item.patient_name })}
        value={decision}
        onChange={(event) => setDecision(event.target.value)}
        required
        maxLength={2000}
        rows={3}
      />
      {item.task_id === null && (
        <label className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-3 font-medium">
          <Checkbox checked={withTask} onCheckedChange={(checked) => setWithTask(checked === true)} />
          {t("concertation.addTask")}
        </label>
      )}
      {withTask && (
        <div className="grid gap-4 md:grid-cols-12">
          <TextField
            className="md:col-span-12"
            label={t("concertation.taskTitle")}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={120}
          />
          <SelectField
            className="md:col-span-7"
            label={t("concertation.taskAssignee")}
            value={assignee}
            onChange={(event) => setAssignee(event.target.value)}
            required
          >
            <option value="" disabled />
            {(team.data ?? []).map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.full_name}
              </option>
            ))}
          </SelectField>
          <TextField
            className="md:col-span-5"
            type="date"
            label={t("concertation.taskDue")}
            value={due}
            onChange={(event) => setDue(event.target.value)}
          />
        </div>
      )}
      {record.isError && <FieldError>{t("concertation.outcomeFailed")}</FieldError>}
      <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
        <Button type="submit" pending={record.isPending} disabled={decision.trim() === "" || !taskReady}>
          {t("concertation.saveOutcome")}
        </Button>
        <Button variant="quiet" onClick={onDone} disabled={record.isPending}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}
