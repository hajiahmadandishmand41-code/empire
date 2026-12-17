"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { storePreview } from "@/lib/store-mode";
import { useLocale } from "./locale-provider";
import { Icon } from "./ui/icons";
import Link from "next/link";
import { SpreeApiError, getCart, addToCart } from "@/lib/api";
import type { Cart } from "@/lib/api";

const SESSION_KEY = "empire.session.v1";

export type StoredSession = { email?: string; token: string; refresh_token: string };

/** api.ts owns the authoritative tokens (`empire.cart.v1`, `empire.session.v1`).
 * This context adds only what a UI needs on top of them: the cart in memory,
 * the header badge count, the session, and one shared error slot. */
function readSession(): StoredSession | null {
  if (storePreview) return null;
  try {
    const parsed = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null") as StoredSession | null;
    return parsed && typeof parsed.token === "string" ? parsed : null;
  } catch { return null; }
}

function describeError(cause: unknown): string {
  if (cause instanceof SpreeApiError) return cause.message || cause.code || "backend_error";
  return "backend_error";
}

type CartContextValue = {
  cart: Cart | null;
  session: StoredSession | null;
  loading: boolean;
  error: string | null;
  itemCount: number;
  pending: boolean;
  /** Adopt the cart returned by any mutation (add, update, remove, complete). */
  setCart: (cart: Cart | null) => void;
  addItem: (id: string, quantity: number, name: string) => Promise<void>;
  refreshCart: () => Promise<void>;
  setError: (message: string | null) => void;
  /** Called after login/register so the header updates without a reload. */
  refreshSession: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { t, locale } = useLocale();
  const pathname = usePathname();
  const [notice, setNotice] = useState<{ name: string; page: string } | null>(null);
  const [cart, update] = useState<Cart | null>(null);
  const revision = useRef(0);
  const additions = useRef(Promise.resolve());
  const [queued, setQueued] = useState(0);
  const [session, setSessionState] = useState<StoredSession | null>(null);
  // True only for the first load; later refreshes keep the current cart on
  // screen instead of flashing a skeleton over known data.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setCart = useCallback((value: Cart | null) => {
    // A GET issued before a mutation must not overwrite the newer badge.
    revision.current++;
    update(value);
    setError(null);
    setLoading(false);
  }, []);

  const refreshCart = useCallback(async () => {
    const id = ++revision.current;
    try {
      const value = await getCart();
      if (id === revision.current) setCart(value);
    } catch (cause) {
      if (id === revision.current) {
        setError(describeError(cause));
        setLoading(false);
      }
    }
    setSessionState(readSession());
  }, [setCart]);

  useEffect(() => {
    const refresh = () => { void refreshCart(); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refreshCart, locale]);

  const addItem = useCallback((id: string, quantity: number, name: string) => {
    // Two quick adds on different cards must share the same (possibly new)
    // guest cart. Chain requests and let each caller handle its own failure.
    setQueued((count) => count + 1);
    const operation = additions.current.then(async () => {
      setCart(await addToCart(id, quantity));
      setNotice({ name, page: pathname });
    }).finally(() => setQueued((count) => count - 1));
    additions.current = operation.catch(() => undefined);
    return operation;
  }, [pathname, setCart]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const refreshSession = useCallback(() => setSessionState(readSession()), []);
  const itemCount = useMemo(
    () => (cart?.items ?? []).reduce((total, item) => total + item.quantity, 0),
    [cart],
  );

  const value = useMemo<CartContextValue>(
    () => ({ cart, session, loading, error, itemCount, pending: queued > 0, setCart, addItem, refreshCart, setError, refreshSession }),
    [cart, session, loading, error, itemCount, queued, setCart, addItem, refreshCart, refreshSession],
  );
  return (
    <CartContext.Provider value={value}>
      {children}
      <div role="status" className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-70 sm:start-auto sm:end-6 sm:max-w-sm lg:bottom-6">
        {notice && notice.page === pathname ? (
          <div className="flex animate-rise items-center gap-3 rounded-2xl bg-jade-950 p-3 ps-4 text-sm font-semibold text-white shadow-pop">
            <Icon name="check" className="size-5 shrink-0 text-jade-300" />
            <span className="line-clamp-2">{t("item_added", { name: notice.name })}</span>
            <Link href="/cart" onClick={() => setNotice(null)} className="shrink-0 underline underline-offset-4">{t("cart")}</Link>
            <button type="button" className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-white/10" onClick={() => setNotice(null)} aria-label={t("close")}><Icon name="close" /></button>
          </div>
        ) : null}
      </div>
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
