import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

/**
 * Скелетон с анимацией движущегося градиента.
 * Используется для отображения состояния загрузки.
 */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            className={
                twMerge(`
                   relative overflow-hidden rounded-lg bg-muted/30

                    after:absolute after:inset-0
                    after:bg-linear-to-r
                    after:from-transparent after:from-20%
                    after:via-white/85 after:via-50%
                    after:to-transparent after:to-80%

                    motion-safe:after:animate-shimmer
                `, className)
            }
            aria-hidden={true}
            { ...props }
        ></div>
    );
}