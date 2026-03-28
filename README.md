# Banfoo Map Analytics

Interactive map dashboard for **万福佛学院 (Ban Foo Monastery)** showing Lamrim class enrollment distribution across Malaysia and Singapore.

## Features

- Interactive Leaflet map with custom markers for 35 learning centers
- Marker clustering that aggregates student counts when zoomed out
- Temple markers (万福寺, 吉祥宝聚寺) with elevated z-index
- Floating analytics card with regional breakdown
- Slide-out detail panel with full state-by-state statistics
- Tab navigation: Map, Temples, Stats
- EN/中文 language toggle
- Glassmorphic "Modern Monastery" design system
- Search by branch name, Chinese name, or contact person

## Data

- **Source:** `data/lamrim_classes_with_branches.xlsx` (sheet: "Joined Data", period: 202602)
- **Total:** 2,880 students across 35 branches in 8 states, 221 classes

## Usage

Open `index.html` in a browser. No build step required.

## Tech Stack

- HTML / Tailwind CSS (CDN)
- Leaflet + Leaflet.markercluster
- Google Material Symbols
- Manrope font
