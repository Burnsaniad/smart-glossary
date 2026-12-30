"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface CustomerCart {
  shopId: string | null;
  items: Record<string, number>;
}

interface CustomerCartContextValue {
  cart: CustomerCart;
  addItem: (shopId: string, productId: string, quantity: number) => void;
  setItemQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const CART_STORAGE_KEY = "smart-grocery:customer-cart";
const emptyCart: CustomerCart = { shopId: null, items: {} };

function readStoredCart(): CustomerCart {
  if (typeof window === "undefined") return emptyCart;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return emptyCart;
    const parsed = JSON.parse(raw) as Partial<CustomerCart>;
    if (
      (parsed.shopId === null || typeof parsed.shopId === "string") &&
      parsed.items &&
      typeof parsed.items === "object"
    ) {
      return { shopId: parsed.shopId, items: parsed.items };
    }
  } catch {
    // Ignore corrupted storage entries
  }
  return emptyCart;
}

const CustomerCartContext = createContext<CustomerCartContextValue | null>(
  null,
);

export function CustomerCartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CustomerCart>(() => readStoredCart());

  const updateCart = useCallback(
    (update: (current: CustomerCart) => CustomerCart) => {
      setCart((current) => {
        const next = update(current);
        if (typeof window !== "undefined") {
          try {
            if (next.shopId && Object.keys(next.items).length > 0) {
              window.localStorage.setItem(
                CART_STORAGE_KEY,
                JSON.stringify(next),
              );
            } else {
              window.localStorage.removeItem(CART_STORAGE_KEY);
            }
          } catch {
            // Ignore storage quota / privacy errors
          }
        }
        return next;
      });
    },
    [],
  );
  const addItem = useCallback(
    (shopId: string, productId: string, quantity: number) => {
      updateCart((current) => ({
        shopId,
        items: {
          ...(current.shopId === shopId ? current.items : {}),
          [productId]:
            (current.shopId === shopId ? (current.items[productId] ?? 0) : 0) +
            quantity,
        },
      }));
    },
    [updateCart],
  );
  const setItemQuantity = useCallback(
    (productId: string, quantity: number) => {
      updateCart((current) => {
        if (!current.items[productId]) return current;
        if (quantity <= 0) {
          const items = { ...current.items };
          delete items[productId];
          return Object.keys(items).length > 0
            ? { ...current, items }
            : emptyCart;
        }
        return {
          ...current,
          items: { ...current.items, [productId]: quantity },
        };
      });
    },
    [updateCart],
  );
  const removeItem = useCallback(
    (productId: string) => {
      updateCart((current) => {
        if (!(productId in current.items)) return current;
        const items = { ...current.items };
        delete items[productId];
        return Object.keys(items).length > 0
          ? { ...current, items }
          : emptyCart;
      });
    },
    [updateCart],
  );
  const clearCart = useCallback(
    () => updateCart(() => emptyCart),
    [updateCart],
  );
  const value = useMemo(
    () => ({ cart, addItem, setItemQuantity, removeItem, clearCart }),
    [cart, addItem, setItemQuantity, removeItem, clearCart],
  );

  return (
    <CustomerCartContext.Provider value={value}>
      {children}
    </CustomerCartContext.Provider>
  );
}

export function useCustomerCart() {
  const context = useContext(CustomerCartContext);
  if (!context) {
    throw new Error("useCustomerCart must be used within CustomerCartProvider");
  }
  return context;
}
