import type { Province } from "@/lib/api";

// A convenience for an empty checkout form, not a delivery or availability quote.
// Store a province code, never a customer's address or a language-specific label.
const key = "empire.destination.v1";
export function preferredProvince(provinces: Province[]): Province | undefined {
  try {
    const code = localStorage.getItem(key);
    return provinces.find((item) => item.code === code);
  } catch { return undefined; }
}

export function rememberProvince(province?: Province) {
  try {
    if (province) localStorage.setItem(key, province.code);
    else localStorage.removeItem(key);
  } catch { /* Storage is optional. The address can always be entered at checkout. */ }
}
