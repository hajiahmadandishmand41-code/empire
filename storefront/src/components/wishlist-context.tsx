"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

/** One saved product, with just enough detail to draw a card offline.
 *
 * The snapshot is intentional: a favourites list should render instantly and
 * survive a backend outage, so it stores the name, image, price and the variant
 * that the buy box would add. Prices can drift, so they are labelled in the UI
 * as the price when saved rather than republished as current. */
export interface WishlistItem {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  amount: string | null;
  currency: string;
  variantId?: string | null;
  moq?: number;
}

interface WishlistValue {
  items: WishlistItem[];
  /** False until storage has been read, so the UI never claims "empty" first. */
  ready: boolean;
  count: number;
  has: (id: string) => boolean;
  toggle: (item: WishlistItem) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const KEY = "empire.wishlist.v1";
/** A favourites list is a shopping aid, not an archive; the cap keeps the
 * storage write small enough to stay synchronous on a slow phone. */
const MAX_ITEMS = 60;
const EMPTY: WishlistItem[] = [];

function read(raw: string | null): WishlistItem[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    const items = parsed.filter((entry): entry is WishlistItem =>
      Boolean(entry) && typeof entry === "object"
      && typeof (entry as WishlistItem).id === "string"
      && typeof (entry as WishlistItem).slug === "string");
    return items.length ? items.slice(0, MAX_ITEMS) : EMPTY;
  } catch {
    // Corrupt or hand-edited storage must not break the storefront.
    return EMPTY;
  }
}

/** Favourites live in this browser only.
 *
 * There is no wishlist endpoint in the Store API this app talks to, and
 * inventing one server-side would mean asking every guest to create an account
 * before they can keep a product. localStorage is the honest store: it works
 * signed-in or signed-out, needs no request, and clearing site data clears it.
 *
 * The list is modelled as an external store rather than component state: every
 * product card reads it, several tabs may write it, and `useSyncExternalStore`
 * is the API that makes those reads tear-free and keeps the server snapshot
 * (empty) separate from the browser's. */
const listeners = new Set<() => void>();
let cache: WishlistItem[] | null = null;

function snapshot(): WishlistItem[] {
  if (cache === null) {
    cache = typeof window === "undefined" ? EMPTY : read(window.localStorage.getItem(KEY));
  }
  return cache;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab (or the same one, after a reload elsewhere in the app) writing
  // the key must be picked up here; drop the cache so the next read is fresh.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    cache = null;
    listeners.forEach((listener) => listener());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: WishlistItem[]) {
  cache = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); }
  catch { /* Private mode or a full quota: keep the in-memory list. */ }
  listeners.forEach((listener) => listener());
}

const WishlistContext = createContext<WishlistValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  // Hydration-aware flag: false while rendering on the server, true in the
  // browser once the store is subscribed. No effect, so nothing renders twice.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);

  const has = useCallback((id: string) => snapshot().some((item) => item.id === id), []);

  const toggle = useCallback((item: WishlistItem) => {
    const current = snapshot();
    write(current.some((entry) => entry.id === item.id)
      ? current.filter((entry) => entry.id !== item.id)
      : [item, ...current].slice(0, MAX_ITEMS));
  }, []);

  const remove = useCallback((id: string) => {
    write(snapshot().filter((entry) => entry.id !== id));
  }, []);

  const clear = useCallback(() => { write([]); }, []);

  const value = useMemo<WishlistValue>(
    () => ({ items, ready, count: items.length, has, toggle, remove, clear }),
    [items, ready, has, toggle, remove, clear],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistValue {
  const value = useContext(WishlistContext);
  if (!value) throw new Error("useWishlist must be used inside <WishlistProvider>");
  return value;
}
