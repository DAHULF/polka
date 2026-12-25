import type { ComponentProps } from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { CartProvider } from "../../contexts/CartProvider";
import * as catalogManager from "../../services/catalogManager";
import { clearCart, setCartProduct } from "../../services/cartStorage";
import type { Cart, Catalog, Product } from "../../types";
import { CartButton } from "./CartButton";

const lamp: Product = {
    id: 1,
    title: "Настольная лампа",
    category: "Дом",
    price: 1500,
    image: "https://example.com/lamp.jpg",
    description: "Лампа с регулировкой яркости",
};
const kettle: Product = {
    id: 2,
    title: "Чайник",
    category: "Кухня",
    price: 2300,
    image: "https://example.com/kettle.jpg",
    description: "Электрический чайник",
};

// В корзину первым добавили чайник, а в каталоге первой идёт лампа.
const catalog = [lamp, kettle];
const oneKettle = { productId: kettle.id, count: 1 };
const twoLamps = { productId: lamp.id, count: 2 };
const cart = [oneKettle, twoLamps];
const unavailable = { productId: 42, count: 3 };

// jsdom не реализует методы модального окна и закрытие через form method="dialog".
const prototype = HTMLDialogElement.prototype;
const needsDialogMethods = typeof prototype.showModal !== "function";

function submitDialog(event: SubmitEvent) {
    const form = event.target;
    if (event.defaultPrevented || !(form instanceof HTMLFormElement) || form.method !== "dialog") return;

    event.preventDefault();
    form.closest("dialog")?.close();
}

beforeAll(() => {
    if (!needsDialogMethods) return;

    prototype.showModal = function () {
        this.open = true;
    };
    prototype.close = function () {
        if (!this.open) return;
        this.open = false;
        this.dispatchEvent(new Event("close"));
    };
    document.addEventListener("submit", submitDialog);
});

afterAll(() => {
    if (!needsDialogMethods) return;

    document.removeEventListener("submit", submitDialog);
    Reflect.deleteProperty(prototype, "showModal");
    Reflect.deleteProperty(prototype, "close");
});

