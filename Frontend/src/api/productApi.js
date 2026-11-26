import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/products");

export const getProducts = async () => {
  const res = await axios.get(API_URL);
  return res.data;
};
