import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { FaqEntry } from "@/lib/types";
import { EditeurFaq } from "./editeur";
import { basculerPublication, deplacerFaq, supprimerFaq } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminFaq({
  searchParams,
}: {
  searchParams: Promise<{ modifier?: string }>;
}) {
  await requireProfile(["admin"]);
  const { modifier } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("faq_entries")
    .select("id, question, answer, category, position, is_published")
    .order("position");

  const entrees = (data ?? []) as FaqEntry[];
  const enCours = entrees.find((e) => e.id === modifier) ?? null;

  return (
    <>
      <h1>Gérer la FAQ</h1>
      <div className="note" style={{ marginTop: 12 }}>
        Toute modification est visible immédiatement dans l&apos;espace
        patient. Une entrée dépubliée disparaît du portail sans être
        supprimée.
      </div>

      <div style={{ marginTop: 20 }}>
        <EditeurFaq entree={enCours} />
      </div>

      <div className="pile" style={{ marginTop: 20 }}>
        {entrees.map((e, i) => (
          <div className="carte" key={e.id}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
              <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                <strong>{e.question}</strong>
                {!e.is_published && (
                  <span className="discret"> — non publiée</span>
                )}
                <p className="discret" style={{ margin: 0 }}>
                  {e.answer}
                </p>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <form action={deplacerFaq}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="direction" value="up" />
                  <button
                    className="bouton secondaire"
                    disabled={i === 0}
                    aria-label={`Monter : ${e.question}`}
                  >
                    Monter
                  </button>
                </form>

                <form action={deplacerFaq}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="direction" value="down" />
                  <button
                    className="bouton secondaire"
                    disabled={i === entrees.length - 1}
                    aria-label={`Descendre : ${e.question}`}
                  >
                    Descendre
                  </button>
                </form>

                <form action={basculerPublication}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="next" value={String(!e.is_published)} />
                  <button
                    className="bouton secondaire"
                    aria-label={`${e.is_published ? "Dépublier" : "Publier"} : ${e.question}`}
                  >
                    {e.is_published ? "Dépublier" : "Publier"}
                  </button>
                </form>

                <Link
                  className="bouton secondaire"
                  href={`/admin/faq?modifier=${e.id}`}
                  aria-label={`Modifier : ${e.question}`}
                >
                  Modifier
                </Link>

                <form action={supprimerFaq}>
                  <input type="hidden" name="id" value={e.id} />
                  <button
                    className="bouton danger"
                    aria-label={`Supprimer : ${e.question}`}
                  >
                    Supprimer
                  </button>
                </form>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
