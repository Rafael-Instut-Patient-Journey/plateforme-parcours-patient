"use client";

import { useState, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, fieldAria } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import {
  createCategoryAction,
  createItemAction,
  renameCategoryAction,
  updateItemAction,
} from "@/modules/faq/actions";
import {
  faqCategorySchema,
  faqItemSchema,
  type FaqCategoryInput,
  type FaqItemInput,
} from "@/modules/faq/schemas";

export function CategoryDialog({
  category,
  trigger,
}: {
  category?: { id: string; name: string };
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const form = useForm<FaqCategoryInput>({
    resolver: zodResolver(faqCategorySchema),
    defaultValues: { name: category?.name ?? "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    const close = () => {
      setOpen(false);
      if (!category) form.reset({ name: "" });
    };
    if (category) run(() => renameCategoryAction(category.id, values), close);
    else run(() => createCategoryAction(values), close);
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Renommer la catégorie" : "Nouvelle catégorie"}</DialogTitle>
          <DialogDescription>
            Les catégories regroupent les questions côté patient.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="faq-category" label="Nom" error={errors.name?.message} required>
            <Input
              {...fieldAria("faq-category", errors.name?.message)}
              {...form.register("name")}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ItemDialog({
  categories,
  item,
  defaultCategoryId,
  trigger,
}: {
  categories: { id: string; name: string }[];
  item?: FaqItemInput & { id: string };
  defaultCategoryId?: string;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const initial: FaqItemInput = item ?? {
    categoryId: defaultCategoryId ?? categories[0]?.id ?? "",
    question: "",
    answer: "",
    published: true,
  };
  const form = useForm<FaqItemInput>({
    resolver: zodResolver(faqItemSchema),
    defaultValues: initial,
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    const close = () => {
      setOpen(false);
      if (!item) form.reset(initial);
    };
    if (item) run(() => updateItemAction(item.id, values), close);
    else run(() => createItemAction(values), close);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset(initial);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{item ? "Modifier la question" : "Nouvelle question"}</DialogTitle>
          <DialogDescription>
            Rédigez une réponse courte et rassurante, en vouvoyant le patient.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="faq-item-category" label="Catégorie" error={errors.categoryId?.message}>
            <Controller
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="faq-item-category" className="w-full">
                    <SelectValue placeholder="Choisir une catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField
            id="faq-item-question"
            label="Question"
            error={errors.question?.message}
            required
          >
            <Input
              {...fieldAria("faq-item-question", errors.question?.message)}
              {...form.register("question")}
            />
          </FormField>
          <FormField id="faq-item-answer" label="Réponse" error={errors.answer?.message} required>
            <Textarea
              rows={5}
              {...fieldAria("faq-item-answer", errors.answer?.message)}
              {...form.register("answer")}
            />
          </FormField>
          <Controller
            control={form.control}
            name="published"
            render={({ field }) => (
              <div className="flex items-center gap-3">
                <Switch
                  id="faq-item-published"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
                <Label htmlFor="faq-item-published">Publiée (visible par les patients)</Label>
              </div>
            )}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {item ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
