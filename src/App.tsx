import { useState } from "react";
import { Brand } from "./components/Brand";
import { SearchInput } from "./components/SearchInput";
import { CartButton } from "./components/CartButton";
import { CategorySelector } from "./components/CategorySelector";

function App() {
    const [ search, setSearch ] = useState("");
    const [ category, setCategory ] = useState("Все");

	return (
        <>
            <header
                className="
                    max-w-350 mx-auto p-4 grid items-center gap-x-4 gap-y-5
                    grid-cols-[auto_auto] [grid-template-areas:'logo_cartBtn'_'search_search']

                    md:gap-x-10
                    md:grid-cols-[auto_minmax(0,1fr)_auto] md:[grid-template-areas:'logo_search_cartBtn']
                "
            >
                <Brand className="[grid-area:logo] justify-self-start" />

                <SearchInput
                    wrapperClassName="[grid-area:search]"
                    search={search}
                    setSearch={setSearch}
                    placeholder="Поиск товаров"
                    aria-label="Поиск товаров"
                />

                <CartButton className="[grid-area:cartBtn] justify-self-end" cartSize={999} />
            </header>

            <section>
                <CategorySelector category={category} setCategory={setCategory} />
            </section>
        </>
	);
}

export default App;
