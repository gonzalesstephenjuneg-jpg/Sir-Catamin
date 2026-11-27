tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['Inter', 'system-ui', 'sans-serif'],
            serif: ['Playfair Display', 'Georgia', 'serif'],
            display: ['Cinzel', 'Playfair Display', 'serif'],
            mono: ['JetBrains Mono', 'monospace'],
          },
          colors: {
            gold: {
              200: '#F5E6BE',
              300: '#EAD08A',
              400: '#DFBE6B',
              500: '#C9A14A',
              600: '#9E7B32',
              700: '#6E5320',
              800: '#4A3714',
              900: '#2E220D',
            },
            espresso: {
              800: '#241D15',
              900: '#19140E',
              950: '#100D09',
            }
          }
        }
      }
    };
