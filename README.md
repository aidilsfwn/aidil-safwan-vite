# aidilsfwn.dev

Personal portfolio of Aidil Safwan — Senior Software Engineer. Built as a warm, editorial engineering workspace with chapter-based navigation.

Live at **[aidilsfwn.dev](https://aidilsfwn.dev)**

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** — build tool and dev server
- **Tailwind CSS v4** — utility-first styling with `@theme` design tokens
- **Framer Motion** — animations and transitions
- **Lucide Icons** — icon library

## Features

- Fixed workspace explorer and full-viewport chapters on desktop
- Snap-scroll navigation on desktop; free-scroll with an accessible command dock and explorer drawer on mobile
- Professional / Personal work ledger with an inline selected-project dossier
- Live Spotify signal, career journey, education pivot, and reduced-motion support
- Interactive travel map with a Malaysia state view and an optional photo for each place
- Dark `ink` / warm `cream` / `amber` visual system

## Getting Started

```bash
git clone https://github.com/aidilsfwn/aidil-safwan-vite.git
cd aidil-safwan-vite
yarn install
yarn dev
```

Open `http://localhost:5173`.

## Build

```bash
yarn build
```

Output goes to `dist/`.

## Travel photos

Put an optimized, metadata-stripped image in `public/travel/photos/` and add a
`photo` object to the matching place or Malaysian state in
`src/layouts/travel/data.ts`. Set `src` to a path relative to `public/`, such
as `travel/photos/hallstatt.webp`, and add descriptive `alt` text. The
optional `caption` appears below both the thumbnail and the expanded photo.

## Author

Aidil Safwan — [aidilsfwn.dev](https://aidilsfwn.dev) · [GitHub](https://github.com/aidilsfwn) · [LinkedIn](https://linkedin.com/in/aidilsafwan)
