import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "./Button";

function getButton() {
    return screen.getByRole("button", { name: "Сохранить" });
}

describe("Button", () => {
    test("при передаче текста отображает его на кнопке", () => {
        render(<Button>Сохранить</Button>);

        expect(getButton()).toHaveTextContent("Сохранить");
    });

    test("при передаче disabled блокирует кнопку", () => {
        render(<Button disabled>Сохранить</Button>);

        expect(getButton()).toBeDisabled();
    });

    test("при явном указании типа submit передаёт его элементу button", () => {
        render(<Button type="submit">Сохранить</Button>);

        expect(getButton()).toHaveAttribute("type", "submit");
    });

    test("без явного указания типа устанавливает type=\"button\"", () => {
        render(<Button>Сохранить</Button>);

        expect(getButton()).toHaveAttribute("type", "button");
    });

    test("при нажатии вызывает переданный обработчик один раз", async () => {
        const user = userEvent.setup();
        const handleClick = vi.fn();
        render(<Button onClick={handleClick}>Сохранить</Button>);

        await user.click(getButton());

        expect(handleClick).toHaveBeenCalledTimes(1);
    });

    test("при нажатии на заблокированную кнопку не вызывает обработчик", async () => {
        const user = userEvent.setup();
        const handleClick = vi.fn();
        render(<Button disabled onClick={handleClick}>Сохранить</Button>);

        await user.click(getButton());

        expect(handleClick).not.toHaveBeenCalled();
    });

    test("при передаче className применяет дополнительные классы к кнопке", () => {
        render(<Button className="w-full mt-4">Сохранить</Button>);

        expect(getButton()).toHaveClass("w-full", "mt-4");
    });

    test("для кнопки с иконкой использует aria-label как доступное имя", () => {
        render(
            <Button size="icon" aria-label="Закрыть">
                <svg aria-hidden="true" />
            </Button>,
        );

        expect(screen.getByRole("button", { name: "Закрыть" })).toBeInTheDocument();
    });

    test("при нажатии без явного указания типа не отправляет родительскую форму", async () => {
        const user = userEvent.setup();
        const handleSubmit = vi.fn();
        render(
            <form onSubmit={handleSubmit}>
                <Button>Сохранить</Button>
            </form>,
        );

        await user.click(getButton());

        expect(handleSubmit).not.toHaveBeenCalled();
    });
});
