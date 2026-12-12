import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: {
      obsidian: { 950:"#05060a",900:"#0a0c14",850:"#0e1120",800:"#12162a",700:"#1a1f3a",600:"#252c52" },
      aime: { violet:"#7c5cff", blue:"#38b6ff", emerald:"#2ee6a8", gold:"#ffc24d", rose:"#ff5c8a" }
    },
    fontFamily: { sans: ["Inter","system-ui","sans-serif"] },
    boxShadow: { glow: "0 0 40px rgba(124,92,255,.35)" }
  }},
  plugins: []
};
export default config;
