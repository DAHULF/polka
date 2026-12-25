import { createElement, Fragment } from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CartProvider } from "../contexts/CartProvider";
import * as cartStorage from "../services/cartStorage";
import type { CartProduct } from "../types";
import { useCart } from "./useCart";

const lamp: CartProduct = { productId: 1, count: 2 };
const chair: CartProduct = { productId: 2, count: 1 };

beforeEach(() => {
    // Менеджер хранит корзину в памяти между рендерами провайдера.
    cartStorage.clearCart();
});

afterEach(() => {
    vi.restoreAllMocks();
});

function renderCart(...products: CartProduct[]) {
    for (const product of products) {
        cartStorage.setCartProduct(product);
    }

    return renderHook(useCart, { wrapper: CartProvider });
}

function failNextWrite() {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
        throw new DOMException("Недостаточно места", "QuotaExceededError");
    });
}

describe("useCart()", () => {
    describe("Контекст и синхронизация корзины", () => {
        test("при вызове вне CartProvider выбрасывает ошибку с указанием на отсутствующий провайдер", () => {
            expect(() => renderHook(useCart)).toThrow(/useCart.*CartProvider/);
        });

        test("при первом рендере возвращает текущую корзину менеджера и все методы управления ею", () => {
            const { result } = renderCart(lamp, chair);

            expect(result.current).toMatchObject({
                cart: [lamp, chair],
                getProductsCount: expect.any(Function),
                increment: expect.any(Function),
                decrement: expect.any(Function),
                remove: expect.any(Function),
                clear: expect.any(Function),
            });
        });

        test("при добавлении товара через менеджер показывает новую позицию в cart", () => {
            const { result } = renderCart(lamp);

            act(() => {
                cartStorage.setCartProduct(chair);
            });

            expect(result.current.cart).toEqual([lamp, chair]);
        });

        test("при удалении товара через менеджер убирает из cart только удалённую позицию", () => {
            const { result } = renderCart(lamp, chair);

            act(() => {
                cartStorage.removeCartProduct(lamp.productId);
            });

            expect(result.current.cart).toEqual([chair]);
        });

        test("при изменении корзины одним потребителем обновляет счётчик у другого в том же провайдере", async () => {
            const user = userEvent.setup();

            function BuyButton() {
                const { increment } = useCart();
                return createElement("button", { onClick: () => increment(lamp.productId) }, "Купить");
            }

            function CartCounter() {
                const { getProductsCount } = useCart();
                return createElement("span", null, `В корзине: ${getProductsCount(null)}`);
            }

            render(
                createElement(Fragment, null, createElement(BuyButton), createElement(CartCounter)),
                { wrapper: CartProvider },
            );
            expect(screen.getByText("В корзине: 0")).toBeVisible();

            await user.click(screen.getByRole("button", { name: "Купить" }));

            expect(screen.getByText("В корзине: 1")).toBeVisible();
        });

        test("при размонтировании провайдера отписывается от изменений корзины", () => {
            const unsubscribe = vi.fn();
            vi.spyOn(cartStorage, "subscribeOnCartChanges").mockReturnValue(unsubscribe);
            const { unmount } = renderCart();
            expect(unsubscribe).not.toHaveBeenCalled();

            unmount();

            expect(unsubscribe).toHaveBeenCalledTimes(1);
        });
    });

    describe("getProductsCount()", () => {
        test("для пустой корзины возвращает ноль как для null, так и для конкретного ID", () => {
            const { result } = renderCart();

            expect(result.current.getProductsCount(null)).toBe(0);
            expect(result.current.getProductsCount(lamp.productId)).toBe(0);
        });

        test("при передаче null суммирует количество товаров по всем позициям", () => {
            const { result } = renderCart(lamp, chair);

            expect(result.current.getProductsCount(null)).toBe(3);
        });

        test("по ID возвращает количество выбранного товара, а для отсутствующего товара возвращает ноль", () => {
            const { result } = renderCart(lamp, chair);

            expect(result.current.getProductsCount(lamp.productId)).toBe(2);
            expect(result.current.getProductsCount(chair.productId)).toBe(1);
            expect(result.current.getProductsCount(99)).toBe(0);
        });

        test("после изменения количества товара обновляет его счётчик и общий счётчик корзины", () => {
            const { result } = renderCart(lamp, chair);
            expect(result.current.getProductsCount(lamp.productId)).toBe(2);
            expect(result.current.getProductsCount(null)).toBe(3);

            act(() => {
                result.current.increment(lamp.productId);
            });

            expect(result.current.getProductsCount(lamp.productId)).toBe(3);
            expect(result.current.getProductsCount(null)).toBe(4);
        });
    });

    describe("increment()", () => {
        test("при первом добавлении создаёт позицию с количеством 1 и возвращает success", () => {
            const { result } = renderCart();

            act(() => {
                expect(result.current.increment(chair.productId)).toBe("success");
            });

            expect(result.current.cart).toEqual([chair]);
        });

        test("для существующего товара увеличивает количество на единицу, сохраняя остальные позиции", () => {
            const { result } = renderCart(lamp, chair);

            act(() => {
                result.current.increment(lamp.productId);
            });

            expect(result.current.cart).toEqual([{ ...lamp, count: 3 }, chair]);
        });

        test("при двух вызовах до следующего рендера увеличивает количество одного товара на две единицы", () => {
            const { result } = renderCart(lamp);
            const { increment } = result.current;

            // Оба вызова используют обработчик из одного рендера.
            act(() => {
                increment(lamp.productId);
                increment(lamp.productId);
            });

            expect(result.current.cart).toEqual([{ ...lamp, count: 4 }]);
        });

        test("при некорректном ID возвращает invalid-input и оставляет корзину без изменений", () => {
            const { result } = renderCart(lamp);

            act(() => {
                expect(result.current.increment(0)).toBe("invalid-input");
            });

            expect(result.current.cart).toEqual([lamp]);
        });

        test("при сбое записи в хранилище возвращает memory-only и отражает новое количество в cart", () => {
            const { result } = renderCart(lamp);
            failNextWrite();

            act(() => {
                expect(result.current.increment(lamp.productId)).toBe("memory-only");
            });

            expect(result.current.cart).toEqual([{ ...lamp, count: 3 }]);
        });
    });

    describe("decrement()", () => {
        test("если в корзине несколько единиц товара, уменьшает количество на одну и возвращает success", () => {
            const { result } = renderCart(lamp, chair);

            act(() => {
                expect(result.current.decrement(lamp.productId)).toBe("success");
            });

            expect(result.current.cart).toEqual([{ ...lamp, count: 1 }, chair]);
        });

        test("при удалении последней единицы убирает только выбранную позицию и возвращает success", () => {
            const { result } = renderCart(lamp, chair);

            act(() => {
                expect(result.current.decrement(chair.productId)).toBe("success");
            });

            expect(result.current.cart).toEqual([lamp]);
        });

        test("при двух вызовах до следующего рендера удаляет позицию с исходным количеством 2", () => {
            const { result } = renderCart(lamp, chair);
            const { decrement } = result.current;

            act(() => {
                decrement(lamp.productId);
                decrement(lamp.productId);
            });

            expect(result.current.cart).toEqual([chair]);
            expect(result.current.getProductsCount(lamp.productId)).toBe(0);
        });

        test("для отсутствующего товара возвращает invalid-input и оставляет корзину без изменений", () => {
            const { result } = renderCart(lamp);

            act(() => {
                expect(result.current.decrement(chair.productId)).toBe("invalid-input");
            });

            expect(result.current.cart).toEqual([lamp]);
        });
    });

    describe("remove()", () => {
        test("удаляет все единицы выбранного товара, сохраняет остальные позиции и возвращает success", () => {
            const { result } = renderCart(lamp, chair);

            act(() => {
                expect(result.current.remove(lamp.productId)).toBe("success");
            });

            expect(result.current.cart).toEqual([chair]);
        });

        test("для отсутствующего товара возвращает invalid-input и оставляет корзину без изменений", () => {
            const { result } = renderCart(lamp);

            act(() => {
                expect(result.current.remove(chair.productId)).toBe("invalid-input");
            });

            expect(result.current.cart).toEqual([lamp]);
        });
    });

    describe("clear()", () => {
        test("удаляет все позиции, обнуляет общее количество товаров и возвращает success", () => {
            const { result } = renderCart(lamp, chair);

            act(() => {
                expect(result.current.clear()).toBe("success");
            });

            expect(result.current.cart).toEqual([]);
            expect(result.current.getProductsCount(null)).toBe(0);
        });

        test("при сбое записи в хранилище возвращает memory-only и очищает корзину в контексте", () => {
            const { result } = renderCart(lamp, chair);
            failNextWrite();

            act(() => {
                expect(result.current.clear()).toBe("memory-only");
            });

            expect(result.current.cart).toEqual([]);
        });
    });
});
