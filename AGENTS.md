# Repository catalogue rules

`index.html` is the catalogue of the public repositories listed at
<https://github.com/orgs/itrocks-ts/repositories>.

When updating the catalogue:

- Compare `index.html` with every public repository from the GitHub organization, including all paginated results.
- Add only published packages to the brick lists. Do not add applications or demonstration repositories there; keep them in their dedicated site sections instead.
- Keep each repository in the most appropriate existing section and sort repository names alphabetically inside each section.
- Put a package in `Core bricks` only when it is installed explicitly or transitively with `@itrocks/framework`.
- Use the repository's current GitHub description for its `brick-desc` text.
- Keep renamed repositories under their current name and description. In particular, `webstorm` was renamed to `dev`; only `dev` belongs in the catalogue.
- Do not add deprecated repositories. Current exclusions: `autocompleter`.
- Prefer the up-to-date local packages in `../showtime/node_modules/@itrocks` when inspecting files and runtime behavior. Fall back to the GitHub repository when a package is not available locally.

## Brick classification

Determine the classes on each `.bricks > li` by inspecting the repository source, not from its name or description alone:

- Add `front` whenever the package contains HTML or SCSS. HTML and SCSS packages are always front-end packages, even when they also contain back-end code.
- Add `html` when the package contains HTML.
- Add `css` when the package contains SCSS/CSS.
- Add `front` when JavaScript runs in a browser or other front-end runtime.
- Add `back` when JavaScript runs in Node.js or another back-end runtime.
- Add both `front` and `back` when JavaScript executes in both environments.
- Preserve `pack` for packages that bundle several bricks.

Inspect source entry points, package exports and runtime-specific APIs to decide whether JavaScript executes in the front end, back end, or both.
