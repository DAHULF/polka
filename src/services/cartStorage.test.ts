import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Cart, CartProduct } from "../types";

const key = "polka:cart";
const lamp: CartProduct = { productId: 1, count: 2 };
const chair: CartProduct = { productId: 2, count: 1 };
const updatedLamp = { ...lamp, count: 5 };
const invalidNumbers = [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1];

beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    const registrations = vi.spyOn(window, "addEventListener");

    // Сброс модулей не удаляет обработчики, оставшиеся на window после импорта.
    return () => {
        for (const [type, listener, options] of registrations.mock.calls) {
            if (type === "storage") {
                window.removeEventListener(type, listener, options);
            }
        }
        vi.restoreAllMocks();
        localStorage.clear();
    };
});

function storedCart(products: Cart) {
    return JSON.stringify({ version: 1, products });
}

function expectStoredCart(products: Cart) {
    const record = localStorage.getItem(key);
    expect(record && JSON.parse(record)).toEqual({ version: 1, products });
}

function silenceExpectedError() {
    vi.spyOn(console, "error").mockImplementation(() => {});
}

// Модуль читает хранилище во время импорта, поэтому сначала подготавливаем данные.
function loadModule(products?: Cart) {
    if (products) {
        localStorage.setItem(key, storedCart(products));
    }
    return import("./cartStorage");
}

function loadWithReadError() {
    silenceExpectedError();
    vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => {
        throw new DOMException("Нет доступа к хранилищу", "SecurityError");
    });
    return loadModule();
}

function failNextWrite() {
    silenceExpectedError();
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
        throw new DOMException("Недостаточно места", "QuotaExceededError");
    });
}

async function expectProtectedRecord(record: string) {
    silenceExpectedError();
    localStorage.setItem(key, record);
    const write = vi.spyOn(Storage.prototype, "setItem");
    const cart = await loadModule();

    expect(await cart.getCart()).toEqual([]);
    expect(await cart.setCartProduct(lamp)).toBe("memory-only");
    expect(await cart.getCart()).toEqual([lamp]);
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.getItem(key)).toBe(record);
}

// Вторая вкладка сначала меняет данные, затем браузер присылает событие нашей вкладке.
function changeFromOtherTab(newValue: string | null) {
    const oldValue = localStorage.getItem(key);
    if (newValue === null) {
        localStorage.removeItem(key);
    } else {
        localStorage.setItem(key, newValue);
    }
    window.dispatchEvent(new StorageEvent("storage", { key, oldValue, newValue, storageArea: localStorage }));
}

describe("Инициализация модуля", () => {
    test("при наличии сохранённой корзины добавляет товар к прежним позициям", async () => {
        const cart = await loadModule([chair]);

        expect(await cart.setCartProduct(lamp)).toBe("success");
        expectStoredCart([chair, lamp]);
    });

    test("при отсутствии записи сохраняет первую добавленную позицию", async () => {
        const cart = await loadModule();

        expect(await cart.setCartProduct(lamp)).toBe("success");
        expectStoredCart([lamp]);
    });

    test("после сбоя чтения блокирует запись для всех последующих операций", async () => {
        localStorage.setItem(key, storedCart([chair]));
        const cart = await loadWithReadError();
        const write = vi.spyOn(Storage.prototype, "setItem");

        expect(await cart.setCartProduct(lamp)).toBe("memory-only");
        expect(await cart.setCartProduct(updatedLamp)).toBe("memory-only");
        expect(await cart.removeCartProduct(lamp.productId)).toBe("memory-only");
        expect(await cart.clearCart()).toBe("memory-only");

        expect(write).not.toHaveBeenCalled();
        expectStoredCart([chair]);
    });

    test("при отказе в доступе к localStorage позволяет работать с корзиной в памяти", async () => {
        const cart = await loadWithReadError();

        expect(await cart.getCart()).toEqual([]);
        expect(await cart.setCartProduct(lamp)).toBe("memory-only");
        expect(await cart.getCart()).toEqual([lamp]);
        expect(localStorage.getItem(key)).toBeNull();
    });

    test("при повреждённом JSON сохраняет исходную запись без изменений", async () => {
        await expectProtectedRecord('{"version":1,"products":[');
    });

    test("при несоответствии структуре StoredCart защищает запись от перезаписи", async () => {
        await expectProtectedRecord(JSON.stringify({ version: 1, products: [lamp, { ...chair, count: "1" }] }));
    });

    test("при недопустимом количестве товара отклоняет всю корзину и защищает запись", async () => {
        await expectProtectedRecord(storedCart([lamp, { ...chair, count: 0 }]));
    });

    test("при неизвестной версии формата оставляет сохранённые данные нетронутыми", async () => {
        await expectProtectedRecord(JSON.stringify({ version: 2, products: [chair] }));
    });

    test("после сбоя чтения игнорирует обновления из другой вкладки и не уведомляет подписчиков", async () => {
        const cart = await loadWithReadError();
        await cart.setCartProduct(lamp);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        changeFromOtherTab(storedCart([chair]));

        expect(await cart.getCart()).toEqual([lamp]);
        expect(notify).not.toHaveBeenCalled();
    });
});

