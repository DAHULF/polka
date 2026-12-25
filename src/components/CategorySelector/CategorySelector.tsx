import { type ComponentProps, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

import { Skeleton } from "../ui/Skeleton";
import { useCategories } from "../../hooks/useCategories";
import { Category } from "./Category";
import { ScrollOverlay } from "./ScrollOverlay";
import { ErrorState } from "../ui/ErrorState";

import allImage from "../../assets/categories/all.png";
import gadgetsImage from "../../assets/categories/gadgets.png";
import audioImage from "../../assets/categories/audio.png";
import kitchenImage from "../../assets/categories/kitchen.png";
import homeImage from "../../assets/categories/home.png";
import accessoriesImage from "../../assets/categories/accessories.png";
import unknownImage from "../../assets/categories/unknown.png";

const categoryImages = new Map<string, string>([
    ["Все", allImage],
    ["Гаджеты", gadgetsImage],
    ["Аксессуары", accessoriesImage],
    ["Аудио", audioImage],
    ["Дом", homeImage],
    ["Кухня", kitchenImage],
]);

const categoryItemStyles = `
    text-[0.8rem] min-[400px]:text-sm sm:text-base
    w-[6.75em] sm:w-[8em] h-[8em] shrink-0
`;

const BUTTONS_SCROLL_SIZE = 116;

type CategorySelectorProps = {
    category: string;
    setCategory: (category: string) => void;
} & ComponentProps<"div">;

/**
 * Компонент отображения и выбора категорий товаров.
 * Управляет выбором категории.
 *
 * @remarks
 * Помимо всех имеющихся категорий товаров сам добавляет к ним категорию "Все".
 * Выбирает картинки для заранее ожидаемых категорий.
 * Для остальных отображает картинку по умолчанию.
 */
export function CategorySelector({ category, setCategory, className, ...props }: CategorySelectorProps) {
    const { data, error, isPending, refresh } = useCategories();

    const scrollRef = useRef<HTMLDivElement>(null);

    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    // Отображает/прячет оверлеи со стрелками и полупрозрачным градиентом
    // которые также используется для плавного сокрытия категорий за краями контейнера
    function applyArrowButtons() {
        if (scrollRef.current === null) {
            return;
        }

        const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
        const SCROLL_THRESHOLD = 10;

        const leftDistance = scrollLeft;
        const rightDistance = scrollWidth - clientWidth - scrollLeft;

        setCanScrollLeft(leftDistance > SCROLL_THRESHOLD);
        setCanScrollRight(rightDistance > SCROLL_THRESHOLD);
    }

    // Эффект для перенастройки оверлеев при
    // изменении размеров контейнера
    useEffect(() => {
        if (scrollRef.current === null) {
            return;
        }

        const observer = new ResizeObserver(applyArrowButtons);

        observer.observe(scrollRef.current);

        return () => {
            observer.disconnect();
        }
    }, []);

    // Эффект для перенастройки оверлеев при
    // изменении количества категорий
    useEffect(() => {
        applyArrowButtons();
    }, [data?.length, isPending, error]);

    function scrollContainer(scrollSize: number) {
        if (scrollRef.current === null) {
            return;
        }

        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        scrollRef.current.scrollTo({
            left: scrollRef.current.scrollLeft + scrollSize,
            behavior: reducedMotion ? "instant" : "smooth",
        });
    }

    return (
        <div
            className={
                twMerge(`
                    relative overflow-hidden
                `, className)
            }
            { ...props }
        >
            <div
                className={`
                    w-full overflow-x-auto 
                    p-2
                    flex gap-x-1 sm:gap-x-2 justify-center-safe

                    scrollbar-thin scrollbar-thumb-ink/25 scrollbar-track-transparent 
                    pointer-coarse:not-any-pointer-fine:scrollbar-none
                    hover:scrollbar-thumb-ink/45
                `}
                ref={scrollRef}
                onScroll={applyArrowButtons}
            >
                {
                    (() => {
                        if (error !== null && !data?.length) {
                            return (
                                <ErrorState
                                    variant="horizontal"
                                    message="Не удалось загрузить категории"
                                    onRetry={refresh}
                                />
                            );
                        }

                        if (isPending) {
                            return (
                                Array.from(categoryImages.values()).map(imgUrl => {
                                    return <Skeleton className={categoryItemStyles} key={imgUrl} />
                                })
                            );
                        }

                        if (data === undefined || data.length === 0) {
                            return (
                                <ErrorState
                                    variant="horizontal"
                                    message="Нет доступных категорий"
                                    onRetry={refresh}
                                />
                            );
                        }

                        return (
                            [ "Все", ...data ].map(categoryItem => (
                                <Category
                                    key={categoryItem}
                                    className={categoryItemStyles}
                                    name={categoryItem}
                                    imgUrl={categoryImages.get(categoryItem) ?? unknownImage}
                                    isSelected={categoryItem === category}
                                    onClick={() => setCategory(categoryItem)}
                                />
                            ))
                        );
                    })()
                }
            </div>

            <ScrollOverlay
                direction="left"
                onScrollBy={scrollContainer}
                scrollSize={BUTTONS_SCROLL_SIZE}
                show={canScrollLeft}
            />

            <ScrollOverlay
                direction="right"
                onScrollBy={scrollContainer}
                scrollSize={BUTTONS_SCROLL_SIZE}
                show={canScrollRight}
            />
        </div>
    );
}