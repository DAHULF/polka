import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";

const buttonVariants = cva(
    [
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        "disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0",
        "motion-safe:transition-colors motion-safe:duration-200",
    ],
    {
        variants: {
            variant: {
                primary: "bg-primary text-white enabled:hover:bg-primary/80 enabled:active:bg-primary/95",
                secondary: "bg-ink text-white enabled:hover:bg-ink/90 enabled:active:bg-ink/80",
                danger: "bg-red-700 text-white enabled:hover:bg-red-800 enabled:active:bg-red-900",
                ghost: "bg-transparent text-ink enabled:hover:bg-surface enabled:active:bg-primary-soft",
            },
            size: {
                small: "min-h-8 px-3 py-1.5 text-sm [&_svg]:size-4",
                medium: "min-h-10 px-4 py-2 text-base [&_svg]:size-5",
                large: "min-h-12 px-6 py-3 text-lg [&_svg]:size-5",
                icon: "size-10 p-0 [&_svg]:size-5",
            },
        },
    },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({
    className,
    type = "button",
    variant = "primary",
    size = "medium",
    ...props
}: ButtonProps) {
    return (
        <button
            data-variant={variant}
            data-size={size}
            className={twMerge(buttonVariants({ variant, size }), className)}
            type={type}
            {...props}
        />
    );
}
