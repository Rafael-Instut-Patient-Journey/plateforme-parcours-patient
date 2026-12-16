// Brouillons de questionnaire, gardés sur l'appareil (localStorage) : rien
// n'est envoyé avant que la personne valide. Clé par envoi, versionnée.
export const draftKey = (assignmentId: string) => `engagement:draft:v1:${assignmentId}`

export type Draft = { answers: Record<string, number>; comment: string; step: number; savedAt: string }

export function readDraft(assignmentId: string): Draft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(assignmentId))
    if (!raw) return null
    const value = JSON.parse(raw) as Draft
    return value && typeof value.answers === "object" ? value : null
  } catch {
    return null
  }
}

export function writeDraft(assignmentId: string, draft: Draft) {
  try {
    window.localStorage.setItem(draftKey(assignmentId), JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function clearDraft(assignmentId: string) {
  try {
    window.localStorage.removeItem(draftKey(assignmentId))
  } catch {
    /* stockage indisponible : rien à effacer */
  }
}
