import { useState, type ComponentProps } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { Button } from "../ui/Button";

/**
 * Тип элемента пагинации.
 * Число обозначает номер страницы, строка — пропуск
 * последовательности страниц слева или справа от текущей.
 * Различные идентификаторы пропусков обеспечивают уникальность
 * ключей React.
 */
type PageItem = number | "left-gap" | "right-gap";

/**
 * Формирует последовательность элементов пагинации.
 * При количестве страниц до семи включительно возвращает
 * номера всех страниц. В остальных случаях сохраняет первую,
 * последнюю и текущую страницы с соседними, обозначая
 * пропущенные диапазоны многоточиями.
 *
 * @param page Номер текущей страницы (начиная с 1).
 * @param total Общее количество страниц.
 * @returns Последовательность из не более чем семи элементов.
 */
function getPageItems(page: number, total: number): PageItem[] {
    if (total <= 7) {
        return Array.from({ length: total }, (_, index) => index + 1);
    }

    if (page <= 4) {
        return [1, 2, 3, 4, 5, "right-gap", total];
    }

    if (page >= total - 3) {
        return [1, "left-gap", total - 4, total - 3, total - 2, total - 1, total];
    }

    return [1, "left-gap", page - 1, page, page + 1, "right-gap", total];
}

type PaginationProps = {
    totalPages: number;
    currentPage: number;
    onPageChange: (page: number) => void;
} & ComponentProps<"nav">;

const buttonStyles = "size-10 rounded-xl tabular-nums @md:size-11";

/**
 * Компонент пагинации для переключения страниц.
 *
 * @remarks
 * Если остаётся одна страница, компонент "уезжает" вниз исчезая до обновления количества страниц.
 * Если страницы появляются, компонент "выезжает" снизу появляясь, предварительно обновив страницы.
 */
export function Pagination({ totalPages, currentPage, onPageChange, className, ...props }: PaginationProps) {
    const isVisible = totalPages > 1;
    const [ displayed, setDisplayed ] = useState({ totalPages, currentPage });

    // При скрытии оставляем прежние кнопки до конца анимации.
    // При появлении React обновит их до того, как браузер покажет первый кадр.
    if (isVisible && (totalPages !== displayed.totalPages || currentPage !== displayed.currentPage)) {
        setDisplayed({ totalPages, currentPage });
    }

    const { totalPages: total, currentPage: page } = displayed;

    // В узком контейнере показываем три последовательных номера без многоточий.
    const compactStart = Math.max(1, Math.min(page - 1, total - 2));
    const extraPageStyles = total > 5 ? "@max-[25rem]:hidden" : "@max-[16rem]:hidden";

    return (
        <nav
            aria-label="Страницы каталога"
            {...props}
            className={twMerge("@container h-14 overflow-hidden", className)}
            inert={!isVisible}
            aria-hidden={!isVisible}
        >
            <div className={twMerge(
                "flex h-full items-center justify-center gap-1 px-1",
                "motion-safe:transition-[translate,opacity] motion-safe:duration-300 motion-safe:ease-out",
                isVisible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0",
            )}>
                <Button
                    variant="ghost"
                    size="icon"
                    className={twMerge(buttonStyles, "disabled:invisible")}
                    aria-label="Предыдущая страница"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                >
                    <ChevronLeft aria-hidden="true" />
                </Button>

                {
                    getPageItems(page, total).map(item => {
                        if (typeof item !== "number") {
                            return (
                                <span key={item} aria-hidden="true" className="w-6 text-center text-muted @max-[25rem]:hidden">
                                    …
                                </span>
                            );
                        }

                        const isCurrent = item === page;
                        const isExtra = item < compactStart || item > compactStart + 2;

                        return (
                            <Button
                                key={item}
                                variant={isCurrent ? "primary" : "ghost"}
                                size="icon"
                                className={twMerge(buttonStyles, isExtra && extraPageStyles)}
                                aria-label={`Страница ${item}`}
                                aria-current={isCurrent ? "page" : undefined}
                                onClick={() => {
                                    if (!isCurrent) onPageChange(item);
                                }}
                            >
                                {item}
                            </Button>
                        );
                    })
                }

                <Button
                    variant="ghost"
                    size="icon"
                    className={twMerge(buttonStyles, "disabled:invisible")}
                    aria-label="Следующая страница"
                    disabled={page >= total}
                    onClick={() => onPageChange(page + 1)}
                >
                    <ChevronRight aria-hidden="true" />
                </Button>
            </div>
        </nav>
    );
}
