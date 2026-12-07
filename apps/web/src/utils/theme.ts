/**
 * Theme Manager for Smik Party
 * Supports preset themes, a user-customizable theme, dynamic CSS variable
 * switching, and persistent local storage.
 */

export type PresetThemeId =
  | 'retro'
  | 'dark'
  | 'cyberpunk'
  | 'emerald'
  | 'crimson'
  | 'amber'
  | 'ocean'
  | 'sunset'

export type ThemeId = PresetThemeId | 'custom'

export interface ThemeOption {
  id: PresetThemeId
  name: string
  color: string
  icon: string
}

export interface CustomThemeConfig {
  accent: string
  accent2: string
  bgPrimary: string
  bgCard: string
  textPrimary: string
}

export const DEFAULT_CUSTOM_THEME: CustomThemeConfig = {
  accent: '#3b82f6',
  accent2: '#0ea5e9',
  bgPrimary: '#080c14',
  bgCard: '#111b2e',
  textPrimary: '#e8eef8',
}

export const PRESET_THEME_PALETTES: Record<PresetThemeId, CustomThemeConfig> = {
  retro: {
    accent: '#3b82f6',
    accent2: '#0ea5e9',
    bgPrimary: '#080c14',
    bgCard: '#111b2e',
    textPrimary: '#e8eef8',
  },
  dark: {
    accent: '#8b5cf6',
    accent2: '#06b6d4',
    bgPrimary: '#09090b',
    bgCard: '#18181b',
    textPrimary: '#fafafa',
  },
  cyberpunk: {
    accent: '#ec4899',
    accent2: '#06b6d4',
    bgPrimary: '#0c0414',
    bgCard: '#1e0b33',
    textPrimary: '#fdf2f8',
  },
  emerald: {
    accent: '#10b981',
    accent2: '#14b8a6',
    bgPrimary: '#04100c',
    bgCard: '#0d281f',
    textPrimary: '#ecfdf5',
  },
  crimson: {
    accent: '#ef4444',
    accent2: '#f97316',
    bgPrimary: '#120608',
    bgCard: '#280f14',
    textPrimary: '#fef2f2',
  },
  amber: {
    accent: '#f59e0b',
    accent2: '#eab308',
    bgPrimary: '#110d05',
    bgCard: '#261e0c',
    textPrimary: '#fffbeb',
  },
  ocean: {
    accent: '#06b6d4',
    accent2: '#3b82f6',
    bgPrimary: '#041018',
    bgCard: '#0c2434',
    textPrimary: '#ecfeff',
  },
  sunset: {
    accent: '#f97316',
    accent2: '#ec4899',
    bgPrimary: '#130914',
    bgCard: '#2a142d',
    textPrimary: '#fff7ed',
  },
}

export const AVAILABLE_THEMES: ThemeOption[] = [
  { id: 'retro', name: 'Néo-Arcade', color: '#3b82f6', icon: '🎮' },
  { id: 'dark', name: 'Dark Zinc', color: '#8b5cf6', icon: '🌙' },
  { id: 'cyberpunk', name: 'Cyberpunk', color: '#ec4899', icon: '⚡' },
  { id: 'emerald', name: 'Émeraude', color: '#10b981', icon: '🌿' },
  { id: 'crimson', name: 'Pourpre', color: '#ef4444', icon: '🔥' },
  { id: 'amber', name: 'Ambre', color: '#f59e0b', icon: '✨' },
  { id: 'ocean', name: 'Abysses', color: '#06b6d4', icon: '🌊' },
  { id: 'sunset', name: 'Crépuscule', color: '#f97316', icon: '🌅' },
]

const THEME_STORAGE_KEY = 'smik_theme'
const CUSTOM_THEME_STORAGE_KEY = 'smik_custom_theme'

const CUSTOM_CSS_VAR_KEYS = [
  '--color-bg-primary',
  '--color-bg-secondary',
  '--color-bg-card',
  '--color-bg-card-hover',
  '--color-bg-elevated',
  '--color-border',
  '--color-border-hover',
  '--color-text-primary',
  '--color-text-secondary',
  '--color-text-muted',
  '--color-accent',
  '--color-accent-hover',
  '--color-accent-dark',
  '--color-accent-subtle',
  '--color-accent-glow',
  '--color-accent2',
  '--color-accent2-glow',
] as const

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

