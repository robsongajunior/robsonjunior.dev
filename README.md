<h1 align="center">robsonjunior.dev</h1>

![production](https://github.com/robsongajunior/robsonjunior.dev/actions/workflows/prod-gcp.yml/badge.svg)

<p align="center">
    <img
        src="./doc/img/home.png"
        alt="robsonjunior.dev home: ROBSON JÚNIOR over the hooded figure typing illustration"
        width="1200px"
    />
</p>

Personal site of Robson Júnior, Product Engineer at Azion Technologies.

- https://www.robsonjunior.dev/ - OFFICIAL
- https://www.rjr.dev/
- https://www.robsongajunior.dev/


## Stack

- [Astro 7](https://astro.build/) (static output) with [Vue 3](https://vuejs.org/) components
- MDX, RSS and sitemap integrations
- Node.js `>= 26` (see `.nvmrc`)


## Getting started

```sh
npm install
echo 'WEB3FORMS_KEY="your-key"' > .env   # see "Environment variables"
npm run dev                              # http://localhost:4321
```

### Environment variables

Create a `.env` file at the **project root** (not inside `src/`). It is ignored by git.

| Variable        | Used by                          | Notes                                                                 |
| :-------------- | :------------------------------- | :-------------------------------------------------------------------- |
| `WEB3FORMS_KEY` | Contact form (`/pt-br/contato/`, `/en/contact/`) | [Web3Forms](https://web3forms.com/) access key. Without it the build warns and the form does not deliver messages. |

Astro reads `.env` only when the server starts: restart `npm run dev` after changing it.


## Commands

All commands are run from the root of the project:

| Command                 | Action                                          |
| :---------------------- | :---------------------------------------------- |
| `npm install`           | Installs dependencies                           |
| `npm run dev`           | Starts the dev server at `localhost:4321`       |
| `npm run build`         | Builds the production site to `./dist/`         |
| `npm run preview`       | Previews the build locally, before deploying    |
| `npm run og`            | Captures the first fold of each institutional page (1200x630) into `public/static/images/og/` as its og:image. Run after `npm run build`; needs Chrome (`CHROME_PATH`) |
| `npm run check`         | Runs `astro check` (types and templates)        |
| `npm run format`        | Formats `src/` with Prettier                    |
| `npm run astro ...`     | Runs Astro CLI commands like `astro add`        |


## Structure

```
src/
├── pages/[lang]/     # home, about, contact, blog, talks, deliveries (en and pt-br)
├── content/          # blog, talks and deliveries collections (Markdown/MDX)
├── components/vue/   # UI components (hero scene, nav, contact form, ...)
├── i18n/             # translations per view and component
├── layouts/          # base layout
├── styles/, theme/   # global styles and design tokens
└── utils/            # helpers (hreflang alternates, ...)
public/static/        # images and uploads served as-is
```

Languages are configured in `src/i18n/config.js` (`en`, `pt-br`).


## Deploy

- **GCP** (`.github/workflows/prod-gcp.yml`): every push to `main` builds the site and syncs `dist/` to the production bucket.
- **Azion** (`.github/workflows/azion-deploy.yml`): runs when a pull request into `main` is merged.

The `WEB3FORMS_KEY` repository secret must be passed to the build step, otherwise the published contact form has no key.


## Useful links

- [Icons](https://www.svgrepo.com/)
- [Contrast Checker](https://coolors.co/contrast-checker/)
- [Screen Resolution Stats](https://gs.statcounter.com/screen-resolution-stats)
