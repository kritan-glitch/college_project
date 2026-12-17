"use strict";

// Open-Meteo is a public weather service and does not require an API key.
const API_CONFIG = Object.freeze({
  geocodingUrl: "https://geocoding-api.open-meteo.com/v1/search",
  forecastUrl: "https://api.open-meteo.com/v1/forecast"
});

const WEATHER_CODES = {
  0: ["Clear sky", "☀️"],
  1: ["Mostly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Foggy", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Heavy showers", "🌧️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm with hail", "⛈️"],
  99: ["Thunderstorm with hail", "⛈️"]
};

const elements = {
  searchForm: document.querySelector("#search-form"),
  cityInput: document.querySelector("#city-input"),
  searchButton: document.querySelector(".search-button"),
  locationButton: document.querySelector("#location-button"),
  status: document.querySelector("#status-message"),
  results: document.querySelector("#weather-results"),
  cityName: document.querySelector("#city-name"),
  currentDate: document.querySelector("#current-date"),
  currentIcon: document.querySelector("#current-icon"),
  currentTemperature: document.querySelector("#current-temperature"),
  currentDegree: document.querySelector("#current-degree"),
  currentCondition: document.querySelector("#current-condition"),
  feelsLike: document.querySelector("#feels-like"),
  humidity: document.querySelector("#humidity"),
  windSpeed: document.querySelector("#wind-speed"),
  visibility: document.querySelector("#visibility"),
  sunTimes: document.querySelector("#sun-times"),
  forecastList: document.querySelector("#forecast-list"),
  favoriteButton: document.querySelector("#favorite-button"),
  favoritesSection: document.querySelector("#favorites-section"),
  favoritesList: document.querySelector("#favorites-list"),
  unitC: document.querySelector("#unit-c"),
  unitF: document.querySelector("#unit-f"),
  themeToggle: document.querySelector("#theme-toggle"),
  themeIcon: document.querySelector("#theme-icon")
};

const STORAGE_KEYS = {
  favorites: "weatherly-favorite-cities",
  theme: "weatherly-theme"
};
let currentPlace = null;
let currentWeather = null;
let selectedUnit = "C";
let favorites = readStoredFavorites();

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    showStatus("Your browser couldn't save this preference.", "error");
  }
}

function readStoredFavorites() {
  try {
    const stored = JSON.parse(readStorage(STORAGE_KEYS.favorites) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter((place) =>
      place &&
      typeof place.name === "string" &&
      Number.isFinite(place.latitude) &&
      Number.isFinite(place.longitude)
    ).slice(0, 8);
  } catch {
    return [];
  }
}

function showStatus(message, kind = "") {
  elements.status.className = `status-message${kind ? ` ${kind}` : ""}`;
  elements.status.replaceChildren();
  if (kind === "loading") {
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    elements.status.append(spinner);
  }
  elements.status.append(document.createTextNode(message));
}

function setLoading(isLoading, message = "Finding the latest forecast...") {
  elements.searchButton.disabled = isLoading;
  elements.locationButton.disabled = isLoading;
  elements.searchButton.querySelector("span:first-child").textContent = isLoading ? "Loading" : "Search";
  if (isLoading) showStatus(message, "loading");
}

function describeWeather(code) {
  return WEATHER_CODES[code] || ["Unknown conditions", "🌡️"];
}

function temperatureInSelectedUnit(celsius) {
  return selectedUnit === "F" ? (celsius * 9) / 5 + 32 : celsius;
}

function formatTemperature(celsius) {
  return `${Math.round(temperatureInSelectedUnit(celsius))}°${selectedUnit}`;
}

function formatTime(time) {
  if (!time) return "—";
  const date = new Date(`${time}Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC"
  }).format(date);
}

function formatDate(dateString, options) {
  const date = new Date(`${dateString}T12:00:00Z`);
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...options }).format(date);
}

function displayPlaceName(place) {
  const region = place.admin1 && place.admin1.toLowerCase() !== place.name.toLowerCase()
    ? `, ${place.admin1}`
    : "";
  return `${place.name}${region}${place.country ? `, ${place.country}` : ""}`;
}

async function fetchJson(url) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("Network issue: check your connection and try again.");
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error("We couldn't find that city. Check the spelling and try again.");
    if (response.status >= 500) throw new Error("The weather service is temporarily unavailable. Please try again.");
    throw new Error(`The weather service returned an error (${response.status}). Please try again.`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error("The weather service sent an unreadable response. Please try again.");
  }
}

async function searchCity(city) {
  const url = new URL(API_CONFIG.geocodingUrl);
  url.search = new URLSearchParams({ name: city, count: "1", language: "en", format: "json" });
  const data = await fetchJson(url);
  const place = data.results?.[0];
  if (!place) throw new Error(`We couldn't find “${city}”. Check the spelling and try again.`);
  await loadPlace({
    name: place.name,
    admin1: place.admin1,
    country: place.country,
    latitude: place.latitude,
    longitude: place.longitude
  });
}

async function fetchWeather(place) {
  const url = new URL(API_CONFIG.forecastUrl);
  url.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,visibility",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset",
    forecast_days: "6",
    timezone: "auto"
  });
  const data = await fetchJson(url);
  if (!data.current || !data.daily) throw new Error("The weather service returned incomplete data. Please try again.");
  return data;
}

