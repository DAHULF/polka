import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Catalog, Product } from "../types";

const lamp: Product = {
    id: 1,
    title: "Настольная лампа",
    category: "Дом",
    price: 1590,
    image: "https://example.com/lamp.jpg",
    description: "Лампа с регулировкой яркости",
};
const chair: Product = { ...lamp, id: 2, title: "Стул" };
const kettle: Product = { ...lamp, id: 3, title: "Чайник", category: "Кухня" };
const backpack: Product = { ...lamp, id: 4, title: "Рюкзак", category: "Туризм" };
const mixer: Product = { ...lamp, id: 5, title: "Миксер", category: "Кухня" };

const products = [lamp, chair, kettle, backpack];
const updatedLamp = { ...lamp, price: 990 };
const updatedKettle = { ...kettle, price: 2490 };
const updatedProducts = [updatedLamp, updatedKettle, mixer, backpack];

const homeIds = [lamp.id, chair.id];
const otherIds = [kettle.id, backpack.id];
const pending = { data: undefined, error: null, isPending: true, isFetching: true };

function loaded(data: Catalog) {
    return { data, error: null, isPending: false, isFetching: false };
}

const home = loaded([lamp, chair]);
const updatedHome = loaded([updatedLamp]);
const other = loaded([kettle, backpack]);
const updatedOther = loaded([updatedKettle, backpack]);

const fetchMock = vi.fn<typeof fetch>();
let catalogManager: typeof import("../services/catalogManager");
let productsHook: typeof import("./useProductsByIds");
let useCatalog: typeof import("./useCatalog").useCatalog;
let useCategories: typeof import("./useCategories").useCategories;

