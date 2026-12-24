import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { Dialog } from "./Dialog";

function renderDialog(isOpen = true) {
    const onClose = vi.fn();
    const dialog = (open: boolean) => (
        <Dialog isOpen={open} onClose={onClose} title="О товаре">
            <p>Описание товара</p>
        </Dialog>
    );
    const { rerender } = render(dialog(isOpen));

    return {
        onClose,
        setOpen: (open: boolean) => rerender(dialog(open)),
    };
}

const inside = { clientX: 150, clientY: 150 };
const outside = { clientX: 50, clientY: 50 };

// В jsdom нет раскладки страницы. Задаём границы окна для обработчиков клика по подложке.
function renderPositionedDialog() {
    const { onClose } = renderDialog();
    const dialog = screen.getByRole("dialog");
    vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 100, 400, 300));
    return { dialog, onClose };
}

describe("Компонент Dialog", () => {
    // В jsdom отсутствуют нативные методы модального окна.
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

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test("при isOpen=false оставляет окно закрытым", () => {
        renderDialog(false);

        expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    test("при изменении isOpen с false на true открывает окно", () => {
        const { setOpen } = renderDialog(false);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        setOpen(true);

        expect(screen.getByRole("dialog")).toHaveAttribute("open");
    });

    test("при изменении isOpen с true на false закрывает окно без вызова onClose", async () => {
        const { setOpen, onClose } = renderDialog();
        const dialog = screen.getByRole("dialog");

        await act(async () => setOpen(false));

        expect(dialog).not.toHaveAttribute("open");
        expect(onClose).not.toHaveBeenCalled();
    });

    test("показывает переданные заголовок и содержимое и использует заголовок как доступное имя окна", () => {
        renderDialog();

        const dialog = within(screen.getByRole("dialog", { name: "О товаре" }));
        expect(dialog.getByRole("heading", { name: "О товаре" })).toBeVisible();
        expect(dialog.getByText("Описание товара")).toBeVisible();
    });

    test("при нажатии на кнопку «Закрыть» закрывает окно и один раз вызывает onClose", async () => {
        const user = userEvent.setup();
        const { onClose } = renderDialog();
        const dialog = screen.getByRole("dialog");

        await user.click(within(dialog).getByRole("button", { name: "Закрыть" }));

        expect(dialog).not.toHaveAttribute("open");
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    test("при получении нативного события close вызывает onClose", async () => {
        const { onClose } = renderDialog();
        const dialog = screen.getByRole("dialog");

        // К моменту отправки close браузер уже снял атрибут open.
        dialog.removeAttribute("open");
        fireEvent(dialog, new Event("close"));

        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    test("при клике за пределами окна закрывает его", async () => {
        const { dialog, onClose } = renderPositionedDialog();

        fireEvent.pointerDown(dialog, outside);
        fireEvent.click(dialog, outside);

        expect(dialog).not.toHaveAttribute("open");
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    test("при клике внутри окна оставляет его открытым", () => {
        const { dialog, onClose } = renderPositionedDialog();

        fireEvent.pointerDown(dialog, inside);
        fireEvent.click(dialog, inside);

        expect(dialog).toHaveAttribute("open");
        expect(onClose).not.toHaveBeenCalled();
    });

    test("если нажатие началось внутри окна и завершилось за его пределами, оставляет окно открытым", () => {
        const { dialog, onClose } = renderPositionedDialog();

        fireEvent.pointerDown(dialog, inside);
        fireEvent.click(dialog, outside);

        expect(dialog).toHaveAttribute("open");
        expect(onClose).not.toHaveBeenCalled();
    });

    test("при открытии блокирует прокрутку страницы, а при закрытии восстанавливает прежнее значение overflow", ({ onTestFinished }) => {
        const root = document.documentElement;
        const previousOverflow = root.style.overflow;
        onTestFinished(() => {
            root.style.overflow = previousOverflow;
        });
        root.style.overflow = "auto";

        const { setOpen } = renderDialog();
        expect(root.style.overflow).toBe("hidden");

        setOpen(false);
        expect(root.style.overflow).toBe("auto");
    });
});
