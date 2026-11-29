import axios from "axios";

export const api = axios.create({ baseURL: "http://localhost:7000" });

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