async function loadPlace(place) {
  setLoading(true);
  try {
    const weather = await fetchWeather(place);
    currentPlace = place;
    currentWeather = weather;
    renderWeather();
    showStatus(`Showing live weather for ${displayPlaceName(place)}.`, "");
    renderFavorites();
  } catch (error) {
    showStatus(error instanceof Error ? error.message : "Something went wrong. Please try again.", "error");
  } finally {
    setLoading(false);
  }
}

function renderWeather() {
  const { current, daily } = currentWeather;
  const [condition, defaultIcon] = describeWeather(current.weather_code);
  const icon = current.is_day === 0 && current.weather_code <= 2 ? "🌙" : defaultIcon;
  elements.results.hidden = false;
  elements.cityName.textContent = displayPlaceName(currentPlace);
  elements.currentDate.textContent = formatDate(current.time.slice(0, 10), {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  elements.currentIcon.textContent = icon;
  elements.currentTemperature.textContent = Math.round(temperatureInSelectedUnit(current.temperature_2m));
  elements.currentDegree.textContent = `°${selectedUnit}`;
  elements.currentCondition.textContent = condition;
  elements.feelsLike.textContent = formatTemperature(current.apparent_temperature);
  elements.humidity.textContent = `${current.relative_humidity_2m}%`;
  elements.windSpeed.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  elements.visibility.textContent = `${(current.visibility / 1000).toFixed(1)} km`;
  elements.sunTimes.textContent = `${formatTime(daily.sunrise?.[0])} / ${formatTime(daily.sunset?.[0])}`;
  elements.favoriteButton.classList.toggle("saved", isFavorite(currentPlace));
  elements.favoriteButton.textContent = isFavorite(currentPlace) ? "♥" : "♡";
  elements.favoriteButton.setAttribute(
    "aria-label",
    isFavorite(currentPlace) ? "Remove this city from favorites" : "Save this city to favorites"
  );
  elements.favoriteButton.title = isFavorite(currentPlace) ? "Remove from favorites" : "Save to favorites";
  elements.unitC.classList.toggle("active", selectedUnit === "C");
  elements.unitF.classList.toggle("active", selectedUnit === "F");
  elements.unitC.setAttribute("aria-pressed", String(selectedUnit === "C"));
  elements.unitF.setAttribute("aria-pressed", String(selectedUnit === "F"));
  renderForecast(daily);
}

function renderForecast(daily) {
  elements.forecastList.replaceChildren();
  for (let index = 0; index < 5; index += 1) {
    const day = document.createElement("article");
    day.className = "forecast-day";
    const dateLabel = document.createElement("span");
    dateLabel.className = "forecast-name";
    dateLabel.textContent = index === 0 ? "Today" : formatDate(daily.time[index], { weekday: "short" });
    const [condition, icon] = describeWeather(daily.weather_code[index]);
    const weatherIcon = document.createElement("span");
    weatherIcon.className = "forecast-icon";
    weatherIcon.setAttribute("role", "img");
    weatherIcon.setAttribute("aria-label", condition);
    weatherIcon.textContent = icon;
    const temperatures = document.createElement("div");
    temperatures.className = "forecast-temperatures";
    const high = document.createElement("span");
    high.textContent = formatTemperature(daily.temperature_2m_max[index]);
    const low = document.createElement("span");
    low.className = "forecast-low";
    low.textContent = formatTemperature(daily.temperature_2m_min[index]);
    temperatures.append(high, low);
    day.append(dateLabel, weatherIcon, temperatures);
    elements.forecastList.append(day);
  }
}

function isFavorite(place) {
  return favorites.some((favorite) =>
    favorite.latitude === place.latitude && favorite.longitude === place.longitude
  );
}

function toggleFavorite() {
  if (!currentPlace) return;
  if (isFavorite(currentPlace)) {
    favorites = favorites.filter((place) =>
      place.latitude !== currentPlace.latitude || place.longitude !== currentPlace.longitude
    );
  } else {
    if (favorites.length >= 8) favorites.shift();
    favorites.push(currentPlace);
  }
  writeStorage(STORAGE_KEYS.favorites, JSON.stringify(favorites));
  renderWeather();
  renderFavorites();
}

function renderFavorites() {
  elements.favoritesList.replaceChildren();
  elements.favoritesSection.hidden = favorites.length === 0;
  favorites.forEach((place, index) => {
    const item = document.createElement("div");
    item.className = "favorites-item";
    const city = document.createElement("button");
    city.className = "favorite-city";
    city.type = "button";
    city.setAttribute("aria-label", `Show weather for ${displayPlaceName(place)}`);
    const name = document.createElement("span");
    name.className = "favorite-city-name";
    name.textContent = displayPlaceName(place);
    city.append(name);
    city.addEventListener("click", () => loadPlace(place));
    const remove = document.createElement("button");
    remove.className = "remove-favorite";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove ${displayPlaceName(place)} from favorites`);
    remove.addEventListener("click", () => {
      favorites.splice(index, 1);
      writeStorage(STORAGE_KEYS.favorites, JSON.stringify(favorites));
      renderFavorites();
      if (currentPlace) renderWeather();
    });
    item.replaceChildren(city, remove);
    elements.favoritesList.append(item);
  });
}

function useCurrentLocation() {
  if (!navigator.geolocation) {
    showStatus("Your browser doesn't support location access. Search for a city instead.", "error");
    return;
  }
  setLoading(true, "Finding your location...");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      loadPlace({
        name: "Your location",
        latitude: coords.latitude,
        longitude: coords.longitude
      });
    },
    (error) => {
      const message = error.code === error.PERMISSION_DENIED
        ? "Location access was denied. Allow it in your browser or search for a city."
        : error.code === error.TIMEOUT
          ? "Finding your location took too long. Please try again."
          : "We couldn't find your location. Please try again or search for a city.";
      setLoading(false);
      showStatus(message, "error");
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
}

function setUnit(unit) {
  selectedUnit = unit;
  if (currentWeather) renderWeather();
}

function setTheme(theme) {
  const light = theme === "light";
  document.body.classList.toggle("light-theme", light);
  elements.themeIcon.textContent = light ? "☾" : "☼";
  elements.themeToggle.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  elements.themeToggle.title = light ? "Switch to dark theme" : "Switch to light theme";
}

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = elements.cityInput.value.trim();
  if (!city) {
    showStatus("Enter a city name to search.", "error");
    elements.cityInput.focus();
    return;
  }
  setLoading(true, "Searching for your city...");
  searchCity(city).catch((error) => {
    setLoading(false);
    showStatus(error instanceof Error ? error.message : "Something went wrong. Please try again.", "error");
  });
});
elements.locationButton.addEventListener("click", useCurrentLocation);
elements.favoriteButton.addEventListener("click", toggleFavorite);
elements.unitC.addEventListener("click", () => setUnit("C"));
elements.unitF.addEventListener("click", () => setUnit("F"));
elements.themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("light-theme") ? "dark" : "light";
  setTheme(nextTheme);
  writeStorage(STORAGE_KEYS.theme, nextTheme);
});

setTheme(readStorage(STORAGE_KEYS.theme) === "light" ? "light" : "dark");
renderFavorites();
