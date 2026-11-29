import { createContext, useContext } from "react";

export const ParentCategoriesContext = createContext([]);
export const useParentCategories = () => useContext(ParentCategoriesContext);