describe("Обновление корзины из другой вкладки", () => {
    test("игнорирует изменение одноимённого ключа в sessionStorage", async () => {
        const cart = await loadModule([lamp]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        window.dispatchEvent(new StorageEvent("storage", {
            key, storageArea: sessionStorage, newValue: storedCart([chair]),
        }));

        expect(await cart.getCart()).toEqual([lamp]);
        expect(notify).not.toHaveBeenCalled();
    });

    test("игнорирует изменение другого ключа в localStorage", async () => {
        const cart = await loadModule([lamp]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        window.dispatchEvent(new StorageEvent("storage", {
            key: "polka:theme", storageArea: localStorage, newValue: "dark",
        }));

        expect(await cart.getCart()).toEqual([lamp]);
        expect(notify).not.toHaveBeenCalled();
    });

    test("при создании, замене и удалении записи обновляет кеш и уведомляет подписчика один раз", async () => {
        const cart = await loadModule();
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        changeFromOtherTab(storedCart([lamp, chair]));
        expect(await cart.getCart()).toEqual([lamp, chair]);
        expect(notify).toHaveBeenCalledTimes(1);

        changeFromOtherTab(storedCart([updatedLamp]));
        expect(await cart.getCart()).toEqual([updatedLamp]);
        expect(notify).toHaveBeenCalledTimes(2);

        changeFromOtherTab(null);
        expect(await cart.getCart()).toEqual([]);
        expect(notify).toHaveBeenCalledTimes(3);
    });

    test("при ошибке чтения новой записи сохраняет кеш и не уведомляет подписчиков", async () => {
        const cart = await loadModule([lamp]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        silenceExpectedError();

        changeFromOtherTab("{");

        expect(await cart.getCart()).toEqual([lamp]);
        expect(notify).not.toHaveBeenCalled();
    });

    test("при полной очистке localStorage очищает кеш и уведомляет подписчиков", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        localStorage.clear();
        window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: localStorage }));

        expect(await cart.getCart()).toEqual([]);
        expect(notify).toHaveBeenCalledTimes(1);
    });
});

describe("getCart()", () => {
    test("после инициализации возвращает все сохранённые позиции", async () => {
        const cart = await loadModule([lamp, chair]);
        expect(await cart.getCart()).toEqual([lamp, chair]);
    });

    test("после изменения количества возвращает актуальную корзину", async () => {
        const cart = await loadModule([lamp, chair]);
        await cart.setCartProduct(updatedLamp);

        expect(await cart.getCart()).toEqual([updatedLamp, chair]);
    });

    test("после ошибки инициализации возвращает пустой массив", async () => {
        const cart = await loadWithReadError();
        expect(await cart.getCart()).toEqual([]);
    });

    test("после ошибки инициализации возвращает все позиции, добавленные в память", async () => {
        const cart = await loadWithReadError();
        await cart.setCartProduct(lamp);
        await cart.setCartProduct(chair);

        expect(await cart.getCart()).toEqual([lamp, chair]);
    });

    test("при изменении возвращённого массива и его элементов сохраняет кеш неизменным", async () => {
        const cart = await loadModule([lamp, chair]);
        const copy = await cart.getCart();

        copy[0]!.count = 99;
        copy.pop();

        expect(await cart.getCart()).toEqual([lamp, chair]);
    });
});

