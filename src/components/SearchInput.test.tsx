import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { SearchInput } from "./SearchInput";

// Как и в App, родитель возвращает обновлённую строку в SearchInput через search.
function renderSearch(initialSearch = "") {
    const user = userEvent.setup();
    const setSearch = vi.fn<(value: string) => void>();

    function SearchHost() {
        const [value, setValue] = useState(initialSearch);

        return (
            <SearchInput
                aria-label="Поиск товаров"
                search={value}
                setSearch={nextValue => {
                    setSearch(nextValue);
                    setValue(nextValue);
                }}
            />
        );
    }

    render(<SearchHost />);
    const input = screen.getByRole("textbox", { name: "Поиск товаров" });
    return { user, input, setSearch };
}

function clearButton() {
    return screen.getByRole("button", { name: "Очистить поиск" });
}

describe("Компонент SearchInput", () => {
    test("отображает переданное значение поиска в поле с заданным доступным именем", () => {
        const { input } = renderSearch("Настольная лампа");

        expect(input).toHaveValue("Настольная лампа");
    });

    test("при изменении search родителем обновляет значение поля без вызова setSearch", () => {
        const setSearch = vi.fn();
        const { rerender } = render(<SearchInput search="Лампа" setSearch={setSearch} />);
        expect(screen.getByRole("textbox")).toHaveValue("Лампа");

        rerender(<SearchInput search="Чайник" setSearch={setSearch} />);

        expect(screen.getByRole("textbox")).toHaveValue("Чайник");
        expect(setSearch).not.toHaveBeenCalled();
    });

    test("при вводе каждого символа передаёт в setSearch всю текущую строку без ожидания Enter", async () => {
        const { user, input, setSearch } = renderSearch();

        await user.type(input, "Дом");

        expect(setSearch.mock.calls).toEqual([["Д"], ["До"], ["Дом"]]);
    });

    test("при пустой строке скрывает кнопку «Очистить поиск», а при появлении текста показывает её", async () => {
        const { user, input } = renderSearch();
        expect(screen.queryByRole("button", { name: "Очистить поиск" })).not.toBeInTheDocument();

        await user.type(input, "Л");

        expect(clearButton()).toBeVisible();
    });

    test("при нажатии «Очистить поиск» передаёт в setSearch пустую строку и после обновления поля скрывает кнопку", async () => {
        const { user, input, setSearch } = renderSearch("Лампа");

        await user.click(clearButton());

        expect(setSearch).toHaveBeenCalledExactlyOnceWith("");
        expect(input).toHaveValue("");
        expect(screen.queryByRole("button", { name: "Очистить поиск" })).not.toBeInTheDocument();
    });

    test("после очистки кнопкой возвращает фокус в поле ввода", async () => {
        const { user, input } = renderSearch("Лампа");

        await user.click(clearButton());

        expect(input).toHaveFocus();
    });

    test("позволяет перейти к кнопке очистки клавишей Tab и очистить поле клавишей Enter", async () => {
        const { user, input } = renderSearch("Чайник");
        await user.tab();
        expect(input).toHaveFocus();

        await user.tab();
        expect(clearButton()).toHaveFocus();
        await user.keyboard("{Enter}");

        expect(input).toHaveValue("");
        expect(input).toHaveFocus();
    });
});
