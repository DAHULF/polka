import { useEffect, useState, type ReactNode } from "react";
import { CartContext } from "./CartContext";
import type { Cart, CartActionResult } from "../types";
import { clearCart, getCart, getCartProduct, removeCartProduct, setCartProduct, subscribeOnCartChanges } from "../services/cartStorage";

type CartProviderProps = {
    children: ReactNode;
};

/**
 * Провайдер контекста данных корзины и управления ими.
 */
export function CartProvider({ children }: CartProviderProps) {
    const [cart, setCart] = useState<Cart>(getCart);

    useEffect(() => {
        return subscribeOnCartChanges(() => {
            setCart(getCart());
        });
    }, []);

    function getProductsCount(productId: number | null = null): number {
        if (productId === null) {
            return cart.reduce((total, product) => total + product.count, 0);
        }

        return cart.find(product => product.productId === productId)?.count ?? 0;
    }

    function increment(productId: number): CartActionResult {
        const count = getCartProduct(productId)?.count ?? 0;

        return setCartProduct({
            productId,
            count: count + 1,
        });
    }

    function decrement(productId: number): CartActionResult {
        const product = getCartProduct(productId);
        if (product === undefined) {
            return "invalid-input";
        }

        if (product.count === 1) {
            return removeCartProduct(productId);
        }

        return setCartProduct({
            productId,
            count: product.count - 1,
        });
    }

    return (
        <CartContext
            value={{
                cart,
                getProductsCount,
                increment,
                decrement,
                remove: removeCartProduct,
                clear: clearCart,
            }}
        >
            {children}
        </CartContext>
    );
}