describe("getCartProduct()", () => {
    test("после инициализации возвращает сохранённую позицию по ID", async () => {
        const cart = await loadModule([lamp, chair]);
        expect(await cart.getCartProduct(chair.productId)).toEqual(chair);
    });

    test("после ошибки инициализации возвращает добавленную в память позицию", async () => {
        const cart = await loadWithReadError();
        await cart.setCartProduct(lamp);

        expect(await cart.getCartProduct(lamp.productId)).toEqual(lamp);
    });

    test("после сбоя чтения находит по ID актуальную позицию среди нескольких добавленных", async () => {
        const cart = await loadWithReadError();
        await cart.setCartProduct(chair);
        await cart.setCartProduct(lamp);
        await cart.setCartProduct(updatedLamp);

        expect(await cart.getCartProduct(lamp.productId)).toEqual(updatedLamp);
        expect(await cart.getCartProduct(chair.productId)).toEqual(chair);
    });

    test("для отсутствующего ID возвращает undefined", async () => {
        const cart = await loadModule([lamp]);
        expect(await cart.getCartProduct(chair.productId)).toBeUndefined();
    });

    test("при изменении возвращённой позиции сохраняет кеш неизменным", async () => {
        const cart = await loadModule([lamp]);
        const copy = await cart.getCartProduct(lamp.productId);
        copy!.count = 99;

        expect(await cart.getCartProduct(lamp.productId)).toEqual(lamp);
    });
});

