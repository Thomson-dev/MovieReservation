// Each poster gets a background colour and a pattern ("motif").
// They're picked from the movie's id, so the same movie always looks the same,
// even before (or without) its posterUrl image loading.
const PALETTES = [
  { bg: '#16213f', ink: '#ff4b1f' }, // navy / signal red
  { bg: '#123a3a', ink: '#ffffff' }, // teal / white
  { bg: '#3a1712', ink: '#f08a6c' }, // rust / salmon
  { bg: '#3d3212', ink: '#e8b84a' }, // olive / gold
  { bg: '#33224f', ink: '#ffffff' }, // purple / white
  { bg: '#1c1c1f', ink: '#ff4b1f' }, // charcoal / signal red
  { bg: '#4a2510', ink: '#e8b84a' }, // brown / gold
  { bg: '#1d3a28', ink: '#a8e0bd' }, // forest / mint
] as const

export type Motif = 'rings' | 'dots' | 'bars' | 'sun'
const MOTIFS: Motif[] = ['rings', 'dots', 'bars', 'sun']

// A tiny string hash. Not for security, just to turn an id into a stable number.
function hash(text: string) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function posterStyle(movieId: string) {
  const h = hash(movieId)
  return { palette: PALETTES[h % PALETTES.length], motif: MOTIFS[Math.floor(h / PALETTES.length) % MOTIFS.length] }
}
