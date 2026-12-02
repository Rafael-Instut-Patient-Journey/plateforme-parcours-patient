"use client";

import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";

import { useMe } from "../../../api/identity_access";
import {
  useChangeTaskStatus,
  useCreateTask,
  useDeleteTask,
  useTaskAssignees,
  useTasks,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from "../../../api/pathways";
import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { SelectField } from "../../../components/forms/SelectField";
import { TextArea } from "../../../components/forms/TextArea";
import { TextField } from "../../../components/forms/TextField";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatDate } from "../../../lib/format";

const LANES: TaskStatus[] = ["todo", "in_progress", "done"];
const PRIORITIES: TaskPriority[] = ["high", "medium", "low"];
const PRIORITY_ORDER: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
// A priority is the label someone chose, not an urgency the app works out: only "high" stands out.
const PRIORITY_BADGE = { high: "warning", medium: "neutral", low: "tag" } as const;
// A task's details: the term in a fixed column beside its value, the value below it when space runs out.
const PAIR = "flex flex-wrap gap-x-4";
const TERM = "w-32 shrink-0 text-muted-foreground";
const VALUE = "min-w-0 flex-1 basis-32 font-semibold break-words";
// What each lane's main button moves the task to.
const NEXT: Record<TaskStatus, TaskStatus> = { todo: "in_progress", in_progress: "done", done: "todo" };

function NewTaskForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const me = useMe().data;
  const assignees = useTaskAssignees();
  const patients = usePatients("");
  const create = useCreateTask();
  const [title, setTitle] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [patientId, setPatientId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueOn, setDueOn] = useState("");
  const [note, setNote] = useState("");
  const assignee = assignedTo || me?.id || "";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !assignee) return;
    create.mutate(
      {
        title,
        note: note || null,
        assigned_to: assignee,
        patient_id: patientId || null,
        priority,
        due_on: dueOn || null,
      },
      { onSuccess: onDone },
    );
  }

  return (
    <form
      className="mb-8 flex flex-col gap-5 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      onSubmit={submit}
      aria-label={t("tasks.new")}
    >
      <p className="text-lg font-semibold tracking-tight">{t("tasks.new")}</p>
      <TextField
        label={t("tasks.titleField")}
        value={title}
        maxLength={120}
        required
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="flex w-full flex-wrap gap-4">
        <SelectField
          className="flex-1 basis-36"
          label={t("tasks.assignedTo")}
          value={assignee}
          onChange={(e) => setAssignedTo(e.target.value)}
        >
          {assignees.data?.map((person) => (
            <option key={person.id} value={person.id}>
              {person.id === me?.id ? t("tasks.me") : person.full_name}
              {person.discipline ? ` · ${person.discipline}` : ""}
            </option>
          ))}
        </SelectField>
        <SelectField
          className="flex-1 basis-36"
          label={t("tasks.patient")}
          hint={t("tasks.patientHint")}
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
        >
          <option value="">{t("tasks.noPatient")}</option>
          {patients.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.last_name} {p.first_name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex w-full flex-wrap gap-4">
        <SelectField
          className="flex-1 basis-36"
          label={t("tasks.priority")}
          value={priority}
          onChange={(e) => setPriority(e.target.value as TaskPriority)}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {t(`tasks.priorities.${p}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          className="flex-1 basis-36"
          label={t("tasks.dueOn")}
          type="date"
          value={dueOn}
          onChange={(e) => setDueOn(e.target.value)}
        />
      </div>
      <TextArea label={t("tasks.note")} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
      {create.isError && <FieldError>{t("tasks.createFailed")}</FieldError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={create.isPending} disabled={!title.trim() || !assignee}>
          {t("tasks.create")}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {t("tasks.cancel")}
        </Button>
      </div>
    </form>
  );
}

function TaskCard({ task, given, desk }: { task: Task; given: boolean; desk: boolean }) {
  const { t } = useTranslation();
  const me = useMe().data;
  const move = useChangeTaskStatus();
  const remove = useDeleteTask();
  const overdue = task.status !== "done" && task.due_on !== null && task.due_on < new Date().toISOString().slice(0, 10);

  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-3",
        // Reception reads its tasks as rows of one list; care staff as cards in three columns.
        desk
          ? "border-b border-border py-4 last:border-b-0 lg:grid lg:grid-cols-3 lg:items-center lg:gap-x-5"
          : "rounded-card border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong",
      )}
    >
      <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1", desk && "lg:justify-start")}>
        <strong className="font-semibold break-words">{task.title}</strong>
        <Badge variant={PRIORITY_BADGE[task.priority]}>{t(`tasks.priorities.${task.priority}`)}</Badge>
      </div>
      <dl className="flex flex-col gap-2 text-sm">
        {task.patient_name && (
          <div className={PAIR}>
            <dt className={TERM}>{t("tasks.patient")}</dt>
            <dd className={VALUE}>{task.patient_name}</dd>
          </div>
        )}
        <div className={PAIR}>
          <dt className={TERM}>{given ? t("tasks.assignedTo") : t("tasks.givenBy")}</dt>
          <dd className={VALUE}>
            {given ? task.assigned_to_name : task.created_by === me?.id ? t("tasks.me") : task.created_by_name}
          </dd>
        </div>
        {task.due_on && (
          <div className={PAIR}>
            <dt className={TERM}>{t("tasks.dueOn")}</dt>
            <dd className={cn(VALUE, overdue && "font-bold text-warning")}>
              {formatDate(task.due_on)}
              {overdue && ` · ${t("tasks.overdue")}`}
            </dd>
          </div>
        )}
      </dl>
      {task.note && (
        <p
          className={cn(
            "rounded-md bg-muted px-3 py-2 text-sm leading-normal break-words",
            desk && "lg:col-span-2 lg:col-start-1",
          )}
        >
          {task.note}
        </p>
      )}
      <div className={cn("flex flex-wrap items-center gap-2", desk && "lg:col-start-3 lg:row-start-1 lg:justify-end")}>
        <Button
          variant={task.status === "done" ? "secondary" : "primary"}
          pending={move.isPending}
          onClick={() => move.mutate({ taskId: task.id, status: NEXT[task.status] })}
        >
          {t(`tasks.move.${task.status}`)}
        </Button>
        {task.created_by === me?.id && (
          <ConfirmButton
            question={t("tasks.deleteQuestion")}
            confirmLabel={t("tasks.deleteConfirm")}
            pending={remove.isPending}
            onConfirm={() => remove.mutate(task.id)}
          >
            {t("tasks.delete")}
          </ConfirmButton>
        )}
      </div>
    </li>
  );
}

/** A to-do board shared by reception and care staff: to do, in progress, done. */
export function TasksPage() {
  const { t } = useTranslation();
  const [given, setGiven] = useState(false);
  const [creating, setCreating] = useState(false);
  const tasks = useTasks(given);
  // CordiDesk lays the board out as one list; the role only changes the look, never what is shown.
  const desk = useMe().data?.role === "secretary";

  return (
    <>
      <PageHeader title={t("tasks.title")}>
        {!creating && <Button onClick={() => setCreating(true)}>{t("tasks.new")}</Button>}
      </PageHeader>
      {creating && <NewTaskForm onDone={() => setCreating(false)} />}
      <Segmented
        className="mb-8"
        aria-label={t("tasks.whose")}
        value={given ? "given" : "mine"}
        onValueChange={(value) => setGiven(value === "given")}
      >
        <SegmentedItem value="mine">{t("tasks.mine")}</SegmentedItem>
        <SegmentedItem value="given">{t("tasks.given")}</SegmentedItem>
      </Segmented>
      <QueryState query={tasks}>
        {(list) => (
          <div
            className={
              desk
                ? "flex flex-col gap-5 rounded-card border border-border bg-card p-4 shadow-card md:p-5"
                : "grid items-stretch gap-4 md:grid-cols-3"
            }
          >
            {LANES.map((lane) => {
              const items = list
                .filter((task) => task.status === lane)
                .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
              return (
                <section
                  key={lane}
                  className={cn(
                    "flex min-w-0 flex-col",
                    desk ? "gap-0" : "gap-3 rounded-card border border-border bg-muted p-3",
                  )}
                  aria-labelledby={`lane-${lane}`}
                >
                  <div
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-3",
                      desk ? "border-b border-border pb-3" : "px-1 pb-2",
                    )}
                  >
                    <h2 id={`lane-${lane}`} className={cn("font-semibold", desk ? "text-base" : "text-sm")}>
                      {t(`tasks.lanes.${lane}`)}
                    </h2>
                    <Badge variant="count" className={desk ? undefined : "bg-card"}>
                      {items.length}
                    </Badge>
                  </div>
                  {items.length === 0 ? (
                    <p className={cn("text-sm text-muted-foreground", desk ? "py-3" : "px-1 py-4")}>
                      {t(`tasks.empty.${lane}`)}
                    </p>
                  ) : (
                    <ul className={cn("flex flex-col", !desk && "gap-3")}>
                      {items.map((task) => (
                        <TaskCard key={task.id} task={task} given={given} desk={desk} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </QueryState>
    </>
  );
}

// React Router loads a lazy route's component from this export.
