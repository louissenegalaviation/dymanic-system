/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Louis Senegal Aviation brand colors
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        secondary: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
        },
        accent: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        // Heat map specific colors
        heat: {
          0: '#f8fafc',   // Very Low - Light Gray
          25: '#38bdf8',  // Low - Light Blue  
          50: '#f59e0b',  // Medium - Orange
          75: '#f97316',  // High - Red-Orange
          100: '#ef4444', // Very High - Red
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-slow': 'bounce 2s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': {
            opacity: '0',
            transform: 'translateY(10px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
        slideUp: {
          '0%': {
            transform: 'translateY(20px)',
            opacity: '0',
          },
          '100%': {
            transform: 'translateY(0)',
            opacity: '1',
          },
        },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
      },
      maxWidth: {
        '8xl': '88rem',
        '9xl': '96rem',
      },
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      },
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        'heat-0': '0 0 0 1px #f1f5f9',
        'heat-25': '0 0 0 2px #38bdf8, 0 2px 4px rgba(56, 189, 248, 0.1)',
        'heat-50': '0 0 0 2px #f59e0b, 0 4px 6px rgba(245, 158, 11, 0.2)',
        'heat-75': '0 0 0 2px #f97316, 0 4px 8px rgba(249, 115, 22, 0.3)',
        'heat-100': '0 0 0 2px #ef4444, 0 6px 12px rgba(239, 68, 68, 0.4)',
      },
      gridTemplateColumns: {
        '7': 'repeat(7, minmax(0, 1fr))',
        'calendar': 'repeat(7, minmax(40px, 1fr))',
      },
      screens: {
        'xs': '475px',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    // Custom plugin for heat map utilities
    function({ addUtilities, theme, e }) {
      const heatLevels = [0, 25, 50, 75, 100];
      const heatUtilities = {};

      heatLevels.forEach(level => {
        heatUtilities[`.${e(`heat-${level}`)}`] = {
          backgroundColor: theme(`colors.heat.${level}`),
          boxShadow: theme(`boxShadow.heat-${level}`),
        };
      });

      addUtilities(heatUtilities);
    },
    // Custom plugin for traffic indicators
    function({ addComponents, theme }) {
      addComponents({
        '.traffic-indicator': {
          '@apply inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium': {},
        },
        '.traffic-indicator.very-low': {
          backgroundColor: theme('colors.gray.100'),
          color: theme('colors.gray.800'),
        },
        '.traffic-indicator.low': {
          backgroundColor: theme('colors.blue.100'),
          color: theme('colors.blue.800'),
        },
        '.traffic-indicator.medium': {
          backgroundColor: theme('colors.yellow.100'),
          color: theme('colors.yellow.800'),
        },
        '.traffic-indicator.high': {
          backgroundColor: theme('colors.orange.100'),
          color: theme('colors.orange.800'),
        },
        '.traffic-indicator.very-high': {
          backgroundColor: theme('colors.red.100'),
          color: theme('colors.red.800'),
        },
      });
    },
  ],
}