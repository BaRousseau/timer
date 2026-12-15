# Version téléphone hébergée sur GitHub Pages, dépôt public

La PWA est publiée sur https://barousseau.github.io/timer/ par GitHub Actions (`.github/workflows/pages.yml`), à chaque push sur `main`. Le dépôt est public : GitHub Pages n'est gratuit que pour les dépôts publics.

## Options envisagées

- **Netlify / Cloudflare Pages** : gratuit, et le dépôt peut rester privé. Rejetée car l'utilisateur avait déjà un compte GitHub : un service de moins.
- **Artefact privé claude.ai** : rejetée, car les service workers y sont bloqués, donc l'application n'est pas installable.

## Conséquences

- Tout le dépôt est visible publiquement, y compris `IDEES.md` et ces ADR. Aucun secret n'y est stocké.
- Pousser une modification du workflow demande un jeton GitHub avec le droit `workflow`.
- Les chemins sont relatifs (`base: "./"`) pour marcher à la fois sous `/timer/` et dans Tauri.
