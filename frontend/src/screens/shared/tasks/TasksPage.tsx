"use client";

import { Clock, Plus } from "lucide-react";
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
import { instituteToday } from "../../../lib/time";

const LANES: TaskStatus[] = ["todo", "in_progress", "done"];
const PRIORITIES: TaskPriority[] = ["high", "medium", "low"];
const PRIORITY_ORDER: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
// A priority is the label someone chose, not an urgency the app works out: only "high" stands out.
// Always a badge with its word, as on the coordination home.
const PRIORITY_BADGE = { high: "warning", medium: "neutral", low: "tag" } as const;
// The queue's columns on a wide screen; on a phone each task stacks, its details labelled.
const COLUMNS = "md:grid md:grid-cols-12 md:items-center md:gap-x-4";
const PAIR = "flex min-w-0 gap-2 md:block";
const TERM = "w-28 shrink-0 text-muted-foreground md:sr-only";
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

/** One task in the queue: what to do and for whom, who it's with, the deadline, then its actions. */
function TaskRow({ task, given }: { task: Task; given: boolean }) {
  const { t } = useTranslation();
  const me = useMe().data;
  const move = useChangeTaskStatus();
  const remove = useDeleteTask();
  const done = task.status === "done";
  const overdue = !done && task.due_on !== null && task.due_on < instituteToday();
  const owner = given ? task.assigned_to_name : task.created_by === me?.id ? t("tasks.me") : task.created_by_name;

  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:gap-4 md:px-5">
      <div className={cn(COLUMNS, "flex min-w-0 flex-1 flex-col gap-2")}>
        <div className="flex min-w-0 flex-col gap-1.5 md:col-span-5">
          <strong className={cn("font-medium break-words", done && "text-muted-foreground line-through")}>
            {task.title}
          </strong>
          <p className="flex min-w-0 items-start gap-2 text-sm text-muted-foreground">
            <Badge variant={PRIORITY_BADGE[task.priority]}>
              <span className="sr-only">{t("tasks.priorityLabel")} </span>
              {t(`tasks.priorities.${task.priority}`)}
            </Badge>
            {task.note && <span className="line-clamp-2 min-w-0 break-words">{task.note}</span>}
          </p>
        </div>
        <dl className="contents text-sm">
          <div className={cn(PAIR, "md:col-span-2")}>
            <dt className={TERM}>{t("tasks.patient")}</dt>
            <dd className="min-w-0 break-words">
              {task.patient_name ?? <span className="text-muted-foreground">—</span>}
            </dd>
          </div>
          <div className={cn(PAIR, "md:col-span-2")}>
            <dt className={TERM}>{given ? t("tasks.assignedTo") : t("tasks.givenBy")}</dt>
            <dd className="min-w-0 break-words">{owner}</dd>
          </div>
          <div className={cn(PAIR, "md:col-span-3")}>
            <dt className={TERM}>{t("tasks.dueOn")}</dt>
            <dd className="min-w-0 tabular-nums">
              {task.due_on ? (
                <span className="flex flex-wrap items-center gap-x-2 md:flex-col md:items-start">
                  <span>{formatDate(task.due_on)}</span>
                  {overdue && (
                    <span className="inline-flex items-center gap-1 text-warning">
                      <Clock size={14} strokeWidth={1.7} aria-hidden="true" />
                      <span className="inline-block first-letter:uppercase">{t("tasks.overdue")}</span>
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">{t("tasks.noDeadline")}</span>
              )}
            </dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-wrap items-center gap-2 md:w-48 md:justify-end">
        <Button
          variant={done ? "quiet" : "secondary"}
          pending={move.isPending}
          onClick={() => move.mutate({ taskId: task.id, status: NEXT[task.status] })}
        >
          {t(`tasks.move.${task.status}`)} <span className="sr-only">{t("tasks.about", { title: task.title })}</span>
        </Button>
        {task.created_by === me?.id && (
          <ConfirmButton
            question={t("tasks.deleteQuestion")}
            confirmLabel={t("tasks.deleteConfirm")}
            pending={remove.isPending}
            onConfirm={() => remove.mutate(task.id)}
          >
            {t("tasks.delete")} <span className="sr-only">{t("tasks.about", { title: task.title })}</span>
          </ConfirmButton>
        )}
      </div>
    </li>
  );
}

/** A work queue shared by reception and care staff: to do, in progress, done. */
export function TasksPage() {
  const { t } = useTranslation();
  const [given, setGiven] = useState(false);
  const [creating, setCreating] = useState(false);
  const tasks = useTasks(given);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("tasks.title")}>
        {!creating && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={18} strokeWidth={1.7} aria-hidden="true" /> {t("tasks.new")}
          </Button>
        )}
      </PageHeader>
      {creating && <NewTaskForm onDone={() => setCreating(false)} />}
      <Segmented
        className="mb-6"
        aria-label={t("tasks.whose")}
        value={given ? "given" : "mine"}
        onValueChange={(value) => setGiven(value === "given")}
      >
        <SegmentedItem value="mine">{t("tasks.mine")}</SegmentedItem>
        <SegmentedItem value="given">{t("tasks.given")}</SegmentedItem>
      </Segmented>
      <QueryState query={tasks}>
        {(list) => (
          <div className="overflow-hidden rounded-card border border-border bg-card">
            <div className="hidden items-center gap-4 border-b border-border px-5 py-2.5 md:flex" aria-hidden="true">
              <div className={cn(COLUMNS, "flex-1 text-xs font-medium text-muted-foreground")}>
                <span className="col-span-5">{t("tasks.titleField")}</span>
                <span className="col-span-2">{t("tasks.patient")}</span>
                <span className="col-span-2">{given ? t("tasks.assignedTo") : t("tasks.givenBy")}</span>
                <span className="col-span-3">{t("tasks.deadline")}</span>
              </div>
              <span className="w-48" />
            </div>
            {LANES.map((lane) => {
              const items = list
                .filter((task) => task.status === lane)
                .sort(
                  (a, b) =>
                    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
                    (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"),
                );
              return (
                <section key={lane} aria-labelledby={`lane-${lane}`} className="border-b border-border last:border-b-0">
                  <div className="flex min-h-11 items-center gap-2 bg-muted px-4 md:px-5">
                    <h2 id={`lane-${lane}`} className="text-sm font-semibold">
                      {t(`tasks.lanes.${lane}`)}
                    </h2>
                    <Badge variant="count" className="bg-card">
                      {items.length}
                    </Badge>
                  </div>
                  {items.length === 0 ? (
                    <p className="px-4 py-4 text-sm text-muted-foreground md:px-5">{t(`tasks.empty.${lane}`)}</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {items.map((task) => (
                        <TaskRow key={task.id} task={task} given={given} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
