# CloudWise Demo Video Script (2–3 minutes)

Target length: **2 min 40 s**. Record in one take if you can; cut pauses in editing. Speak slowly and show the result on screen before you explain it.

## Before you record

1. Deploy first (README section 6) and open the live Vercel URL. If the free Render API is asleep, open the URL once, wait for "API online" in the top bar, then start recording.
2. Save one scenario from the Cost Calculator (for example "College ERP – baseline") and one from the Simulator (for example "Food delivery – 24h run") so Reports and Compare are not empty.
3. Close extra tabs, zoom the browser to 90–100%, and turn on Do Not Disturb.
4. Test screen recording for 10 seconds and check that text is readable.

## Script

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:12 | Live dashboard at the Vercel URL | "Hi, I am **[YOUR NAME]**, roll number **[YOUR ROLL NUMBER]**. This is CloudWise, my solution for Problem 2: a cloud service-model and cost advisor. The frontend is on Vercel, the API is on Render with the green online indicator at the top, and data is saved in MongoDB Atlas." |
| 0:12–0:32 | Cloud Advisor page. Choose the example answers, press **Get recommendation**. Point at the winner, score bars and reasons. | "First, the Service Model Advisor. I answer eight questions about the app and the team. The backend scores IaaS, PaaS and SaaS with twenty-eight transparent rules. Here PaaS wins with 99 points, and every reason is listed: focus on code, shared maintenance, web app. The page also shows advantages, disadvantages, who manages what, and a comparison table." |
| 0:32–0:50 | Deployment Advisor. Press the recommend button. | "The Deployment Advisor works the same way for Public, Private, Hybrid and Community cloud using sixteen rules. It shows the scores, reasons, benefits, limitations, cost implications and a comparison of all four models. Both rule lists are on the How we decide page." |
| 0:50–1:28 | Cost Calculator. Start with the default College ERP form. Point at the five bars, the donut, the breakdown table, mixed plan and break-even cards. Then change Users or pick the Food delivery template and let it recalculate. | "Next, the official ABES Cloud rate card in the Cost Calculator. The backend computes each hour with the seventy percent target utilisation and a one-hour scale-up delay. For the College ERP template with eight hundred users, on-demand IaaS costs nine thousand two hundred and ten rupees a month, while SaaS costs one lakh twenty thousand. Compute, storage and transfer are separate. The cheapest *suitable* option is highlighted, and if I tick OS-level control or data-stays-on-campus, the unsuitable options are marked. It also finds the cheapest reserved-plus-on-demand mixed plan and the break-even month against on-premise. Results update as I type, and I can save this scenario to get a shareable URL." |
| 1:28–2:08 | Scaling Simulator. Show the charts: instances, CPU utilisation with red breach dots, workload, cost. Scroll to the event log and SLA breach list. | "This is the 24-hour auto-scaling simulator. The College ERP template starts with one instance, maximum twelve. The auto-scaled run costs two hundred and sixty-eight rupees for the day, against five hundred and seventy-six for fixed provisioning — three hundred and eight rupees saved, fifty-three percent. The simulator also shows the cost of elasticity: five SLA breach hours, because new instances take one hour to start serving. Each hour shows needed versus running instances, CPU utilisation, and the cost. Every scale-out and scale-in event is logged. I can switch to the food delivery template, change limits or policies, and run again — same inputs always give the same result." |
| 2:08–2:28 | Reports and History, then open a scenario and the Compare page. Point at the PDF link. | "Saved scenarios live in MongoDB. Reports lists them with search, PDF and CSV export. Each scenario has a shareable URL like slash scenario slash id, which recomputes nothing on the client — it loads the stored result. And Compare puts any two scenarios side by side: workload, every cost option, the cheapest suitable choice, and their simulations." |
| 2:28–2:40 | Open the `/health` URL in a new tab. | "Finally, the health endpoint returns my roll number, problem two and the current commit hash. The interface shows the live API status, and every cost is clearly labelled as simulated. Thank you." |

## Narration only (teleprompter version)

> Hi, I am [YOUR NAME], roll number [YOUR ROLL NUMBER]. This is CloudWise, my solution for Problem 2: a cloud service-model and cost advisor. The frontend is on Vercel, the API is on Render, and data is saved in MongoDB Atlas.
>
> First, the Service Model Advisor. I answer eight questions about the app and the team. The backend scores IaaS, PaaS and SaaS with twenty-eight transparent rules. Here PaaS wins, and every reason is listed. The page also shows advantages, disadvantages, who manages what, and a comparison table.
>
> The Deployment Advisor works the same way for Public, Private, Hybrid and Community cloud using sixteen rules, with reasons, benefits, limitations, cost implications and a comparison of all four.
>
> Next, the ABES Cloud Cost Calculator. The backend computes each hour with the official seventy percent target utilisation. For College ERP with eight hundred users, on-demand IaaS costs nine thousand two hundred and ten rupees a month, while SaaS costs one lakh twenty thousand. Compute, storage and transfer are separate. The cheapest suitable option is highlighted, and unsuitable options are marked when OS control or campus-only data is required. It also finds the cheapest mixed plan and the break-even month against on-premise. I can save the scenario to get a shareable link.
>
> This is the 24-hour auto-scaling simulator. Starting with one instance, the auto-scaled day costs two hundred and sixty-eight rupees against five hundred and seventy-six for fixed provisioning — fifty-three percent saved. It also shows five SLA breach hours caused by the one-hour scale-up delay. I can see needed versus running instances, CPU utilisation, workload and cost per hour, plus every scaling event.
>
> Saved scenarios live in MongoDB. Reports lists them with PDF and CSV export, each with a shareable URL. Compare puts any two scenarios side by side.
>
> Finally, the health endpoint returns my roll number, problem two and the commit hash. All costs are simulated. Thank you.

## If something goes wrong live

- **API pill is cyan ("Waking API…")**: keep talking about the feature, then reload the page. Render takes up to a minute to wake.
- **Estimate missing**: check that "API online" is green; press the retry button in the error box.
- **Compare is empty**: make sure two scenarios were saved first (one from the Calculator, one from the Simulator).
- **PDF link opens a viewer instead of downloading**: still fine for the demo; say "PDF report, generated on the server with PDFKit".
- **Running long**: skip the "How we decide" sentence and cut the second template change in the simulator.
