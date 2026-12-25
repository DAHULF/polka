import type { ComponentProps } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import unknownImage from "../../assets/categories/unknown.png";
import { useCategories } from "../../hooks/useCategories";
import { CategorySelector } from "./CategorySelector";

vi.mock("../../hooks/useCategories");

// Скелетоны скрыты от скринридеров. Помечаем их только в тестах.
vi.mock(import("../ui/Skeleton"), async importOriginal => {
    const { Skeleton } = await importOriginal();
    return {
        Skeleton: (props: ComponentProps<typeof Skeleton>) => <Skeleton {...props} data-testid="category-skeleton" />,
    };
});

const categories = ["Кухня", "Аудио", "Дом"];
const loaded = {
    data: categories,
    error: null,
    isPending: false,
    isFetching: false,
    refresh: vi.fn(),
};

beforeEach(() => {
    vi.mocked(useCategories).mockReturnValue(loaded);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

function renderSelector(category = "Все") {
    const user = userEvent.setup();
    const setCategory = vi.fn<(name: string) => void>();
    let strip!: HTMLElement;
    let notifyResize!: () => void;

    // Получаем ленту из observe, чтобы не привязываться к классам и вложенности div.
    vi.stubGlobal("ResizeObserver", class {
        constructor(callback: () => void) {
            notifyResize = callback;
        }

        observe(element: HTMLElement) {
            strip = element;
        }

        disconnect() {}
    });

    const { rerender } = render(<CategorySelector category={category} setCategory={setCategory} />);

    return {
        user,
        setCategory,
        strip,
        notifyResize,
        update: (nextCategory = category) => rerender(
            <CategorySelector category={nextCategory} setCategory={setCategory} />
        ),
    };
}

function categoryButton(name: string) {
    return screen.getByRole("button", { name });
}

function expectCurrent(name: string) {
    expect(screen.getByRole("button", { current: true })).toHaveAccessibleName(name);
}

function renderScrollableSelector(width = 200) {
    const { strip, notifyResize, ...selector } = renderSelector();
    const scrollTo = vi.fn<(options: ScrollToOptions) => void>();

    // В jsdom нет расчёта размеров. Считаем, что каждая категория занимает 100 пикселей.
    Object.defineProperties(strip, {
        clientWidth: { get: () => width },
        scrollWidth: { get: () => Math.max(width, strip.childElementCount * 100) },
        scrollTo: { value: scrollTo },
    });

    function resize(nextWidth: number) {
        width = nextWidth;
        act(() => notifyResize());
    }

    function scroll(left: number) {
        strip.scrollLeft = left;
        fireEvent.scroll(strip);
    }

    resize(width);
    return {
        ...selector,
        resize,
        scroll,
        scrollTo,
        left: screen.getByRole("button", { name: "Прокрутить категории влево" }),
        right: screen.getByRole("button", { name: "Прокрутить категории вправо" }),
    };
}

describe("CategorySelector", () => {
    describe("Загрузка и отображение категорий", () => {
        test("при первой загрузке показывает скелетоны, а после получения данных заменяет их кнопками категорий", () => {
            vi.mocked(useCategories).mockReturnValue({ ...loaded, data: undefined, isPending: true, isFetching: true });
            const { strip, update } = renderSelector();
            expect(screen.getAllByTestId("category-skeleton").length).toBeGreaterThan(0);
            expect(within(strip).queryAllByRole("button")).toHaveLength(0);

            vi.mocked(useCategories).mockReturnValue(loaded);
            update();

            expect(screen.queryByTestId("category-skeleton")).not.toBeInTheDocument();
            expect(within(strip).getAllByRole("button")).toHaveLength(categories.length + 1);
            expect(categoryButton("Кухня")).toBeEnabled();
        });

        test("при ошибке первой загрузки показывает сообщение об ошибке", () => {
            vi.mocked(useCategories).mockReturnValue({ ...loaded, data: undefined, error: new Error("Нет связи") });

            renderSelector();

            expect(screen.getByRole("alert")).toHaveTextContent("Не удалось загрузить категории");
            expect(screen.getByRole("button", { name: "Повторить" })).toBeEnabled();
        });

        test("при пустом списке сообщает об отсутствии категорий", () => {
            vi.mocked(useCategories).mockReturnValue({ ...loaded, data: [] });

            renderSelector();

            expect(screen.getByRole("alert")).toHaveTextContent("Нет доступных категорий");
            expect(screen.queryByRole("button", { name: "Все" })).not.toBeInTheDocument();
        });

        test("показывает «Все» первой, затем выводит категории в порядке получения", () => {
            const { strip } = renderSelector();

            const titles = within(strip).getAllByRole("button").map(button => button.textContent);
            expect(titles).toEqual(["Все", ...categories]);
        });

        test("при фоновом обновлении оставляет загруженные категории доступными для выбора", async () => {
            const { user, setCategory, update } = renderSelector();

            vi.mocked(useCategories).mockReturnValue({ ...loaded, isFetching: true });
            update();

            expect(screen.queryByTestId("category-skeleton")).not.toBeInTheDocument();
            for (const name of categories) {
                expect(categoryButton(name)).toBeEnabled();
            }
            await user.click(categoryButton("Аудио"));
            expect(setCategory).toHaveBeenCalledWith("Аудио");
        });
    });

    describe("Выбор категории", () => {
        test("при изменении свойства category отмечает новую категорию как текущую и снимает отметку с прежней", () => {
            const { update } = renderSelector("Кухня");
            expectCurrent("Кухня");

            update("Дом");

            expectCurrent("Дом");
            expect(categoryButton("Кухня")).not.toHaveAttribute("aria-current", "true");
        });

        test("при клике передаёт название в setCategory один раз и сохраняет текущую отметку до ответа родителя", async () => {
            const { user, setCategory } = renderSelector("Дом");

            await user.click(categoryButton("Кухня"));

            expect(setCategory).toHaveBeenCalledExactlyOnceWith("Кухня");
            expectCurrent("Дом");
        });

        test("позволяет выбрать новую категорию, для которой в словаре нет картинки", async () => {
            vi.mocked(useCategories).mockReturnValue({ ...loaded, data: ["Туризм"] });
            const { user, setCategory } = renderSelector();
            const button = categoryButton("Туризм");

            expect(within(button).getByAltText("")).toHaveAttribute("src", unknownImage);
            await user.click(button);

            expect(setCategory).toHaveBeenCalledExactlyOnceWith("Туризм");
        });

        test("при выборе «Все» после другой категории вызывает setCategory со значением «Все»", async () => {
            const { user, setCategory } = renderSelector("Аудио");
            expectCurrent("Аудио");

            await user.click(categoryButton("Все"));

            expect(setCategory).toHaveBeenCalledExactlyOnceWith("Все");
        });

        test("при нажатии Enter или пробела на кнопке категории передаёт её название в setCategory", async () => {
            const { user, setCategory } = renderSelector();
            categoryButton("Дом").focus();

            await user.keyboard("{Enter}");
            expect(setCategory).toHaveBeenCalledExactlyOnceWith("Дом");

            setCategory.mockClear();
            await user.keyboard(" ");
            expect(setCategory).toHaveBeenCalledExactlyOnceWith("Дом");
        });
    });

    describe("Прокрутка ленты", () => {
        test("отключает обе стрелки, когда все категории помещаются в ленте", () => {
            const { left, right } = renderScrollableSelector(500);

            expect(left).toBeDisabled();
            expect(right).toBeDisabled();
        });

        test("при прокрутке от начала до конца ленты включает сначала правую стрелку, затем обе, затем только левую", () => {
            const { left, right, scroll } = renderScrollableSelector();
            expect(left).toBeDisabled();
            expect(right).toBeEnabled();

            scroll(100);
            expect(left).toBeEnabled();
            expect(right).toBeEnabled();

            scroll(200);
            expect(left).toBeEnabled();
            expect(right).toBeDisabled();
        });

        test("при нажатии на стрелку прокручивает ленту в выбранную сторону без изменения категории", async () => {
            vi.stubGlobal("matchMedia", () => ({ matches: false }));
            const { user, left, right, scroll, scrollTo, setCategory } = renderScrollableSelector(100);
            const start = 150;
            scroll(start);

            await user.click(right);
            await user.click(left);

            expect(scrollTo).toHaveBeenCalledTimes(2);
            expect(scrollTo.mock.calls[0]![0].left).toBeGreaterThan(start);
            expect(scrollTo.mock.calls[1]![0].left).toBeLessThan(start);
            expect(setCategory).not.toHaveBeenCalled();
            expectCurrent("Все");
        });

        test("при изменении ширины ленты пересчитывает доступность стрелок без ручной прокрутки", () => {
            const { left, right, resize } = renderScrollableSelector();
            expect(right).toBeEnabled();

            resize(500);
            expect(left).toBeDisabled();
            expect(right).toBeDisabled();

            resize(250);
            expect(left).toBeDisabled();
            expect(right).toBeEnabled();
        });

        test("при изменении количества категорий пересчитывает доступность стрелок при прежней ширине ленты", () => {
            const { left, right, update } = renderScrollableSelector(400);
            expect(right).toBeDisabled();

            vi.mocked(useCategories).mockReturnValue({ ...loaded, data: [...categories, "Гаджеты"] });
            update();
            expect(left).toBeDisabled();
            expect(right).toBeEnabled();

            vi.mocked(useCategories).mockReturnValue(loaded);
            update();
            expect(right).toBeDisabled();
        });
    });
});
