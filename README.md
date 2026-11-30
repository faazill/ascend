# ASCEND

A static AI cost advisor demo with 13 screens. Open `index.html` in a browser. On macOS, run the following from this folder.

```sh
open index.html
```

The app uses plain HTML, CSS and JavaScript. Inter loads from Google Fonts when available. A system font provides an offline fallback.

## Sample data

Edit `js/data.js` to change the workspace defaults, dates, layer costs, prices, plan savings and histogram counts. Overview totals, annual savings, the budget variance, growth estimates and chart heights are calculated from these values.

Settings saves the workspace name, monthly budget and alert text in localStorage. Local price records and the applied-plan flag use the same workspace key. With direct-file navigation, the app also carries settings between pages in the same tab because browsers handle file storage differently. A local HTTP origin gives consistent persistence across pages and tabs.

## Demo behavior

Login, signup and reset forms navigate locally. Provider controls select sample sources. CSV selection displays the filename locally. No account is created, email sent or file transmitted. The analyst answers questions about the November increase, volume growth and potential savings. Export downloads the displayed sample figures as CSV.

Book a demo opens the sample Overview. Docs opens the product guide on Home. Contact opens Ask the analyst. Terms and Privacy open Data policy. The references contain no separate booking, contact or legal screens.

## GitHub Pages

Keep the folder together. For a site at the repository's base URL, place its contents at the repository root, checking for existing filenames first. To preserve an existing site, add this whole folder under `ascend/`; the demo then lives at the repository's Pages URL followed by `ascend/`.

From the root of an existing checkout on `main`, with this folder added as `ascend/`, run:

```sh
git status --short --branch
git add -- ascend/
git diff --cached --stat
git commit -m "Add ASCEND static AI cost advisor"
git push -u origin main
```

On GitHub, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then **Save**. After deployment, open the published site and append `ascend/` if you used the subfolder layout.

## Files

- `index.html` is Home.
- `pages/` contains pricing, login, signup, reset-password, onboarding, overview, recommended-plan, risk-view, ask-the-analyst, price-records, data-policy and settings as individual HTML documents.
- `css/styles.css` defines desktop and mobile layouts.
- `js/data.js` contains sample data. `js/app.js` renders data and handles interactions.
- `assets/logo.svg` is the brand mark. Sidebar icons are inline SVG.
- `.gitignore` excludes operating-system metadata.