beforeEach(() => {
    clearCart();
    vi.spyOn(catalogManager, "getProductsByIds").mockImplementation(async ids =>
        catalog.filter(product => ids.includes(product.id))
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

function renderCart(items: Cart = [], props: ComponentProps<typeof CartButton> = {}) {
    items.forEach(item => setCartProduct(item));
    const user = userEvent.setup();
    render(<CartProvider><CartButton {...props} /></CartProvider>);
    const button = screen.getByRole("button", { name: /^Корзина товаров:/ });

    return { user, button };
}

async function openCart(items: Cart = cart) {
    const result = renderCart(items);
    await result.user.click(result.button);
    const dialog = await screen.findByRole("dialog", { name: "Корзина" });
    return { ...result, dialog };
}

async function openLoadedCart(items: Cart = cart) {
    const result = await openCart(items);
    const list = await within(result.dialog).findByRole("list", { name: "Товары в корзине", busy: false });
    return { ...result, list };
}

function checkoutButton() {
    return screen.getByRole("button", { name: "Оформить заказ" });
}

function removeButton(title: string) {
    return screen.getByRole("button", { name: `Удалить из корзины: ${title}` });
}

function expectTotal(price: string) {
    // Стоимость одной позиции может совпадать с суммой всей корзины.
    const footer = screen.getByText("Итого").closest("footer")!;
    expect(within(footer).getByText(price)).toBeVisible();
}

function expectCount(button: HTMLElement, count: number) {
    expect(button).toHaveAccessibleName(`Корзина товаров: ${count}`);
    expect(within(button).getByText(String(count))).toBeInTheDocument();
}

function cartRow(product: Product) {
    const heading = screen.getByRole("heading", { name: product.title });
    return within(heading.closest("li")!);
}

describe("Компонент CartButton", () => {
    describe("Счётчик товаров", () => {
        test("при пустой корзине скрывает счётчик", () => {
            const { button } = renderCart();

            expect(button).not.toHaveTextContent(/\d/);
            expect(button).toHaveAccessibleName("Корзина товаров: 0");
        });

        test("при количестве товаров от 1 до 99 показывает точное значение", () => {
            const { button } = renderCart([oneKettle]);
            expectCount(button, 1);

            act(() => { setCartProduct({ ...oneKettle, count: 99 }); });

            expectCount(button, 99);
        });

        test("при количестве товаров больше 99 показывает «99+»", () => {
            const { button } = renderCart([{ ...oneKettle, count: 100 }]);

            expect(within(button).getByText("99+")).toBeInTheDocument();
        });

        test("в доступном имени кнопки указывает точное количество товаров даже при отображении «99+»", () => {
            const { button } = renderCart([{ ...oneKettle, count: 125 }]);

            expect(button).toHaveAccessibleName("Корзина товаров: 125");
        });

        test("для нескольких позиций суммирует количество единиц каждого товара", () => {
            const { button } = renderCart(cart);

            expectCount(button, 3);
        });
    });

    describe("Открытие корзины", () => {
        test("при нажатии открывает диалоговое окно «Корзина»", async () => {
            const { user, button } = renderCart();
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
            expect(button).toHaveAttribute("aria-haspopup", "dialog");

            await user.click(button);

            expect(await screen.findByRole("dialog", { name: "Корзина" })).toBeVisible();
        });

        test("если переданный обработчик нажатия вызывает preventDefault, оставляет корзину закрытой", async () => {
            const { user, button } = renderCart([], { onClick: event => event.preventDefault() });

            await user.click(button);

            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        test("при пустой корзине показывает сообщение о её состоянии и скрывает итоговую сумму и кнопки оформления и очистки", async () => {
            const { dialog } = await openCart([]);

            expect(within(dialog).getByRole("status")).toHaveTextContent("Ваша корзина пуста");
            expect(screen.queryByText("Итого")).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Оформить заказ" })).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Очистить корзину" })).not.toBeInTheDocument();
        });

        test("при нажатии «Продолжить покупки» закрывает пустую корзину", async () => {
            const { user, dialog } = await openCart([]);

            await user.click(within(dialog).getByRole("button", { name: "Продолжить покупки" }));

            await waitFor(() => expect(dialog).not.toBeInTheDocument());
        });
    });

    describe("Содержимое корзины", () => {
        test("показывает все позиции в порядке добавления, даже если каталог вернул товары в другом порядке", async () => {
            const { list } = await openLoadedCart();

            const titles = within(list).getAllByRole("heading").map(heading => heading.textContent);
            expect(titles).toEqual([kettle.title, lamp.title]);
        });

        test("для каждой позиции показывает изображение, название, категорию, количество и кнопки изменения количества и удаления", async () => {
            const { list } = await openLoadedCart();
            const rows = within(list).getAllByRole("listitem");
            expect(rows).toHaveLength(2);

            for (const [product, count] of [[kettle, 1], [lamp, 2]] as const) {
                const item = cartRow(product);
                expect(item.getByRole("img", { name: product.title })).toHaveAttribute("src", product.image);
                expect(item.getByText(product.category)).toBeVisible();
                expect(item.getByLabelText("Количество товара в корзине")).toHaveTextContent(String(count));
                expect(item.getByRole("button", { name: "Увеличить количество" })).toBeEnabled();
                expect(item.getByRole("button", { name: "Уменьшить количество" })).toBeEnabled();
                expect(item.getByRole("button", { name: `Удалить из корзины: ${product.title}` })).toBeEnabled();
            }
        });

        test("для нескольких единиц одного товара показывает цену за единицу, количество и стоимость всей позиции", async () => {
            const { list } = await openLoadedCart([twoLamps]);

            expect(within(list).getByText("2 × 1 500 ₽")).toBeVisible();
            expect(within(list).getByText("3 000 ₽")).toBeVisible();
        });

        test("учитывает цену и количество каждого товара в итоговой сумме", async () => {
            await openLoadedCart();

            expectTotal("5 300 ₽");
        });

        test("после загрузки всех товаров позволяет оформить заказ и очистить корзину", async () => {
            await openLoadedCart();

            expect(checkoutButton()).toBeEnabled();
            expect(screen.getByRole("button", { name: "Очистить корзину" })).toBeEnabled();
        });
    });

    describe("Изменение содержимого корзины", () => {
        test("при увеличении и уменьшении количества обновляет стоимость позиции, итоговую сумму и счётчик в шапке", async () => {
            const { user, button } = await openLoadedCart();
            const item = cartRow(lamp);

            await user.click(item.getByRole("button", { name: "Увеличить количество" }));

            expect(item.getByText("4 500 ₽")).toBeVisible();
            expectTotal("6 800 ₽");
            expectCount(button, 4);

            await user.click(item.getByRole("button", { name: "Уменьшить количество" }));

            expect(item.getByText("3 000 ₽")).toBeVisible();
            expectTotal("5 300 ₽");
            expectCount(button, 3);
        });

        test("при удалении позиции убирает все единицы выбранного товара и сохраняет остальные позиции", async () => {
            const { user, button, list } = await openLoadedCart();

            await user.click(removeButton(lamp.title));

            expect(within(list).getAllByRole("listitem")).toHaveLength(1);
            expect(within(list).getByRole("heading", { name: kettle.title })).toBeVisible();
            expect(within(list).getByLabelText("Количество товара в корзине")).toHaveTextContent("1");
            expectTotal("2 300 ₽");
            expectCount(button, 1);
        });

        test("при уменьшении количества последнего товара до нуля показывает пустую корзину и скрывает счётчик", async () => {
            const { user, button } = await openLoadedCart([oneKettle]);

            await user.click(screen.getByRole("button", { name: "Уменьшить количество" }));

            expect(screen.getByText("Ваша корзина пуста")).toBeVisible();
            expect(button).not.toHaveTextContent(/\d/);
            expect(button).toHaveAccessibleName("Корзина товаров: 0");
        });

        test("при нажатии «Очистить корзину» удаляет все позиции и при повторном открытии показывает пустую корзину", async () => {
            const { user, button, dialog } = await openLoadedCart();

            await user.click(screen.getByRole("button", { name: "Очистить корзину" }));

            expect(within(dialog).getByText("Ваша корзина пуста")).toBeVisible();
            expect(button).toHaveAccessibleName("Корзина товаров: 0");
            await user.click(within(dialog).getByRole("button", { name: "Закрыть" }));
            await waitFor(() => expect(dialog).not.toBeInTheDocument());

            await user.click(button);

            expect(await screen.findByText("Ваша корзина пуста")).toBeVisible();
            expect(screen.queryByRole("list")).not.toBeInTheDocument();
        });
    });

    describe("Загрузка товаров и обработка ошибок", () => {
        test("во время загрузки показывает по скелетону на каждую позицию и блокирует оформление заказа", async () => {
            let resolve!: (products: Catalog) => void;
            const pending = new Promise<Catalog>(res => { resolve = res; });
            vi.mocked(catalogManager.getProductsByIds).mockReturnValueOnce(pending);

            const { dialog } = await openCart();

            const list = within(dialog).getByRole("list", { name: "Товары в корзине", busy: true });
            const skeletons = within(list).getAllByRole("listitem", { hidden: true });
            expect(skeletons).toHaveLength(cart.length);
            for (const skeleton of skeletons) {
                expect(skeleton).toHaveAttribute("aria-hidden", "true");
            }
            expect(checkoutButton()).toBeDisabled();

            await act(async () => resolve(catalog));
            expect(list).toHaveAttribute("aria-busy", "false");
            expect(within(list).getAllByRole("listitem")).toHaveLength(cart.length);
        });

        test("при ошибке первой загрузки показывает сообщение с кнопкой «Повторить» и блокирует оформление заказа", async () => {
            vi.mocked(catalogManager.getProductsByIds).mockRejectedValueOnce(new Error("Нет связи"));

            await openCart();

            expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось загрузить товары корзины");
            expect(screen.getByRole("button", { name: "Повторить" })).toBeEnabled();
            expect(checkoutButton()).toBeDisabled();
        });

        test("после успешной повторной загрузки убирает сообщение об ошибке, показывает товары и разрешает оформление заказа", async () => {
            vi.mocked(catalogManager.getProductsByIds).mockRejectedValueOnce(new Error("Нет связи"));
            const { user } = await openCart();
            const retry = await screen.findByRole("button", { name: "Повторить" });

            await user.click(retry);

            expect(await screen.findByRole("heading", { name: kettle.title })).toBeVisible();
            expect(screen.getByRole("heading", { name: lamp.title })).toBeVisible();
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Повторить" })).not.toBeInTheDocument();
            expectTotal("5 300 ₽");
            expect(checkoutButton()).toBeEnabled();
        });

        test("при ошибке обновления цен сохраняет ранее загруженные товары, сообщает об ошибке и блокирует оформление заказа", async () => {
            // Имитируем уведомление об изменении каталога при уже открытой корзине.
            const subscribe = vi.spyOn(catalogManager, "subscribeOnCatalogChanges");
            await openLoadedCart();
            const [notify] = subscribe.mock.calls[0]!;
            vi.mocked(catalogManager.getProductsByIds).mockRejectedValueOnce(new Error("Нет связи"));

            await act(async () => notify());

            expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось обновить цены");
            expect(screen.getByRole("heading", { name: kettle.title })).toBeVisible();
            expect(screen.getByRole("heading", { name: lamp.title })).toBeVisible();
            expectTotal("5 300 ₽");
            expect(checkoutButton()).toBeDisabled();
        });
    });

    describe("Недоступные товары", () => {
        test("если товар исчез из каталога, показывает его номер и количество и позволяет только удалить позицию", async () => {
            const { list } = await openLoadedCart([unavailable]);

            expect(within(list).getByText("Товар №42")).toBeVisible();
            expect(within(list).getByText("Товар больше недоступен")).toBeVisible();
            expect(within(list).getByText("3 шт. · Не входит в итоговую сумму")).toBeVisible();
            const onlyButton = within(list).getByRole("button");
            expect(onlyButton).toHaveAccessibleName("Удалить из корзины: Товар №42");
            expect(onlyButton).toBeEnabled();
        });

        test("при наличии недоступного товара исключает его из итоговой суммы и объясняет, почему оформление заказа заблокировано", async () => {
            await openLoadedCart([twoLamps, unavailable]);

            expectTotal("3 000 ₽");
            expect(screen.getByText("Чтобы оформить заказ, удалите недоступные товары.")).toBeVisible();
            expect(checkoutButton()).toBeDisabled();
        });

        test("после удаления последней недоступной позиции разрешает оформить заказ на оставшиеся товары", async () => {
            const { user } = await openLoadedCart([twoLamps, unavailable]);
            expect(checkoutButton()).toBeDisabled();

            await user.click(removeButton("Товар №42"));

            await waitFor(() => expect(checkoutButton()).toBeEnabled());
            expect(screen.queryByText("Товар больше недоступен")).not.toBeInTheDocument();
            expect(screen.queryByText(/удалите недоступные товары/)).not.toBeInTheDocument();
            expect(screen.getByRole("heading", { name: lamp.title })).toBeVisible();
            expectTotal("3 000 ₽");
        });
    });

    describe("Оформление заказа", () => {
        test("при нажатии «Оформить заказ» открывает окно с сообщением о недоступности оформления и оплаты", async () => {
            const { user } = await openLoadedCart();

            await user.click(checkoutButton());

            const checkout = await screen.findByRole("dialog", { name: "Оформление заказа" });
            expect(within(checkout).getByText(/Оформление и оплата заказов недоступны/)).toBeVisible();
        });

        test("при нажатии «Вернуться в корзину» закрывает только окно оформления и сохраняет содержимое корзины", async () => {
            const { user, dialog, button } = await openLoadedCart();
            await user.click(checkoutButton());
            const checkout = await screen.findByRole("dialog", { name: "Оформление заказа" });

            await user.click(within(checkout).getByRole("button", { name: "Вернуться в корзину" }));

            await waitFor(() => expect(checkout).not.toBeInTheDocument());
            expect(dialog).toBeVisible();
            expect(within(dialog).getByRole("heading", { name: kettle.title })).toBeVisible();
            expect(within(dialog).getByRole("heading", { name: lamp.title })).toBeVisible();
            expectTotal("5 300 ₽");
            expectCount(button, 3);
        });
    });
});