function normalizeHex(value: string, fallback: string): string {
  return HEX_COLOR_RE.test(value) ? value.toLowerCase() : fallback
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return [r, g, b]
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [rA, gA, bA] = hexToRgb(hexA)
  const [rB, gB, bB] = hexToRgb(hexB)
  const w = Math.max(0, Math.min(1, weightB))
  const r = Math.round(rA * (1 - w) + rB * w)
  const g = Math.round(gA * (1 - w) + gB * w)
  const b = Math.round(bA * (1 - w) + bB * w)
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`
}

function sanitizeCustomConfig(raw: Partial<CustomThemeConfig> | null | undefined): CustomThemeConfig {
  return {
    accent: normalizeHex(raw?.accent ?? '', DEFAULT_CUSTOM_THEME.accent),
    accent2: normalizeHex(raw?.accent2 ?? '', DEFAULT_CUSTOM_THEME.accent2),
    bgPrimary: normalizeHex(raw?.bgPrimary ?? '', DEFAULT_CUSTOM_THEME.bgPrimary),
    bgCard: normalizeHex(raw?.bgCard ?? '', DEFAULT_CUSTOM_THEME.bgCard),
    textPrimary: normalizeHex(raw?.textPrimary ?? '', DEFAULT_CUSTOM_THEME.textPrimary),
  }
}

export function buildCustomCssVars(config: CustomThemeConfig): Record<string, string> {
  const clean = sanitizeCustomConfig(config)
  const [accR, accG, accB] = hexToRgb(clean.accent)
  const [acc2R, acc2G, acc2B] = hexToRgb(clean.accent2)
  const [txtR, txtG, txtB] = hexToRgb(clean.textPrimary)

  return {
    '--color-bg-primary': clean.bgPrimary,
    '--color-bg-secondary': mixHex(clean.bgPrimary, clean.bgCard, 0.45),
    '--color-bg-card': clean.bgCard,
    '--color-bg-card-hover': mixHex(clean.bgCard, '#ffffff', 0.06),
    '--color-bg-elevated': mixHex(clean.bgCard, '#ffffff', 0.11),
    '--color-border': `rgba(${accR}, ${accG}, ${accB}, 0.22)`,
    '--color-border-hover': `rgba(${accR}, ${accG}, ${accB}, 0.45)`,
    '--color-text-primary': clean.textPrimary,
    '--color-text-secondary': `rgba(${txtR}, ${txtG}, ${txtB}, 0.72)`,
    '--color-text-muted': `rgba(${txtR}, ${txtG}, ${txtB}, 0.45)`,
    '--color-accent': clean.accent,
    '--color-accent-hover': mixHex(clean.accent, '#ffffff', 0.22),
    '--color-accent-dark': mixHex(clean.accent, '#000000', 0.28),
    '--color-accent-subtle': `rgba(${accR}, ${accG}, ${accB}, 0.14)`,
    '--color-accent-glow': `rgba(${accR}, ${accG}, ${accB}, 0.34)`,
    '--color-accent2': clean.accent2,
    '--color-accent2-glow': `rgba(${acc2R}, ${acc2G}, ${acc2B}, 0.25)`,
  }
}

type ThemeListener = (theme: ThemeId) => void

const VALID_PRESET_IDS = new Set<string>(AVAILABLE_THEMES.map(t => t.id))

class ThemeManager {
  private currentTheme: ThemeId = 'retro'
  private customTheme: CustomThemeConfig = { ...DEFAULT_CUSTOM_THEME }
  private hasCustomSaved = false
  private listeners: Set<ThemeListener> = new Set()

  constructor() {
    if (typeof window !== 'undefined') {
      const storedCustom = localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)
      if (storedCustom) {
        try {
          this.customTheme = sanitizeCustomConfig(JSON.parse(storedCustom))
          this.hasCustomSaved = true
        } catch {
          this.customTheme = { ...DEFAULT_CUSTOM_THEME }
        }
      }

      const stored = localStorage.getItem(THEME_STORAGE_KEY)
      if (stored && (VALID_PRESET_IDS.has(stored) || stored === 'custom')) {
        this.currentTheme = stored as ThemeId
      }
      this.applyTheme(this.currentTheme)
    }
  }

  public getTheme(): ThemeId {
    return this.currentTheme
  }

  public getCustomTheme(): CustomThemeConfig {
    return { ...this.customTheme }
  }

  public hasSavedCustomTheme(): boolean {
    return this.hasCustomSaved
  }

  public setTheme(theme: ThemeId): void {
    this.currentTheme = theme
    this.applyTheme(theme)
    if (typeof window !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    }
    this.notify()
  }

  public setCustomTheme(config: CustomThemeConfig, activate = true): void {
    this.customTheme = sanitizeCustomConfig(config)
    this.hasCustomSaved = true
    if (typeof window !== 'undefined') {
      localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(this.customTheme))
    }
    if (activate) {
      this.setTheme('custom')
    } else if (this.currentTheme === 'custom') {
      this.applyTheme('custom')
      this.notify()
    } else {
      this.notify()
    }
  }

  public resetCustomTheme(): void {
    this.customTheme = { ...DEFAULT_CUSTOM_THEME }
    this.hasCustomSaved = false
    if (typeof window !== 'undefined') {
      localStorage.removeItem(CUSTOM_THEME_STORAGE_KEY)
    }
    if (this.currentTheme === 'custom') {
      this.setTheme('retro')
    } else {
      this.notify()
    }
  }

  public cycleTheme(): ThemeId {
    const ids: ThemeId[] = AVAILABLE_THEMES.map(t => t.id)
    if (this.hasCustomSaved || this.currentTheme === 'custom') {
      ids.push('custom')
    }
    const nextIdx = (ids.indexOf(this.currentTheme) + 1) % ids.length
    const nextTheme = ids[nextIdx]
    this.setTheme(nextTheme)
    return nextTheme
  }

  public subscribe(listener: ThemeListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach(fn => fn(this.currentTheme))
  }

  private applyTheme(theme: ThemeId): void {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    root.setAttribute('data-theme', theme)

    if (theme === 'custom') {
      const vars = buildCustomCssVars(this.customTheme)
      for (const [prop, val] of Object.entries(vars)) {
        root.style.setProperty(prop, val)
      }
    } else {
      for (const prop of CUSTOM_CSS_VAR_KEYS) {
        root.style.removeProperty(prop)
      }
    }
  }
}

export const themeManager = new ThemeManager()
