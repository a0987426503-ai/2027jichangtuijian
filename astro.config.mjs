import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import siteData from "./src/data/site.json" with { type: "json" };

export default defineConfig({
  site: siteData.domain,
  output: "static",
  trailingSlash: "always",
  vite: {
    plugins: [tailwindcss()],
  },
});
