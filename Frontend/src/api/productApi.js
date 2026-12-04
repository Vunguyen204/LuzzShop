import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/products");

export const getProducts = async () => {
  const res = await axios.get(API_URL);
  return res.data;
};

export async function getCatalog(query, signal) {
  const { data } = await axios.get(`${API_URL}/catalog?${query}`, { signal });
  return data;
}

export async function getBestSellers(category, signal) {
  const { data } = await axios.get(`${API_URL}/best-sellers`, {
    params: category ? { category } : undefined,
    signal,
  });
  return data;
}
