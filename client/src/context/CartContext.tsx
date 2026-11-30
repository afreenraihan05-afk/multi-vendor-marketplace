import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

export type CartItem = {
  productId: string;
  name: string;
  priceMinor: number;
  vendorName: string;
  qty: number;
};

type CartValue = {
  items: CartItem[];
  add: (item: Omit<CartItem, "qty">) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    const raw = localStorage.getItem("cart");
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  });

  const save = (next: CartItem[]) => {
    setItems(next);
    localStorage.setItem("cart", JSON.stringify(next));
  };

  // Same product dobara add ho to qty barh jaye
  const add = (item: Omit<CartItem, "qty">) => {
    const found = items.find((i) => i.productId === item.productId);
    save(
      found
        ? items.map((i) => (i.productId === item.productId ? { ...i, qty: i.qty + 1 } : i))
        : [...items, { ...item, qty: 1 }]
    );
  };
  const remove = (productId: string) => save(items.filter((i) => i.productId !== productId));
  const clear = () => save([]);

  return <CartContext.Provider value={{ items, add, remove, clear }}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be inside CartProvider");
  return ctx;
}