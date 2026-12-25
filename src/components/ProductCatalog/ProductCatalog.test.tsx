import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { FilterParams, Product } from "../../types";

// Скелетоны скрыты от скринридеров. Помечаем настоящую карточку загрузки только в тестах.
vi.mock(import("./ProductCardSkeleton"), async importOriginal => {
    const { ProductCardSkeleton } = await importOriginal();
    return {
        ProductCardSkeleton: () => <ProductCardSkeleton data-testid="product-skeleton" />,
    };
});

function product(id: number, title: string, category: string): Product {
    return {
        id,
        title,
        category,
        price: 1500 + id,
        image: `https://example.com/products/${id}.jpg`,
        description: `Описание товара «${title}»`,
    };
}

const kettle = product(1, "Электрический чайник", "Кухня");
const campingLamp = product(2, "Походная лампа", "Туризм");
const mixer = product(3, "Миксер", "Кухня");
const chair = product(4, "Стул", "Дом");
// Совпадений по обоим фильтрам хватает на две страницы даже при размере страницы 12.
const homeLamps = Array.from({ length: 14 }, (_, i) => product(i + 5, `Настольная лампа №${i + 1}`, "Дом"));
const products = [kettle, campingLamp, mixer, chair, ...homeLamps];
const firstPage = products.slice(0, 12);
const lastPage = products.slice(12);

const fetchMock = vi.fn<typeof fetch>();
const scrollToMock = vi.fn<(options: ScrollToOptions) => void>();
const onBuy = vi.fn<(productId: number) => void>();
let ProductCatalog: typeof import("./ProductCatalog").ProductCatalog;