describe("setCartProduct()", () => {
    test("при некорректном productId возвращает invalid-input без изменений и уведомлений", async () => {
        const cart = await loadModule([chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        const write = vi.spyOn(Storage.prototype, "setItem");

        for (const productId of invalidNumbers) {
            expect(await cart.setCartProduct({ ...lamp, productId }), String(productId)).toBe("invalid-input");
        }

        expect(await cart.getCart()).toEqual([chair]);
        expect(write).not.toHaveBeenCalled();
        expect(notify).not.toHaveBeenCalled();
    });

    test("при некорректном count возвращает invalid-input без изменений и уведомлений", async () => {
        const cart = await loadModule([lamp]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        const write = vi.spyOn(Storage.prototype, "setItem");

        for (const count of invalidNumbers) {
            expect(await cart.setCartProduct({ ...lamp, count }), String(count)).toBe("invalid-input");
        }

        expect(await cart.getCart()).toEqual([lamp]);
        expect(write).not.toHaveBeenCalled();
        expect(notify).not.toHaveBeenCalled();
    });

    test("при добавлении товара сохраняет обе позиции и уведомляет подписчиков", async () => {
        const cart = await loadModule([chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        expect(await cart.setCartProduct(lamp)).toBe("success");
        expect(await cart.getCart()).toEqual([chair, lamp]);
        expectStoredCart([chair, lamp]);
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при повторном добавлении того же ID заменяет количество без дублирования позиции", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        expect(await cart.setCartProduct(updatedLamp)).toBe("success");
        expect(await cart.getCart()).toEqual([updatedLamp, chair]);
        expectStoredCart([updatedLamp, chair]);
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при изменении переданного объекта сохраняет прежнее количество в кеше", async () => {
        const cart = await loadModule();
        const input = { ...lamp };
        await cart.setCartProduct(input);
        input.count = 99;

        expect(await cart.getCartProduct(lamp.productId)).toEqual(lamp);
    });

    test("при блокировке записи обновляет кеш, уведомляет подписчиков и возвращает memory-only", async () => {
        const cart = await loadWithReadError();
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        const write = vi.spyOn(Storage.prototype, "setItem");

        expect(await cart.setCartProduct(lamp)).toBe("memory-only");
        expect(await cart.getCart()).toEqual([lamp]);
        expect(write).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при сбое записи обновляет только кеш, уведомляет подписчиков и возвращает memory-only", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        failNextWrite();

        expect(await cart.setCartProduct(updatedLamp)).toBe("memory-only");
        expect(await cart.getCart()).toEqual([updatedLamp, chair]);
        expectStoredCart([lamp, chair]);
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("после восстановления записи сохраняет и ранее несохранённые изменения", async () => {
        const cart = await loadModule();
        failNextWrite();

        expect(await cart.setCartProduct(lamp)).toBe("memory-only");
        expect(localStorage.getItem(key)).toBeNull();
        expect(await cart.setCartProduct(chair)).toBe("success");
        expectStoredCart([lamp, chair]);
    });
});

describe("removeCartProduct()", () => {
    test("при отсутствии товара возвращает invalid-input без изменений и уведомлений", async () => {
        const cart = await loadModule([chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        const write = vi.spyOn(Storage.prototype, "setItem");

        expect(await cart.removeCartProduct(lamp.productId)).toBe("invalid-input");
        expect(await cart.getCart()).toEqual([chair]);
        expectStoredCart([chair]);
        expect(write).not.toHaveBeenCalled();
        expect(notify).not.toHaveBeenCalled();
    });

    test("по ID удаляет только выбранную позицию, сохраняет корзину и уведомляет подписчиков", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        expect(await cart.removeCartProduct(lamp.productId)).toBe("success");
        expect(await cart.getCart()).toEqual([chair]);
        expectStoredCart([chair]);
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при блокировке записи удаляет позицию из кеша и возвращает memory-only", async () => {
        const cart = await loadWithReadError();
        await cart.setCartProduct(lamp);
        await cart.setCartProduct(chair);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        const write = vi.spyOn(Storage.prototype, "setItem");

        expect(await cart.removeCartProduct(lamp.productId)).toBe("memory-only");
        expect(await cart.getCart()).toEqual([chair]);
        expect(write).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при сбое записи удаляет позицию только из кеша и возвращает memory-only", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        failNextWrite();

        expect(await cart.removeCartProduct(lamp.productId)).toBe("memory-only");
        expect(await cart.getCart()).toEqual([chair]);
        expectStoredCart([lamp, chair]);
        expect(notify).toHaveBeenCalledTimes(1);
    });
});

describe("clearCart()", () => {
    test("для пустой корзины возвращает success и оставляет её пустой", async () => {
        const cart = await loadModule([]);
        expect(await cart.clearCart()).toBe("success");
        expect(await cart.getCart()).toEqual([]);
        expectStoredCart([]);
    });

    test("удаляет все позиции из кеша и хранилища и уведомляет подписчиков", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        expect(await cart.clearCart()).toBe("success");
        expect(await cart.getCart()).toEqual([]);
        expectStoredCart([]);
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при блокировке записи очищает кеш и возвращает memory-only", async () => {
        const cart = await loadWithReadError();
        await cart.setCartProduct(lamp);
        await cart.setCartProduct(chair);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        const write = vi.spyOn(Storage.prototype, "setItem");

        expect(await cart.clearCart()).toBe("memory-only");
        expect(await cart.getCart()).toEqual([]);
        expect(write).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при сбое записи очищает только кеш и возвращает memory-only", async () => {
        const cart = await loadModule([lamp, chair]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        failNextWrite();

        expect(await cart.clearCart()).toBe("memory-only");
        expect(await cart.getCart()).toEqual([]);
        expectStoredCart([lamp, chair]);
        expect(notify).toHaveBeenCalledTimes(1);
    });
});

describe("Подписка на изменения корзины", () => {
    test("при регистрации подписчика не вызывает его сразу", async () => {
        const cart = await loadModule([lamp]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        expect(notify).not.toHaveBeenCalled();
    });

    test("при изменении корзины уведомляет каждого подписчика один раз", async () => {
        const cart = await loadModule();
        const first = vi.fn();
        const second = vi.fn();
        cart.subscribeOnCartChanges(first);
        cart.subscribeOnCartChanges(second);

        await cart.setCartProduct(lamp);

        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
    });

    test("при повторной регистрации одной функции не дублирует уведомления", async () => {
        const cart = await loadModule();
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);
        cart.subscribeOnCartChanges(notify);

        await cart.setCartProduct(lamp);

        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("после отписки прекращает отправлять уведомления", async () => {
        const cart = await loadModule();
        const notify = vi.fn();
        const unsubscribe = cart.subscribeOnCartChanges(notify);
        await cart.setCartProduct(lamp);
        expect(notify).toHaveBeenCalledTimes(1);

        unsubscribe();
        await cart.setCartProduct(chair);

        expect(notify).toHaveBeenCalledTimes(1);
    });

    test("при отписке одного подписчика продолжает уведомлять остальных", async () => {
        const cart = await loadModule();
        const first = vi.fn();
        const second = vi.fn();
        const unsubscribe = cart.subscribeOnCartChanges(first);
        cart.subscribeOnCartChanges(second);

        unsubscribe();
        await cart.setCartProduct(lamp);

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
    });

    test("после исключения в одном обработчике вызывает следующий", async () => {
        const cart = await loadModule();
        silenceExpectedError();
        const first = vi.fn(() => {
            throw new Error("Сбой обработчика");
        });
        const second = vi.fn();
        cart.subscribeOnCartChanges(first);
        cart.subscribeOnCartChanges(second);

        expect(await cart.setCartProduct(lamp)).toBe("success");
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
    });

    test("при чтении корзины и отдельной позиции не уведомляет подписчиков", async () => {
        const cart = await loadModule([lamp]);
        const notify = vi.fn();
        cart.subscribeOnCartChanges(notify);

        await cart.getCart();
        await cart.getCartProduct(lamp.productId);

        expect(notify).not.toHaveBeenCalled();
    });
});
