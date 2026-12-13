// @vitest-environment node
/**
 * Kontraste der hellgoldenen Buttons in beiden Themes nach WCAG 2.2 AA.
 * Dark: dunkle Schrift direkt auf dem Gold (1.4.3, 4.5:1).
 * Light: weiße Schrift mit 1-px-Umriss; nach der Definition „contrast ratio“
 * (Note 5) zählt ein schmaler Umriss als Teil des Buchstabens, geprüft werden
 * deshalb Umriss gegen Gold und Weiß gegen Umriss. Rahmen und Icons nach 1.4.11.
 * Verläufe werden an jedem Farbstopp geprüft, es zählt der schlechteste.
 */
import { describe, expect, it } from 'vitest'
import { colorToken, type ThemeName } from '../tokens'

const TEXT = 4.5
const UI = 3

function stops(theme: ThemeName, name: string): string[] {
  const value = colorToken(theme, name)
  const hexes = value.match(/#[0-9a-f]{6}\b/gi)
  if (!hexes) throw new Error(`${name} (${theme}) hat keine deckende Hex-Farbe: ${value}`)
  return hexes
}

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function worst(theme: ThemeName, fg: string, bg: string): number {
  return Math.min(...stops(theme, fg).flatMap((f) => stops(theme, bg).map((b) => ratio(f, b))))
}

const dark: [string, string, string, number][] = [
  ['Schrift auf Gold', '--on-button', '--button-grad', TEXT],
  ['Schrift auf Gold (Hover)', '--on-button', '--button-grad-hover', TEXT],
  ['Icon auf Gold', '--on-button-icon', '--button-grad', TEXT],
  ['Icon auf Gold (Hover)', '--on-button-icon', '--button-grad-hover', TEXT],
  ['Goldfläche auf Seite', '--button-grad', '--primary-bg', UI],
  ['Goldfläche auf Karte', '--button-grad', '--card-bg', UI],
  ['Goldfläche auf Konsole', '--button-grad', '--console-bg', UI],
  ['Fokusring auf Seite', '--accent-primary', '--primary-bg', UI],
  ['Nav-Akzent (Partial) auf Leiste', '--accent-primary', '--secondary-bg', TEXT],
]

const light: [string, string, string, number][] = [
  ['Umriss auf Gold', '--on-button-stroke', '--button-grad', TEXT],
  ['Umriss auf Gold (Hover)', '--on-button-stroke', '--button-grad-hover', TEXT],
  ['Weiß auf Umriss', '--on-button', '--on-button-stroke', TEXT],
  ['Icon auf Gold', '--on-button-icon', '--button-grad', TEXT],
  ['Icon auf Gold (Hover)', '--on-button-icon', '--button-grad-hover', TEXT],
  ['Rahmen auf Seite', '--button-bg', '--primary-bg', UI],
  ['Rahmen auf Karte', '--button-bg', '--card-bg', UI],
  ['Rahmen auf Zweitfläche', '--button-bg', '--secondary-bg', UI],
  ['Rahmen auf Konsole', '--button-bg', '--console-bg', UI],
  ['Rahmen (Hover) auf Seite', '--button-bg-hover', '--primary-bg', UI],
  ['Fokusring auf Seite', '--accent-primary', '--primary-bg', UI],
  ['Nav-Akzent (Partial) auf Leiste', '--button-bg', '--primary-bg', TEXT],
]

describe('hellgoldene Buttons: Kontraste nach WCAG 2.2 AA', () => {
  describe('Dark-Theme', () => {
    it.each(dark)('%s', (_label, fg, bg, min) => {
      expect(worst('dark', fg, bg)).toBeGreaterThanOrEqual(min)
    })
  })

  describe('Light-Theme', () => {
    it.each(light)('%s', (_label, fg, bg, min) => {
      expect(worst('light', fg, bg)).toBeGreaterThanOrEqual(min)
    })
  })
})
