// Colour of the drawn device, from the product's colour name
const BODY_COLOURS = [
  [/black|graphite|carbon|magnetite|dark/i, "#1f2937"],
  [/blue|indigo|navy|sky/i, "#6d86c4"],
  [/white|pearl|frost|snow/i, "#eef1f5"],
  [/red|burgundy/i, "#b4534f"],
  [/gold|copper|bronze|rose/i, "#d3b08a"],
  [/green|sage|mint/i, "#7c9a86"],
  [/pink|lavender|purple/i, "#c3a7c9"],
];
const SILVER = "#b3bcc9";

const DESKTOP = /desktop|all-in-one|\baio\b|tower|optiplex|thinkcentre|elitedesk|prodesk|imac|mac mini/i;

/** Shown while a product has no photo: a drawn laptop (or desktop) in the product's colour, with its brand on the screen. */
const DeviceArt = ({ product, caption = false, className = "" }) => {
  const body = BODY_COLOURS.find(([pattern]) => pattern.test(product.color || ""))?.[1] || SILVER;
  const edge = { fill: body, stroke: "#0f172a", strokeOpacity: 0.15 };

  return (
    <div
      role="img"
      aria-label={product.name}
      className={`relative grid h-full w-full place-items-center bg-gradient-to-br from-slate-50 to-slate-200 ${className}`}
    >
      <svg viewBox="0 0 320 210" className="h-full w-full p-[6%]" aria-hidden="true">
        <ellipse cx="160" cy="188" rx="128" ry="7" fill="#0f172a" opacity="0.08" />
        {DESKTOP.test(product.name || "") ? (
          <>
            <path d="M144 144h32l6 34h-44z" {...edge} />
            <rect x="116" y="176" width="88" height="8" rx="4" {...edge} />
          </>
        ) : (
          <>
            <path d="M42 160h236l12 17q2 8-8 8H38q-10 0-8-8z" {...edge} />
            <rect x="136" y="160" width="48" height="6" rx="3" fill="#0f172a" opacity="0.18" />
          </>
        )}
        <rect x="62" y="24" width="196" height="132" rx="10" {...edge} />
        <rect x="70" y="32" width="180" height="116" rx="3" fill="#0f172a" />
        <path d="M70 146V112L250 58v90H72z" fill="#dc2626" opacity="0.9" />
        <path d="M70 146v-12L250 96v52H72z" fill="#991b1b" opacity="0.55" />
        <text x="160" y="98" textAnchor="middle" fontSize="24" fontWeight="700" fill="#fff" letterSpacing="1">
          {product.brand}
        </text>
      </svg>
      {caption && <span className="absolute bottom-4 right-4 text-[11px] font-medium text-ink-muted">Photo coming soon</span>}
    </div>
  );
};

export default DeviceArt;
