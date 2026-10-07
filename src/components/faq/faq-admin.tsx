"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, FolderPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useServerAction } from "@/hooks/use-action";
import {
  deleteCategoryAction,
  deleteItemAction,
  moveCategoryAction,
  moveItemAction,
  setItemPublishedAction,
} from "@/modules/faq/actions";
import type { AdminFaq } from "@/modules/faq/service";
import { CategoryDialog, ItemDialog } from "./faq-dialogs";

type Pending = { kind: "category" | "item"; id: string; label: string; detail?: string } | null;

export function FaqAdmin({ categories }: { categories: AdminFaq }) {
  const { pending, run } = useServerAction();
  const [toDelete, setToDelete] = useState<Pending>(null);
  const options = categories.map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <ItemDialog
          categories={options}
          trigger={
            <Button disabled={categories.length === 0}>
              <Plus aria-hidden />
              Nouvelle question
            </Button>
          }
        />
        <CategoryDialog
          trigger={
            <Button variant="outline">
              <FolderPlus aria-hidden />
              Nouvelle catégorie
            </Button>
          }
        />
      </div>

      {categories.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-10 text-center">
          Commencez par créer une catégorie.
        </p>
      ) : null}

      {categories.map((category, categoryIndex) => (
        <section
          key={category.id}
          aria-labelledby={`cat-${category.id}`}
          className="bg-card rounded-xl border"
        >
          <header className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
            <h2 id={`cat-${category.id}`} className="flex-1 font-semibold">
              {category.name}
              <span className="text-muted-foreground ml-2 text-sm font-normal">
                {category.items.length} question{category.items.length > 1 ? "s" : ""}
              </span>
            </h2>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={pending || categoryIndex === 0}
              onClick={() => run(() => moveCategoryAction(category.id, "up"))}
              aria-label={`Monter la catégorie ${category.name}`}
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={pending || categoryIndex === categories.length - 1}
              onClick={() => run(() => moveCategoryAction(category.id, "down"))}
              aria-label={`Descendre la catégorie ${category.name}`}
            >
              <ArrowDown aria-hidden />
            </Button>
            <CategoryDialog
              category={category}
              trigger={
                <Button variant="ghost" size="icon-sm" aria-label={`Renommer ${category.name}`}>
                  <Pencil aria-hidden />
                </Button>
              }
            />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Supprimer la catégorie ${category.name}`}
              onClick={() =>
                setToDelete({
                  kind: "category",
                  id: category.id,
                  label: category.name,
                  detail:
                    category.items.length > 0
                      ? `Ses ${category.items.length} questions seront aussi supprimées.`
                      : undefined,
                })
              }
            >
              <Trash2 className="text-destructive" aria-hidden />
            </Button>
          </header>

          <ul className="divide-y">
            {category.items.map((item, itemIndex) => (
              <li key={item.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-60 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {item.question}
                    {item.published ? null : (
                      <Badge variant="outline" className="text-muted-foreground rounded-md">
                        Brouillon
                      </Badge>
                    )}
                  </p>
                  <p className="text-muted-foreground line-clamp-2 text-sm">{item.answer}</p>
                </div>
                <div className="flex items-center gap-1">
                  <label className="text-muted-foreground mr-2 flex items-center gap-2 text-xs">
                    <Switch
                      checked={item.published}
                      disabled={pending}
                      onCheckedChange={(checked) =>
                        run(() => setItemPublishedAction(item.id, checked))
                      }
                      aria-label={`Publier : ${item.question}`}
                    />
                    {item.published ? "Publiée" : "Non publiée"}
                  </label>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || itemIndex === 0}
                    onClick={() => run(() => moveItemAction(item.id, "up"))}
                    aria-label={`Monter : ${item.question}`}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || itemIndex === category.items.length - 1}
                    onClick={() => run(() => moveItemAction(item.id, "down"))}
                    aria-label={`Descendre : ${item.question}`}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <ItemDialog
                    categories={options}
                    item={item}
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Modifier : ${item.question}`}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Supprimer : ${item.question}`}
                    onClick={() => setToDelete({ kind: "item", id: item.id, label: item.question })}
                  >
                    <Trash2 className="text-destructive" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t px-4 py-2">
            <ItemDialog
              categories={options}
              defaultCategoryId={category.id}
              trigger={
                <Button variant="ghost" size="sm">
                  <Plus aria-hidden />
                  Ajouter une question dans « {category.name} »
                </Button>
              }
            />
          </div>
        </section>
      ))}

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {toDelete?.kind === "category"
                ? "Supprimer la catégorie ?"
                : "Supprimer la question ?"}
            </DialogTitle>
            <DialogDescription>
              {toDelete?.label}
              {toDelete?.detail ? ` — ${toDelete.detail}` : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                toDelete &&
                run(
                  () =>
                    toDelete.kind === "category"
                      ? deleteCategoryAction(toDelete.id)
                      : deleteItemAction(toDelete.id),
                  () => setToDelete(null),
                )
              }
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
