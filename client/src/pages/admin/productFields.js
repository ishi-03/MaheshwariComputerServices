// Specification fields of the add / edit product forms.
// `list`: free text with suggestions (common values + values already used), from /api/products/enums.
// `choices`: a fixed list, shown as a select.
export const SPEC_FIELDS = {
  processor: { label: "Processor", list: "processors", placeholder: "e.g. Intel Core i5-1334U", required: true, wide: true },
  brand: { label: "Brand", list: "brands", placeholder: "e.g. Dell", required: true },
  model: { label: "Model", placeholder: "e.g. Latitude 7490" },
  RAM: { label: "RAM (GB)", list: "RAM", placeholder: "e.g. 16", required: true },
  storage: { label: "Storage (GB)", list: "storage", placeholder: "e.g. 512 or 1TB", required: true },
  screenSize: { label: "Screen size (inch)", list: "screenSizes", placeholder: "e.g. 15.6" },
  display: { label: "Display", list: "displays", placeholder: "e.g. FHD, QHD+ OLED" },
  s_type: { label: "Screen type", choices: "s_types" },
  graphics: { label: "Graphics", list: "graphics", placeholder: "e.g. Intel Iris Xe" },
  os: { label: "Operating system", list: "os", placeholder: "e.g. Windows 11 Pro" },
  color: { label: "Colour", list: "colors", placeholder: "e.g. Silver" },
  keyboard: { label: "Keyboard", choices: "keyboards" },
  adapter: { label: "Adapter", choices: "adapters" },
  fingerprint: { label: "Fingerprint", choices: "fingerprints" },
};

export const SPEC_KEYS = Object.keys(SPEC_FIELDS);

export const DESCRIPTION_HINT = "Leave empty and it is written from the specifications";

// Used until /api/products/enums has answered
export const FALLBACK_CHOICES = {
  s_types: ["Touch", "Non-Touch"],
  keyboards: ["Backlit", "Normal"],
  adapters: ["Original", "Compatible"],
  fingerprints: ["Yes", "No"],
};
