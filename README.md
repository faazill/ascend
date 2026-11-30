# ASCEND

Open `index.html` directly, or open the GitHub Pages URL for this repository. ASCEND runs in the browser with HTML, CSS and vanilla JavaScript. Authentication screens only navigate locally. The supplied data and current analysis remain in the browser. Inter uses Google Fonts when reachable.

## Change the company

Open Data import or Onboarding. Pick the five inputs, read their validation status, then run analysis. Invalid uploads preserve the previous company. Download CSV headers individually. Download current inputs exports a JSON archive keyed by file role containing all five file texts. The original company's file formats are in `data/`. When opening files directly, navigate in the same tab so the site can carry data across browsers that isolate storage by file. The selected inputs persist as `ascend_inputs_v1`. Budget, assumptions and diagram layout are scoped by company name.

When editing default files in the repository, regenerate the direct-file fallback. Hosted pages fetch the inputs at runtime. The following commands are maintenance and verification commands. Opening or hosting the site requires no build.

```sh
node tools/build_fallback.js
node tests/test.js
node tests/imports.js
node tests/companies.js
```

The seeded fixture generator accepts `all`, `lender`, `startup` or `heavy-gpu`, followed by an optional seed. It copies the supplied lender inputs unchanged and generates the startup and heavy-GPU workloads in their own directories.

```sh
node tools/gen_sample.js all 2026
node tools/build_fallback.js
```

## Analysis and diagram

The engine uses average volumes over its latest available usage months. The bill chart shows actual monthly totals from the file. Settings changes and the Plan weights rerun analysis in a worker. The engine's default recommendation output is preserved. An optional reporting mode exposes the underlying simulation draws, model costs and allocation details.

Open Diagram to organize services. The initial circuit draws only relationships declared by task usage and GPU host records. Existing links are restored from the company's layout. New blocks start disconnected. Drag a port to connect, use Select area for group movement, and drag a service by its name. A connection attributes its target cost once. Additional usage links to the same target add no extra cost. The total only receives a check mark when it reconciles. Shared costs stay shared.

Adding a service explicitly copies the selected service's workload and assumptions. Edit per-model monthly usage or flexible asset quantities in the inspector. Locked assets retain their price and quantity. Model quality and cost are available for evaluated services. The engine does not assign quality scores to routers or infrastructure. Consolidated tool savings are reported for the group.

## Verification and publishing

Open Settings → Engine test to run a company repeatedly, compare companies or export the full result. Browser times include worker startup and result transfer. Node timings measure the engine and reporting adapter. See `BUILD-REPORT.md` for test output, assumptions, source audit and limitations.

From this repository, publish committed work with:

```sh
git push origin main
```

In GitHub repository Settings → Pages, select Deploy from a branch, main, and /(root).
