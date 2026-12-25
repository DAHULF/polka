import type { ComponentProps } from "react";
import { Skeleton } from "../ui/Skeleton";
import { twMerge } from "tailwind-merge";

/**
 * Компонент скелетона для отображения состояния загрузки товара в сетке.
 */
export function ProductCardSkeleton({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            className={
                twMerge(`
                    flex min-w-0 flex-col gap-3
                `, className)
            }
            { ...props }
        >
            <Skeleton className="
                aspect-4/3 w-full rounded-xl
                sm:aspect-11/8 sm:rounded-2xl
            " />

            <div className="flex flex-col gap-2">
                <Skeleton className="h-3 w-1/3 rounded sm:h-3.5" />
                <Skeleton className="h-4 w-5/6 rounded sm:h-5" />
            </div>

            <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-2/5 rounded-md sm:h-6" />
                <Skeleton className="size-9 rounded-xl sm:size-11" />
            </div>
        </div>
    );
}