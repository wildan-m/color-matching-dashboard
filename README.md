# Product Color Matching Engine with Admin Dashboard

A web application that matches products (paint colors, furniture, decor) by color similarity using multiple algorithms. Upload product images, extract dominant colors automatically, and find visually complementary items.

## Matching Algorithms

- **Delta-E (CIE76)** — Perceptual color difference in CIELAB color space for accurate color similarity scoring
- **Levenshtein Distance** — Fuzzy string matching for product name search

## Features

- Upload products with images; dominant colors are extracted automatically via histogram binning
- Search products by name with fuzzy matching
- Find color-matched products ranked by perceptual similarity
- Admin dashboard for managing the product catalog

## Quick Start

```bash
npm install
npm run build
npm start
```

The dashboard is available at `http://localhost:3000`.

## Tech Stack

Node.js, TypeScript, Express, SQLite (better-sqlite3), Sharp, color-diff
