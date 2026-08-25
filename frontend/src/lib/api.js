import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Surface entitlement (402) errors globally so any gated action opens the upgrade dialog.
api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error?.response?.status === 402 && error.response.data?.detail?.code) {
      window.dispatchEvent(new CustomEvent("ceq:upgrade", { detail: error.response.data.detail }));
    }
    return Promise.reject(error);
  }
);

export default api;
