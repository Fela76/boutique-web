/**
 * Dessin de la page de connexion (tablette et ordinateur) : une boutique avec son auvent,
 * ses étagères, un code-barres et quelques pièces. Uniquement des jetons de couleur : il suit
 * le thème clair et sombre.
 */
export function LoginIllustration({ className }: { className?: string }) {
  const shelf = [
    ["fill-accent", "fill-success", "fill-destructive", "fill-primary"],
    ["fill-primary", "fill-accent", "fill-success", "fill-accent"],
  ] as const;
  return (
    <svg viewBox="0 0 420 340" aria-hidden className={className} role="presentation">
      {/* Taches douces derrière la boutique */}
      <path
        className="fill-muted"
        d="M70 190C40 120 100 40 190 38s190 36 200 118-40 150-150 146S100 270 70 190Z"
      />
      <circle cx="372" cy="70" r="34" className="fill-accent/25" />
      <circle cx="46" cy="282" r="22" className="fill-primary/15" />
      <circle cx="320" cy="296" r="12" className="fill-accent/40" />

      {/* Sol */}
      <ellipse cx="210" cy="306" rx="150" ry="14" className="fill-border" />

      {/* Murs */}
      <rect
        x="86"
        y="136"
        width="248"
        height="168"
        rx="10"
        className="fill-card stroke-border-strong"
        strokeWidth="2"
      />

      {/* Enseigne */}
      <rect x="150" y="96" width="120" height="30" rx="8" className="fill-sidebar" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
        <rect
          key={i}
          x={164 + i * 8.6}
          y="104"
          width={i % 3 === 0 ? 4 : 2.4}
          height="14"
          rx="1"
          className="fill-accent"
        />
      ))}

      {/* Auvent à rayures */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path
          key={i}
          d={`M${78 + i * 33} 126h33v26a16.5 16.5 0 0 1-33 0Z`}
          className={i % 2 === 0 ? "fill-accent" : "fill-sidebar"}
        />
      ))}
      <rect x="74" y="118" width="272" height="12" rx="6" className="fill-sidebar" />

      {/* Vitrine et étagères */}
      <rect x="104" y="178" width="130" height="102" rx="8" className="fill-muted" />
      {shelf.map((row, r) => (
        <g key={r}>
          {row.map((color, i) => (
            <rect
              key={i}
              x={116 + i * 28}
              y={r === 0 ? 198 : 244}
              width="20"
              height={r === 0 ? 30 : 26}
              rx="4"
              className={color}
            />
          ))}
          <rect
            x="108"
            y={r === 0 ? 228 : 270}
            width="122"
            height="4"
            rx="2"
            className="fill-border-strong"
          />
        </g>
      ))}

      {/* Porte */}
      <rect x="252" y="178" width="64" height="126" rx="8" className="fill-sidebar" />
      <rect x="262" y="190" width="44" height="52" rx="6" className="fill-primary/40" />
      <circle cx="302" cy="256" r="4" className="fill-accent" />

      {/* Étiquette code-barres qui flotte */}
      <g transform="rotate(-8 350 170)">
        <rect
          x="318"
          y="140"
          width="78"
          height="56"
          rx="10"
          className="fill-card stroke-border-strong"
          strokeWidth="2"
        />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect
            key={i}
            x={328 + i * 8}
            y="150"
            width={i % 2 === 0 ? 4 : 2.4}
            height="26"
            className="fill-sidebar"
          />
        ))}
        <rect
          x="328"
          y="182"
          width="58"
          height="4"
          rx="2"
          className="fill-muted-foreground/50"
        />
      </g>

      {/* Pièces */}
      <g>
        <ellipse cx="62" cy="262" rx="26" ry="8" className="fill-accent" />
        <ellipse cx="62" cy="254" rx="26" ry="8" className="fill-accent-hover" />
        <ellipse cx="62" cy="246" rx="26" ry="8" className="fill-accent" />
        <circle
          cx="46"
          cy="206"
          r="16"
          className="fill-accent stroke-accent-hover"
          strokeWidth="3"
        />
        <path
          d="M40 206h12M46 200v12"
          className="stroke-accent-foreground"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {/* Coche de vente réussie */}
      <circle cx="96" cy="88" r="20" className="fill-success" />
      <path
        d="m87 88 6 6 12-13"
        fill="none"
        className="stroke-card"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
