# ASCEND integration and verification

All five phases were implemented in the existing ASCEND checkout. The original engine remains the decision authority. No production deployment was performed.

## Company runs

The lender used the attached inputs. The other two fixtures were generated with seed 2026. Each company ran twenty times. Runtime figures below are local measurements. Compare results on the test page to measure a particular browser and device.

| Company | Monthly spend | Possible monthly reduction | First move |
|---|---:|---:|---|
| Mid-size lender | ₹8.69 lakh | ₹2.02 lakh | Remove unused software seats |
| API-only startup | ₹1.51 lakh | ₹58,610 | Batch document summarization |
| Four-GPU company | ₹25.08 lakh | ₹6.96 lakh | Batch loan extraction |

The portable checks passed for all three companies. They check savings attribution, spend bounds, quality, locked asset cost, GPU capacity, reconciliation against bills and observability after tool moves. The four edge cases run for each company. The supplied test suite also ran separately against each fixture. The lender passed 24 of 24. The startup and heavy-GPU fixtures passed 23 of 24. Both failures come from the supplied assertion requiring exactly two locked records. The startup has zero. The four GPUs are represented by one locked asset record with quantity four. The supplied observability assertion is a constant true; the separate portable suite inspects actual models and retained or recommended monitoring tools.

## Original result fields and screen mapping

| Fields | Consumption |
|---|---|
| company, months | Company identity and forecast period. Uploaded setup remains the source of task and contract metadata. |
| config, assumptions | Settings, move details and engine test report |
| warnings | Engine test report; import also has row-level validation |
| spend | Overview, Home, Plan, Risk, Settings and tests |
| recon | Per-line reconciliation in the downloadable analysis. Overview shows aggregate billed average, modeled spend and difference. |
| tasks | Outcome selector, before/after outcomes, service frames, workloads and model choices |
| moves, totals | Ranked moves, analyst answers, savings, compare mode and optimizer result |
| risk | Before/after over-budget chances, percentiles, monthly cost histogram and forecast |
| gpu | Safe capacity and before/after load, GPU test and JSON |
| locked, contracts | Locked rows, contract dates, monthly cost and renewal notes |

The stock engine returns probabilities and percentiles but discards the underlying draws. It also omits per-model billed portions, per-asset monthly cost for flexible items, effective day rate and the aggregate reconciliation percentage as structured fields. Optional presentation output exposes these using the same evaluations and replay. The browser can pass properly parsed price rows in place of raw CSV text. With presentation mode off, the original engine and integrated engine returned identical serialized results on all three fixtures.

There is no engine score for a router, traffic source or non-model asset. Those blocks show **Unscored**. Service quality uses the engine's evaluated quality. A combined tool move can have a group saving without a defensible per-block attribution. In that case the inspector shows the combined move. No implied shared-service dependency is created from a vendor or service name. New blocks start disconnected. The reconciliation mark appears only when connected costs match spend. Some shared costs will be unallocated until the user supplies those connections.

## Estimates and units

Bill amounts, uploaded counts, asset quantities, contract dates, the configured budget and test runtimes are inputs or measurements. Spend, percentages of modeled spend, possible reductions, monthly distributions, chances of exceeding budget, forecast averages, projected GPU use, per-outcome costs and post-change costs are modeled outputs. They inherit the price-file and usage assumptions. The supplied company datasets are fixtures. The catalog confidence tags are reproduced as supplied and were not independently verified.

The lender's assumptions include an easy-query uplift of 8 points, batch discount of 50%, cache capture of 70%, cache cost of ₹6,000/month, trim penalty of 1.5 quality points, quality tolerance of 3 points, estimated GPU throughput of 1,500 tokens/second at 60% safe load and estimated engineer cost of ₹10,511.36/day. Effort assumptions are 3 days for a model switch, 6 for API routing, 9 for self-hosted routing, 4 each for cache and trimming, 3 for batching, 1 for seats and 2 for tools. Payback and one-time cost follow the engine. Its seat move specifically sets the payback field to one day. Default preference weights are quality 0.35, cost 0.40, risk 0.10 and effort 0.15. The simulation uses the supplied common and task volume uncertainties of 0.25 and 0.20 and seed 42. Ratings are estimates even when the associated price is marked verified.

