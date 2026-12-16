/**
 * Texte de charte stocké en base : blocs séparés par une ligne vide ; dans un
 * bloc, la première ligne courte sans point est un intertitre. Rendu en
 * éléments React (jamais de HTML injecté).
 */
export function CharterText({ body }: { body: string }) {
  const blocks = body
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
  const [first, ...rest] = blocks
  return (
    <div className="reading text-[15px] text-foreground/90" lang="fr">
      {first ? <p className="text-[17px] font-semibold text-foreground">{first}</p> : null}
      {rest.map((block, i) => {
        const lines = block.split("\n")
        const heading = lines.length > 1 && lines[0]!.length < 60 && !/[.:;]$/.test(lines[0]!) ? lines[0] : null
        const text = heading ? lines.slice(1).join(" ") : lines.join(" ")
        return heading ? (
          <section key={i} className="mt-5">
            <h3 className="text-[15px] font-semibold text-foreground">{heading}</h3>
            <p className="mt-1">{text}</p>
          </section>
        ) : (
          <p key={i} className="mt-3 text-muted-foreground">
            {text}
          </p>
        )
      })}
    </div>
  )
}
