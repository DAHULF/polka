import { useEffectEvent, useId, useLayoutEffect, useRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { Button } from "./Button";

/**
 * Добавляет переданному <dialog> слушатели событий pointerdown и click
 * и отслеживает, что пользователь зажал кнопку мыши за пределами окна
 * и отпустил кнопку там же. Если это произошло, диалоговое окно закрывается.
 * 
 * @param dialog Ссылка на открытое диалоговое окно.
 * @returns Возвращает функциональное выражение очистки слушателей событий.
 */
function listenForBackdropClick(dialog: HTMLDialogElement) {
    let startedOutside = false;

    function isOutside(event: MouseEvent) {
        const { left, right, top, bottom } = dialog.getBoundingClientRect();
        return event.target === dialog && (
            event.clientX < left || event.clientX >= right ||
            event.clientY < top || event.clientY >= bottom
        );
    }

    function handlePointerDown(event: PointerEvent) {
        startedOutside = isOutside(event);
    }

    function handleClick(event: MouseEvent) {
        if (startedOutside && isOutside(event)) {
            dialog.close();
        }
    }

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("click", handleClick);

    return () => {
        dialog.removeEventListener("pointerdown", handlePointerDown);
        dialog.removeEventListener("click", handleClick);
    };
}

const dialogAnimations = {
    "fade-up": `
        motion-safe:translate-y-6 motion-safe:opacity-0
        motion-safe:open:translate-y-0 motion-safe:open:opacity-100
        motion-safe:starting:open:translate-y-6 motion-safe:starting:open:opacity-0
    `,
    "slide-right": `
        motion-safe:translate-x-full motion-safe:open:translate-x-0
        motion-safe:starting:open:translate-x-full
    `,
};

/**
 * Тип props компонента Dialog.
 * 
 * @remarks Из ComponentPropsWithoutRef убираются управляемые самим
 * компонентом свойства.
 */
type DialogProps = {
    isOpen: boolean;
    onClose: () => void;
    animation?: keyof typeof dialogAnimations;
    title: string;
    children: ReactNode;
} & Omit<ComponentPropsWithoutRef<"dialog">, "open" | "onClose" | "closedby" | "title" | "aria-labelledby">;


/**
 * Компонент-обёртка нативного модального окна (dialog) с заголовком и прокручиваемым содержимым.
 * Самостоятельно управляет основными нативными свойствами и onClose.
 * 
 * @remarks После завершения анимации закрытия родитель сбрасывает isOpen в обработчике onClose.
 */
export function Dialog({ isOpen, onClose, animation = "fade-up", title, children, className, ...props }: DialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const notifyClose = useEffectEvent(onClose);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (!isOpen || !dialog) {
            return;
        }

        let disposed = false;

        const handleClose = async () => {
            // Событие close приходит асинхронно. В StrictMode окно уже может открыться снова.
            if (dialog.open) {
                return;
            }

            // Ждём переходы окна и его ::backdrop, исключая анимации содержимого.
            const animations = dialog.getAnimations?.({ subtree: true }) ?? [];
            const transitions = animations.filter(animation =>
                animation instanceof CSSTransition &&
                animation.effect instanceof KeyframeEffect &&
                animation.effect.target === dialog
            );
            await Promise.allSettled(transitions.map(transition => transition.finished));

            if (!disposed && !dialog.open) {
                notifyClose();
            }
        };

        dialog.showModal();
        dialog.addEventListener("close", handleClose);
        const removeListener = "closedBy" in dialog ? undefined : listenForBackdropClick(dialog);

        const root = document.documentElement;
        const previousOverflow = root.style.overflow;
        root.style.overflow = "hidden";

        return () => {
            disposed = true;
            dialog.removeEventListener("close", handleClose);
            removeListener?.();
            root.style.overflow = previousOverflow;
            dialog.close();
        };
    }, [isOpen]);

    return (
        <dialog
            {...props}
            ref={dialogRef}
            closedby="any"
            aria-labelledby={titleId}
            className={twMerge(
                "m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)]",
                "open:flex flex-col overflow-hidden rounded-2xl bg-white p-0 text-ink shadow-xl",
                "motion-safe:transition-[translate,opacity,display,overlay] motion-safe:transition-discrete",
                "motion-safe:duration-200 motion-safe:ease-in motion-safe:open:ease-out",
                "backdrop:bg-black/40 motion-safe:backdrop:opacity-0 motion-safe:open:backdrop:opacity-100",
                "motion-safe:starting:open:backdrop:opacity-0",
                "motion-safe:backdrop:transition-[opacity,display,overlay] motion-safe:backdrop:transition-discrete",
                "motion-safe:backdrop:duration-200",
                dialogAnimations[animation],
                className,
            )}
        >
            <header className="flex items-start justify-between gap-3 p-4 sm:p-6">
                <h2 id={titleId} className="py-1 text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl">
                    {title}
                </h2>
                <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    aria-label="Закрыть"
                    onClick={() => dialogRef.current?.close()}
                >
                    <X aria-hidden="true" />
                </Button>
            </header>
            <div className="overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6 sm:pb-6">
                {children}
            </div>
        </dialog>
    );
}
