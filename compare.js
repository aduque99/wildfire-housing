// Side-by-side comparison maps: burn damage (left) and census data (right).
// Uses Leaflet (https://leafletjs.com) for the interactive maps.

// Same colors as the notebook's census maps (cmap3), from low to high
const censusColors = ["#ffffcc", "#fed976", "#fd8d3c", "#e31a1c", "#800026"];

// Same colors as the notebook's ΔNBR maps (cmap1)
const nbrColors = ["forestgreen", "palegreen", "lightcoral", "maroon"];

// How to show each census variable
const censusVariables = {
  occ_units:    { label: "Occupied housing units", breaks: [200, 400, 600, 800], isShare: false },
  renter_share: { label: "Renter share",           breaks: [0.2, 0.4, 0.6, 0.8], isShare: true },
  owner_share:  { label: "Owner share",            breaks: [0.2, 0.4, 0.6, 0.8], isShare: true }
};

const noDataColor = "#cccccc";

function formatValue(value, isShare) {
  if (value === null || value === undefined) {
    return "no data";
  }
  if (isShare) {
    return (value * 100).toFixed(1) + "%";
  }
  return Math.round(value).toLocaleString();
}

// Pick a color by finding which class (break range) the value falls in
function colorFor(value, breaks) {
  if (value === null || value === undefined) {
    return noDataColor;
  }
  for (let i = 0; i < breaks.length; i++) {
    if (value < breaks[i]) {
      return censusColors[i];
    }
  }
  return censusColors[censusColors.length - 1];
}

function addBasemap(map) {
  L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 18
  }).addTo(map);
}

// When one map moves, move the other to the same place
function linkMaps(mapA, mapB) {
  let syncing = false;
  function follow(from, to) {
    from.on("move", () => {
      if (syncing) return;
      syncing = true;
      to.setView(from.getCenter(), from.getZoom(), { animate: false });
      syncing = false;
    });
  }
  follow(mapA, mapB);
  follow(mapB, mapA);
}

function drawNbrLegend(place) {
  document.getElementById(`${place}-nbr-legend`).innerHTML = `
    <div class="legend-gradient" style="background: linear-gradient(to right, ${nbrColors.join(", ")});"></div>
    <div class="legend-labels">
      <span>&minus;0.4<br>regrowth</span>
      <span>0<br>no change</span>
      <span>0.4+<br>burned</span>
    </div>`;
}

function drawCensusLegend(place, variable) {
  const info = censusVariables[variable];
  const b = info.breaks.map(v => info.isShare ? Math.round(v * 100) + "%" : v.toLocaleString());
  const labels = [
    `under ${b[0]}`,
    `${b[0]}&ndash;${b[1]}`,
    `${b[1]}&ndash;${b[2]}`,
    `${b[2]}&ndash;${b[3]}`,
    `${b[3]}+`
  ];
  let html = "";
  labels.forEach((text, i) => {
    html += `<span class="legend-item"><span class="swatch" style="background:${censusColors[i]}"></span>${text}</span>`;
  });
  if (info.isShare) {
    html += `<span class="legend-item"><span class="swatch" style="background:${noDataColor}"></span>no occupied units</span>`;
  }
  document.getElementById(`${place}-census-legend`).innerHTML = html;
}

function setupComparison(place, info, census) {
  const nbrMap = L.map(`${place}-nbr-map`);
  const censusMap = L.map(`${place}-census-map`);
  addBasemap(nbrMap);
  addBasemap(censusMap);

  // Burn damage image
  L.imageOverlay(`assets/compare/${place}_nbr.png`, info.nbr_bounds, { opacity: 0.85 }).addTo(nbrMap);

  nbrMap.fitBounds(info.nbr_bounds);
  censusMap.fitBounds(info.nbr_bounds);
  linkMaps(nbrMap, censusMap);
  drawNbrLegend(place);

  // Year slider
  const slider = document.getElementById(`${place}-year`);
  slider.min = info.years[0];
  slider.max = info.years[info.years.length - 1];
  slider.step = 1;
  slider.value = info.fire_year;

  const variableSelect = document.getElementById(`${place}-variable`);

  let censusLayer = null;
  let outlineLayer = null;

  function update() {
    const variable = variableSelect.value;
    const year = Number(slider.value);
    const varInfo = censusVariables[variable];

    let yearText = String(year);
    if (year === info.fire_year) {
      yearText += " (fire year)";
    }
    document.getElementById(`${place}-year-label`).textContent = yearText;
    document.getElementById(`${place}-census-title`).textContent = `${varInfo.label}, ${year}`;

    // Keep only the block groups for the chosen year
    const features = census.features.filter(f => f.properties.year === year);
    const yearData = { type: "FeatureCollection", features: features };

    // Census map (right)
    if (censusLayer) censusMap.removeLayer(censusLayer);
    censusLayer = L.geoJSON(yearData, {
      style: f => ({
        fillColor: colorFor(f.properties[variable], varInfo.breaks),
        fillOpacity: 0.8,
        color: "white",
        weight: 0.6
      }),
      onEachFeature: (f, layer) => {
        const p = f.properties;
        layer.bindTooltip(
          `<strong>Block group ${p.GEOID}</strong><br>` +
          `${varInfo.label}: ${formatValue(p[variable], varInfo.isShare)}<br>` +
          `Occupied units: ${formatValue(p.occ_units, false)} ` +
          `(${formatValue(p.owner_occ_units, false)} owner, ${formatValue(p.renter_occ_units, false)} renter)`,
          { sticky: true }
        );
        layer.on("mouseover", () => layer.setStyle({ weight: 2, color: "#333" }));
        layer.on("mouseout", () => censusLayer.resetStyle(layer));
      }
    }).addTo(censusMap);

    // Block group outlines on the burn map (left)
    if (outlineLayer) nbrMap.removeLayer(outlineLayer);
    outlineLayer = L.geoJSON(yearData, {
      style: { fill: false, color: "#333", weight: 0.6, opacity: 0.7 },
      interactive: false
    }).addTo(nbrMap);

    drawCensusLegend(place, variable);
  }

  variableSelect.addEventListener("change", update);
  slider.addEventListener("input", update);
  update();
}

// Load the settings file, then each place's census data
fetch("assets/compare/compare_info.json")
  .then(response => {
    if (!response.ok) throw new Error("Could not load compare_info.json");
    return response.json();
  })
  .then(allInfo => {
    Object.keys(allInfo).forEach(place => {
      fetch(`assets/compare/${place}_census.geojson`)
        .then(response => {
          if (!response.ok) throw new Error(`Could not load ${place}_census.geojson`);
          return response.json();
        })
        .then(census => setupComparison(place, allInfo[place], census));
    });
  })
  .catch(error => {
    document.getElementById("compare-message").textContent =
      "The comparison maps could not be loaded. Check that the assets/compare folder is in place, " +
      "and open the page through python -m http.server instead of double-clicking index.html.";
    console.error(error);
  });
