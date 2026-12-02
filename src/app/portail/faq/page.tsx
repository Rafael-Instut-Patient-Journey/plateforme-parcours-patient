import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { FaqEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Faq() {
  await requireProfile(["patient"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("faq_entries")
    .select("id, question, answer, category, position, is_published")
    .eq("is_published", true)
    .order("position");

  const entrees = (data ?? []) as FaqEntry[];

  return (
    <>
      <h1>Questions fréquentes</h1>

      <div className="pile" style={{ marginTop: 24, maxWidth: 760 }}>
        {entrees.length === 0 && (
          <div className="carte">
            <p className="discret" style={{ margin: 0 }}>
              Aucune question pour le moment.
            </p>
          </div>
        )}

        {entrees.map((e) => (
          <details className="faq" key={e.id}>
            <summary>{e.question}</summary>
            <p>{e.answer}</p>
          </details>
        ))}
      </div>
    </>
  );
}
