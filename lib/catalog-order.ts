import type { ContactFormData, Product } from "./types";

type Format = ContactFormData["preferred_format"];
type Selection = Pick<Product, "name" | "available_baked" | "available_frozen">;

export function hasFormatChoice(product: Selection) {
  return product.available_baked && product.available_frozen;
}

function selectedFormat(product: Selection, preference: Format = "either"): Format | null {
  if (hasFormatChoice(product)) return preference;
  if (product.available_frozen) return "frozen";
  if (product.available_baked) return "baked";
  return null;
}

export function formatLabel(product: Selection, preference: Format = "either") {
  const format = selectedFormat(product, preference);
  if (format === "frozen") return "Frozen dough";
  if (format === "baked") return "Baked";
  return format === "either" ? "Either format" : null;
}

export function orderSelection(products: Selection[], preference: Format) {
  const formats = new Set(products.map(product => selectedFormat(product, preference)));
  return {
    preferred_format: formats.size === 1 ? formats.values().next().value ?? null : null,
    line: products.length ? `Items on my order card: ${products.map(product => {
      const label = formatLabel(product, preference);
      return label ? `${product.name} (${label})` : product.name;
    }).join("; ")}.` : "",
  };
}