beforeEach(async () => {
    // Каждый тест начинает с пустого кеша catalogManager.
    vi.resetModules();
    ({ ProductCatalog } = await import("./ProductCatalog"));
    fetchMock.mockReset().mockImplementation(async () => Response.json(products));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("scrollTo", scrollToMock.mockReset());
    onBuy.mockClear();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

type Params = Omit<FilterParams, "pageSize">;
type Filters = Pick<Params, "search" | "category">;

// В приложении текущую страницу хранит App. В тестах эту роль выполняет родитель.
function CatalogHost({ currentPage, search, category, onPageChange }: Params & { onPageChange: (page: number) => void }) {
    const [page, setPage] = useState(currentPage);

    return (
        <ProductCatalog
            filterInputParams={{ search, category, currentPage: page }}
            renderProductAction={productId => (
                <button type="button" onClick={() => onBuy(productId)}>Купить</button>
            )}
            onPageChange={nextPage => {
                onPageChange(nextPage);
                setPage(nextPage);
            }}
        />
    );
}

function renderCatalog({ currentPage = 1, search = null, category = null }: Partial<Params> = {}) {
    const user = userEvent.setup();
    const onPageChange = vi.fn<(page: number) => void>();
    const props = { currentPage, search, category, onPageChange };
    const { rerender } = render(<CatalogHost {...props} />);

    return {
        user,
        onPageChange,
        setFilters: (filters: Filters) => rerender(<CatalogHost {...props} {...filters} />),
    };
}

async function renderLoadedCatalog(params?: Partial<Params>) {
    const catalog = renderCatalog(params);
    await screen.findByText(/^Найдено товаров:/);
    return catalog;
}

function holdNextRequest() {
    let resolve!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>(res => { resolve = res; }));
    return () => act(async () => resolve(Response.json(products)));
}

function visibleTitles() {
    return screen.queryAllByRole("heading", { level: 3 }).map(heading => heading.textContent);
}

async function expectProducts(expected: Product[]) {
    await waitFor(() => expect(visibleTitles()).toEqual(expected.map(item => item.title)));
}

function pageButton(page: number) {
    return screen.getByRole("button", { name: `Страница ${page}` });
}

function retryButton() {
    return screen.getByRole("button", { name: "Повторить" });
}

function productButton(item: Product) {
    return screen.getByRole("button", { name: item.title });
}

describe("Компонент ProductCatalog", () => {
    describe("Отображение товаров", () => {
        test("без фильтров показывает на первой странице первые 12 товаров с названием, категорией, изображением и ценой", async () => {
            await renderLoadedCatalog();
            expect(screen.getByRole("combobox")).toHaveValue("12");
            const cards = screen.getAllByRole("article");
            expect(cards).toHaveLength(12);

            firstPage.forEach((item, index) => {
                const card = within(cards[index]!);
                expect(card.getByRole("heading", { name: item.title })).toBeVisible();
                expect(card.getByText(item.category)).toBeVisible();
                expect(card.getByRole("img", { name: item.title })).toHaveAttribute("src", item.image);
                const price = item.price.toLocaleString("ru-RU").replaceAll("\u00a0", " ");
                expect(card.getByText(`${price} ₽`)).toBeVisible();
            });
        });

        test("на последней неполной странице показывает только оставшиеся товары в порядке каталога", async () => {
            await renderLoadedCatalog({ currentPage: 2 });

            await expectProducts(lastPage);
            expect(pageButton(2)).toHaveAttribute("aria-current", "page");
        });

        test("рядом с заголовком показывает общее количество найденных товаров независимо от текущей страницы", async () => {
            const { user } = await renderLoadedCatalog({ search: "лампа" });
            const header = screen.getByRole("heading", { name: "Каталог товаров" }).closest("header")!;
            expect(within(header).getByText("Найдено товаров: 15")).toBeVisible();

            await user.click(pageButton(2));
            await expectProducts(homeLamps.slice(11));
            expect(within(header).getByText("Найдено товаров: 15")).toBeVisible();
        });

        test("при запросе несуществующей страницы непустой выдачи показывает заглушку и оставляет пагинацию доступной", async () => {
            const { user, onPageChange } = await renderLoadedCatalog({ currentPage: 3 });

            expect(screen.queryAllByRole("article")).toHaveLength(0);
            expect(screen.getByRole("navigation", { name: "Страницы каталога" })).toBeVisible();
            expect(screen.getByRole("status")).toHaveTextContent("Ничего не найдено");

            await user.click(pageButton(1));
            expect(onPageChange).toHaveBeenCalledWith(1);
            await expectProducts(firstPage);
        });

        test("при ошибке загрузки изображения показывает заглушку с названием товара", async () => {
            await renderLoadedCatalog();
            const card = within(screen.getAllByRole("article")[0]!);
            const image = card.getByRole("img", { name: kettle.title });
            expect(card.queryByText("Не удалось загрузить изображение")).not.toBeInTheDocument();

            fireEvent.error(image);

            const message = card.getByText("Не удалось загрузить изображение");
            expect(message.parentElement).toHaveTextContent(kettle.title);
        });
    });

    describe("Фильтрация товаров", () => {
        test("при изменении строки поиска показывает только товары, названия которых содержат запрос", async () => {
            const { setFilters } = await renderLoadedCatalog();

            setFilters({ search: "ЧАЙ", category: null });

            await expectProducts([kettle]);
        });

        test("при смене категории показывает только товары выбранной категории", async () => {
            const { setFilters } = await renderLoadedCatalog({ category: "Туризм" });
            await expectProducts([campingLamp]);

            setFilters({ search: null, category: "Кухня" });

            await expectProducts([kettle, mixer]);
        });

        test("при одновременном применении фильтров ищет товары по названию внутри выбранной категории", async () => {
            const { setFilters } = await renderLoadedCatalog();

            setFilters({ search: "лампа", category: "Дом" });

            await expectProducts(homeLamps.slice(0, 12));
            expect(screen.getByText("Найдено товаров: 14")).toBeVisible();
        });

        test("при переключении страниц сохраняет фильтры и показывает нужную часть отфильтрованного списка", async () => {
            const { user } = await renderLoadedCatalog({ search: "лампа", category: "Дом" });

            await user.click(pageButton(2));

            await expectProducts(homeLamps.slice(12));
            expect(screen.getByText("Найдено товаров: 14")).toBeVisible();
        });

        test("при отсутствии совпадений показывает «Ничего не найдено» и скрывает пагинацию", async () => {
            const { setFilters } = await renderLoadedCatalog();
            expect(screen.getByRole("navigation")).toBeVisible();

            setFilters({ search: "нет такого товара", category: null });

            expect(await screen.findByRole("status")).toHaveTextContent("Ничего не найдено");
            expect(screen.queryByRole("article")).not.toBeInTheDocument();
            expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
        });

        test("после сброса фильтров восстанавливает список товаров и общее количество результатов", async () => {
            const { setFilters } = await renderLoadedCatalog({ search: "лампа", category: "Туризм" });
            await expectProducts([campingLamp]);

            setFilters({ search: null, category: null });

            await expectProducts(firstPage);
            expect(screen.getByText("Найдено товаров: 18")).toBeVisible();
        });
    });

    describe("Загрузка и обработка ошибок", () => {
        test("во время первоначальной загрузки показывает скелетоны карточек", async () => {
            const finishRequest = holdNextRequest();
            renderCatalog();

            expect(screen.getAllByTestId("product-skeleton")).toHaveLength(12);
            expect(screen.queryByRole("article")).not.toBeInTheDocument();

            await finishRequest();
            await expectProducts(firstPage);
            expect(screen.queryByTestId("product-skeleton")).not.toBeInTheDocument();
        });

        test("при ошибке загрузки показывает сообщение об ошибке и кнопку «Повторить»", async () => {
            fetchMock.mockRejectedValueOnce(new TypeError("Нет соединения"));
            renderCatalog();

            expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось загрузить товары");
            expect(retryButton()).toBeEnabled();
            expect(screen.queryByRole("article")).not.toBeInTheDocument();
        });

        test("при нажатии «Повторить» заново запрашивает каталог и показывает скелетоны до получения ответа", async () => {
            fetchMock.mockRejectedValueOnce(new TypeError("Нет соединения"));
            const finishRetry = holdNextRequest();
            const { user } = renderCatalog();
            await screen.findByRole("alert");

            await user.click(retryButton());

            expect(fetchMock).toHaveBeenCalledTimes(2);
            expect(fetchMock.mock.calls[1]?.[0]).toBe(fetchMock.mock.calls[0]?.[0]);
            expect(screen.getAllByTestId("product-skeleton")).toHaveLength(12);
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            await finishRetry();
        });

        test("после успешной повторной загрузки скрывает сообщение об ошибке и показывает товары", async () => {
            fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
            const { user } = renderCatalog();
            await screen.findByRole("alert");

            await user.click(retryButton());

            await expectProducts(firstPage);
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Повторить" })).not.toBeInTheDocument();
        });
    });

    describe("Пагинация", () => {
        test("при изменении размера страницы обновляет количество видимых карточек и число страниц", async () => {
            const { user } = await renderLoadedCatalog();
            const navigation = within(screen.getByRole("navigation"));
            expect(screen.getAllByRole("article")).toHaveLength(12);
            expect(navigation.getAllByRole("button", { name: /^Страница / })).toHaveLength(2);

            await user.selectOptions(screen.getByRole("combobox", { name: "Показывать по:" }), "4");

            await expectProducts(products.slice(0, 4));
            expect(navigation.getAllByRole("button", { name: /^Страница / })).toHaveLength(5);
        });

        test("при изменении размера страницы запрашивает переход на первую страницу", async () => {
            const { user, onPageChange } = await renderLoadedCatalog({ currentPage: 2 });

            await user.selectOptions(screen.getByRole("combobox"), "4");

            expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1);
            await expectProducts(products.slice(0, 4));
            expect(pageButton(1)).toHaveAttribute("aria-current", "page");
        });

        test("при нажатии на номер страницы запрашивает переход на выбранную страницу", async () => {
            const { user, onPageChange } = await renderLoadedCatalog();

            await user.click(pageButton(2));

            expect(onPageChange).toHaveBeenCalledExactlyOnceWith(2);
            await expectProducts(lastPage);
            expect(pageButton(2)).toHaveAttribute("aria-current", "page");
        });

        test("при нажатии на стрелки запрашивает переход на предыдущую или следующую страницу", async () => {
            const { user, onPageChange } = await renderLoadedCatalog();
            await user.selectOptions(screen.getByRole("combobox"), "8");
            await expectProducts(products.slice(0, 8));
            onPageChange.mockClear();

            await user.click(screen.getByRole("button", { name: "Следующая страница" }));
            await expectProducts(products.slice(8, 16));

            await user.click(screen.getByRole("button", { name: "Предыдущая страница" }));
            await expectProducts(products.slice(0, 8));
            expect(onPageChange.mock.calls).toEqual([[2], [1]]);
        });

        test("скрывает пагинацию, если все найденные товары помещаются на одной странице", async () => {
            await renderLoadedCatalog({ category: "Кухня" });

            await expectProducts([kettle, mixer]);
            expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
        });

        test("на первой странице блокирует переход назад, а на последней — вперёд", async () => {
            const { user } = await renderLoadedCatalog();
            const previous = screen.getByRole("button", { name: "Предыдущая страница" });
            const next = screen.getByRole("button", { name: "Следующая страница" });
            expect(previous).toBeDisabled();
            expect(next).toBeEnabled();

            await user.click(pageButton(2));

            await expectProducts(lastPage);
            expect(previous).toBeEnabled();
            expect(next).toBeDisabled();
        });

        test("при переходе на более короткую страницу запускает прокрутку вверх только после отображения новых карточек", async () => {
            const { user } = await renderLoadedCatalog();
            const titlesAtScroll: (string | null)[][] = [];
            // Проверяем состав сетки в момент прокрутки, пока его не изменил следующий рендер.
            scrollToMock.mockImplementation(() => {
                titlesAtScroll.push(visibleTitles());
            });

            await user.click(pageButton(2));

            await expectProducts(lastPage);
            expect(titlesAtScroll).toEqual([lastPage.map(item => item.title)]);
            expect(scrollToMock).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
        });

        test("при первой загрузке и обновлении текущей страницы не запускает прокрутку", async () => {
            const { setFilters } = await renderLoadedCatalog();
            expect(scrollToMock).not.toHaveBeenCalled();

            setFilters({ search: null, category: "Кухня" });

            await expectProducts([kettle, mixer]);
            expect(scrollToMock).not.toHaveBeenCalled();
        });
    });

    describe("Взаимодействие с карточкой товара", () => {
        // В jsdom нет нативных методов открытия и закрытия модального окна.
        const prototype = HTMLDialogElement.prototype;
        const needsDialogMethods = typeof prototype.showModal !== "function";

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
        });

        afterAll(() => {
            if (!needsDialogMethods) return;

            Reflect.deleteProperty(prototype, "showModal");
            Reflect.deleteProperty(prototype, "close");
        });

        test("при нажатии на карточку открывает диалоговое окно «О товаре»", async () => {
            const { user } = await renderLoadedCatalog();
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

            await user.click(productButton(kettle));

            expect(await screen.findByRole("dialog", { name: "О товаре" })).toBeVisible();
        });

        test("в диалоговом окне показывает название, изображение, описание, цену выбранного товара и кнопку «Купить»", async () => {
            const { user } = await renderLoadedCatalog();

            await user.click(productButton(campingLamp));

            const dialog = within(await screen.findByRole("dialog", { name: "О товаре" }));
            expect(dialog.getByRole("heading", { name: campingLamp.title })).toBeVisible();
            expect(dialog.getByRole("img", { name: campingLamp.title })).toHaveAttribute("src", campingLamp.image);
            expect(dialog.getByText(campingLamp.description)).toBeVisible();
            expect(dialog.getByText("1 502 ₽")).toBeVisible();
            await user.click(dialog.getByRole("button", { name: "Купить" }));
            expect(onBuy).toHaveBeenCalledExactlyOnceWith(campingLamp.id);
        });

        test("при нажатии на кнопку добавления в корзину оставляет диалоговое окно закрытым", async () => {
            const { user } = await renderLoadedCatalog();
            const card = within(screen.getAllByRole("article")[0]!);

            await user.click(card.getByRole("button", { name: "Купить" }));

            expect(onBuy).toHaveBeenCalledExactlyOnceWith(kettle.id);
            expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument();
        });

        test("после закрытия окна и выбора другой карточки показывает данные нового товара", async () => {
            const { user } = await renderLoadedCatalog();
            await user.click(productButton(kettle));
            const firstDialog = await screen.findByRole("dialog");
            expect(within(firstDialog).getByText(kettle.description)).toBeVisible();

            await user.click(within(firstDialog).getByRole("button", { name: "Закрыть" }));
            await waitFor(() => expect(firstDialog).not.toBeInTheDocument());
            await user.click(productButton(mixer));

            const secondDialog = within(await screen.findByRole("dialog"));
            expect(secondDialog.getByRole("heading", { name: mixer.title })).toBeVisible();
            expect(secondDialog.getByText(mixer.description)).toBeVisible();
            expect(secondDialog.queryByText(kettle.description)).not.toBeInTheDocument();
        });

        // Возврат фокуса на карточку после закрытия нативного диалога проверяем в браузере.
    });
});
