/** Tailwind の設定。使うクラスだけを先に作るため、原本を content に並べる */
module.exports = Object.assign({ content: ["./src/**/*.jsx", "./index.html", "./offline.html"] }, {
        theme: {
            extend: {
                colors: {
                    student: { 50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 400: '#fb923c', 500: '#f97316', 600: '#ea580c', 700: '#c2410c' },
                    teacher: { 50: '#fff1f2', 100: '#ffe4e6', 200: '#fecdd3', 400: '#fb7185', 500: '#f43f5e', 600: '#e11d48', 700: '#be123c' },
                    paper: '#fdfbf7',
                    genkoLine: 'rgba(46, 125, 50, 0.4)',
                    genkoStrong: 'rgba(46, 125, 50, 0.8)'
                },
                fontFamily: {
                    sans: ['"Zen Maru Gothic"', 'sans-serif'],
                    genko: ['"Shippori Mincho"', '"Zen Old Mincho"', 'serif'],
                    serif: ['"Shippori Mincho"', '"Zen Old Mincho"', 'serif'],
                },
                transitionProperty: {
                    'height': 'height',
                    'spacing': 'margin, padding',
                }
            }
        }
});
