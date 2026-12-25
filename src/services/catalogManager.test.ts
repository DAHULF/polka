import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CatalogPage, FilterParams, Product } from "../types";

const defaultProductData: Omit<Product, "id" | "title"> = {
    category: "Дом",
    price: 1590,
    image: "https://example.com/lamp.jpg",
    description: "Управление с телефона",
};

const lamp: Product = { ...defaultProductData, id: 1, title: "Умная лампа GlowColor" };
const chair: Product = { ...defaultProductData, id: 2, title: "Кресло ErgoSoft" };
const travelLamp: Product = { ...defaultProductData, id: 3, title: "Походная лампа", category: "Гаджеты" };
const deskLamp: Product = { ...defaultProductData, id: 4, title: "Настольная лампа DeskLight" };

const catalog = [lamp, chair, travelLamp, deskLamp];
const homePage: CatalogPage = { catalog: [lamp, chair, deskLamp], totalProducts: 3 };
const gadgetsPage: CatalogPage = { catalog: [travelLamp], totalProducts: 1 };
const emptyPage: CatalogPage = { catalog: [], totalProducts: 0 };

const params: FilterParams = {
    search: null,
    category: "Дом",
    currentPage: 1,
    pageSize: 12,
};

const fetchMock = vi.fn<typeof fetch>();
let getCatalog: typeof import("./catalogManager").getCatalog;
let getCategories: typeof import("./catalogManager").getCategories;
let getProductsByIds: typeof import("./catalogManager").getProductsByIds;
let subscribeOnCatalogChanges: typeof import("./catalogManager").subscribeOnCatalogChanges;

