import { createContext } from "react";
import type { Cart, CartActionResult } from "../types";

/**
 * Тип данных из контекста корзины.
 */
export type CartContextValue = {
    cart: Cart;

    getProductsCount: (productId?: number | null) => number;

    increment: (productId: number) => CartActionResult;
    decrement: (productId: number) => CartActionResult;
    remove: (productId: number) => CartActionResult;
    clear: () => CartActionResult;
};

/**
 * Контекст данных корзины.
 */
export const CartContext = createContext<CartContextValue | null>(null);