# Weatherly

A responsive weather app built with semantic HTML, CSS, and vanilla JavaScript. Search for a city or use your current location to see live conditions, a five-day forecast, sunrise and sunset, and more.

## Run locally

1. Download or clone this project.
2. Open `index.html` in a modern browser. If your browser restricts requests from local files, serve the project with any static web server (for example, `python3 -m http.server 8000`) and visit `http://localhost:8000`.
3. Search for a city, or allow location access to use your current location.

The app uses the free [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) and [Forecast API](https://open-meteo.com/en/docs) over HTTPS. Neither API requires a key, so there is no secret or API-key placeholder to configure or expose in the browser. The API URLs are grouped in `API_CONFIG` near the top of `script.js` if you need to change the provider.

Location access requires browser permission and a secure context (HTTPS or localhost). Weather data requires an internet connection.

## Features

- Current temperature, condition, feels-like temperature, humidity, wind speed, and visibility
- Five-day forecast, sunrise, and sunset
- Celsius/Fahrenheit conversion
- Current-location lookup, favorite cities saved in local storage, and a light/dark theme
- Loading feedback and clear messages for invalid cities, network errors, and API errors
