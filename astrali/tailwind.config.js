/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./src/**/*.{js,jsx,ts,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                space: {
                    DEFAULT: '#0a0a0a',
                    light: '#1a1a1a',
                    lighter: '#2a2a2a',
                    dark: '#050505', // Deepest background
                },
                cosmic: {
                    violet: '#8b5cf6',
                    pink: '#ec4899',
                    glow: '#a855f7', // Lighter violet for glows
                },
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
                serif: ['Playfair Display', 'serif'],
            },
            backgroundImage: {
                'radial-glow': 'radial-gradient(circle at center, rgba(168, 85, 247, 0.15) 0%, rgba(10, 10, 10, 0) 70%)',
                'card-gradient': 'linear-gradient(180deg, rgba(26, 26, 26, 0.8) 0%, rgba(10, 10, 10, 0.9) 100%)',
                'vibration-gradient': 'linear-gradient(135deg, rgba(26, 26, 26, 1) 0%, rgba(88, 28, 135, 0.2) 100%)',
            },
            dropShadow: {
                'glow': '0 0 10px rgba(168, 85, 247, 0.5)',
                'glow-sm': '0 0 5px rgba(168, 85, 247, 0.3)',
            },
            boxShadow: {
                'inner-glow': 'inset 0 0 20px rgba(168, 85, 247, 0.1)',
            }
        },
    },
    plugins: [],
}
