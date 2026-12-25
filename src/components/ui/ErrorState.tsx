import { useId, type ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, RotateCw } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { Button } from "./Button";

const errorStateVariants = cva(
    "flex items-center justify-center rounded-xl bg-surface px-4 text-ink",
    {
        variants: {
            variant: {
                standard: "flex-col gap-4 py-8 text-center",
                horizontal: "flex-row flex-wrap gap-x-5 gap-y-3 py-4",
            },
        },
        defaultVariants: {
            variant: "standard",
        },
    },
);

type ErrorStateProps = {
    message: string;
    onRetry: () => void;
} & ComponentProps<"div"> & VariantProps<typeof errorStateVariants>;

/**
 * Компонент для отображения состояния ошибки.
 * Тект ошибки и поведение кнопки "Повторить" управляются вызывающим компонентом.
 */
export function ErrorState({ message, onRetry, variant, className, ...props }: ErrorStateProps) {
    const messageId = useId();

    return (
        <div className={twMerge(errorStateVariants({ variant }), className)} {...props}>
            <p id={messageId} role="alert" className="flex min-w-0 items-center gap-2 font-medium">
                <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-primary" />
                <span className="wrap-anywhere">{message}</span>
            </p>

            <Button
                type="button"
                variant="secondary"
                className="shrink-0"
                aria-describedby={messageId}
                onClick={onRetry}
            >
                <RotateCw aria-hidden="true" />
                Повторить
            </Button>
        </div>
    );
}
