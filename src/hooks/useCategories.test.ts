import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Product } from "../types";

const lamp: Product = {
    id: 1,
    title: "Настольная лампа",
    category: "Дом",
    price: 1590,
    image: "https://example.com/lamp.jpg",
    description: "Лампа с регулировкой яркости",
};
const kettle: Product = { ...lamp, id: 2, title: "Чайник", category: "Кухня" };

const pending = { data: undefined, error: null, isPending: true, isFetching: true };
const loaded = { data: ["Дом"], error: null, isPending: false, isFetching: false };
const refreshing = { ...loaded, isFetching: true };
const updated = { ...loaded, data: ["Дом", "Кухня"] };

const fetchMock = vi.fn<typeof fetch>();
let useCategories: typeof import("./useCategories").useCategories;
let catalogManager: typeof import("../services/catalogManager");

beforeEach(async () => {
    // Каждый тест получает отдельный кеш, а все экземпляры хука внутри теста делят его.
    vi.resetModules();
    catalogManager = await import("../services/catalogManager");
    ({ useCategories } = await import("./useCategories"));

    fetchMock.mockReset().mockRejectedValue(new Error("Незапланированный запрос"));
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

// Позволяет проверить состояние хука до ответа и задать порядок завершения запросов.
function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(res => {
        resolve = res;
    });
    return { promise, resolve };
}

async function renderLoadedCategories() {
    fetchMock.mockResolvedValueOnce(Response.json([lamp]));
    const hook = renderHook(useCategories);
    await waitFor(() => expect(hook.result.current).toMatchObject(loaded));
    return hook;
}

describe("useCategories()", () => {
    describe("Первоначальная загрузка", () => {
        test("при монтировании устанавливает isPending и isFetching в true и сбрасывает оба флага после получения категорий", async () => {
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            const { result } = renderHook(useCategories);
            expect(result.current).toMatchObject(pending);

            await act(async () => request.resolve(Response.json([lamp])));
            expect(result.current).toMatchObject(loaded);
        });

        test("при сбое возвращает ошибку и сбрасывает оба флага загрузки, а data остаётся undefined", async () => {
            const error = new TypeError("Нет соединения");
            fetchMock.mockRejectedValueOnce(error);

            const { result } = renderHook(useCategories);

            await waitFor(() => expect(result.current.error).toBe(error));
            expect(result.current).toMatchObject({
                data: undefined,
                isPending: false,
                isFetching: false,
            });
        });

        test("при получении пустого списка категорий возвращает пустой массив без ошибки", async () => {
            fetchMock.mockResolvedValueOnce(Response.json([]));

            const { result } = renderHook(useCategories);

            await waitFor(() => expect(result.current).toMatchObject({ ...loaded, data: [] }));
        });

        test("преобразует причину отклонения промиса в Error, если она не является экземпляром Error", async () => {
            fetchMock.mockRejectedValueOnce("Нет соединения");

            const { result } = renderHook(useCategories);

            await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
        });
    });

    describe("Обновление данных", () => {
        test("при вызове refresh сохраняет текущие категории до получения новых и устанавливает в true только isFetching", async () => {
            const { result } = await renderLoadedCategories();
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => result.current.refresh());
            expect(result.current).toMatchObject(refreshing);

            await act(async () => request.resolve(Response.json([lamp, kettle])));
            expect(result.current).toMatchObject(updated);
        });

        test("при вызове refresh после ошибки первой загрузки сбрасывает ошибку и повторно загружает категории", async () => {
            const error = new Error("Сервер недоступен");
            const retry = deferred<Response>();
            fetchMock.mockRejectedValueOnce(error).mockReturnValueOnce(retry.promise);
            const { result } = renderHook(useCategories);
            await waitFor(() => expect(result.current.error).toBe(error));

            act(() => result.current.refresh());
            expect(result.current).toMatchObject(pending);

            await act(async () => retry.resolve(Response.json([lamp])));
            expect(result.current).toMatchObject(loaded);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при ошибке обновления сохраняет прежние категории, возвращает ошибку и сбрасывает флаги загрузки", async () => {
            const { result } = await renderLoadedCategories();
            const error = new Error("Не удалось обновить каталог");
            fetchMock.mockRejectedValueOnce(error);

            await act(async () => result.current.refresh());

            expect(result.current.error).toBe(error);
            expect(result.current).toMatchObject({ ...loaded, error });
        });
    });

    describe("Взаимодействие нескольких экземпляров", () => {
        test("после успешной загрузки первым экземпляром второй получает категории из кеша без нового сетевого запроса", async () => {
            await renderLoadedCategories();

            const second = renderHook(useCategories);

            await waitFor(() => expect(second.result.current).toMatchObject(loaded));
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("первый экземпляр восстанавливается после ошибки и получает категории, когда второй успешно загружает их", async () => {
            const error = new Error("Нет соединения");
            fetchMock.mockRejectedValueOnce(error);
            const first = renderHook(useCategories);
            await waitFor(() => expect(first.result.current.error).toBe(error));

            await renderLoadedCategories();

            await waitFor(() => expect(first.result.current).toMatchObject(loaded));
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при обновлении в первом экземпляре второй сохраняет прежнее состояние до уведомления и получает новые категории без дополнительного сетевого запроса", async () => {
            const first = await renderLoadedCategories();
            const second = renderHook(useCategories);
            await waitFor(() => expect(second.result.current).toMatchObject(loaded));
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => first.result.current.refresh());
            expect(first.result.current).toMatchObject(refreshing);
            expect(second.result.current).toMatchObject(loaded);

            await act(async () => request.resolve(Response.json([lamp, kettle])));
            expect(first.result.current).toMatchObject(updated);
            expect(second.result.current).toMatchObject(updated);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("после уведомления сохраняет прежние категории и устанавливает в true только isFetching до завершения чтения из кеша", async () => {
            const { result } = await renderLoadedCategories();
            fetchMock.mockResolvedValueOnce(Response.json([lamp, kettle]));

            // Задерживаем только выдачу данных подписчику. Менеджер сам обновляет кеш и рассылает уведомления.
            const cacheRead = deferred<void>();
            const getCategories = catalogManager.getCategories;
            vi.spyOn(catalogManager, "getCategories").mockImplementation(async refresh => {
                const categories = await getCategories(refresh);
                if (!refresh) {
                    await cacheRead.promise;
                }
                return categories;
            });

            await act(async () => {
                await catalogManager.getCategories(true);
            });
            expect(result.current).toMatchObject(refreshing);

            await act(async () => cacheRead.resolve());
            expect(result.current).toMatchObject(updated);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("при одновременном вызове refresh оба экземпляра получают новые категории за один сетевой запрос", async () => {
            const first = await renderLoadedCategories();
            const second = renderHook(useCategories);
            await waitFor(() => expect(second.result.current).toMatchObject(loaded));
            const request = deferred<Response>();
            fetchMock.mockReturnValueOnce(request.promise);

            act(() => {
                first.result.current.refresh();
                second.result.current.refresh();
            });
            expect(first.result.current).toMatchObject(refreshing);
            expect(second.result.current).toMatchObject(refreshing);

            await act(async () => request.resolve(Response.json([lamp, kettle])));
            expect(first.result.current).toMatchObject(updated);
            expect(second.result.current).toMatchObject(updated);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("Очистка эффектов", () => {
        test("при размонтировании отписывается от изменений каталога", async () => {
            const unsubscribe = vi.fn();
            vi.spyOn(catalogManager, "subscribeOnCatalogChanges").mockReturnValue(unsubscribe);
            const { unmount } = await renderLoadedCategories();
            expect(unsubscribe).not.toHaveBeenCalled();

            unmount();

            expect(unsubscribe).toHaveBeenCalledTimes(1);
        });

        test("после очистки эффекта игнорирует запоздавший результат его запроса и сохраняет актуальные данные", async () => {
            // StrictMode очищает первый эффект и запускает его повторно при монтировании.
            // Разделяем ответы на уровне менеджера, поскольку обычно он объединяет запросы.
            const stale = deferred<string[]>();
            const getCategories = vi.spyOn(catalogManager, "getCategories")
                .mockReturnValueOnce(stale.promise)
                .mockResolvedValueOnce(["Дом", "Кухня"]);

            const { result } = renderHook(useCategories, { reactStrictMode: true });
            await waitFor(() => expect(result.current).toMatchObject(updated));
            expect(getCategories).toHaveBeenCalledTimes(2);

            await act(async () => stale.resolve(["Дом"]));
            expect(result.current).toMatchObject(updated);
        });
    });
});
