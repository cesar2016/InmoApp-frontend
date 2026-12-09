import axios from 'axios';

// Use `VITE_API_URL` if defined, otherwise default to local development port seen in terminal (8191)
const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8191/api';

const api = axios.create({
  baseURL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Modo soporte SuperAdmin: selecciona la inmobiliaria activa vía header
  const activeAgencyId = localStorage.getItem('active_agency_id');
  if (activeAgencyId) {
    config.headers['X-Agency-Id'] = activeAgencyId;
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    config.headers['X-Agency-Host'] = window.location.hostname;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const code = data?.code;

    if (code === 'payment_expired') {
      localStorage.removeItem('token');
      localStorage.removeItem('active_agency_id');
      localStorage.removeItem('active_agency_cache');
      localStorage.removeItem('user_agency_cache');
      window.dispatchEvent(
        new CustomEvent('app:blocked', {
          detail: {
            message:
              data?.message ||
              'Su periodo de prueba GRATUITO ha caducado, póngase en contacto con el Server Administrator',
            code: 'payment_expired',
          },
        })
      );
    } else if (status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('active_agency_id');
      localStorage.removeItem('active_agency_cache');
      localStorage.removeItem('user_agency_cache');
    }

    return Promise.reject(error);
  }
);

export default api;
