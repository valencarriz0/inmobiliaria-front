import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig(({ command, mode }) => {
  const config = {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
  };

  if (command !== "build" || process.env.RENDER !== "true") return config;

  const { VITE_API_BASE_URL } = loadEnv(mode, process.cwd(), "VITE_");
  let url: URL;
  try {
    url = new URL(VITE_API_BASE_URL);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash
      || !["", "/api"].includes(url.pathname.replace(/\/+$/, ""))) {
      throw new Error();
    }
  } catch {
    throw new Error("VITE_API_BASE_URL debe contener la URL HTTPS del backend, con o sin /api.");
  }

  return {
    ...config,
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify(`${url.origin}/api`) },
  };
});
