/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bull: '#ef4444',    // 牛证 - 红色（看涨暖色）
        bear: '#3b82f6',    // 熊证 - 蓝色（看跌冷色）
        call: '#f97316',    // 认购轮 - 橙色（看涨暖色）
        put: '#8b5cf6',     // 认沽轮 - 紫色（看跌冷色）
      },
    },
  },
  plugins: [],
};
