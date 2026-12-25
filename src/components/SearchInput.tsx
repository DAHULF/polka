import { type ComponentProps, useRef } from "react";
import { Search, X } from "lucide-react"
import { Button } from "./ui/Button";
import { twMerge } from "tailwind-merge";

// Удаляем из ComponentProps свойства, управляемые самим компонентом
type SearchInputProps = {
    search: string;
    setSearch: (search: string) => void;
    wrapperClassName?: string;
} & Omit<ComponentProps<"input">, "value" | "onChange" | "ref">;

/**
 * Компонент управляемого input-поля поиска.
 */
export function SearchInput({ search, setSearch, className, wrapperClassName, ...props }: SearchInputProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    function onClearSearch() {
        setSearch("");
        inputRef.current?.focus();
    }

    return (
        <div className={twMerge("relative min-w-0", wrapperClassName)}>
            <Search className="
                absolute left-4 top-1/2 -translate-y-1/2
                size-6 text-ink/60 pointer-events-none
            " />

            <input 
                className={
                    twMerge(`
                        w-full h-12 pl-12 pr-14 rounded-lg
                        bg-muted/25 hover:bg-muted/35 active:bg-muted/45  
                        focus:bg-muted/35 focus:outline-2 focus:outline-ink
                        focus-visible:bg-muted/35 focus-visible:outline-2 focus-visible:outline-ink
                        motion-safe:transition-colors motion-safe:duration-200
                    `, className)
                }
                ref={inputRef}
                type="text"
                name="search"
                value={search}
                onChange={event => setSearch(event.currentTarget.value)}
                { ...props }
            />

            {
                search.length !== 0 && 
                <Button
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg"
                    variant="ghost"
                    size="icon"
                    aria-label="Очистить поиск"
                    onClick={onClearSearch}
                >
                    <X />
                </Button> 
            }
        </div>
    );
}