Default task assumptions, move estimates and catalog entries with an estimated rating, assumed price, unknown price or estimated unit rate follow.

```text
Customer support chatbot: easy 60%, repeat 18%, trim 15%, quality floor 86.
Policy and document search (RAG): easy 50%, repeat 10%, trim 25%, quality floor 80.
Loan document extraction: easy 40%, repeat 0%, trim 10%, quality floor 85.
Internal staff assistant: easy 50%, repeat 12%, trim 0%, quality floor 75.
Cancel 14 unused copilot seats (41 of 60 used in 30 days, keep 10% spare): ₹38,850/month, 1 day(s), ₹10,511 once, 1 day(s) payback, high.
Move observability from Langfuse Pro + Datadog Agent Observability to Langfuse Core: ₹30,526/month, 2 day(s), ₹21,023 once, 21 day(s) payback, medium.
Run Loan document extraction as batch jobs at 50% of the price: ₹45,574/month, 3 day(s), ₹31,534 once, 21 day(s) payback, medium-low.
Send the easy 50% of Policy and document search (RAG) to your own GPU (Open-weight 70B on own GPU): ₹53,596/month, 9 day(s), ₹94,602 once, 53 day(s) payback, medium-low.
Send the easy 60% of Customer support chatbot to GPT-6.1 Terra: ₹33,857/month, 6 day(s), ₹63,068 once, 56 day(s) payback, medium-low.
M01 GPT-6.2 Astra: quality 97 (estimate); verified.
M02 GPT-6.2 Sol: quality 90 (estimate); verified.
M03 GPT-6.1 Terra: quality 82 (estimate); verified.
M04 GPT-6 Luna: quality 66 (estimate); verified.
M05 Claude Fable 5.2: quality 97 (estimate); verified.
M06 Claude Opus 5.5: quality 94 (estimate); verified.
M07 Claude Sonnet 5.5: quality 90 (estimate); verified.
M08 Claude Haiku 5.5: quality 66 (estimate); verified.
M09 Gemini 3.5 Flash: quality 85 (estimate); verified.
M10 Open-weight 70B on own GPU: quality 78 (estimate); estimate, ₹0/GPU hours.
T07 Cohere Rerank 5: check price.
I01 App server 4 vCPU: estimate, ₹12,950/month.
I02 Managed Postgres small: estimate, ₹8,788/month.
I03 8x H100 node: estimate, ₹5,088/hour.
I04 1x H100 80GB: estimate, ₹324/hour.
I05 1x A100 80GB: estimate, ₹204/hour.
I06 1x L4 24GB: estimate, ₹74/hour.
I07 Load balancer and egress: estimate, ₹5,550/month.
I08 vLLM on GPU: assumption, ₹0/month.
D01 S3 Standard: estimate, ₹2/GB month.
P01 ML engineer India loaded: assumption, ₹2.31 lakh/month.
P02 Support agent India loaded: assumption, ₹55,500/month.
P03 Copilot-style seat: estimate, ₹2,775/user month.
```

## Verification

All 15 pages rendered in local WebKit at both requested widths. Tests verified content rendered, no page-level horizontal overflow, and no captured script errors or console errors. The harness embedded the repository scripts and styles to exercise the offline path with a system font. A separate check resolved links, fragments, script references, stylesheets, icons and form destinations against the repository. The loader's hosted fetch branch was tested against repository bytes under a repository-prefixed URL. Live GitHub Pages, network font delivery, physical touchscreen gestures and cross-browser equivalence were not verified.

The browser checks opened the diagram, checked read-only GPU fields and removal protection, ran optimization and undo, searched the block menu, changed the outcome selector, filtered catalog entries, sent an analyst message, ran the browser's twenty-run test and compared two companies. The tests exercised file parsing and persistence independently. Real company bills, provider APIs and billing reconciliation against an external account were outside this build.

### Supplied test output

