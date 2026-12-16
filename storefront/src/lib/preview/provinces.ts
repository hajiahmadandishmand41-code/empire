import type { Province } from "../api";
import type { Locale } from "../i18n";

// Public locality names from server/db/seeds/empire_seed.rb for the offline form.
const localities = [
  ["BDS", "بدخشان", "Badakhshan", "فیض‌آباد"],
  ["BDG", "بادغیس", "Badghis", "قلعه‌نو"],
  ["BGL", "بغلان", "Baghlan", "پل خمری"],
  ["BLK", "بلخ", "Balkh", "مزارشریف"],
  ["BAM", "بامیان", "Bamyan", "بامیان"],
  ["DKU", "دایکندی", "Daykundi", "نیلی"],
  ["FRA", "فراه", "Farah", "فراه"],
  ["FRY", "فاریاب", "Faryab", "میمنه"],
  ["GZN", "غزنی", "Ghazni", "غزنی"],
  ["GHO", "غور", "Ghor", "فیروزکوه"],
  ["HEL", "هلمند", "Helmand", "لشکرگاه"],
  ["HER", "هرات", "Herat", "هرات"],
  ["JAW", "جوزجان", "Jowzjan", "شبرغان"],
  ["KAB", "کابل", "Kabul", "کابل"],
  ["KND", "کندهار", "Kandahar", "کندهار"],
  ["KPS", "کاپیسا", "Kapisa", "محمودراقی"],
  ["KST", "خوست", "Khost", "خوست"],
  ["KNR", "کنر", "Kunar", "اسدآباد"],
  ["KDZ", "کندوز", "Kunduz", "کندوز"],
  ["LAG", "لغمان", "Laghman", "مهترلام"],
  ["LOG", "لوگر", "Logar", "پل علم"],
  ["NAN", "ننگرهار", "Nangarhar", "جلال‌آباد"],
  ["NIM", "نیمروز", "Nimruz", "زرنج"],
  ["NUR", "نورستان", "Nuristan", "پرون"],
  ["PIA", "پکتیا", "Paktia", "گردیز"],
  ["PIK", "پکتیکا", "Paktika", "شرن"],
  ["PNS", "پنجشیر", "Panjshir", "بازارک"],
  ["PNW", "پروان", "Parwan", "چاریکار"],
  ["SMN", "سمنگان", "Samangan", "ایبک"],
  ["SPR", "سرپل", "Sar-e Pol", "سرپل"],
  ["TKR", "تخار", "Takhar", "تالقان"],
  ["URZ", "ارزگان", "Uruzgan", "ترین‌کوت"],
  ["WRD", "میدان‌وردک", "Wardak", "میدان‌شهر"],
  ["ZBL", "زابل", "Zabul", "قلات"],
];

export function previewProvinces(locale: Locale): { data: Province[] } {
  return { data: localities.map(([code, dari, en, centre], index) => ({
    id: index + 1, code, name: locale === "en" ? en : dari, name_dari: dari, name_english: en,
    districts: (code === "KAB" ? [centre, "پغمان", "چهارآسیاب", "بگرامی", "شکردره", "ده‌سبز"] : [centre])
      .map((name, id) => {
        const english = id === 0 ? en : name;
        return { id: id + 1, name: locale === "en" ? english : name, name_dari: name, name_english: english };
      }),
  })) };
}