beforeEach(async () => {
    // Все хуки в пределах теста работают с одним свежим экземпляром менеджера.
    vi.resetModules();
    catalogManager = await import("../services/catalogManager");
    productsHook = await import("./useProductsByIds");
    ({ useCatalog } = await import("./useCatalog"));
    ({ useCategories } = await import("./useCategories"));

    fetchMock.mockReset().mockRejectedValue(new Error("Незапланированный запрос"));
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(res => { resolve = res; });
    return { promise, resolve };
}

function holdNextRequest() {
    const request = deferred<Response>();
    fetchMock.mockReturnValueOnce(request.promise);
    return (catalog: Catalog) => act(async () => request.resolve(Response.json(catalog)));
}

function renderProducts(initialProps: readonly number[] = homeIds) {
    return renderHook((ids: readonly number[]) => productsHook.useProductsByIds(ids), { initialProps });
}

async function renderLoadedProducts() {
    fetchMock.mockResolvedValueOnce(Response.json(products));
    const hook = renderProducts();
    await waitFor(() => expect(hook.result.current).toMatchObject(home));
    return hook;
}

async function renderFailedProducts() {
    const error = new TypeError("Нет соединения");
    fetchMock.mockRejectedValueOnce(error);
    const hook = renderProducts();
    await waitFor(() => expect(hook.result.current.error).toBe(error));
    return hook;
}

async function renderTwoSelections() {
    const first = await renderLoadedProducts();
    const second = renderProducts(otherIds);
    await waitFor(() => expect(second.result.current).toMatchObject(other));
    return { first, second };
}

describe("useProductsByIds()", () => {
    describe("Первоначальная загрузка", () => {
        test("при запросе товаров устанавливает isPending и isFetching в true и оставляет data равным undefined, а после получения товаров сбрасывает оба флага", async () => {
            const finish = holdNextRequest();

            const { result } = renderProducts();
            expect(result.current).toMatchObject(pending);

            await finish(products);
            expect(result.current).toMatchObject(home);
        });

        test("для пустого списка ID возвращает пустой массив без ошибки и сетевого запроса", async () => {
            const { result } = renderProducts([]);

            await waitFor(() => expect(result.current).toMatchObject(loaded([])));
            expect(fetchMock).not.toHaveBeenCalled();
        });

        test("возвращает только найденные товары в порядке каталога, пропуская повторяющиеся и неизвестные ID", async () => {
            fetchMock.mockResolvedValueOnce(Response.json(products));

            const { result } = renderProducts([backpack.id, 999, lamp.id, backpack.id]);

            await waitFor(() => expect(result.current).toMatchObject(loaded([lamp, backpack])));
        });

        test("если ни один ID не найден, возвращает пустой массив без ошибки", async () => {
            fetchMock.mockResolvedValueOnce(Response.json(products));

            const { result } = renderProducts([998, 999]);

            await waitFor(() => expect(result.current).toMatchObject(loaded([])));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при сбое возвращает ошибку, сбрасывает оба флага загрузки и оставляет data равным undefined", async () => {
            const { result } = await renderFailedProducts();

            expect(result.current).toMatchObject({
                data: undefined,
                isPending: false,
                isFetching: false,
            });
        });

        test("преобразует причину отклонения промиса в Error, если она не является экземпляром Error", async () => {
            fetchMock.mockRejectedValueOnce("Нет соединения");

            const { result } = renderProducts();

            await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
        });
    });

    describe("Изменение списка ID после успешной загрузки", () => {
        test("при переходе от пустого списка ID к непустому загружает запрошенные товары", async () => {
            const { result, rerender } = renderProducts([]);
            await waitFor(() => expect(result.current).toMatchObject(loaded([])));
            fetchMock.mockResolvedValueOnce(Response.json(products));

            rerender(homeIds);

            await waitFor(() => expect(result.current).toMatchObject(home));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при добавлении ID включает новый товар в результат и сохраняет ранее запрошенные товары", async () => {
            const { result, rerender } = await renderLoadedProducts();

            rerender([...homeIds, kettle.id]);

            await waitFor(() => expect(result.current).toMatchObject(loaded([lamp, chair, kettle])));
        });

        test("при удалении ID исключает из результата только соответствующий товар", async () => {
            const { result, rerender } = await renderLoadedProducts();

            rerender([chair.id]);

            await waitFor(() => expect(result.current).toMatchObject(loaded([chair])));
        });

        test("при замене одних ID другими возвращает товары для нового списка из кеша без повторного сетевого запроса", async () => {
            const { result, rerender } = await renderLoadedProducts();

            rerender(otherIds);

            await waitFor(() => expect(result.current).toMatchObject(other));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при очистке списка ID возвращает пустой массив без нового сетевого запроса", async () => {
            const { result, rerender } = await renderLoadedProducts();

            rerender([]);

            await waitFor(() => expect(result.current).toMatchObject(loaded([])));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при передаче нового массива с теми же ID в том же порядке не вызывает getProductsByIds повторно", async () => {
            const read = vi.spyOn(catalogManager, "getProductsByIds");
            const { result, rerender } = await renderLoadedProducts();
            read.mockClear();

            await act(async () => rerender([...homeIds]));

            expect(read).not.toHaveBeenCalled();
            expect(result.current).toMatchObject(home);
        });
    });

    describe("Изменение списка ID во время загрузки или после ошибки", () => {
        test("при смене ID во время первой загрузки возвращает товары для последнего списка ID", async () => {
            const finish = holdNextRequest();
            const { result, rerender } = renderProducts();

            rerender(otherIds);
            expect(result.current).toMatchObject(pending);

            await finish(products);
            expect(result.current).toMatchObject(other);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при смене ID после ошибки первой загрузки повторяет запрос и при успехе возвращает новые товары без ошибки", async () => {
            const { result, rerender } = await renderFailedProducts();
            fetchMock.mockResolvedValueOnce(Response.json(products));

            rerender(otherIds);

            await waitFor(() => expect(result.current).toMatchObject(other));
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при смене ID во время refresh возвращает товары из обновлённого каталога для последнего списка ID", async () => {
            const { result, rerender } = await renderLoadedProducts();
            const finish = holdNextRequest();

            act(() => result.current.refresh());
            rerender(otherIds);

            await finish(updatedProducts);
            expect(result.current).toMatchObject(updatedOther);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("Обновление данных через refresh", () => {
        test("на время обновления сохраняет текущие товары и устанавливает в true только isFetching, а после успеха возвращает обновлённые товары", async () => {
            const { result } = await renderLoadedProducts();
            const finish = holdNextRequest();

            act(() => result.current.refresh());
            expect(result.current).toMatchObject({ ...home, isFetching: true });

            await finish(updatedProducts);
            expect(result.current).toMatchObject(updatedHome);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после ошибки первой загрузки сбрасывает ошибку и повторно загружает запрошенные товары", async () => {
            const { result } = await renderFailedProducts();
            const finish = holdNextRequest();

            act(() => result.current.refresh());
            expect(result.current).toMatchObject(pending);

            await finish(products);
            expect(result.current).toMatchObject(home);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при сбое обновления сохраняет прежние товары, возвращает ошибку и сбрасывает оба флага загрузки", async () => {
            const { result } = await renderLoadedProducts();
            const error = new TypeError("Нет соединения");
            fetchMock.mockRejectedValueOnce(error);

            await act(async () => result.current.refresh());

            expect(result.current).toMatchObject({ ...home, error });
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после изменения списка ID запрашивает обновлённые данные для ID из последнего рендера", async () => {
            const read = vi.spyOn(catalogManager, "getProductsByIds");
            const { result, rerender } = await renderLoadedProducts();
            rerender(otherIds);
            await waitFor(() => expect(result.current).toMatchObject(other));
            read.mockClear();
            fetchMock.mockResolvedValueOnce(Response.json(updatedProducts));

            await act(async () => result.current.refresh());

            expect(read).toHaveBeenCalledWith(otherIds, true);
            expect(result.current).toMatchObject(updatedOther);
        });

        test("при пустом списке ID сохраняет пустой результат и не запускает сетевой запрос", async () => {
            const { result } = renderProducts([]);
            await waitFor(() => expect(result.current).toMatchObject(loaded([])));

            await act(async () => result.current.refresh());

            expect(result.current).toMatchObject(loaded([]));
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    describe("Взаимодействие хуков через общий кеш", () => {
        test("после успешной загрузки первым экземпляром второй получает товары из кеша без нового сетевого запроса", async () => {
            await renderLoadedProducts();

            const second = renderProducts(otherIds);

            await waitFor(() => expect(second.result.current).toMatchObject(other));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при одновременной загрузке двух разных списков ID выполняет один сетевой запрос и возвращает каждому экземпляру его товары", async () => {
            const finish = holdNextRequest();

            const first = renderProducts(homeIds);
            const second = renderProducts(otherIds);

            await finish(products);
            expect(first.result.current).toMatchObject(home);
            expect(second.result.current).toMatchObject(other);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("после успешной загрузки каталога вторым экземпляром первый сбрасывает ошибку и получает товары по своим ID", async () => {
            const first = await renderFailedProducts();
            fetchMock.mockResolvedValueOnce(Response.json(products));

            const second = renderProducts(otherIds);

            await waitFor(() => expect(second.result.current).toMatchObject(other));
            await waitFor(() => expect(first.result.current).toMatchObject(home));
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при обновлении в первом экземпляре второй сохраняет прежнее состояние до уведомления и получает актуальные товары без дополнительного сетевого запроса", async () => {
            const { first, second } = await renderTwoSelections();
            const finish = holdNextRequest();

            act(() => first.result.current.refresh());
            expect(first.result.current).toMatchObject({ ...home, isFetching: true });
            expect(second.result.current).toMatchObject(other);

            await finish(updatedProducts);
            expect(first.result.current).toMatchObject(updatedHome);
            expect(second.result.current).toMatchObject(updatedOther);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после уведомления сохраняет прежние товары и устанавливает в true только isFetching до завершения чтения из кеша", async () => {
            const { result } = await renderLoadedProducts();
            fetchMock.mockResolvedValueOnce(Response.json(updatedProducts));

            // Кеш уже обновлён, но подписчик ещё не получил свою выборку.
            const cacheRead = deferred<void>();
            const read = catalogManager.getProductsByIds;
            vi.spyOn(catalogManager, "getProductsByIds").mockImplementation(async (ids, refresh) => {
                const selection = await read(ids, refresh);
                await cacheRead.promise;
                return selection;
            });

            await act(async () => {
                await catalogManager.getCategories(true);
            });
            expect(result.current).toMatchObject({ ...home, isFetching: true });

            await act(async () => cacheRead.resolve());
            expect(result.current).toMatchObject(updatedHome);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при одновременном вызове refresh оба экземпляра получают обновлённые данные по своим ID за один сетевой запрос", async () => {
            const { first, second } = await renderTwoSelections();
            const finish = holdNextRequest();

            act(() => {
                first.result.current.refresh();
                second.result.current.refresh();
            });
            expect(first.result.current).toMatchObject({ ...home, isFetching: true });
            expect(second.result.current).toMatchObject({ ...other, isFetching: true });

            await finish(updatedProducts);
            expect(first.result.current).toMatchObject(updatedHome);
            expect(second.result.current).toMatchObject(updatedOther);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при одновременной загрузке с useCatalog выполняет один сетевой запрос и находит товары вне текущей страницы и категории", async () => {
            const finish = holdNextRequest();
            const page = renderHook(() => useCatalog({
                search: null, category: "Дом", currentPage: 1, pageSize: 1,
            }));
            // Стул находится на второй странице, а чайник относится к другой категории.
            const selection = renderProducts([chair.id, kettle.id]);

            await finish(products);

            expect(page.result.current.data).toEqual({ catalog: [lamp], totalProducts: 2 });
            expect(selection.result.current).toMatchObject(loaded([chair, kettle]));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("после обновления каталога через useCategories исключает исчезнувшие товары и добавляет вновь доступные по запрошенным ID без дополнительного сетевого запроса", async () => {
            fetchMock.mockResolvedValueOnce(Response.json(products));
            const { result } = renderProducts([lamp.id, chair.id, mixer.id]);
            await waitFor(() => expect(result.current).toMatchObject(home));
            const categories = renderHook(useCategories);
            await waitFor(() => expect(categories.result.current.isFetching).toBe(false));
            fetchMock.mockResolvedValueOnce(Response.json(updatedProducts));

            await act(async () => categories.result.current.refresh());

            expect(result.current).toMatchObject(loaded([updatedLamp, mixer]));
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("Очистка эффектов", () => {
        test("при размонтировании отписывается от изменений каталога", async () => {
            const unsubscribe = vi.fn();
            vi.spyOn(catalogManager, "subscribeOnCatalogChanges").mockReturnValue(unsubscribe);
            const { unmount } = await renderLoadedProducts();
            expect(unsubscribe).not.toHaveBeenCalled();

            unmount();

            expect(unsubscribe).toHaveBeenCalledTimes(1);
        });

        test("после смены списка ID игнорирует запоздавший ответ для прежних ID и сохраняет актуальные товары", async () => {
            // На уровне fetch оба запроса делят один промис. Задерживаем только первую выборку.
            const stale = deferred<Catalog>();
            vi.spyOn(catalogManager, "getProductsByIds").mockReturnValueOnce(stale.promise);
            fetchMock.mockResolvedValueOnce(Response.json(products));
            const { result, rerender } = renderProducts();

            rerender(otherIds);
            await waitFor(() => expect(result.current).toMatchObject(other));

            await act(async () => stale.resolve(home.data));
            expect(result.current).toMatchObject(other);
        });

        test("после очистки списка ID игнорирует запоздавший ответ и сохраняет пустой результат", async () => {
            const finish = holdNextRequest();
            const { result, rerender } = renderProducts();
            expect(result.current).toMatchObject(pending);

            rerender([]);
            await waitFor(() => expect(result.current).toMatchObject(loaded([])));

            await finish(products);
            expect(result.current).toMatchObject(loaded([]));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });
    });
});
