# Reports chart correction (v25.23-reports-visual-final-corrected)
1. Changed: reports.js, reports.css, sw.js (version name), extras/version-lock.json. Added: this report.
2. Removed the 12/16/6-per-row loop and the empty padding slots in chart().
3. chart() now builds one axis and one plot holding every data point.
4. The plot (.scroll) scrolls sideways; the axis is outside it. A redraw of the same period keeps the position; scrolling closes the tooltip.
5. All periods share one size (u = min(screen width, 480px) / 852): slot at least 86u, bar 66u (30.2px at 390px). Week slots stretch to fill the card.
6. 320, 375, 390, 430px, all four periods: one chart, no page overflow, card on screen, fixed axis, last point reachable, labels within 1px of bar centres, tooltip on screen. Passed.
7. Persian and English: the same checks passed in both. The plot reads left to right in both, as before.
8. Regression: per-bar labels, heights, stacked colours, total and percentages match the uploaded version with the same test data. No page errors. Simulated touch swipe moves the scrolling charts. Version lock check passed.
9. Not tested: real iPhone Safari, installed-app update from the old cache, cloud sync, History, Camp report, Home, Journey Map, Focus Scene (their files are unchanged).
10. Calculations and stored data were not changed. report.js and report.css are untouched. Project and goal bars are unchanged.
