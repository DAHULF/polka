import { type ComponentProps } from "react";
import Logo from "../assets/logo.svg?react";
import { twMerge } from "tailwind-merge";

/**
 * Компонент с логотипом и названием бренда.
 * Представляет собой ссылку на главную страницу.
 */
export function Brand({ className, ...props }: ComponentProps<"a">) {
    return (
        <a
            href={import.meta.env.BASE_URL}
            className={twMerge(`
                group flex items-center rounded-lg
                text-4xl min-[400px]:text-5xl sm:text-6xl lg:text-7xl
                gap-2 sm:gap-3 lg:gap-4
                focus-visible:outline-2
                focus-visible:outline-offset-4      
                focus-visible:outline-ink
            `, className)}

            { ...props }
        >
            <Logo
                className="
                    h-[1em] w-auto shrink-0 fill-primary 
                    motion-safe:transition-colors motion-safe:duration-300
                "
            />

            <span
                className="
                    translate-y-[-0.08em]
                    font-bold tracking-tight
                    motion-safe:transition-colors motion-safe:duration-300
                    text-ink group-hover:text-ink/75 group-active:text-ink group-focus:text-ink/75
                "
            >полка</span>
        </a>
    );
}