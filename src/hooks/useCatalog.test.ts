import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CatalogPage, FilterParams, Product } from "../types";

const lamp: Product = {
    id: 1,
    title: "Настольная лампа",
    category: "Дом",
    price: 1590,
    image: "https://example.com/lamp.jpg",
    description: "Лампа с регулировкой яркости",
};
const kettle: Product = { ...lamp, id: 2, title: "Чайник", category: "Кухня" };
const floorLamp: Product = { ...lamp, id: 3, title: "Напольная лампа" };
const toaster: Product = { ...kettle, id: 4, title: "Тостер" };
const campingLamp: Product = { ...lamp, id: 5, title: "Походная лампа", category: "Туризм" };
const chair: Product = { ...lamp, id: 6, title: "Стул" };
const mixer: Product = { ...kettle, id: 7, title: "Миксер" };

const products = [lamp, kettle, floorLamp, toaster, campingLamp, chair];
const updatedProducts = [mixer, chair, kettle, lamp];

const params: FilterParams = { search: null, category: null, currentPage: 1, pageSize: 2 };
const kitchenParams = { ...params, category: "Кухня" };

const pending = { data: undefined, error: null, isPending: true, isFetching: true };

function loaded(catalog: Product[], totalProducts = catalog.length) {
    return {
        data: { catalog, totalProducts },
        error: null,
        isPending: false,
        isFetching: false,
    };
}

const firstPage = loaded([lamp, kettle], products.length);
const updatedPage = loaded([mixer, chair], updatedProducts.length);
const kitchenPage = loaded([kettle, toaster]);
const updatedKitchenPage = loaded([mixer, kettle]);

const fetchMock = vi.fn<typeof fetch>();
let catalogManager: typeof import("../services/catalogManager");
let useCategories: typeof import("./useCategories").useCategories;
let useCatalog: (params: FilterParams) => {
    data: CatalogPage | undefined;
    error: Error | null;
    isPending: boolean;
    isFetching: boolean;
    refresh: () => void;
};

