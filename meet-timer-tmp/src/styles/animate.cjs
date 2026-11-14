module.exports = function animatePlugin() {
  return function ({ addUtilities }) {
    addUtilities({
      '.no-scrollbar': {
        '-ms-overflow-style': 'none',
        'scrollbar-width': 'none',
      },
      '.no-scrollbar::-webkit-scrollbar': {
        display: 'none',
      },
    })
  }
}
