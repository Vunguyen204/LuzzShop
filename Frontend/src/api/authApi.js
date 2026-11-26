import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/auth");

export const register = async (data) => {
  return axios.post(
    `${API_URL}/register`,
    data
  );
};

export const login = async (data) => {
  return axios.post(
    `${API_URL}/login`,
    data
  );
};
