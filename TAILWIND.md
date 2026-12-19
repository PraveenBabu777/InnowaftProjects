# Tailwind CSS v4 in this project

Tailwind is installed for new work. Nothing existing was converted, so the site looks and
animates exactly as before (verified: identical JS, byte-identical existing CSS, identical
computed styles on all 864 elements in hero V1/V2/V3 at the time; V2 was later removed).

## Setup in your project
    npm install -D tailwindcss@^4 @tailwindcss/vite@^4
    npm install @fontsource/montserrat        # (used by the project titles / V3 heading)

- `vite.config.js` adds the `tailwindcss()` plugin.
- `src/styles/tailwind.css` loads Tailwind's theme + utilities (imported first in `src/main.jsx`).

## Rules used here
- **No Preflight** (Tailwind's CSS reset) — it would restyle headings, buttons, images and margins.
- **`tw:` prefix** on every Tailwind class, e.g. `className="tw:flex tw:gap-4 tw:text-copy"`.
  Without it, ordinary words in the code ("hidden", "block", "border"…) would generate styles.
- Tailwind lives in CSS cascade layers, so the site's own CSS always wins where both apply.
  When converting a component to Tailwind, remove its old CSS rule.

## Site tokens available as classes
- colours: `tw:text-strong`, `tw:text-primary`, `tw:text-copy`, `tw:text-secondary`, `tw:text-ghost`,
  `tw:bg-page`, `tw:bg-surface`, `tw:text-accent`, `tw:border-subtle`, `tw:text-brand-red` / `-magenta` / `-orange` / `-navy`
  (the theme colours follow Light / Dark automatically)
- fonts: `tw:font-anton`, `tw:font-poppins`, `tw:font-montserrat`
- dark mode: `tw:dark:…` follows the site's own theme switch (`data-theme="dark"`)
- brand gradient: `tw:bg-linear-(--brand-gradient)`
