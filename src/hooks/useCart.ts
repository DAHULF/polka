import { useContext } from "react";
import { CartContext } from "../contexts/CartContext";

/**
 * Возвращает содержимое корзины и методы управления ею.
 *
 * @returns
 * - `cart` — позиции корзины с ID товара и количеством единиц.
 * - `getProductsCount` — количество единиц товара по ID или 0, если его нет в корзине.
 *   При вызове без аргументов или с `null` возвращает общее количество единиц всех товаров.
 * - `increment` — добавляет одну единицу товара, при необходимости создавая позицию.
 * - `decrement` — уменьшает количество на единицу и удаляет позицию, если оно достигло нуля.
 * - `remove` — удаляет позицию независимо от количества единиц товара.
 * - `clear` — очищает корзину.
 *
 * @throws Ошибка при вызове хука вне `CartProvider`.
 */
export function useCart() {
    const context = useContext(CartContext);

    if (context === null) {
        throw new Error(
            "Error: useCart must be used within a CartProvider"
        );
    }

    return context;
}
