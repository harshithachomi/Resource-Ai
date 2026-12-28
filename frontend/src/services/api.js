import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('resourcetwin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== '/login') {
        sessionStorage.removeItem('resourcetwin_token');
        sessionStorage.removeItem('resourcetwin_user');
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Request failed. Verify the Flask backend and MySQL connection.') {
  if (!err?.response) {
    return 'Backend API unavailable. Ensure the Flask server is running on port 5000 and MySQL is connected.';
  }
  return err.response.data?.error || err.response.data?.message || fallback;
}

export default api;