beforeEach(async () => {
    // Повторный импорт после сброса создаёт менеджер с пустым кешем.
    vi.resetModules();
    vi.resetAllMocks();

    // Каждый запрос получает новый Response, поскольку тело можно прочитать только один раз.
    fetchMock.mockImplementation(async () => Response.json(catalog));
    vi.stubGlobal("fetch", fetchMock);
    ({ getCatalog, getCategories, getProductsByIds, subscribeOnCatalogChanges } = await import("./catalogManager"));
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("Таймаут загрузки каталога", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    test.each([
        { name: "getCatalog", request: () => getCatalog(params) },
        { name: "getCategories", request: () => getCategories() },
        { name: "getProductsByIds", request: () => getProductsByIds([lamp.id]) },
    ])("$name() прерывает запрос через 10 секунд и отклоняет промис с ошибкой TimeoutError", async ({ request }) => {
        vi.useFakeTimers();
        // Нативный AbortSignal.timeout не использует виртуальные таймеры Vitest.
        vi.spyOn(AbortSignal, "timeout").mockImplementation(delay => {
            const controller = new AbortController();
            setTimeout(() => controller.abort(new DOMException("Время ожидания истекло", "TimeoutError")), delay);
            return controller.signal;
        });

        // Сервер не отвечает. Как и настоящий fetch, мок отклоняет промис при отмене запроса.
        fetchMock.mockImplementationOnce((_url, options) => new Promise<Response>((_, reject) => {
            const signal = options?.signal;
            signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
        }));

        const result = request();
        const signal = fetchMock.mock.calls[0]?.[1]?.signal;
        vi.advanceTimersByTime(9_999);
        expect(signal?.aborted).toBe(false);

        vi.advanceTimersByTime(1);
        expect(signal?.aborted).toBe(true);
        await expect(result).rejects.toMatchObject({ name: "TimeoutError" });
    });
});

describe("getCatalog()", () => {
    test("загружает products.json только при первом обращении", async () => {
        expect(fetchMock).not.toHaveBeenCalled();
        await getCatalog(params);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith(
            `${import.meta.env.BASE_URL}products.json`,
            expect.objectContaining({
                signal: expect.any(AbortSignal),
            }),
        );
    });

    describe("поиск и категории", () => {
        test.each([null, ""])("при search = %j и без категории возвращает весь каталог по порядку", async search => {
            const page = await getCatalog({ ...params, search, category: null });
            expect(page).toEqual({ catalog, totalProducts: 4 });
        });

        test("ищет часть слова в названиях по всем категориям", async () => {
            const page = await getCatalog({ ...params, search: "амп", category: null });
            expect(page).toEqual({ catalog: [lamp, travelLamp, deskLamp], totalProducts: 3 });
        });

        test("ищет подстроку в названии только внутри выбранной категории", async () => {
            const page = await getCatalog({ ...params, search: "лампа" });
            expect(page).toEqual({ catalog: [lamp, deskLamp], totalProducts: 2 });
        });

        test.each(["лампа", "ЛАМПА", "ЛаМпА"])("запрос «%s» находит названия в любом регистре", async search => {
            const upper = { ...deskLamp, title: "Настольная ЛАМПА" };
            const mixed = { ...chair, title: "Лампа с прищепкой" };
            fetchMock.mockResolvedValueOnce(Response.json([lamp, upper, mixed, travelLamp]));

            const page = await getCatalog({ ...params, search });
            expect(page).toEqual({ catalog: [lamp, upper, mixed], totalProducts: 3 });
        });

        test.each(["чайник", "Дом", "Управление с телефона"])(
            "возвращает ноль результатов, если «%s» не встречается в названиях",
            async search => {
                expect(await getCatalog({ ...params, search, category: null })).toEqual(emptyPage);
            },
        );

        test("возвращает ноль результатов для неизвестной категории", async () => {
            expect(await getCatalog({ ...params, category: "Спорт" })).toEqual(emptyPage);
        });
    });

    describe("пагинация", () => {
        test("считает все совпадения после фильтрации и до выбора страницы", async () => {
            const query = { ...params, search: "лампа", pageSize: 1 };
            expect(await getCatalog(query)).toEqual({ catalog: [lamp], totalProducts: 2 });
            expect(await getCatalog({ ...query, currentPage: 2 })).toEqual({
                catalog: [deskLamp],
                totalProducts: 2,
            });
        });

        test.each([
            { currentPage: 1, expected: [lamp, chair] },
            { currentPage: 2, expected: [deskLamp] },
            { currentPage: 3, expected: [] },
            { currentPage: 100, expected: [] },
        ])("сохраняет totalProducts даже за пределами выдачи (страница $currentPage)", async ({ currentPage, expected }) => {
            const page = await getCatalog({ ...params, currentPage, pageSize: 2 });
            expect(page).toEqual({ catalog: expected, totalProducts: 3 });
        });

        test("при смене размера страницы меняет границы выборки без повторной загрузки", async () => {
            const query = { ...params, category: null, currentPage: 2 };
            const small = await getCatalog({ ...query, pageSize: 1 });
            const large = await getCatalog({ ...query, pageSize: 2 });

            expect(small).toEqual({ catalog: [chair], totalProducts: 4 });
            expect(large).toEqual({ catalog: [travelLamp, deskLamp], totalProducts: 4 });
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("кеш и обновление", () => {
        test("при смене категории повторно использует полный каталог", async () => {
            expect(await getCatalog(params)).toEqual(homePage);
            expect(await getCatalog({ ...params, category: "Гаджеты" })).toEqual(gadgetsPage);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("параллельные запросы делят одну загрузку, но применяют свои фильтры", async () => {
            const [home, gadgets] = await Promise.all([
                getCatalog(params),
                getCatalog({ ...params, category: "Гаджеты" }),
            ]);

            expect(home).toEqual(homePage);
            expect(gadgets).toEqual(gadgetsPage);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("во время обновления отдаёт старый кеш, после завершения — новый", async () => {
            await getCatalog(params);
            fetchMock.mockResolvedValueOnce(Response.json([chair]));

            const refresh = getCatalog(params, true);
            const readDuringRefresh = getCatalog(params);

            const updated = { catalog: [chair], totalProducts: 1 };
            expect(await readDuringRefresh).toEqual(homePage);
            expect(await refresh).toEqual(updated);
            expect(await getCatalog(params)).toEqual(updated);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("объединяет два одновременных обновления в один сетевой запрос", async () => {
            await getCatalog(params);
            fetchMock.mockResolvedValueOnce(Response.json([deskLamp, travelLamp]));

            const [home, gadgets] = await Promise.all([
                getCatalog(params, true),
                getCatalog({ ...params, category: "Гаджеты" }, true),
            ]);

            expect(home).toEqual({ catalog: [deskLamp], totalProducts: 1 });
            expect(gadgets).toEqual(gadgetsPage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("ошибки запроса, HTTP и разбора JSON", () => {
        test("передаёт сетевую ошибку fetch и разрешает повторную попытку", async () => {
            const error = new TypeError("Нет соединения");
            fetchMock.mockRejectedValueOnce(error);

            await expect(getCatalog(params)).rejects.toBe(error);
            expect(await getCatalog(params)).toEqual(homePage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test.each([404, 500])("отклоняет HTTP %i даже с корректным каталогом", async status => {
            fetchMock.mockResolvedValueOnce(Response.json(catalog, { status }));

            await expect(getCatalog(params)).rejects.toThrow();
            expect(await getCatalog(params)).toEqual(homePage);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        test("передаёт ошибку парсинга повреждённого JSON при HTTP 200", async () => {
            fetchMock.mockResolvedValueOnce(new Response("[{"));

            await expect(getCatalog(params)).rejects.toMatchObject({ name: "SyntaxError" });
            expect(await getCatalog(params)).toEqual(homePage);
        });

        test("после неудачного обновления сохраняет кеш и позволяет обновить его снова", async () => {
            await getCatalog(params);
            fetchMock.mockRejectedValueOnce(new TypeError("Нет соединения"));
            fetchMock.mockResolvedValueOnce(Response.json([chair]));

            await expect(getCatalog(params, true)).rejects.toThrow();
            expect(await getCatalog(params)).toEqual(homePage);
            expect(await getCatalog(params, true)).toEqual({ catalog: [chair], totalProducts: 1 });
            expect(fetchMock).toHaveBeenCalledTimes(3);
        });
    });

    describe("проверка данных каталога", () => {
        test.each([
            { reason: "вместо массива пришёл объект", data: lamp },
            { reason: "у товара неверный тип цены", data: [lamp, { ...chair, price: "100" }] },
            { reason: "цена отрицательная", data: [{ ...lamp, price: -1 }] },
            { reason: "название состоит из пробелов", data: [{ ...lamp, title: "  " }] },
            { reason: "адрес изображения некорректен", data: [{ ...lamp, image: "не URL" }] },
        ])("отклоняет каталог, если $reason", async ({ data }) => {
            fetchMock.mockResolvedValueOnce(Response.json(data));
            await expect(getCatalog(params)).rejects.toThrow();
        });

        test("принимает и кеширует пустой каталог", async () => {
            fetchMock.mockResolvedValueOnce(Response.json([]));
            expect(await getCatalog(params)).toEqual(emptyPage);
            expect(await getCatalog(params)).toEqual(emptyPage);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        test("при повторном id оставляет последнюю версию товара", async () => {
            const updatedLamp = { ...lamp, price: 990 };
            fetchMock.mockResolvedValueOnce(Response.json([lamp, updatedLamp]));
            expect(await getCatalog(params)).toEqual({ catalog: [updatedLamp], totalProducts: 1 });
        });
    });
});

describe("getCategories()", () => {
    test("возвращает каждую категорию один раз в порядке первого появления", async () => {
        expect(await getCategories()).toEqual(["Дом", "Гаджеты"]);
    });

    test("возвращает пустой список для пустого каталога", async () => {
        fetchMock.mockResolvedValueOnce(Response.json([]));
        expect(await getCategories()).toEqual([]);
    });

    test("после поиска и пагинации берёт категории из полного каталога", async () => {
        await getCatalog({ ...params, search: "лампа", pageSize: 1 });

        expect(await getCategories()).toEqual(["Дом", "Гаджеты"]);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    test("при одновременном запросе категорий и товаров загружает JSON один раз", async () => {
        const [categories, page] = await Promise.all([getCategories(), getCatalog(params)]);

        expect(categories).toEqual(["Дом", "Гаджеты"]);
        expect(page).toEqual(homePage);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    test("после обновления каталога видит новые категории и убирает исчезнувшие", async () => {
        await getCategories();
        const kettle: Product = { ...defaultProductData, id: 5, title: "Чайник", category: "Кухня" };
        fetchMock.mockResolvedValueOnce(Response.json([lamp, kettle]));

        await getCatalog(params, true);

        expect(await getCategories()).toEqual(["Дом", "Кухня"]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test("передаёт ошибку первой загрузки и допускает повторную попытку", async () => {
        const error = new TypeError("Нет соединения");
        fetchMock.mockRejectedValueOnce(error);

        await expect(getCategories()).rejects.toBe(error);
        expect(await getCategories()).toEqual(["Дом", "Гаджеты"]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test("при сбое обновления категории остаются доступны из прежнего кеша", async () => {
        await getCategories();
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

        await expect(getCatalog(params, true)).rejects.toThrow();
        expect(await getCategories()).toEqual(["Дом", "Гаджеты"]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test("отклоняет каталог с некорректной категорией вместо возврата частичного списка", async () => {
        fetchMock.mockResolvedValueOnce(Response.json([lamp, { ...chair, category: "   " }]));
        await expect(getCategories()).rejects.toThrow();
    });
});

describe("getProductsByIds()", () => {
    test("возвращает найденные товары в порядке каталога, пропуская повторы и неизвестные ID", async () => {
        const products = await getProductsByIds([deskLamp.id, 999, lamp.id, deskLamp.id]);

        expect(products).toEqual([lamp, deskLamp]);
    });

    test("возвращает пустой массив, если ни один ID не найден", async () => {
        expect(await getProductsByIds([998, 999])).toEqual([]);
    });

    test("при пустом списке ID возвращает пустой массив без загрузки каталога", async () => {
        expect(await getProductsByIds([])).toEqual([]);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    test("после поиска и пагинации находит товары во всём каталоге без повторной загрузки", async () => {
        await getCatalog({ ...params, search: "лампа", pageSize: 1 });

        const products = await getProductsByIds([chair.id, travelLamp.id, deskLamp.id]);

        expect(products).toEqual([chair, travelLamp, deskLamp]);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    test("при изменении возвращённого товара сохраняет данные в общем кеше неизменными", async () => {
        const [product] = await getProductsByIds([lamp.id]);
        Object.assign(product!, { price: 1 });

        expect(await getCatalog(params)).toEqual(homePage);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    test("при обновлении возвращает актуальные товары и обновляет общий кеш каталога", async () => {
        await getCatalog(params);
        const updatedLamp = { ...lamp, price: 990 };
        fetchMock.mockResolvedValueOnce(Response.json([updatedLamp, deskLamp]));

        const products = await getProductsByIds([lamp.id, chair.id], true);

        expect(products).toEqual([updatedLamp]);
        expect(await getCatalog(params)).toEqual({ catalog: [updatedLamp, deskLamp], totalProducts: 2 });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test("передаёт ошибку загрузки и позволяет повторить запрос", async () => {
        const error = new TypeError("Нет соединения");
        fetchMock.mockRejectedValueOnce(error);

        await expect(getProductsByIds([lamp.id])).rejects.toBe(error);
        expect(await getProductsByIds([lamp.id])).toEqual([lamp]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});

describe("subscribeOnCatalogChanges()", () => {
    test("после первой успешной загрузки уведомляет всех подписчиков", async () => {
        const first = vi.fn();
        const second = vi.fn();
        subscribeOnCatalogChanges(first);
        subscribeOnCatalogChanges(second);

        const request = getCatalog(params);
        expect(first).not.toHaveBeenCalled();
        expect(second).not.toHaveBeenCalled();

        await request;
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
    });

    test("при чтении каталога или категорий из кеша не уведомляет подписчиков", async () => {
        await getCatalog(params);
        const subscriber = vi.fn();
        subscribeOnCatalogChanges(subscriber);

        await getCatalog(params);
        await getCategories();

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(subscriber).not.toHaveBeenCalled();
    });

    test("при вызове getCategories(true) уведомляет подписчиков после записи новых данных в кеш", async () => {
        await getCatalog(params);
        fetchMock.mockResolvedValueOnce(Response.json([chair]));

        // Читаем каталог прямо в обработчике, пока обновление ещё не вернуло результат вызывающему коду.
        const subscriber = vi.fn(() => getCatalog(params));
        subscribeOnCatalogChanges(subscriber);

        await getCategories(true);

        expect(subscriber).toHaveBeenCalledTimes(1);
        await expect(subscriber.mock.results[0]!.value).resolves.toEqual({ catalog: [chair], totalProducts: 1 });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test("при ошибке загрузки или обновления не уведомляет подписчиков", async () => {
        const subscriber = vi.fn();
        subscribeOnCatalogChanges(subscriber);
        const error = new TypeError("Нет соединения");
        fetchMock.mockRejectedValueOnce(error);

        await expect(getCatalog(params)).rejects.toBe(error);
        expect(subscriber).not.toHaveBeenCalled();

        await getCatalog(params);
        expect(subscriber).toHaveBeenCalledTimes(1);
        subscriber.mockClear();
        fetchMock.mockRejectedValueOnce(error);

        await expect(getCategories(true)).rejects.toBe(error);
        expect(subscriber).not.toHaveBeenCalled();
    });

    test("после отписки перестаёт уведомлять только отписавшегося подписчика", async () => {
        const first = vi.fn();
        const second = vi.fn();
        const unsubscribe = subscribeOnCatalogChanges(first);
        subscribeOnCatalogChanges(second);
        await getCatalog(params);
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);

        unsubscribe();
        await getCategories(true);

        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(2);
    });

    test("при исключении в одном обработчике продолжает уведомлять остальных подписчиков", async () => {
        const logError = vi.spyOn(console, "error").mockImplementation(() => {});
        const failing = vi.fn(() => { throw new Error("Ошибка подписчика"); });
        const next = vi.fn();
        subscribeOnCatalogChanges(failing);
        subscribeOnCatalogChanges(next);

        try {
            await expect(getCatalog(params)).resolves.toEqual(homePage);
            expect(failing).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledTimes(1);
        } finally {
            logError.mockRestore();
        }
    });

    test("при одновременных запросах товаров и категорий уведомляет каждого подписчика один раз за общую загрузку", async () => {
        const first = vi.fn();
        const second = vi.fn();
        subscribeOnCatalogChanges(first);
        subscribeOnCatalogChanges(second);

        await Promise.all([getCatalog(params), getCategories()]);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
    });
});
