"use client";

import { useState, type FormEvent } from "react";
import { ChevronDown, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";

import { ApiError } from "../../../api/core/client";
import {
  useCreateCategory,
  useCreateEntry,
  useDeleteCategory,
  useDeleteEntry,
  useFaqCategories,
  useFaqEntries,
  useUpdateEntry,
  type FaqCategory,
  type FaqEntry,
} from "../../../api/faq";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { TextField } from "../../../components/forms/TextField";
import { PageHeader } from "../../../components/layout/PageHeader";
import { EntryForm } from "./EntryForm";

export function FaqAdminPage() {
  const { t } = useTranslation();
  const categories = useFaqCategories();
  const entries = useFaqEntries();
  const createEntry = useCreateEntry();
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("faqAdmin.title")} />

      <p className="mb-6 inline-block rounded-md bg-info-soft px-4 py-3 text-sm text-muted-foreground">
        {t("faqAdmin.intro")}
      </p>

      <QueryState query={categories}>
        {(cats) => (
          <>
            <CategoriesSection categories={cats} />

            {cats.length > 0 && (
              <details className="group mb-8 rounded-card border border-border bg-card shadow-card open:border-border-strong">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  {t("faqAdmin.addQuestion")}
                  <ChevronDown
                    className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="max-w-2xl px-5 pt-1 pb-5">
                  <EntryForm
                    key={formKey}
                    categories={cats}
                    submitLabel={t("faqAdmin.saveDraft")}
                    pending={createEntry.isPending}
                    failed={createEntry.isError}
                    onSubmit={(fields) =>
                      createEntry.mutate(
                        { ...fields, published: false, position: 0 },
                        { onSuccess: () => setFormKey((k) => k + 1) },
                      )
                    }
                  />
                </div>
              </details>
            )}

            <QueryState query={entries} empty={{ isEmpty: (list) => list.length === 0, title: t("faqAdmin.empty") }}>
              {(list) =>
                cats.map((category) => (
                  <EntriesOfCategory
                    key={category.id}
                    category={category}
                    categories={cats}
                    entries={list.filter((e) => e.category_id === category.id)}
                  />
                ))
              }
            </QueryState>
          </>
        )}
      </QueryState>
    </div>
  );
}

function CategoriesSection({ categories }: { categories: FaqCategory[] }) {
  const { t } = useTranslation();
  const create = useCreateCategory();
  const remove = useDeleteCategory();
  const [name, setName] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate({ name: name.trim(), position: categories.length }, { onSuccess: () => setName("") });
  }

  const removeError =
    remove.error instanceof ApiError && remove.error.status === 409 ? t("faqAdmin.categoryNotEmpty") : undefined;

  return (
    <section className="mb-8" aria-labelledby="categories-title">
      <h2 id="categories-title" className="mb-4 text-lg font-semibold tracking-tight">
        {t("faqAdmin.categories")}
      </h2>

      {categories.length > 0 && (
        <ul className="mb-5 flex flex-wrap gap-3">
          {categories.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card py-1 pr-1 pl-4 shadow-card"
            >
              <span className="font-semibold">{c.name}</span>
              <ConfirmButton
                question={t("faqAdmin.deleteCategoryQuestion", { name: c.name })}
                confirmLabel={t("faqAdmin.delete")}
                onConfirm={() => remove.mutate(c.id)}
                pending={remove.isPending && remove.variables === c.id}
              >
                <X className="text-destructive" aria-hidden="true" />
                <span className="sr-only">
                  {t("faqAdmin.delete")} {c.name}
                </span>
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}

      {removeError && <FieldError className="mb-3">{removeError}</FieldError>}

      <form className="flex flex-wrap items-end gap-x-5 gap-y-4 rounded-lg bg-muted p-4" onSubmit={submit}>
        <div className="w-full max-w-xs">
          <TextField
            label={t("faqAdmin.newCategory")}
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" pending={create.isPending}>
          {t("faqAdmin.addCategory")}
        </Button>
      </form>

      {create.error instanceof ApiError && create.error.status === 409 && (
        <FieldError className="mt-2">{t("faqAdmin.categoryExists")}</FieldError>
      )}
    </section>
  );
}

function EntriesOfCategory({
  category,
  categories,
  entries,
}: {
  category: FaqCategory;
  categories: FaqCategory[];
  entries: FaqEntry[];
}) {
  if (entries.length === 0) return null;
  return (
    <section className="mb-8" aria-label={category.name}>
      <h2 className="mb-4 text-lg font-semibold tracking-tight">{category.name}</h2>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} categories={categories} />
        ))}
      </div>
    </section>
  );
}

function EntryRow({ entry, categories }: { entry: FaqEntry; categories: FaqCategory[] }) {
  const { t } = useTranslation();
  const update = useUpdateEntry();
  const remove = useDeleteEntry();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <div className="col-span-full flex flex-col gap-4 rounded-card border-2 border-primary bg-card p-5 shadow-card md:p-6">
        <h3 className="text-base font-semibold text-primary">{t("faqAdmin.editQuestion")}</h3>
        <EntryForm
          categories={categories}
          initial={entry}
          submitLabel={t("common.save")}
          pending={update.isPending}
          failed={update.isError}
          onSubmit={(body) => update.mutate({ id: entry.id, body }, { onSuccess: () => setEditing(false) })}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <article className="flex flex-col gap-3 rounded-card border border-border bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base leading-snug font-semibold">{entry.question}</h3>
        <Badge variant={entry.published ? "success" : "warning"}>
          {entry.published ? t("faqAdmin.published") : t("faqAdmin.draft")}
        </Badge>
      </div>

      <p className="line-clamp-3 text-sm text-muted-foreground">{entry.answer}</p>

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button
          variant={entry.published ? "secondary" : "primary"}
          pending={update.isPending}
          onClick={() => update.mutate({ id: entry.id, body: { published: !entry.published } })}
        >
          {entry.published ? t("faqAdmin.unpublish") : t("faqAdmin.publish")}
        </Button>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          {t("faqAdmin.edit")}
        </Button>
        <div className="ml-auto">
          <ConfirmButton
            question={t("faqAdmin.deleteQuestion")}
            confirmLabel={t("faqAdmin.delete")}
            onConfirm={() => remove.mutate(entry.id)}
            pending={remove.isPending}
          >
            <span className="text-destructive">{t("faqAdmin.deleteButton")}</span>
          </ConfirmButton>
        </div>
      </div>
    </article>
  );
}
