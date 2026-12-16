# Andrei Luca, portfolio

The name in the opening is a pile of three type layers. Scrolling takes it apart, closes it up again and flies it to the header, where it becomes the mark; there is never more than one on screen. Under it you fall through four words, from what people touch down to memory: each one comes up inside a letter of the one above as you scroll, and the last letter opens on the projects. The projects sit on a glass ribbon you turn by scrolling, dragging or with the arrow keys. The contact screen arrives as a tilted plate and lies flat.

Built with Vite, React, TypeScript and Three.js (React Three Fiber). The motion runs on a small spring in `site/src/lib/math.ts`, with no animation library.

## Run it

```
npm install
npm run dev
```

The source is in `site`. `npm run build` writes the finished site to the root of the repository: `index.html`, `assets`, `imagini` and `og.png`. Do not edit those by hand.

## Publish it

GitHub Pages serves the root of `main`. Run `npm run build`, commit everything, and push.

## Change it

| What | Where |
| --- | --- |
| Project texts and order | `site/src/data/projects.ts` |
| Hidden repositories and team repositories | the lists at the top of `site/src/data/github.ts` |
| What I build: words, texts, tools | the list at the top of `site/src/sections/Stack.tsx` |
| Experience entries | `site/src/sections/Career.tsx` |
| Colours | the first three values in `site/src/styles.css`; also `theme-color` and the icon in `site/index.html` |
| Glass | `site/src/lib/glass.ts` for the interface, `site/src/scene/RibbonScene.tsx` for the ribbon |
| CV | `site/public/imagini/CV_AndreiLuca.pdf` |

Project highlights follow the XYZ formula: accomplished X, as measured by Y, by doing Z. The measured part goes between `*asterisks*` and is marked with the highlighter (`site/src/sections/Marker.tsx`).

New public repositories appear by themselves, after the ones listed in `projects.ts`. Forks and empty repositories are skipped. If GitHub does not answer, the saved list stays on the page.

Visitors who ask their system for less motion, or whose browser has no WebGL, get the same content without 3D.