```text
SPEED  5 full runs: fastest 23 ms, slowest 48 ms, median 24 ms
PASS  Runs in under 2 seconds
PASS  Same input gives identical recommendations in 5 runs  (fingerprint 5b5c48c2b9e4)
PASS  Recommendations do not change with the random seed
PASS  Chance-of-overspend number stable across seeds (spread under 1.5 points)  (today 39.4-40.2%, after 0.1-0.1%)
PASS  Total saving is positive and below total spend
PASS  No saving above the cost of the item it touches
PASS  Move savings add up to the total saving  (₹2.02 lakh)
PASS  Task savings never exceed that task's model spend
PASS  Quality never falls below each task floor  (support 90.0>=87.0, docsearch 85.5>=82.0, loandocs 90.0>=87.0, assistant 78.0>=75.0)
PASS  Locked items are all kept with unchanged cost
PASS  Own GPU load after moves stays within safe capacity  (25% of safe capacity)
PASS  Moves ranked by saving per day of work
PASS  Every move pays back within the 6 month limit
PASS  An observability tool is still in place  (Langfuse Core replaces two tools, never removes all)
PASS  Risk after moves is not worse than today
PASS  Model and GPU lines match the bills within 2%  (worst gap 0.2%)
PASS  Fixed lines (seats, tools, storage) match the bills within 10%  (worst gap 7.7% (seat count and vector reads grew during the quarter))
PASS  Total modelled spend within 3% of billed average  (₹8.69 lakh vs ₹8.62 lakh)
PASS  Saving grows with volume (half < normal < double)  (₹1.36 lakh < ₹2.02 lakh < ₹3.68 lakh)
PASS  With no owned GPU the engine never recommends self-hosting
PASS  Without an observability tool, no model rated under 80 is recommended
PASS  A price row with a missing price is skipped with a warning, no crash
PASS  If today's model gets 10x cheaper, support saving shrinks
PASS  Cost-heavy weights save at least as much as default weights  (₹2.74 lakh vs ₹2.02 lakh)

24 passed, 0 failed
```

### Company-independent checks and performance output

Times in each performance line are fastest / median / slowest, in milliseconds.

```text
lender ₹8.69 lakh ₹2.02 lakh Cancel 14 unused copilot seats (41 of 60 used in 30 days, keep 10% spare)
PASS Reduction within current spend ₹2,02,403.2 of ₹8,69,340.67
PASS Move savings reconcile ₹2,02,403.2 vs ₹2,02,403.2
PASS Locked commitments retained 1x H100 80GB (reserved, owned commitment) ₹2,36,520, 1x L4 24GB (reserved, runs embeddings and reranking) ₹54,020
PASS Modeled spend within 5% of bills 0.8% · ₹8,69,340.67 vs ₹8,62,463
PASS Task quality meets floors support 90 / 87, docsearch 85.5 / 82, loandocs 90 / 87, assistant 78 / 75
PASS GPU load within safe capacity 59,35,77,000 / 2,36,52,00,000 tokens
PASS Observability for low-rated models Langfuse Core
PASS Determinism 1 distinct ranked lists
PASS No owned GPUs ₹5.79 lakh
PASS Blank price ₹8.69 lakh
PASS Zero usage task ₹7.57 lakh
PASS Single month ₹8.85 lakh
PASS Performance 21.5 / 23.0 / 44.1 ms
startup ₹1.51 lakh ₹58,610 Run Document summarizer as batch jobs at 50% of the price
PASS Reduction within current spend ₹58,610.44 of ₹1,51,424.3
PASS Move savings reconcile ₹58,610.44 vs ₹58,610.44
PASS Locked commitments retained No locked items
PASS Modeled spend within 5% of bills 0.2% · ₹1,51,424.3 vs ₹1,51,177.33
PASS Task quality meets floors support 90 / 87, loandocs 90 / 87
PASS GPU load within safe capacity 0 / 0 tokens
PASS Observability for low-rated models Langfuse Core
PASS Determinism 1 distinct ranked lists
PASS No owned GPUs ₹1.51 lakh
PASS Blank price ₹1.51 lakh
PASS Zero usage task ₹90,156
PASS Single month ₹1.57 lakh
PASS Performance 16.1 / 16.5 / 19.1 ms
heavy-gpu ₹25.08 lakh ₹6.96 lakh Run Loan document extraction as batch jobs at 50% of the price
PASS Reduction within current spend ₹6,95,962.72 of ₹25,07,832.58
PASS Move savings reconcile ₹6,95,962.72 vs ₹6,95,962.72
PASS Locked commitments retained 1x H100 80GB (reserved, owned commitment) ₹9,46,080
PASS Modeled spend within 5% of bills 0.3% · ₹25,07,832.58 vs ₹25,01,434
PASS Task quality meets floors support 90 / 87, docsearch 85.5 / 82, loandocs 90 / 87, assistant 78 / 75
PASS GPU load within safe capacity 1,57,81,74,000 / 9,46,08,00,000 tokens
PASS Observability for low-rated models Langfuse Core
PASS Determinism 1 distinct ranked lists
PASS No owned GPUs ₹15.62 lakh
PASS Blank price ₹25.08 lakh
PASS Zero usage task ₹20.39 lakh
PASS Single month ₹25.73 lakh
PASS Performance 20.4 / 21.0 / 22.1 ms
```

