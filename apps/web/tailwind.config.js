/** @type {import('tailwindcss').Config} */
const config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      boxShadow: {
        panel: "0 20px 60px rgba(0, 0, 0, 0.28)"
      },
      colors: {
        ink: "#081317",
        surf: "#102229",
        ember: "#ff8b3d",
        mint: "#59d0c5",
        sand: "#f4ecdd"
      },
      backgroundImage: {
        grain:
          "radial-gradient(circle at 10% 20%, rgba(255, 139, 61, 0.14), transparent 28%), radial-gradient(circle at 88% 12%, rgba(89, 208, 197, 0.12), transparent 26%), linear-gradient(135deg, rgba(255,255,255,0.02), transparent)"
      },
      keyframes: {
        drift: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" }
        },
        pulseGlow: {
          "0%, 100%": { boxShadow: "0 0 0 rgba(255, 139, 61, 0)" },
          "50%": { boxShadow: "0 0 40px rgba(255, 139, 61, 0.18)" }
        }
      },
      animation: {
        drift: "drift 5s ease-in-out infinite",
        pulseGlow: "pulseGlow 3s ease-in-out infinite"
      }
    }
  },
  plugins: []
};

export default config;
