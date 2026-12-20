// Every colour and the font the webapp draws with. Use a name from here; add a new role here
// rather than writing a hex value in drawing or UI code. CSS gets them as --variables.
export const theme = {
  font: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  bg: "#10141c",
  panel: "#1a2030",
  text: "#e6e9ef",
  muted: "#8a93a6",
  accent: "#e8b04a",
};

export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const [name, value] of Object.entries(theme)) root.style.setProperty(`--${name}`, value);
}
