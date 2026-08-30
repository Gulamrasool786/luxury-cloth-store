import axios from "axios";

const API_BASE_URL = String(
  import.meta.env
    .VITE_API_BASE_URL ||
    import.meta.env
      .VITE_API_URL ||
    "http://localhost:5000/api"
).replace(/\/+$/, "");

const api = axios.create({
  baseURL:
    API_BASE_URL,

  timeout:
    120000,
});

api.interceptors.request.use(
  (config) => {
    try {
      const storedAuth =
        localStorage.getItem(
          "elegance-auth"
        );

      if (storedAuth) {
        const parsedAuth =
          JSON.parse(
            storedAuth
          );

        const token =
          parsedAuth?.state
            ?.token;

        if (token) {
          config.headers =
            config.headers ||
            {};

          config.headers.Authorization =
            `Bearer ${token}`;
        }
      }
    } catch (error) {
      console.error(
        "Authentication storage could not be read:",
        error
      );
    }

    return config;
  },

  (error) =>
    Promise.reject(
      error
    )
);

export default api;