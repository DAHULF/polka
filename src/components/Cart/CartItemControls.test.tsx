import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CartProvider } from "../../contexts/CartProvider";
import { clearCart, getCartProduct, setCartProduct } from "../../services/cartStorage";
import * as catalogManager from "../../services/catalogManager";
import { CartItemControls } from "./CartItemControls";

const productId = 1;
const otherId = 2;

beforeEach(() => {
    clearCart();
});

afterEach(() => {
    vi.restoreAllMocks();
});

function renderControls(id = productId) {
    const user = userEvent.setup();
    const { rerender } = render(<CartItemControls productId={id} />, { wrapper: CartProvider });

    return {
        user,
        changeProduct: (nextId: number) => rerender(<CartItemControls productId={nextId} />),
    };
}

function buyButton() {
    return screen.getByRole("button", { name: "Купить" });
}

function incrementButton() {
    return screen.getByRole("button", { name: "Увеличить количество" });
}

function decrementButton() {
    return screen.getByRole("button", { name: "Уменьшить количество" });
}

function expectOnlyBuyButton() {
    expect(screen.getByRole("button")).toHaveAccessibleName("Купить");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
}

function expectQuantity(count: number) {
    const output = screen.getByRole("status", { name: "Количество товара в корзине" });
    expect(output.textContent).toBe(String(count));
}

describe("Компонент CartItemControls", () => {
    describe("Отображение товара", () => {
        test("если выбранного товара нет в корзине, показывает только кнопку «Купить», даже когда в корзине есть другие товары", () => {
            setCartProduct({ productId: otherId, count: 3 });

            renderControls();

            expectOnlyBuyButton();
        });

        test("если товар уже в корзине, вместо кнопки «Купить» показывает его количество и кнопки уменьшения и увеличения", () => {
            setCartProduct({ productId, count: 3 });

            renderControls();

            expect(screen.queryByRole("button", { name: "Купить" })).not.toBeInTheDocument();
            expectQuantity(3);
            expect(decrementButton()).toBeEnabled();
            expect(incrementButton()).toBeEnabled();
        });

        test("при смене productId показывает состояние нового товара и направляет последующие действия на него", async () => {
            setCartProduct({ productId, count: 2 });
            const { user, changeProduct } = renderControls();
            expectQuantity(2);

            changeProduct(otherId);
            expectOnlyBuyButton();
            await user.click(buyButton());

            expectQuantity(1);
            expect(getCartProduct(otherId)?.count).toBe(1);
            expect(getCartProduct(productId)?.count).toBe(2);
        });
    });

    describe("Изменение количества", () => {
        test("при нажатии «Купить» добавляет одну единицу товара и показывает счётчик со значением 1", async () => {
            const { user } = renderControls();

            await user.click(buyButton());

            expect(getCartProduct(productId)?.count).toBe(1);
            expectQuantity(1);
            expect(screen.queryByRole("button", { name: "Купить" })).not.toBeInTheDocument();
        });

        test("при нажатии «Увеличить количество» добавляет одну единицу только выбранного товара", async () => {
            setCartProduct({ productId, count: 2 });
            setCartProduct({ productId: otherId, count: 4 });
            const { user } = renderControls();

            await user.click(incrementButton());

            expectQuantity(3);
            expect(getCartProduct(productId)?.count).toBe(3);
            expect(getCartProduct(otherId)?.count).toBe(4);
        });

        test("при нажатии «Уменьшить количество» уменьшает количество с двух до одной единицы и сохраняет обе кнопки", async () => {
            setCartProduct({ productId, count: 2 });
            const { user } = renderControls();

            await user.click(decrementButton());

            expectQuantity(1);
            expect(getCartProduct(productId)?.count).toBe(1);
            expect(decrementButton()).toBeEnabled();
            expect(incrementButton()).toBeEnabled();
        });

        test("при удалении последней единицы убирает товар из корзины и снова показывает кнопку «Купить»", async () => {
            setCartProduct({ productId, count: 1 });
            const { user } = renderControls();

            await user.click(decrementButton());

            expect(getCartProduct(productId)).toBeUndefined();
            expectOnlyBuyButton();
        });

        test("при нажатии «Купить» добавляет товар с корректным ID, даже если такого товара нет в каталоге", async () => {
            const missingId = 99999;
            const lookup = vi.spyOn(catalogManager, "getProductsByIds").mockResolvedValue([]);
            const { user } = renderControls(missingId);

            await user.click(buyButton());

            expect(getCartProduct(missingId)?.count).toBe(1);
            expectQuantity(1);
            expect(lookup).not.toHaveBeenCalled();
        });
    });

    describe("Синхронизация с корзиной", () => {
        test("при изменении количества в одном экземпляре обновляет счётчик в другом экземпляре с тем же productId", async () => {
            setCartProduct({ productId, count: 1 });
            const user = userEvent.setup();
            render(
                <CartProvider>
                    <div role="group" aria-label="Карточка">
                        <CartItemControls productId={productId} />
                    </div>
                    <div role="group" aria-label="Диалог">
                        <CartItemControls productId={productId} />
                    </div>
                </CartProvider>
            );
            const card = within(screen.getByRole("group", { name: "Карточка" }));
            const dialog = within(screen.getByRole("group", { name: "Диалог" }));
            expect(dialog.getByRole("status")).toHaveTextContent("1");

            await user.click(card.getByRole("button", { name: "Увеличить количество" }));

            expect(card.getByRole("status")).toHaveTextContent("2");
            expect(dialog.getByRole("status")).toHaveTextContent("2");
        });

        test("при очистке корзины извне заменяет счётчик и кнопки изменения количества на кнопку «Купить»", () => {
            setCartProduct({ productId, count: 2 });
            renderControls();
            expectQuantity(2);

            act(() => { clearCart(); });

            expectOnlyBuyButton();
        });
    });

    describe("Управление фокусом", () => {
        test("после активации кнопки «Купить» с клавиатуры сохраняет фокус на кнопке увеличения количества", async () => {
            const { user } = renderControls();
            await user.tab();
            expect(buyButton()).toHaveFocus();

            await user.keyboard("{Enter}");

            expectQuantity(1);
            expect(incrementButton()).toHaveFocus();
        });

        test("при уменьшении количества с двух до одной единицы оставляет фокус на кнопке уменьшения", async () => {
            setCartProduct({ productId, count: 2 });
            const { user } = renderControls();
            await user.tab();
            expect(decrementButton()).toHaveFocus();

            await user.keyboard("{Enter}");

            expectQuantity(1);
            expect(decrementButton()).toHaveFocus();
        });

        test("при удалении последней единицы с клавиатуры переводит фокус с кнопки уменьшения на кнопку «Купить»", async () => {
            setCartProduct({ productId, count: 1 });
            const { user } = renderControls();
            await user.tab();
            expect(decrementButton()).toHaveFocus();

            await user.keyboard("{Enter}");

            expect(buyButton()).toHaveFocus();
        });
    });
});
