import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    // /api ki calls backend (port 4000) ko jayengi, CORS ka masla nahi aayega
    proxy: { "/api": "http://localhost:4000" },
  },
});