### Source scan

```sh
rg -n '₹\s*[0-9]|[0-9][0-9,]*\s+(lakh|crore)' index.html pages js/{app,reports,playground,import,test-page}.js
```

No matches. The broader digit scan below includes SVG coordinates, identifiers, encoding declarations, CSS geometry, time and percentage conversion, chart bins, array indices, test thresholds and validation boundaries. The supplied decision engine, generator, generated fallback data, and company input files intentionally contain numeric values. Static commercial prices and public-page defaults are in data/site.json.

```sh
rg -c '[0-9]' index.html pages js/{format,app,data,validate,state,bridge,reports,playground,import,test-page,checks}.js | sort
```

```text
index.html:11
js/bridge.js:3
js/checks.js:9
js/data.js:8
js/format.js:4
js/import.js:6
js/playground.js:64
js/reports.js:36
js/state.js:2
js/test-page.js:10
js/validate.js:26
pages/ask-the-analyst.html:19
pages/data-import.html:19
pages/data-policy.html:24
pages/login.html:3
pages/onboarding.html:3
pages/overview.html:19
pages/price-records.html:19
pages/pricing.html:7
pages/recommended-plan.html:24
pages/reset-password.html:3
pages/risk-view.html:19
pages/settings.html:19
pages/signup.html:3
pages/test.html:19
```

### Tests to reproduce

```sh
node tests/test.js
node tests/imports.js
node tests/companies.js
node tests/test.js data/samples/startup
node tests/test.js data/samples/heavy-gpu
```

## Changed files

Git status codes below are relative to the checkout at the start of this build.

```text
A	BUILD-REPORT.md
M	README.md
A	css/planner.css
A	data/bills.csv
A	data/company_setup.json
A	data/outcomes.csv
A	data/prices.csv
A	data/samples/heavy-gpu/bills.csv
A	data/samples/heavy-gpu/company_setup.json
A	data/samples/heavy-gpu/outcomes.csv
A	data/samples/heavy-gpu/prices.csv
A	data/samples/heavy-gpu/usage.csv
A	data/samples/lender/bills.csv
A	data/samples/lender/company_setup.json
A	data/samples/lender/outcomes.csv
A	data/samples/lender/prices.csv
A	data/samples/lender/usage.csv
A	data/samples/startup/bills.csv
A	data/samples/startup/company_setup.json
A	data/samples/startup/outcomes.csv
A	data/samples/startup/prices.csv
A	data/samples/startup/usage.csv
A	data/site.json
A	data/usage.csv
M	index.html
M	js/app.js
A	js/bridge.js
A	js/checks.js
A	js/company-fixtures.js
A	js/data-fallback.js
M	js/data.js
A	js/engine.js
A	js/format.js
A	js/import.js
A	js/playground.js
A	js/reports.js
A	js/state.js
A	js/test-page.js
A	js/validate.js
M	pages/ask-the-analyst.html
A	pages/data-import.html
M	pages/data-policy.html
M	pages/login.html
M	pages/onboarding.html
M	pages/overview.html
M	pages/price-records.html
M	pages/pricing.html
M	pages/recommended-plan.html
M	pages/reset-password.html
M	pages/risk-view.html
M	pages/settings.html
M	pages/signup.html
A	pages/test.html
A	tests/companies.js
A	tests/imports.js
A	tests/test.js
A	tools/build_fallback.js
A	tools/gen_sample.js
```
