import type { ComponentProps } from "react";
import { Button } from "../ui/Button";
import { twMerge } from "tailwind-merge";

type CategoryProps = {
    name: string;
    imgUrl: string;
    isSelected: boolean;
} & ComponentProps<"button">;

export function Category({ name, imgUrl, isSelected, className, ...props }: CategoryProps) {
    return (
        <Button
            variant="ghost"
            className={
                twMerge(
                    `
                        group flex flex-col items-center gap-[0.5em] p-[0.25em]
                        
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
                        ? "bg-primary/40 enabled:hover:bg-primary/25 enabled:active:bg-primary/55 after:scale-x-100"
                        : "after:scale-x-0",
                    className
                )
            }
            aria-current={isSelected}
            { ...props }
        >
            <img
                src={imgUrl}
                alt=""
                draggable={false}
                className={twMerge(
                    `
                        size-[4em] object-contain shrink-0
                        transition-transform duration-300
                        group-hover:translate-y-[-0.6em]
                        group-active:translate-y-[0.4em] any-pointer-fine:group-active:translate-y-[-0.2em]
                    `,
                    isSelected ? "translate-y-[-0.3em] scale-110" : ""
                )}
            />

            <span
                className={
                    twMerge(
                        `
                            block w-full truncate
                            transition-transform duration-300
                            group-hover:translate-y-[0.1em] group-hover:text-ink/85
                            group-active:translate-y-0
                        `,
                        isSelected ? "translate-y-[0.05em]" : ""
                    )
                }
                title={name}
            >
                {name}
            </span>
        </Button>
    );
}