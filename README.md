# Airbnb Insights — Listing Analytics Dashboard

An interactive analytics dashboard based on a Power BI project: designed to analyze Airbnb listings, pricing trends, occupancy rates, and customer preferences.

> **Sample data note:** The live page runs on a clearly labelled sample dataset (240 listings generated deterministically in the browser across Mumbai, Goa, Bengaluru, Delhi, Jaipur, Manali, Bali and Dubai). It is **not** real Airbnb data. The workflow — Power Query cleaning, DAX measures, slicer-driven cross-filtering — mirrors the original Power BI report.

## Original Power BI project

- Designed an interactive Power BI dashboard to analyze Airbnb listings, pricing trends, occupancy rates, and customer preferences.
- Cleaned and transformed raw data using **Power Query** for accurate reporting and analysis.
- Used **DAX measures** to calculate key metrics such as average price, availability, and revenue insights.
- Enabled data-driven insights to identify popular locations and seasonal trends.

## What this web version does

- **Slicers (Power BI-style):** city, room type, max price slider, minimum rating — every KPI and chart cross-filters live.
- **KPI cards:** Total Listings, Average Price, Avg Occupancy, Estimated Revenue, Avg Rating, Availability — count-up animated, with delta vs the full dataset.
- **Charts (hand-rolled SVG, no libraries):** seasonal pricing trend by month, occupancy by city, room-type donut, price vs rating scatter.
- **Popular locations leaderboard** by estimated revenue, plus **auto-generated insights** computed from the current selection (peak season, leading city, amenity prevalence).
- **DAX measures panel** showing the exact formula behind each KPI.
- **Power Query pipeline** visual: import → dedupe → fix price formats → handle nulls → standardise names → load & model.
- **Top listings table** with search, sorting, occupancy bars — and **CSV export** of the filtered data.
- Dark/light mode, filter state saved in `localStorage`, mobile-first, accessible, reduced-motion friendly.

## How the DAX measures map

| KPI | DAX |
|---|---|
| Total Listings | `COUNTROWS ( Listings )` |
| Average Price | `AVERAGE ( Listings[price] )` |
| Avg Occupancy | `AVERAGE ( Listings[occupancy] )` |
| Estimated Revenue | `SUMX ( Listings, Listings[price] * 365 * Listings[occupancy] )` |
| Avg Rating | `AVERAGE ( Listings[rating] )` |
| Availability | `AVERAGE ( Listings[availability] )` |

## Tech

HTML, CSS (spring easing, staggered entrances, grain/light drift), vanilla JavaScript. No frameworks, no chart libraries, no backend.

## Live

https://siddhesh3586.github.io/airbnb-dashboard/

Built by Siddhesh Mahadik — https://siddhesh3586.github.io/
