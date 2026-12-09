/** @type {import('tailwindcss').Config} */
const c = (v) => `hsl(var(--${v}) / <alpha-value>)`;
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: c("background"), foreground: c("foreground"), card: c("card"),
        primary: { DEFAULT: c("primary"), foreground: c("primary-foreground"), soft: c("primary-soft") },
        secondary: { DEFAULT: c("secondary"), foreground: c("secondary-foreground") },
        muted: { DEFAULT: c("muted"), foreground: c("muted-foreground") },
        accent: { DEFAULT: c("accent"), soft: c("accent-soft") },
        destructive: c("destructive"), border: c("border"), success: c("success"), ink: c("ink"),
      },
      fontFamily: {
        display: ["Plus Jakarta Sans", "Noto Sans Devanagari", "system-ui", "sans-serif"],
        body: ["Plus Jakarta Sans", "Noto Sans Devanagari", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px hsl(190 30% 20% / 0.04), 0 4px 16px -4px hsl(190 30% 20% / 0.08)",
        lift: "0 2px 4px hsl(190 30% 20% / 0.06), 0 12px 32px -8px hsl(190 30% 20% / 0.16)",
      },
      borderRadius: { "2xl": "1.1rem", "3xl": "1.5rem" },
    },
  },
  plugins: [],
};
