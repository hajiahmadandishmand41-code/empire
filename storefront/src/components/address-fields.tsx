"use client";

import type { Address, Locality, Province } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { TextInput, Select } from "@/components/ui/field";
import { latinDigits } from "@/lib/numbers";

export const emptyAddress: Address = { first_name: "", last_name: "", address1: "", address2: "", city: "", postal_code: "", phone: "", country_code: "AF", state_name: "" };

// A saved address can have been entered in the other storefront language.
// Match that name without replacing the customer's saved text on page load.
function matches(entry: Locality, name?: string | null) {
  return !!name && [entry.name, entry.name_dari, entry.name_english].includes(name);
}

export function AddressFields({ value, onChange, provinces = [], scope = "shipping" }: {
  value: Address; onChange: (value: Address) => void; provinces?: Province[]; scope?: "shipping" | "billing";
}) {
  const { t } = useLocale();
  const set = (key: keyof Address, text: string) => onChange({ ...value, [key]: text });
  const province = value.country_code === "AF" ? provinces.find((entry) => matches(entry, value.state_name)) : undefined;
  const district = province?.districts.find((entry) => matches(entry, value.address2));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextInput label={t("first_name")} autoComplete={`${scope} given-name`} value={value.first_name || ""} required onChange={(e) => set("first_name", e.target.value)} />
      <TextInput label={t("last_name")} autoComplete={`${scope} family-name`} value={value.last_name || ""} required onChange={(e) => set("last_name", e.target.value)} />
      <TextInput label={t("phone_label")} autoComplete={`${scope} tel`} value={value.phone || ""} required dir="ltr" type="tel" onChange={(e) => set("phone", latinDigits(e.target.value))} />
      <TextInput label={t("country")} autoComplete={`${scope} country`} value={value.country_code || ""} required dir="ltr" maxLength={2} onChange={(e) => set("country_code", e.target.value.toUpperCase())} />
      {value.country_code === "AF" && provinces.length ? (
        <Select label={t("province")} value={province?.name || value.state_name || ""} required autoComplete={`${scope} address-level1`}
          onChange={(e) => onChange({ ...value, state_name: e.target.value, address2: "" })}>
          <option value="">{t("province")}</option>
          {!province && value.state_name ? <option value={value.state_name}>{value.state_name}</option> : null}
          {provinces.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
        </Select>
      ) : <TextInput label={t("province")} value={value.state_name || ""} onChange={(e) => set("state_name", e.target.value)} />}
      {province?.districts.length ? (
        <Select label={t("district")} value={district?.name || value.address2 || ""} onChange={(e) => set("address2", e.target.value)}>
          <option value="">{t("district")}</option>
          {!district && value.address2 ? <option value={value.address2}>{value.address2}</option> : null}
          {province.districts.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
        </Select>
      ) : <TextInput label={t("district")} value={value.address2 || ""} onChange={(e) => set("address2", e.target.value)} />}
      <TextInput label={t("city")} value={value.city || ""} required autoComplete={`${scope} address-level2`} onChange={(e) => set("city", e.target.value)} />
      <TextInput label={t("postal_code")} dir="ltr" value={value.postal_code || ""} autoComplete={`${scope} postal-code`} onChange={(e) => set("postal_code", latinDigits(e.target.value))} />
      <div className="sm:col-span-2">
        <TextInput label={t("address_line")} value={value.address1 || ""} required autoComplete={`${scope} address-line1`} onChange={(e) => set("address1", e.target.value)} />
      </div>
    </div>
  );
}
