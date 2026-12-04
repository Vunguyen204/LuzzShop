import { createContext, useContext } from "react";

export const ParentCategoriesContext = createContext([]);
export const useStoreCategories = () => useContext(ParentCategoriesContext);
export const useParentCategories = () => useStoreCategories().filter((category) => category.parent_id == null);
