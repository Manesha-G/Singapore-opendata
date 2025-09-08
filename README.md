# Singapore Traffic Cameras

A React application that displays live traffic camera feeds from Singapore with reverse geocoding functionality to show human-readable location names.

## Features

- Live traffic camera feeds from Singapore's LTA DataMall API
- Reverse geocoding using OneMap API to display area names
- Real-time camera images with location information
- Responsive grid layout

## Setup

### Prerequisites

You need two API keys to run this application:

1. **LTA DataMall API Key**: Register at [LTA DataMall](https://www.mytransport.sg/content/mytransport/home/dataMall.html)
2. **OneMap API Token**: Register at [OneMap](https://www.onemap.gov.sg/)

### Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# LTA DataMall API Key
VITE_LTA_API_KEY=YOUR_LTA_DATAMALL_ACCOUNT_KEY

# OneMap API Token
VITE_ONEMAP_API_TOKEN=YOUR_ONEMAP_ACCESS_TOKEN
```

### Installation

```bash
npm install
npm run dev
```

## API Integration

The application combines two APIs:

1. **LTA Traffic Images API**: Provides camera coordinates and live images
2. **OneMap Reverse Geocode API**: Converts coordinates to human-readable addresses

## Data Sources

- Traffic camera data: Singapore Government open data (Data.gov.sg)
- Location data: OneMap (Singapore Land Authority)
- Subject to Singapore Open Data Licence v1.0

## Technologies Used

- React + Vite
- LTA DataMall API
- OneMap API
- Modern CSS Grid Layout
