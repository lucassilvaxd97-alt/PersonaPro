export const ritmaTheme = {
  colors: {
    // Superfícies e Fundos
    background: '#F7F8F5',        // Fundo off-white principal das telas
    surface: '#FFFFFF',           // Cards brancos elevados
    surfaceMuted: '#EEF1EA',      // Containers suaves e badges neutros
    surfaceTint: '#EBF1E4',       // Cards com destaque verde claro (ex: peso, atalho IA)
    tabBar: '#FFFFFF',            // Fundo da barra inferior

    // Identidade Principal (Verde Floresta + Verde Lima)
    forest: '#14291D',            // Card herói ("Treino de hoje", "A rotina mudou?")
    forestElevated: '#1D3A29',    // Elementos internos sobre o card escuro
    lime: '#D4FA70',              // Botões primários ("Começar treino") e pílula da aba ativa
    limeDark: '#B8E34B',          // Estado pressionado (activeOpacity / pressed)

    // Tipografia
    textPrimary: '#111A14',       // Títulos principais e valores numéricos
    textSecondary: '#5A665E',     // Subtítulos e descrições
    textMuted: '#8B968F',         // Labels pequenos (ex: "SEXTA, 11 DE DEZEMBRO")
    textOnForest: '#FFFFFF',      // Texto branco sobre fundo #14291D
    textOnForestMuted: '#A8B8AE', // Subtítulo sobre fundo #14291D
    textOnLime: '#111A14',        // Texto escuro de alto contraste sobre o verde-lima

    // Bordas e Estados
    border: '#E3E7DE',
    borderStrong: '#CFD6C8',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
  },

  radius: {
    sm: 10,
    md: 16,
    lg: 22,
    xl: 28,
    pill: 999,
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 20,
    xl: 24,
  },

  shadows: {
    card: {
      shadowColor: '#14291D',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
      elevation: 2,
    },
    forestHero: {
      shadowColor: '#14291D',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.16,
      shadowRadius: 20,
      elevation: 6,
    },
  },
} as const;

export type RitmaTheme = typeof ritmaTheme;