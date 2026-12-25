import type { ComponentProps } from "react";
import { Button } from "../ui/Button";
import { twMerge } from "tailwind-merge";
import { ImageWithFallback } from "../ui/ImageWithFallback";

type CategoryProps = {
    name: string;
    imgUrl: string;
    isSelected: boolean;
} & ComponentProps<"button">;

/**
 * Компонент кнопки категории товаров.
 *
 * @remarks
 * Не управляет выбранной категорией. Только выделяет визуально
 * текущую категорию, если она выбрана (управляется через isSelected).
 */
export function Category({ name, imgUrl, isSelected, className, ...props }: CategoryProps) {
    return (
        <Button
            variant="ghost"
            className={
                twMerge(
                    `
                        group flex flex-col items-center gap-[0.5em] p-[0.25em]
                        enabled:focus-visible:bg-surface
                        relative

                        after:absolute
                        after:bottom-[0.35em]
                        after:left-1/2
                        after:-translate-x-1/2

                        after:w-2/3
                        after:h-[0.15em]
                        after:rounded-full
                        after:bg-primary

                        after:origin-center
                        motion-safe:after:transition-transform
                        motion-safe:after:duration-300
                        motion-safe:after:ease-out
                    `,
                    isSelected
                        ? `
                            bg-primary/40 after:scale-x-100
                            enabled:hover:bg-primary/25
                            enabled:focus-visible:bg-primary/25
                            enabled:active:bg-primary/55
                        `
                        : "after:scale-x-0",
                    className
                )
            }
            aria-current={isSelected}
            { ...props }
        >
            <ImageWithFallback
                src={imgUrl}
                alt=""
                draggable={false}
                className={twMerge(
                    `
                        size-[4em] object-contain shrink-0
                        motion-safe:transition-transform motion-safe:duration-300
                        motion-safe:group-hover:translate-y-[-0.6em]
                        motion-safe:group-focus-visible:translate-y-[-0.6em]
                        motion-safe:group-active:translate-y-[0.4em]
                        motion-safe:any-pointer-fine:group-active:translate-y-[-0.2em]
                    `,
                    isSelected ? "motion-safe:translate-y-[-0.3em] motion-safe:scale-110" : ""
                )}
            />

            <span
                className={
                    twMerge(
                        `
                            block w-full truncate
                            motion-safe:transition-transform motion-safe:duration-300
                            motion-safe:group-hover:translate-y-[0.1em] group-hover:text-ink/85
                            motion-safe:group-focus-visible:translate-y-[0.1em] group-focus-visible:text-ink/85
                            motion-safe:group-active:translate-y-0
                        `,
                        isSelected ? "motion-safe:translate-y-[0.05em]" : ""
                    )
                }
                title={name}
            >
                {name}
            </span>
        </Button>
    );
}
