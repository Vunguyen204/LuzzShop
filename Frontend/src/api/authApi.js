import axios from "axios";
import { apiUrl } from "../config/api";

const API_URL = apiUrl("/api/auth");
export const changePassword = (data, signal) => axios.patch(`${API_URL}/password`, data, { signal });

export async function submitPasswordRecovery(path, body, signal) {
  const response = await fetch(`${API_URL}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    referrerPolicy: "no-referrer",
    signal,
  });
  return { ok: response.ok, data: await response.json() };
}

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
