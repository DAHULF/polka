import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../ui/Button";
import { twMerge } from "tailwind-merge";
import type { ComponentProps } from "react";

type ScrollOverlayProps  = {
    direction: "left" | "right";
    onScrollBy: (scrollSize: number) => void;
    scrollSize: number;
    show: boolean;
    buttonClassName?: string;
} & ComponentProps<"div">;

/**
 * Компонент оверлея с полупрозрачным градиентом и кнопкой прокрутки.
 *
 * @remarks
 * Не управляет своим отображением.
 * Кнопки прокрутки не отображаются на устройствах с сенсорным экраном.
 * При direction === "left" вызывает onScrollBy с отрицательным scrollSize при нажатии на кнопку прокрутки.
 */
export function ScrollOverlay({ direction, onScrollBy, scrollSize, show, buttonClassName, className, ...props }: ScrollOverlayProps) {
    const isLeft = direction === "left";
    
    return (
        <div
            className={twMerge(
                `
                    absolute top-0 bottom-4 z-10
                    flex items-center
                    w-8 any-pointer-fine:w-16
                    any-pointer-fine:px-2
                    pointer-events-none

                    from-white via-white/50 to-transparent
                    any-pointer-fine:via-white/75

                    motion-safe:transition-[translate,opacity]
                    motion-safe:duration-300
                    motion-safe:ease-out
                `,
                isLeft
                    ? "left-0 justify-start bg-linear-to-r"
                    : "right-0 justify-end bg-linear-to-l",

                show ? "opacity-100" : "opacity-0",

                !show && (isLeft ? "motion-safe:-translate-x-full" : "motion-safe:translate-x-full"),

                className
            )}
            { ...props }
        >
            <Button
                variant="ghost"
                size="icon"
                className={twMerge(
                    `
                        hidden any-pointer-fine:inline-flex
                        pointer-events-auto
                        size-9 rounded-full

                        bg-white/80
                        border border-ink/10
                        shadow-sm
                        backdrop-blur-[2px]

                        enabled:hover:bg-white
                        enabled:hover:text-primary
                        enabled:hover:border-primary/30

                        disabled:pointer-events-none
                        disabled:opacity-100
                    `,
                    buttonClassName
                )}
                disabled={!show}
                aria-label={isLeft ?  "Прокрутить категории влево" : "Прокрутить категории вправо"}
                onClick={() => onScrollBy(isLeft ? -scrollSize : scrollSize)}
            >
                {
                    isLeft
                        ? <ChevronLeft />
                        : <ChevronRight />
                }
            </Button>
        </div>
    );
}
