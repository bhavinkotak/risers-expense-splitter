# Risers Cricket Match Participation Tracker

Track player participation across all Risers Cricket matches from the Dallas Cricket Organization.

## Features

- 📊 **Automated Data Extraction** - Uses the Dallas Cricket API to fetch match data
- 🏏 **Player Tracking** - Tracks who batted and who did not bat in each match
- 📅 **Match History** - Records all played matches with dates and opponents
- 🌐 **Visual Dashboard** - Interactive HTML grid showing participation
- 🎯 **Tournament Filter** - Data from DCL Summer Tournament 2025 onwards

## Current Data

- **25 total matches** from DCL Summer Tournament 2025 onwards
- **20 played matches** (5 rained out/scheduled)
- **24 unique players** tracked

### Tournaments Covered
- DCL Summer Tournament 2025 (9 matches)
- DCL Fall Tournament 2025 (8 matches)
- DCL Spring Tournament 2026 (7 matches, ongoing)

## Installation

```bash
# No dependencies required for the API-based scraper!
# Just run:
node api_scraper.js
```

## Usage

### 1. Run the Scraper

```bash
node api_scraper.js
```

This will:
- Fetch all matches for Risers (Team ID: 88) from the Dallas Cricket API
- Filter matches from DCL Summer Tournament 2025 onwards
- Parse each scorecard to extract player names
- Identify who batted and who bowled (did not bat)
- Generate `match_data.json` with complete participation data

### 2. View the Dashboard

```bash
# Simply open dashboard.html in your browser
open dashboard.html

# Or start a local server:
python3 -m http.server 8080
# Then open http://localhost:8080/dashboard.html
```

## Dashboard Features

- **Player Search** - Filter players by name
- **Match Filter** - Show participation for specific matches
- **Visual Grid** - Shows participation status:
  - `B` (Green) = Batted
  - `DNB` (Orange) = Did Not Bat (played but didn't bat)
  - `-` (Grey) = Did not play

## Files

| File | Description |
|------|-------------|
| `api_scraper.js` | Main scraper using Dallas Cricket API |
| `dashboard.html` | Visual participation grid |
| `match_data.json` | Generated data file |

## Configuration

Edit `api_scraper.js` to change the team or date range:

```javascript
const CONFIG = {
  TEAM_ID: 88,              // Change to your team ID
  TEAM_NAME: 'Risers',
  START_DATE: '2025-04-01', // Filter start date
  START_TOURNAMENT: 'DCL Summer Tournament 2025',
  ...
};
```

### Name Aliases

If player names appear differently in some scorecards, add aliases:

```javascript
const NAME_ALIASES = {
  'Bhavin Narendra Kotak': 'Bhavin Kotak',
  // Add more as needed
};
```
