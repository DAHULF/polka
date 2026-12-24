import { useState, type ComponentProps } from "react";
import { LoaderCircle } from "lucide-react";
import { twMerge } from "tailwind-merge";
import FallenShelf from "../../assets/fallen-shelf.svg?react";

type ImageProps = ComponentProps<"img">;            /** Тип props компонента-обёртки нативного изображения. */
type ImageStatus = "loading" | "loaded" | "error";  /** Тип состояния загрузки изображения. */

/**
 * Обёртка над нативным элементом img с индикатором
 * загрузки и заглушкой на случай ошибки.
 *
 * @remarks
 * Содержимое вынесено в отдельный компонент для сброса
 * его внутреннего состояния при изменении ключа, формируемого
 * в зависимости от значений тех свойтсв, которые потенциально
 * могут привести к перезагрузке изображения (сбросу состояния загрузки).
 */
export function ImageWithFallback(props: ImageProps) {
    const sourceKey = JSON.stringify([props.src, props.srcSet, props.sizes]);

    return <ImageContent key={sourceKey} {...props} />;
}

/**
 * Управляет состоянием загрузки изображения
 * и отображает соответствующее ему содержимое.
 */
function ImageContent({ src, srcSet, alt, className, onLoad, onError, ...props }: ImageProps) {
    const [status, setStatus] = useState<ImageStatus>(src || srcSet ? "loading" : "error");

    return (
        <span className="relative inline-block max-w-full align-middle">
            <img
                srcSet={srcSet}
                src={src || undefined}
                alt={alt}
                className={
                    twMerge(
                        "min-h-0 overflow-hidden",
                        "motion-safe:transition-opacity motion-safe:duration-200",
                        className,
                        status !== "loaded" && "opacity-0",
                    )
                }
                onLoad={
                    event => {
                        setStatus("loaded");
                        onLoad?.(event);
                    }
                }
                onError={
                    event => {
                        setStatus("error");
                        onError?.(event);
                    }
                }
                {...props}
            />

            {status !== "loaded" && (
                <span
                    aria-hidden="true"
                    className="
                        @container-size pointer-events-none absolute inset-0
                        flex flex-col items-center justify-center gap-1 overflow-hidden
                        rounded-xl bg-surface sm:rounded-2xl
                    "
                >
                    {status === "loading" ? (
                        <LoaderCircle className="size-6 max-h-full max-w-full text-muted motion-safe:animate-spin @3xs:size-8" />
                    ) : (
                        <ImageFallback alt={alt} />
                    )}
                </span>
            )}
        </span>
    );
}

/**
 * Компонент, отображающийся в случае возникновения ошибки загрузки изображения.
 */
function ImageFallback({ alt }: Pick<ImageProps, "alt">) {
    return (
        <>
            <FallenShelf
                className={alt
                    ? "hidden size-14 max-h-[45cqh] @3xs:size-24 [@container(width>=120px)_and_(height>=96px)]:block"
                    : "size-[min(75cqmin,6rem)]"
                }
            />
            <span className="
                hidden shrink-0 px-2 text-center text-sm font-semibold text-balance text-ink/80
                [@container(width>=256px)_and_(height>=144px)]:block
            ">
                Не удалось загрузить изображение
            </span>
            {alt && (
                <span className="
                    line-clamp-3 max-w-full px-2 text-center text-xs wrap-anywhere text-ink/70
                    [@container(width>=256px)_and_(height<144px)]:text-sm
                    [@container(width>=256px)_and_(height>=144px)]:text-muted
                ">
                    {alt}
                </span>
            )}
        </>
    );
}
