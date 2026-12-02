"use client"

import { useState } from "react"
import { CalendarDays, CircleAlert, Inbox, MoreHorizontal, Plus, Search } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Segmented, SegmentedItem } from "@/components/ui/segmented"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

const SPACES = [
  { key: "moi", label: "CordiMoi · patients", attrs: { "data-space": "moi" } },
  { key: "thera", label: "CordiThéra · praticiens", attrs: { "data-space": "thera" } },
  { key: "desk", label: "CordiDesk · accueil", attrs: { "data-space": "desk" } },
  { key: "cordi", label: "Cordi · coordination", attrs: { "data-space": "cordi" } },
  { key: "admin", label: "Administration", attrs: { "data-space": "cordi", "data-role": "admin" } },
] as const

function Specimen() {
  const [view, setView] = useState("mine")
  const [answer, setAnswer] = useState("3")
  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-muted-foreground">Boutons</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Button>Réserver</Button>
          <Button variant="outline">Déplacer</Button>
          <Button variant="secondary">Filtrer</Button>
          <Button variant="ghost">Plus d’options</Button>
          <Button variant="destructive">Annuler le rendez-vous</Button>
          <Button variant="link">Voir tout</Button>
          <Button disabled>Envoyer</Button>
          <Button size="icon" variant="outline" aria-label="Plus d’options">
            <MoreHorizontal />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">
            <Plus data-icon="inline-start" />
            Appeler
          </Button>
          <Button size="sm" variant="outline">Terminer</Button>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-muted-foreground">Sélection</h3>
        <Segmented value={view} onValueChange={setView} aria-label="Quelles tâches">
          <SegmentedItem value="mine">Mes tâches</SegmentedItem>
          <SegmentedItem value="given">Tâches confiées</SegmentedItem>
        </Segmented>
        <ChoiceChips value={answer} onValueChange={setAnswer} aria-label="Votre niveau d’énergie">
          {["Très faible", "Faible", "Moyen", "Bon", "Très bon"].map((label, i) => (
            <ChoiceChip key={label} value={String(i + 1)}>
              {label}
            </ChoiceChip>
          ))}
        </ChoiceChips>
        <Tabs defaultValue="file">
          <TabsList>
            <TabsTrigger value="file">Dossier</TabsTrigger>
            <TabsTrigger value="pathway">Parcours</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-6">
          <Label className="gap-2">
            <Checkbox defaultChecked /> Claire Lemoine
          </Label>
          <Label className="gap-2">
            <Checkbox /> Malo Bertin
          </Label>
          <Label className="gap-2">
            <Checkbox /> Rappels par SMS
          </Label>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-muted-foreground">Statuts, compteurs, étiquettes</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">Prévu</Badge>
          <Badge variant="info">En séance</Badge>
          <Badge variant="success">Terminé</Badge>
          <Badge variant="warning">Attend depuis 25 min</Badge>
          <Badge variant="destructive">Absent</Badge>
          <Badge variant="count">4</Badge>
          <Badge variant="tag">Sophrologie</Badge>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="search">Rechercher un patient</FieldLabel>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="search" placeholder="Nom ou téléphone" className="pl-9" />
          </div>
          <FieldDescription>Au moins deux lettres.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>Discipline</FieldLabel>
          <Select defaultValue="apa">
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="apa">Activité physique adaptée</SelectItem>
              <SelectItem value="sophro">Sophrologie</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="note">Note pour l’équipe</FieldLabel>
          <Textarea id="note" placeholder="Visible par l’équipe, jamais par le patient" />
        </Field>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Jeudi 3 décembre · 10 h 00</CardTitle>
            <CardDescription>Sophrologie avec Claire Lemoine</CardDescription>
            <CardAction>
              <Badge variant="neutral">Prévu</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <Avatar>
              <AvatarFallback>CA</AvatarFallback>
            </Avatar>
            <div className="grid">
              <span className="font-semibold">Camille Aubert</span>
              <span className="text-muted-foreground">Arrivée à 9 h 52</span>
            </div>
          </CardContent>
          <CardFooter className="gap-2">
            <Button size="sm">Appeler</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost">
                  Plus d’options
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem>Déplacer</DropdownMenuItem>
                <DropdownMenuItem>Ajouter une note</DropdownMenuItem>
                <DropdownMenuItem variant="destructive">Annuler</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Questionnaire du mois</CardTitle>
            <CardDescription>1 réponse sur 6</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Progress value={17} aria-label="Progression du questionnaire" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Inbox />
            </EmptyMedia>
            <EmptyTitle>Personne à rappeler</EmptyTitle>
            <EmptyDescription>Les patients absents à un rendez-vous apparaîtront ici.</EmptyDescription>
          </EmptyHeader>
        </Empty>
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>Impossible de charger les rendez-vous</AlertTitle>
          <AlertDescription className="grid justify-items-start gap-2">
            Le serveur n’a pas répondu.
            <Button size="sm" variant="outline">
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold text-muted-foreground">Tableau</h3>
        <div className="rounded-card border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Rendez-vous</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Manon Henry</TableCell>
                <TableCell className="tabular-nums">
                  <CalendarDays className="mr-1.5 inline size-4 text-muted-foreground" />
                  09 h 30
                </TableCell>
                <TableCell>
                  <Badge variant="warning">En attente</Badge>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Lucas Marchand</TableCell>
                <TableCell className="tabular-nums">10 h 15</TableCell>
                <TableCell>
                  <Badge variant="success">Terminé</Badge>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}

/** Every shared component, in every space. Open /design-system in any group's app to check them. */
export default function DesignSystemPage() {
  const [dark, setDark] = useState(false)
  return (
    <main data-theme={dark ? "dark" : "light"} className="min-h-dvh bg-background p-6 text-foreground">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Système de design Cordi</h1>
          <p className="text-muted-foreground">Les composants partagés, dans chacun des cinq espaces.</p>
        </div>
        <Segmented value={dark ? "dark" : "light"} onValueChange={(v) => setDark(v === "dark")} aria-label="Apparence">
          <SegmentedItem value="light">Clair</SegmentedItem>
          <SegmentedItem value="dark">Sombre</SegmentedItem>
        </Segmented>
      </header>
      <div className="grid gap-6">
        {SPACES.map((space) => (
          <section
            key={space.key}
            {...space.attrs}
            className="rounded-card border bg-background p-5"
            aria-label={space.label}
          >
            <h2 className="mb-4 text-lg font-semibold">{space.label}</h2>
            <Specimen />
          </section>
        ))}
      </div>
    </main>
  )
}