beforeEach(async () => {
    // Кеш общий для обоих хуков, но только в пределах одного теста.
    vi.resetModules();
    catalogManager = await import("../services/catalogManager");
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
    const promise = new Promise<T>(res => {
        resolve = res;
    });
    return { promise, resolve };
}

function renderCatalog(initialProps: FilterParams = params) {
    return renderHook(useCatalog, { initialProps });
}

async function renderLoadedCatalog() {
    fetchMock.mockResolvedValueOnce(Response.json(products));
    const hook = renderCatalog();
    await waitFor(() => expect(hook.result.current).toMatchObject(firstPage));
    return hook;
}

async function renderFailedCatalog(initialProps: FilterParams = params) {
    const error = new TypeError("Нет соединения");
    fetchMock.mockRejectedValueOnce(error);
    const hook = renderCatalog(initialProps);
    await waitFor(() => expect(hook.result.current.error).toBe(error));
    return hook;
}

async function renderTwoCatalogs() {
    const first = await renderLoadedCatalog();
    const second = renderCatalog(kitchenParams);
    await waitFor(() => expect(second.result.current).toMatchObject(kitchenPage));
    return { first, second };
}

async function checkParamsChange(changes: Partial<FilterParams>, catalog: Product[], totalProducts = catalog.length) {
    const { result, rerender } = await renderLoadedCatalog();

    rerender({ ...params, ...changes });

    await waitFor(() => expect(result.current).toMatchObject(loaded(catalog, totalProducts)));
}

describe("useCatalog()", () => {
    describe("Первоначальная загрузка", () => {
        test("при монтировании устанавливает isPending и isFetching в true и сбрасывает оба флага после получения страницы каталога", async () => {
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            const { result } = renderCatalog();
            expect(result.current).toMatchObject(pending);

            await act(async () => request.resolve(Response.json(products)));
            expect(result.current).toMatchObject(firstPage);
        });

        test("при загрузке пустого каталога возвращает пустую страницу с totalProducts, равным нулю, без ошибки", async () => {
            fetchMock.mockResolvedValueOnce(Response.json([]));

            const { result } = renderCatalog();

            await waitFor(() => expect(result.current).toMatchObject(loaded([])));
        });

        test("при сбое возвращает ошибку, сбрасывает оба флага загрузки и оставляет data равным undefined", async () => {
            const { result } = await renderFailedCatalog();

            expect(result.current).toMatchObject({
                data: undefined,
                isPending: false,
                isFetching: false,
            });
        });

        test("преобразует причину отклонения промиса в Error, если она не является экземпляром Error", async () => {
            fetchMock.mockRejectedValueOnce("Нет соединения");

            const { result } = renderCatalog();

            await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
        });
    });

    describe("Изменение параметров после успешной загрузки", () => {
        test("при изменении строки поиска возвращает товары, соответствующие новому запросу", async () => {
            await checkParamsChange({ search: "лампа" }, [lamp, floorLamp], 3);
        });

        test("при смене категории возвращает товары из выбранной категории", async () => {
            await checkParamsChange({ category: "Кухня" }, [kettle, toaster]);
        });

        test("при изменении номера страницы возвращает товары с указанной страницы", async () => {
            await checkParamsChange({ currentPage: 2 }, [floorLamp, toaster], products.length);
        });

        test("при изменении размера страницы возвращает товары с учётом нового размера", async () => {
            await checkParamsChange({ pageSize: 3 }, [lamp, kettle, floorLamp], products.length);
        });

        test("при одновременном изменении нескольких параметров учитывает все новые значения", async () => {
            await checkParamsChange(
                { search: "лампа", category: "Дом", currentPage: 2, pageSize: 1 },
                [floorLamp],
                2,
            );
        });

        test("если после изменения фильтров совпадений нет, возвращает пустую страницу без ошибки", async () => {
            await checkParamsChange({ search: "холодильник" }, []);
        });

        test("при изменении параметров получает новую страницу из кеша без повторного сетевого запроса", async () => {
            await checkParamsChange({ category: "Туризм" }, [campingLamp]);

            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при передаче нового объекта с прежними значениями параметров повторно не вызывает getCatalog", async () => {
            const getCatalog = vi.spyOn(catalogManager, "getCatalog");
            const { result, rerender } = await renderLoadedCatalog();
            getCatalog.mockClear();

            await act(async () => rerender({ ...params }));

            expect(getCatalog).not.toHaveBeenCalled();
            expect(result.current).toMatchObject(firstPage);
        });
    });

    describe("Изменение параметров во время загрузки или после ошибки", () => {
        test("при смене параметров во время первой загрузки возвращает страницу по последним параметрам", async () => {
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);
            const { result, rerender } = renderCatalog();

            rerender(kitchenParams);
            expect(result.current).toMatchObject(pending);

            await act(async () => request.resolve(Response.json(products)));
            expect(result.current).toMatchObject(kitchenPage);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при смене параметров после ошибки первой загрузки повторяет запрос и при успехе возвращает страницу по новым параметрам", async () => {
            const { result, rerender } = await renderFailedCatalog();
            fetchMock.mockResolvedValueOnce(Response.json(products));

            rerender(kitchenParams);

            await waitFor(() => expect(result.current).toMatchObject(kitchenPage));
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при смене параметров во время refresh возвращает страницу из обновлённого каталога по последним параметрам", async () => {
            const { result, rerender } = await renderLoadedCatalog();
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => result.current.refresh());
            rerender(kitchenParams);

            await act(async () => request.resolve(Response.json(updatedProducts)));
            expect(result.current).toMatchObject(updatedKitchenPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("Обновление данных через refresh", () => {
        test("на время обновления сохраняет текущую страницу и устанавливает в true только isFetching, а после успеха возвращает обновлённую страницу", async () => {
            const { result } = await renderLoadedCatalog();
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => result.current.refresh());
            expect(result.current).toMatchObject({ ...firstPage, isFetching: true });

            await act(async () => request.resolve(Response.json(updatedProducts)));
            expect(result.current).toMatchObject(updatedPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после ошибки первой загрузки сбрасывает ошибку и повторно загружает страницу каталога", async () => {
            const { result } = await renderFailedCatalog();
            const retry = deferred<Response>();
            fetchMock.mockReturnValueOnce(retry.promise);

            act(() => result.current.refresh());
            expect(result.current).toMatchObject(pending);

            await act(async () => retry.resolve(Response.json(products)));
            expect(result.current).toMatchObject(firstPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при сбое обновления сохраняет прежнюю страницу, возвращает ошибку и сбрасывает оба флага загрузки", async () => {
            const { result } = await renderLoadedCatalog();
            const error = new Error("Не удалось обновить каталог");
            fetchMock.mockRejectedValueOnce(error);

            await act(async () => result.current.refresh());

            expect(result.current.error).toBe(error);
            expect(result.current).toMatchObject({ ...firstPage, error });
        });

        test("после изменения параметров запрашивает обновлённый каталог с параметрами последнего рендера", async () => {
            const getCatalog = vi.spyOn(catalogManager, "getCatalog");
            const { result, rerender } = await renderLoadedCatalog();
            rerender(kitchenParams);
            await waitFor(() => expect(result.current).toMatchObject(kitchenPage));
            getCatalog.mockClear();
            fetchMock.mockResolvedValueOnce(Response.json(updatedProducts));

            await act(async () => result.current.refresh());

            expect(getCatalog).toHaveBeenCalledWith(kitchenParams, true);
            expect(result.current).toMatchObject(updatedKitchenPage);
        });
    });

    describe("Взаимодействие хуков через общий кеш", () => {
        test("после успешной загрузки первым экземпляром второй получает страницу из кеша без нового сетевого запроса", async () => {
            await renderLoadedCatalog();

            const second = renderCatalog();

            await waitFor(() => expect(second.result.current).toMatchObject(firstPage));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при разных параметрах каждый экземпляр получает страницу по своим параметрам", async () => {
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            const first = renderCatalog({ ...params, currentPage: 2 });
            const second = renderCatalog(kitchenParams);

            await act(async () => request.resolve(Response.json(products)));
            expect(first.result.current).toMatchObject(loaded([floorLamp, toaster], products.length));
            expect(second.result.current).toMatchObject(kitchenPage);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("после успешной загрузки каталога вторым экземпляром первый сбрасывает ошибку и получает свою страницу", async () => {
            const first = await renderFailedCatalog(kitchenParams);

            await renderLoadedCatalog();

            await waitFor(() => expect(first.result.current).toMatchObject(kitchenPage));
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при обновлении в первом экземпляре второй сохраняет прежнее состояние до уведомления и получает актуальную страницу без дополнительного сетевого запроса", async () => {
            const { first, second } = await renderTwoCatalogs();
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => first.result.current.refresh());
            expect(first.result.current).toMatchObject({ ...firstPage, isFetching: true });
            expect(second.result.current).toMatchObject(kitchenPage);

            await act(async () => request.resolve(Response.json(updatedProducts)));
            expect(first.result.current).toMatchObject(updatedPage);
            expect(second.result.current).toMatchObject(updatedKitchenPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после уведомления сохраняет прежнюю страницу и устанавливает в true только isFetching до завершения чтения из кеша", async () => {
            const { result } = await renderLoadedCatalog();
            fetchMock.mockResolvedValueOnce(Response.json(updatedProducts));

            // Менеджер уже обновил кеш, но подписчик ещё ждёт свою страницу.
            const cacheRead = deferred<void>();
            const getCatalog = catalogManager.getCatalog;
            vi.spyOn(catalogManager, "getCatalog").mockImplementation(async (filters, refresh) => {
                const page = await getCatalog(filters, refresh);
                if (!refresh) {
                    await cacheRead.promise;
                }
                return page;
            });

            await act(async () => {
                await catalogManager.getCategories(true);
            });
            expect(result.current).toMatchObject({ ...firstPage, isFetching: true });

            await act(async () => cacheRead.resolve());
            expect(result.current).toMatchObject(updatedPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при одновременном вызове refresh оба экземпляра получают обновлённые страницы за один сетевой запрос", async () => {
            const { first, second } = await renderTwoCatalogs();
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => {
                first.result.current.refresh();
                second.result.current.refresh();
            });
            expect(first.result.current).toMatchObject({ ...firstPage, isFetching: true });
            expect(second.result.current).toMatchObject({ ...kitchenPage, isFetching: true });

            await act(async () => request.resolve(Response.json(updatedProducts)));
            expect(first.result.current).toMatchObject(updatedPage);
            expect(second.result.current).toMatchObject(updatedKitchenPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после обновления каталога через useCategories возвращает актуальную страницу с учётом своих параметров", async () => {
            fetchMock.mockResolvedValueOnce(Response.json(products));
            const catalog = renderCatalog(kitchenParams);
            await waitFor(() => expect(catalog.result.current).toMatchObject(kitchenPage));
            const categories = renderHook(useCategories);
            await waitFor(() => expect(categories.result.current.data).toEqual(["Дом", "Кухня", "Туризм"]));
            fetchMock.mockResolvedValueOnce(Response.json(updatedProducts));

            await act(async () => categories.result.current.refresh());

            expect(categories.result.current.data).toEqual(["Кухня", "Дом"]);
            expect(catalog.result.current).toMatchObject(updatedKitchenPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("Очистка эффектов", () => {
        test("при размонтировании отписывается от изменений каталога", async () => {
            const unsubscribe = vi.fn();
            vi.spyOn(catalogManager, "subscribeOnCatalogChanges").mockReturnValue(unsubscribe);
            const { unmount } = await renderLoadedCatalog();
            expect(unsubscribe).not.toHaveBeenCalled();

            unmount();

            expect(unsubscribe).toHaveBeenCalledTimes(1);
        });

        test("после очистки эффекта игнорирует запоздавший ответ и сохраняет актуальную страницу каталога", async () => {
            // Смена параметров очищает первый эффект. Разделяем ответы на уровне менеджера,
            // так как при обычной загрузке оба вызова ждут один и тот же fetch.
            const stale = deferred<CatalogPage>();
            vi.spyOn(catalogManager, "getCatalog").mockImplementation(filters =>
                filters.category === null ? stale.promise : Promise.resolve(kitchenPage.data)
            );
            const { result, rerender } = renderCatalog();

            rerender(kitchenParams);
            await waitFor(() => expect(result.current).toMatchObject(kitchenPage));

            await act(async () => stale.resolve(firstPage.data));
            expect(result.current).toMatchObject(kitchenPage);
        });
    });
});
