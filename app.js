// This file reads the census summary exported from our notebook
// and draws one bar chart for each study area.

// The year of each fire, used to highlight its bar
const fireYears = {
  "Santa Rosa": 2017,
  "Tucson": 2020
};

// Which chart box on the page belongs to which place
const chartIds = {
  "Santa Rosa": "chart-santa-rosa",
  "Tucson": "chart-tucson"
};

// These variables are shares (0 to 1), so we show them as percentages
const shareVariables = ["owner_share", "renter_share"];

let censusData = [];

// Draw a bar chart for one place and one variable
function drawChart(place, variable) {
  const chart = document.getElementById(chartIds[place]);
  chart.innerHTML = "";

  // Keep only the rows for this place, sorted by year
  const rows = censusData
    .filter(row => row.place === place)
    .sort((a, b) => a.year - b.year);

  const isShare = shareVariables.includes(variable);

  // For counts, the longest bar is the largest value.
  // For shares, a full bar means 100%.
  const values = rows.map(row => row[variable]);
  let maxValue = Math.max(...values);
  if (isShare) {
    maxValue = 1;
  }

  rows.forEach(row => {
    const barRow = document.createElement("div");
    barRow.className = "bar-row";

    const year = document.createElement("span");
    year.className = "bar-year";
    year.textContent = row.year;

    const track = document.createElement("div");
    track.className = "bar-track";

    const bar = document.createElement("div");
    bar.className = "bar";
    if (row.year === fireYears[place]) {
      bar.className = "bar fire-year";
    }
    bar.style.width = (row[variable] / maxValue) * 100 + "%";
    track.appendChild(bar);

    const value = document.createElement("span");
    value.className = "bar-value";
    if (isShare) {
      value.textContent = (row[variable] * 100).toFixed(1) + "%";
    } else {
      value.textContent = row[variable].toLocaleString();
    }

    barRow.appendChild(year);
    barRow.appendChild(track);
    barRow.appendChild(value);
    chart.appendChild(barRow);
  });
}

// Redraw both charts with the variable chosen in the dropdown
function drawAllCharts() {
  const variable = document.getElementById("variable-select").value;
  drawChart("Santa Rosa", variable);
  drawChart("Tucson", variable);
}

// Load the JSON file, then draw the charts
fetch("assets/census_summary.json")
  .then(response => {
    if (!response.ok) {
      throw new Error("Could not load assets/census_summary.json");
    }
    return response.json();
  })
  .then(data => {
    censusData = data;
    drawAllCharts();
    document.getElementById("variable-select").addEventListener("change", drawAllCharts);
  })
  .catch(error => {
    document.getElementById("chart-message").textContent =
      "The chart data could not be loaded. Check that census_summary.json is in the assets folder, " +
      "and open the page through python -m http.server instead of double-clicking index.html.";
    console.error(error);
  });
