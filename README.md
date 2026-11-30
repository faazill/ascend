# ASCEND

Open `index.html` directly or run `open index.html` on macOS. The site uses relative paths, HTML, CSS and vanilla JavaScript. Inter loads from Google Fonts when available.

## Prices and plans

`data/prices.csv` contains the INR catalog. Keep the `PRICE_CSV` string in `js/data.js` in sync for direct-file use. Blank prices mean unknown. The circuit shows a priced subtotal and optimization pauses when a block lacks a price. Confidence labels reproduce the supplied catalog.

Edit monthly budget in Settings. Recommended plan, Overview and Risk view use the same browser-local circuit. Direct-file navigation also carries the circuit in the same tab. Login and onboarding are local navigation flows. Ask the analyst retains its original fixed conversation.

## Circuit controls

Drag blocks or select several with **Select area**. Shift-click toggles individual selection. Drag from an output port to a compatible input port. Drag the background to pan. Wheel or pinch to zoom. Use **Fit** to see the whole circuit and **Auto-arrange** to restore lane placement. Select a block to edit quantities, hours or token volume. **Undo** also reverses optimization and reset.

Token blocks charge per million input and output tokens. Compute charges multiply device count by hours per device. Other services charge their listed unit times quantity. Forecast requests are set on the traffic block. Wire labels allocate downstream costs equally among incoming connections, so adding all wire labels would count shared paths more than once.

## Optimizer and risk

`js/optimizer.js` defines pure calculations. Each model block is a task with its own forecast. Model choices are enumerated per task. Shared infrastructure, storage, services and staffing are billed once. Alternatives preserve the service role and billing unit. An open model requires inference serving, GPU capacity and engineering. The GPU memory floor of 48 GB assumes a quantized 70B model. Quality below 80 requires monitoring.

Model scores come from catalog quality. For other priced blocks the displayed score is a confidence proxy. Plan quality is token-volume weighted. Effort is an ordinal maintenance proxy. Plans are Pareto-filtered on cost, quality, risk and effort. Among feasible plans within the budget, normalized slider weights rank quality, cost utility and the fraction of months within budget. Cost utility is budget divided by budget plus cost. Effort breaks ties.

The worker uses the same 10,000 seeded lognormal volume multipliers for every plan. Sigma is 0.35 and the mean multiplier is one. Fixed commitments stay fixed. Risk is the observed share of monthly costs exceeding budget. Swap gain is the increase in weighted score from the best feasible single-block replacement. A globally optimal choice can have zero remaining gain.

## GitHub Pages

From this repository folder:

```sh
git add .
git commit -m "Update ASCEND"
git push
```

On GitHub open **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/(root)**, and save.
