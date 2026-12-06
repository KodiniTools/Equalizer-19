// @vitest-environment node
/**
 * Kontraste der hellen Konsole (Light-Theme) nach WCAG 2.2 AA:
 * Text 4.5:1 (1.4.3), Bedienelemente und bedeutungstragende Grafik 3:1 (1.4.11).
 * Verläufe werden an jedem Farbstopp geprüft, es zählt der schlechteste.
 */
import { describe, expect, it } from 'vitest'
import { colorToken } from '../tokens'

const TEXT = 4.5
const UI = 3

/** Alle Hex-Farben eines Token-Werts (eine Farbe oder die Stopps eines Verlaufs). */
function stops(name: string): string[] {
  const value = colorToken('light', name)
  const hexes = value.match(/#[0-9a-f]{6}\b/gi)
  if (!hexes) throw new Error(`${name} hat keine deckende Hex-Farbe: ${value}`)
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

/** Schlechtester Kontrast zwischen allen Stopps von Vorder- und Hintergrund. */
function worst(fg: string, bg: string): number {
  return Math.min(...stops(fg).flatMap((f) => stops(bg).map((b) => ratio(f, b))))
}

const cases: [string, string, string, number][] = [
  // Text auf Konsole, Tasten, Bildschirm und Frequenzleiste
  ['Konsolentext', '--console-text', '--console-bg', TEXT],
  ['Konsolentext auf Taste', '--console-text', '--console-btn', TEXT],
  ['gedämpfter Text', '--console-muted', '--console-bg', TEXT],
  ['gedämpfter Text auf Taste', '--console-muted', '--console-btn', TEXT],
  ['Achsenbeschriftung', '--console-muted', '--screen-bg', TEXT],
  ['gedämpfter Text auf Leiste', '--console-muted', '--plate-strip', TEXT],
  ['Gold als Text (Shuffle/Repeat an)', '--console-gold', '--console-btn', TEXT],
  ['Gold auf Leiste (Repeat-1)', '--console-gold', '--plate-strip', TEXT],
  ['Frequenzlabel', '--plate-label', '--plate-strip', TEXT],
  // Bedienelemente und Grafik
  ['Tastenrand auf Konsole', '--console-btn-border', '--console-bg', UI],
  ['Tastenrand auf Taste', '--console-btn-border', '--console-btn', UI],
  ['Fokusrahmen', '--console-gold', '--console-bg', UI],
  ['Kurve Anhebung', '--console-gold', '--screen-bg', UI],
  ['Kurve Absenkung', '--console-cut', '--screen-bg', UI],
  ['Rand von Bildschirm und Pegelspur', '--screen-border', '--console-bg', UI],
  ['Drehregler-Wertbogen auf Schiene', '--knob-solid', '--rail-dark', UI],
  ['Drehregler-Wertbogen auf Panel', '--knob-solid', '--card-bg', UI],
  ['Schienenfüllung (Verlauf)', '--rail-blue', '--rail-dark', UI],
  ['Bandschiene', '--rail-blue-solid', '--rail-dark', UI],
]

describe('helle Konsole: Kontraste nach WCAG 2.2 AA', () => {
  it.each(cases)('%s', (_label, fg, bg, min) => {
    expect(worst(fg, bg)).toBeGreaterThanOrEqual(min)
  })
})
