import { useState } from "react";
import { Brand } from "./components/Brand";
import { SearchInput } from "./components/SearchInput";
import { CartButton } from "./components/Cart";
import { CartItemControls } from "./components/Cart";
import { CategorySelector } from "./components/CategorySelector";
import { ProductCatalog } from "./components/ProductCatalog";
import { twMerge } from "tailwind-merge";

const containerStyles = "max-w-300 mx-auto px-6 py-2";

/**
 * Корневой компонент приложения.
 *
 * @remarks
 * Управляет параметрами фильтрации каталога и текущей страницей.
 * При изменении параметров фильтрации сбрасывает номер страницы до первой.
 *
 * Связывает компоненты каталога и корзины, передавая каталогу
 * элементы управления количеством товара в корзине.
 */
export function App() {
    const [ search, setSearch ] = useState("");
    const [ category, setCategory ] = useState("Все");
    const [ currentPage, setCurrentPage ] = useState(1);

    /**
     * Обновляет параметр фильтрации и сбрасывает текущую страницу.
     */
    function changeState<TState>(changer: (value: TState) => void, value: TState) {
        changer(value);
        setCurrentPage(1);
    }

	return (
        <>
            <header
                className={
                    twMerge(`
                        grid items-center gap-x-4 gap-y-5
                        grid-cols-[auto_auto] [grid-template-areas:'logo_cartBtn'_'search_search']

                        md:gap-x-10
                        md:grid-cols-[auto_minmax(0,1fr)_auto] md:[grid-template-areas:'logo_search_cartBtn']
                    `, containerStyles)
                }
            >
                <Brand className="[grid-area:logo] justify-self-start" />

                <SearchInput
                    wrapperClassName="[grid-area:search]"
                    search={search}
                    setSearch={(search) => changeState(setSearch, search)}
                    placeholder="Поиск товаров"
                    aria-label="Поиск товаров"
                />

                <CartButton className="[grid-area:cartBtn] justify-self-end" />
            </header>

            <main className={containerStyles}>
                <CategorySelector
                    className="pb-4"
                    category={category}
                    setCategory={
                        (newCategory) => {
                            if (category === newCategory) {
                                return;
                            }

                            changeState(setCategory, newCategory)
                        }
                    }
                />
                
                <ProductCatalog
                    className="pb-12"
                    filterInputParams={{
                        search: search.trim() === "" ? null : search,
                        category: category === "Все" ? null : category,
                        currentPage,
                    }}
                    onPageChange={setCurrentPage}
                    renderProductAction={productId => <CartItemControls productId={productId} />}
                />
            </main>
        </>
	);
}
