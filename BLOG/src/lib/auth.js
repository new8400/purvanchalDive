import axios from "axios";

const apiBaseURL = (
  import.meta.env.VITE_API_URL || "https://purvanchal-dive.vercel.app"
).replace(/\/+$/, "");

export const api = axios.create({ baseURL: apiBaseURL });

api.interceptors.request.use((config) => {
  const adminToken = localStorage.getItem("adminToken");
  const userToken = localStorage.getItem("userToken");

  if (adminToken) {
    config.headers.Authorization = `Bearer ${adminToken}`;
  } else if (userToken) {
    config.headers.Authorization = `Bearer ${userToken}`;
  }

  return config;
});

export function clearUserAuth() {
  localStorage.removeItem("userToken");
  localStorage.removeItem("userData");
}

export function clearAdminAuth() {
  localStorage.removeItem("adminToken");
  localStorage.removeItem("adminUser");
}

export function clearAllAuth() {
  clearUserAuth();
  clearAdminAuth();
}

export function isAdminAuthenticated() {
  return Boolean(localStorage.getItem("adminToken"));
}

export function isUserAuthenticated() {
  return Boolean(localStorage.getItem("userToken"));
}
