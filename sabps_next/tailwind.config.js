/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
        "./pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                fuji: {
                    red: '#E60012',      // Passion Red
                    blue: '#00529B',     // Corporate Blue
                    charcoal: '#2D323E', // Text
                    bg: '#F4F6F8',       // App Background
                    panel: '#F4F6F8',    // Panel Background
                    light: '#FFFFFF',    // White
                    grey: '#64748B',     // Inactive Icon
                }
            }
        },
    },
    plugins: [],
}
