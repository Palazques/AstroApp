// app.js (Full Feature Handler)

// Define global functions FIRST so they're available for onclick handlers
function toggleDropdown() {
    const dropdown = document.getElementById('body-selector-dropdown');
    if (dropdown) {
        dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
    }
}

function selectAllBodies(checked) {
    const checkboxes = document.querySelectorAll('#body-selector-dropdown input');
    if (checkboxes.length === 0) {
        console.warn('No checkboxes found. UI may not be initialized yet.');
        return;
    }
    checkboxes.forEach(cb => {
        cb.checked = checked;
    });
    if (typeof updateBodySelection === 'function') {
        updateBodySelection(); // Redraw chart immediately
    }
}

// Attach to window for explicit global access
window.toggleDropdown = toggleDropdown;
window.selectAllBodies = selectAllBodies;

const API_ENDPOINT = "http://localhost:8003/api/chart";

// --- Global State Variables ---
let currentInterval = null;
const NATAL_STORAGE_KEY = 'natalChartData';
let lastFetchedData = null; // Store the last fetched data for redrawing

// Astrological Glyphs (used by Gemini and needed for drawing)
const GLYPHS = {
    "Sun": "☉", "Moon": "☽", "Mercury": "☿", "Venus": "♀", "Mars": "♂",
    "Jupiter": "♃", "Saturn": "♄", "Uranus": "♅", "Neptune": "♆", "Pluto": "♇",
    "Ascendant": "ASC", "MC": "MC", "Mean Node": "☊"
};

// The definitive list of selectable bodies for the UI
const SELECTABLE_BODIES = [
    { name: "Sun", glyph: "☉" },
    { name: "Moon", glyph: "☽" },
    { name: "Mercury", glyph: "☿" },
    { name: "Venus", glyph: "♀" },
    { name: "Mars", glyph: "♂" },
    { name: "Jupiter", glyph: "♃" },
    { name: "Saturn", glyph: "♄" },
    { name: "Uranus", glyph: "♅" },
    { name: "Neptune", glyph: "♆" },
    { name: "Pluto", glyph: "♇" }
];

// --- Visualization Constants (Keep consistent with your drawing code) ---
const CHART_SIZE = 500;
const CENTER = CHART_SIZE / 2;
const RADIUS = CENTER * 0.8;
const PLANET_RING_RADIUS = RADIUS * 0.8;

// --- NEW Visualization Constants for the Map View ---
const AU_SCALE = 150; // Pixels per Astronomical Unit (AU) for the map scale
// This constant will determine how large the orbits look

// Standard Orbital Radii (Semi-Major Axis) in Astronomical Units
const ORBITAL_RADII_AU = {
    "Mercury": 0.387,
    "Venus": 0.723,
    "Earth": 1.000,
    "Mars": 1.524,
    "Jupiter": 5.203,
    "Saturn": 9.537,
    "Uranus": 19.191,
    "Neptune": 30.069,
    "Pluto": 39.482,
    "Moon": 0.00257,  // Moon's distance from Earth in AU
    "Sun": 0.0
};

// --- UTILITY FUNCTIONS ---

function updateBodySelection() {
    updateDisplayCount();
    // Trigger the main chart calculation using the form submission handler
    const calculateBtn = document.getElementById('calculate-btn');
    if (calculateBtn) {
        calculateBtn.click();
    }
}

function getSelectedBodies() {
    const selected = [];
    const checkboxes = document.querySelectorAll('#body-selector-dropdown input:checked');
    checkboxes.forEach(cb => {
        selected.push(cb.value);
    });

    // CRITICAL: Always include Ascendant and MC for line stability
    selected.push('Ascendant', 'MC');
    return selected;
}

function buildBodySelectorUI() {
    const container = document.getElementById('body-selector-dropdown');
    if (!container) {
        console.error('body-selector-dropdown container not found');
        return;
    }
    container.innerHTML = '';

    SELECTABLE_BODIES.forEach(body => {
        const inputId = `body-check-${body.name}`;
        const label = document.createElement('label');

        // Create the checkbox
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.id = inputId;
        input.value = body.name;
        input.checked = true; // Default to selected

        // Add event listener to redraw chart immediately on change
        input.addEventListener('change', updateBodySelection);

        label.appendChild(input);
        label.insertAdjacentText('beforeend', ` ${body.name} (${body.glyph})`);
        container.appendChild(label);
    });
    updateDisplayCount();
}

function updateDisplayCount() {
    const checked = Array.from(document.querySelectorAll('#body-selector-dropdown input:checked')).length;
    document.getElementById('selector-display').value = `${checked} Bodies Selected`;
}

function stopRealTimeUpdate() {
    if (currentInterval) {
        clearInterval(currentInterval);
        currentInterval = null;
        document.getElementById('realtime-btn').textContent = "Start Real-Time (Live) Chart";
    }
}

function parseDateTime(dtInput) {
    // Handle both Date objects and date strings
    const dt = dtInput instanceof Date ? dtInput : new Date(dtInput);
    return {
        year: dt.getUTCFullYear(),
        month: dt.getUTCMonth() + 1, // JS months are 0-11
        day: dt.getUTCDate(),
        hour: dt.getUTCHours(),
        minute: dt.getUTCMinutes()
    };
}

function buildAddressString() {
    const country = document.getElementById('country').value.trim();
    const region = document.getElementById('region').value.trim();
    const city = document.getElementById('city').value.trim();

    // Build address string: "City, Region, Country" or "City, Country" if region is empty
    let address = city;
    if (region) {
        address += `, ${region}`;
    }
    address += `, ${country}`;

    return address;
}

// --- CORE FETCHING LOGIC ---
// --- CORE FETCHING LOGIC ---
async function fetchAndVisualizeChart(params, addressString, isNatal = false, chartType = 'natal') {
    console.log("fetchAndVisualizeChart called with:", params, addressString, chartType);
    stopRealTimeUpdate();

    document.getElementById('interpretation').innerHTML = 'Calculating chart and generating report...';

    // 1. Read the selected view mode
    const viewMode = document.getElementById('view-mode').value;

    // 2. Construct the URL with the new view_mode and chart_type parameters
    const url = `${API_ENDPOINT}?${new URLSearchParams(params).toString()}&address=${encodeURIComponent(addressString)}&view_mode=${viewMode}&chart_type=${chartType}`;
    console.log("Fetching URL:", url);

    try {
        const response = await fetch(url);
        const data = await response.json();
        console.log("Data received:", data);

        // Check for specific error messages from FastAPI/geocoding
        if (data.detail) {
            throw new Error(data.detail);
        }

        // Store the fetched data for redrawing when body selection changes
        lastFetchedData = data;
        lastFetchedData.addressString = addressString; // Store address for display
        lastFetchedData.chartType = chartType; // Store chart type for redraw

        // 3. Check if this is a map response (has map_points key)
        if (data.map_points) {
            // This is a map view response (geocentric or heliocentric)
            const mapType = data.view_mode === 'heliomap' ? 'HELIOCENTRIC' : 'GEOCENTRIC';
            document.getElementById('interpretation').innerHTML = `${mapType} map view active. Report summary is only available in Chart View.`;

            // Use the renamed generic function with the appropriate mode
            drawSolarSystemMap(data.map_points, data.view_mode === 'heliomap' ? 'heliocentric' : 'geocentric');

            const info = `View: ${mapType} MAP | Location: ${addressString}`;
            document.getElementById('chart-info').innerHTML = `<p style="font-style: italic">${info}</p>`;
        } else {
            // This is a chart view response (standard astrological chart)
            // Display the Interpretation
            if (data.interpretation_summary) {
                document.getElementById('interpretation').innerHTML = `<p>${data.interpretation_summary.replace(/\n\n/g, '</p><p>')}</p>`;
            } else {
                document.getElementById('interpretation').innerHTML = 'Chart data received, but interpretation summary is missing.';
            }

            // Draw the standard Astrological Chart Wheel
            if (data.visualization_points) {
                // Debug: Log what points we received
                console.log("Visualization points received:", data.visualization_points);
                console.log("Point names:", data.visualization_points.map(p => p.name));
                drawChartWheel(data.visualization_points, data.house_cusps);
            } else {
                throw new Error('Chart data is missing visualization_points');
            }

            // Display Chart Info
            const chartTypeLabel = chartType === 'transit' ? 'DAILY HOROSCOPE' : 'NATAL CHART';
            const info = `View: ${chartTypeLabel} | Location: ${addressString}`;
            document.getElementById('chart-info').innerHTML = `<p style="font-style: italic">${info}</p>`;
        }

        // --- NEW: Update Sonification if Active ---
        if (typeof updateSonification === 'function') {
            updateSonification();
        }

    } catch (error) {
        document.getElementById('interpretation').innerText = 'Error loading data: ' + error.message;
        console.error("Fetch Error:", error);
    }
}

// Function to redraw the chart with current body selection (uses cached data)
function redrawChartWithCurrentSelection() {
    if (!lastFetchedData) {
        // If no data is cached, trigger a new calculation
        const calculateBtn = document.getElementById('calculate-btn');
        if (calculateBtn) {
            calculateBtn.click();
        }
        return;
    }

    // Redraw using the cached data with new body filter
    const data = lastFetchedData;
    const addressString = data.addressString || 'Unknown';
    const chartType = data.chartType || 'natal';

    if (data.map_points) {
        // This is a map view response (geocentric or heliocentric)
        const mapType = data.view_mode === 'heliomap' ? 'HELIOCENTRIC' : 'GEOCENTRIC';
        document.getElementById('interpretation').innerHTML = `${mapType} map view active. Report summary is only available in Chart View.`;

        // Redraw with filtered bodies
        drawSolarSystemMap(data.map_points, data.view_mode === 'heliomap' ? 'heliocentric' : 'geocentric');

        const info = `View: ${mapType} MAP | Location: ${addressString}`;
        document.getElementById('chart-info').innerHTML = `<p style="font-style: italic">${info}</p>`;
    } else if (data.visualization_points) {
        // This is a chart view response
        if (data.interpretation_summary) {
            document.getElementById('interpretation').innerHTML = `<p>${data.interpretation_summary.replace(/\n\n/g, '</p><p>')}</p>`;
        }

        // Redraw with filtered bodies
        drawChartWheel(data.visualization_points, data.house_cusps);

        const chartTypeLabel = chartType === 'transit' ? 'DAILY HOROSCOPE' : 'NATAL CHART';
        const info = `View: ${chartTypeLabel} | Location: ${addressString}`;
        document.getElementById('chart-info').innerHTML = `<p style="font-style: italic">${info}</p>`;
    }
}

// --- FEATURE HANDLERS ---

// 1. Handle Specific Date/Time Submission
document.getElementById('chart-form').addEventListener('submit', function (e) {
    console.log("Form submitted!");
    e.preventDefault();
    const dt = document.getElementById('datetime').value;
    console.log("Datetime value:", dt);

    // --- NEW: Collect the hierarchical address ---
    const country = document.getElementById('country').value.trim();
    const region = document.getElementById('region').value.trim();
    const city = document.getElementById('city').value.trim();

    // Concatenate the address parts into a single string for geopy to process
    let address = `${city}`;
    if (region) address += `, ${region}`;
    address += `, ${country}`;
    console.log("Address built:", address);

    if (dt && address) {
        const timeParts = parseDateTime(dt);
        const params = { ...timeParts };

        // Pass the new address string to the fetching function
        // Default to 'natal' for specific dates
        fetchAndVisualizeChart(params, address, false, 'natal');
    } else {
        console.warn("Missing datetime or address");
    }
});

// 2. Handle Real-Time (Live) Mode
document.getElementById('realtime-btn').addEventListener('click', function () {
    if (currentInterval) {
        stopRealTimeUpdate();
        return;
    }

    // Use the address from the form fields for real-time updates
    const addressString = buildAddressString();

    // Function to run the fetch every minute
    const updateChart = () => {
        const now = new Date();
        const timeParts = parseDateTime(now);
        // Use 'transit' for real-time daily horoscope
        fetchAndVisualizeChart(timeParts, addressString, false, 'transit');
    };

    // Run immediately, then every 60 seconds
    updateChart();
    currentInterval = setInterval(updateChart, 60000);
    document.getElementById('realtime-btn').textContent = "Stop Real-Time Update";
});

// 3. Handle Natal Chart Setting and Viewing
document.getElementById('set-natal-btn').addEventListener('click', function () {
    const dt = document.getElementById('datetime').value;
    const addressString = buildAddressString();

    if (dt && addressString) {
        const natalData = { dt, address: addressString };
        localStorage.setItem(NATAL_STORAGE_KEY, JSON.stringify(natalData));
        alert('Natal Chart data saved!');

        // Update button status and calculate chart
        document.getElementById('view-natal-btn').disabled = false;
        const timeParts = parseDateTime(dt);

        // Fetch and visualize, then store as natalChartData
        fetchAndVisualizeChart(timeParts, addressString, true, 'natal').then(() => {
            // Since fetchAndVisualizeChart updates lastFetchedData, we can copy it
            // But better to be safe and ensure we have the specific natal data
            if (lastFetchedData && lastFetchedData.chartType === 'natal') {
                natalChartData = lastFetchedData;
                console.log("Natal data stored in memory:", natalChartData);
            }
        });
    } else {
        alert('Please enter a valid date, time, and location before setting the natal chart.');
    }
});

document.getElementById('view-natal-btn').addEventListener('click', function () {
    const natalJson = localStorage.getItem(NATAL_STORAGE_KEY);
    if (natalJson) {
        const natalData = JSON.parse(natalJson);
        const timeParts = parseDateTime(natalData.dt);
        const addressString = natalData.address || buildAddressString();

        fetchAndVisualizeChart(timeParts, addressString, true, 'natal').then(() => {
            if (lastFetchedData && lastFetchedData.chartType === 'natal') {
                natalChartData = lastFetchedData;
                console.log("Natal data stored in memory:", natalChartData);
            }
        });
    } else {
        alert('No Natal Chart data saved. Please use the "Set & Calculate Natal Chart" button first.');
        document.getElementById('view-natal-btn').disabled = true;
    }
});

// Note: Body selector event listeners are now handled by individual checkbox change events
// in the buildBodySelectorUI() function, which call updateBodySelection()

// Initial check for saved natal data on page load
(function init() {
    if (localStorage.getItem(NATAL_STORAGE_KEY)) {
        document.getElementById('view-natal-btn').disabled = false;
    }
    // Build the body selector UI with checkboxes when DOM is ready
    function initializeBodySelector() {
        if (document.getElementById('body-selector-dropdown')) {
            buildBodySelectorUI();
        } else {
            // Retry after a short delay if element doesn't exist yet
            setTimeout(initializeBodySelector, 100);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeBodySelector);
    } else {
        // DOM is already loaded
        initializeBodySelector();
    }
})();

// Also ensure it runs on window load as a fallback
window.addEventListener('load', function () {
    if (document.getElementById('body-selector-dropdown') && document.getElementById('body-selector-dropdown').children.length === 0) {
        buildBodySelectorUI();
    }
    // Initialize audio UI
    buildAudioSelectorUI();
});

// --- DATA SONIFICATION LOGIC ---

// 1. Frequency Map (Hz)
// 1. Frequency Map (Hz)
// Base frequencies derived from planetary radio emissions
const PLANET_AUDIO_CONFIG = {
    "Mercury": 141.27,
    "Venus": 221.23,
    "Earth": 126.22,
    "Mars": 144.72,
    "Jupiter": 183.58,
    "Saturn": 147.85,
    "Uranus": 207.36,
    "Neptune": 211.44,
    "Pluto": 140.25,
    "Sun": 126.22, // Same as Earth for now, or 252.44 (Octave up)
    "Moon": 210.42
};

// Helper to get frequency from config
function getPlanetFrequency(planetName) {
    return PLANET_AUDIO_CONFIG[planetName] || 440;
}

// 3. Audio State
let audioContext = null;
let activeOscillators = {}; // Map: planetName -> { osc, gain, filter }
let isSonificationActive = false;

// 3.5 Transit Sonification State
let transitChartData = null; // Stores current day's chart data
let natalChartData = null;   // Stores the user's natal chart data (separate from display)
let activeTransitOscillators = {}; // Map: planetName -> { osc, gain, filter, panner }
let isTransitSonificationActive = false;


// 4. UI Helpers for Audio
function toggleAudioDropdown() {
    const dropdown = document.getElementById('audio-selector-dropdown');
    if (dropdown) {
        dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
    }
}
window.toggleAudioDropdown = toggleAudioDropdown; // Global access

function buildAudioSelectorUI() {
    const container = document.getElementById('audio-selector-dropdown');
    if (!container) return;

    container.innerHTML = '';

    // Add Select All / Deselect All button
    const toggleButton = document.createElement('button');
    toggleButton.textContent = 'Deselect All';
    toggleButton.style.cssText = 'width: 100%; margin-bottom: 8px; padding: 4px; cursor: pointer;';
    toggleButton.addEventListener('click', (e) => {
        e.preventDefault();
        const checkboxes = container.querySelectorAll('input[type="checkbox"]');
        const allChecked = Array.from(checkboxes).every(cb => cb.checked);

        checkboxes.forEach(cb => {
            cb.checked = !allChecked;
        });

        toggleButton.textContent = allChecked ? 'Select All' : 'Deselect All';

        // Restart sonification if active
        if (isSonificationActive) {
            stopSonification();
            playNatalSonification();
        }
        updateAudioDisplayCount();
    });
    container.appendChild(toggleButton);

    // Only include planets with defined frequencies
    Object.keys(PLANET_AUDIO_CONFIG).forEach(planet => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = planet;
        input.checked = true; // Default all selected

        // Update live if active
        input.addEventListener('change', () => {
            if (isSonificationActive) {
                // Restart sonification to reflect selection change
                stopSonification();
                playNatalSonification();
            }
            updateAudioDisplayCount();

            // Update toggle button text
            const checkboxes = container.querySelectorAll('input[type="checkbox"]');
            const allChecked = Array.from(checkboxes).every(cb => cb.checked);
            toggleButton.textContent = allChecked ? 'Deselect All' : 'Select All';
        });

        label.appendChild(input);
        label.insertAdjacentText('beforeend', ` ${planet}`);
        container.appendChild(label);
    });
    updateAudioDisplayCount();
}

function updateAudioDisplayCount() {
    const checked = document.querySelectorAll('#audio-selector-dropdown input:checked').length;
    const display = document.getElementById('audio-selector-display');
    if (display) display.value = `${checked} Planets Selected`;
}

function getSelectedAudioPlanets() {
    const selected = [];
    document.querySelectorAll('#audio-selector-dropdown input:checked').forEach(cb => {
        selected.push(cb.value);
    });
    return selected;
}

// 5. Core Audio Functions
function initAudio() {
    if (!audioContext) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioContext = new AudioContext();
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
}

/**
 * Calculates the intensity/filter modulation based on transit stage.
 * House is 30 degrees.
 * 0-15 deg: Approaching (Intensity 0.2 -> 1.0)
 * 15 deg: Peak (Intensity 1.0)
 * 15-30 deg: Leaving (Intensity 1.0 -> 0.2)
 */
function getHouseStageModulation(housePos) {
    // housePos is 1.0 to 12.999. Fraction part is position within house.
    const fraction = housePos % 1; // 0.0 to 0.999...
    const degrees = fraction * 30; // 0 to 30 degrees

    let intensity = 0;

    if (degrees <= 15) {
        // Approaching: 0 deg -> 0.2, 15 deg -> 1.0
        intensity = 0.2 + (degrees / 15) * 0.8;
    } else {
        // Leaving: 15 deg -> 1.0, 30 deg -> 0.2
        intensity = 1.0 - ((degrees - 15) / 15) * 0.8;
    }

    return Math.max(0.1, Math.min(1.0, intensity));
}

/**
 * Calculates stereo pan value (-1.0 to 1.0) from planet's X coordinate
 * @param {number} x - X coordinate from visualization data (typically -400 to 400)
 * @returns {number} Pan value: -1.0 (full left), 0.0 (center), 1.0 (full right)
 */
function calculatePanFromPosition(x) {
    // Assuming chart X coordinates range from approximately -400 to 400
    // Map to pan range -1.0 to 1.0
    const chartRadius = 400;
    let pan = x / chartRadius;

    // Clamp to valid range
    pan = Math.max(-1.0, Math.min(1.0, pan));

    return pan;
}

/**
 * Creates a synthesizer voice for a planet based on its configuration
 * Returns an object containing all created audio nodes for later control/cleanup
 */
function createPlanetVoice(audioContext, planetName, housePos, destinationNode, distanceAU = 1.0) {
    const freq = getPlanetFrequency(planetName);
    if (!freq) return null;

    const intensity = getHouseStageModulation(housePos);

    // --- DISTANCE MODULATION LOGIC ---
    // Min/Max distance reference (AU) for normalization
    // Mercury ~0.5, Pluto ~40. Using Log scale for better feel.
    const MIN_DIST = 0.3;
    const MAX_DIST = 40.0;

    // Normalize distance to 0.0 - 1.0 range (Logarithmic)
    // 0.0 = Close (Bass/Fundamental)
    // 1.0 = Far (Treble/Octave)
    const logDist = Math.log(Math.max(MIN_DIST, distanceAU));
    const logMin = Math.log(MIN_DIST);
    const logMax = Math.log(MAX_DIST);

    let mix = (logDist - logMin) / (logMax - logMin);
    mix = Math.max(0, Math.min(1, mix)); // Clamp 0-1

    // Master Gain for this voice
    const masterGain = audioContext.createGain();
    masterGain.connect(destinationNode);

    // Base volume calculation
    // Lower frequencies need more gain to be heard
    let baseVol = 0.1;
    if (freq < 200) baseVol = 0.15;

    masterGain.gain.value = baseVol * intensity;

    // --- DUAL OSCILLATOR SETUP ---

    // 1. Fundamental Oscillator (Bass/Close)
    const oscBase = audioContext.createOscillator();
    oscBase.type = 'sine';
    oscBase.frequency.value = freq;

    const gainBase = audioContext.createGain();
    gainBase.gain.value = 1.0 - mix; // Fades out as planet gets farther

    oscBase.connect(gainBase);
    gainBase.connect(masterGain);
    oscBase.start();

    // 2. Octave Oscillator (Treble/Far)
    const oscOctave = audioContext.createOscillator();
    oscOctave.type = 'sine';
    oscOctave.frequency.value = freq * 2; // One octave up

    const gainOctave = audioContext.createGain();
    gainOctave.gain.value = mix; // Fades in as planet gets farther

    oscOctave.connect(gainOctave);
    gainOctave.connect(masterGain);
    oscOctave.start();

    return {
        oscBase, gainBase,
        oscOctave, gainOctave,
        masterGain, baseVol,
        mix // Return mix for debugging/updates
    };
}

/**
 * Helper to safely stop and disconnect a voice
 */
function stopVoice(voiceNodes) {
    if (!voiceNodes) return;
    try {
        if (voiceNodes.oscBase) { voiceNodes.oscBase.stop(); voiceNodes.oscBase.disconnect(); }
        if (voiceNodes.oscOctave) { voiceNodes.oscOctave.stop(); voiceNodes.oscOctave.disconnect(); }
        if (voiceNodes.gainBase) voiceNodes.gainBase.disconnect();
        if (voiceNodes.gainOctave) voiceNodes.gainOctave.disconnect();
        if (voiceNodes.masterGain) voiceNodes.masterGain.disconnect();
        if (voiceNodes.panner) voiceNodes.panner.disconnect();
    } catch (e) { console.error("Error stopping voice:", e); }
}

function stopSonification() {
    Object.values(activeOscillators).forEach(voice => stopVoice(voice));
    activeOscillators = {};
    isSonificationActive = false;
}

// NEW: Update active sounds if data changes (Live Mode)
function updateSonification() {
    if (!isSonificationActive || !lastFetchedData) return;

    const points = lastFetchedData.visualization_points;

    points.forEach(point => {
        const voice = activeOscillators[point.name];
        if (voice) {
            // Update existing sound parameters based on new house position
            const housePos = point.house_pos || 1.0;
            const intensity = getHouseStageModulation(housePos);

            // Update Master Gain
            const baseVol = voice.baseVol || 0.1;
            voice.masterGain.gain.setTargetAtTime(baseVol * intensity, audioContext.currentTime, 0.1);

            // Update Distance Mix (if distance changes in real-time)
            if (point.distance_au) {
                const MIN_DIST = 0.3;
                const MAX_DIST = 40.0;
                const logDist = Math.log(Math.max(MIN_DIST, point.distance_au));
                const logMin = Math.log(MIN_DIST);
                const logMax = Math.log(MAX_DIST);

                let mix = (logDist - logMin) / (logMax - logMin);
                mix = Math.max(0, Math.min(1, mix));

                if (voice.gainBase) voice.gainBase.gain.setTargetAtTime(1.0 - mix, audioContext.currentTime, 0.1);
                if (voice.gainOctave) voice.gainOctave.gain.setTargetAtTime(mix, audioContext.currentTime, 0.1);
            }
        }
    });
}

// --- TRANSIT SONIFICATION FUNCTIONS ---

/**
 * Fetches today's transit chart data for the user's location
 */
async function fetchTodayTransitData() {
    const now = new Date();
    const timeParts = parseDateTime(now);
    const addressString = buildAddressString();

    const url = `${API_ENDPOINT}?${new URLSearchParams(timeParts).toString()}&address=${encodeURIComponent(addressString)}&view_mode=chart`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.detail) {
            throw new Error(data.detail);
        }

        transitChartData = data;
        console.log("Transit data fetched:", transitChartData);

        // Update transit info display
        const transitInfo = document.getElementById('transit-info');
        if (transitInfo) {
            transitInfo.textContent = `Transit for: ${now.toUTCString()}`;
        }

        return transitChartData;
    } catch (error) {
        console.error("Error fetching transit data:", error);
        alert("Failed to fetch transit data: " + error.message);
        return null;
    }
}

/**
 * Plays transit sonification with right-channel panning
 */
function playTransitSonification() {
    if (!transitChartData || !transitChartData.visualization_points) {
        console.error("No transit data available");
        return;
    }

    initAudio();
    stopTransitSonification(); // Clear any existing transit sounds
    isTransitSonificationActive = true;

    const selectedPlanets = getSelectedAudioPlanets();
    const points = transitChartData.visualization_points;

    points.forEach(point => {
        const planetName = point.name; // Use exact name for config lookup
        const configKey = Object.keys(PLANET_AUDIO_CONFIG).find(k => k.toLowerCase() === planetName.toLowerCase());

        if (!configKey || !selectedPlanets.includes(configKey)) {
            return;
        }

        const housePos = point.house_pos || 1.0;
        const distanceAU = point.distance_au || 1.0;

        // Create Panner based on planet's visual position
        const panner = audioContext.createStereoPanner();
        panner.pan.value = calculatePanFromPosition(point.x || 0);
        panner.connect(audioContext.destination);

        // Create Voice
        const voiceNodes = createPlanetVoice(audioContext, configKey, housePos, panner, distanceAU);

        if (voiceNodes) {
            voiceNodes.panner = panner; // Store panner for cleanup
            // Reduce volume for transit slightly more
            voiceNodes.masterGain.gain.value *= 0.7;
            voiceNodes.baseVol *= 0.7; // Update base vol for dynamic updates

            activeTransitOscillators[point.name] = voiceNodes;
        }
    });

    console.log("Transit oscillators active:", Object.keys(activeTransitOscillators));
}

/**
 * Stops transit sonification
 */
function stopTransitSonification() {
    Object.values(activeTransitOscillators).forEach(voice => stopVoice(voice));
    activeTransitOscillators = {};
    isTransitSonificationActive = false;
}

/**
 * Plays natal sonification with left-channel panning
 */
/**
 * Plays natal sonification with left-channel panning
 */
async function playNatalSonification() {
    // 1. Check if we have dedicated natal data
    if (!natalChartData) {
        // 2. If not, check if we have it in storage and try to fetch it
        const natalJson = localStorage.getItem(NATAL_STORAGE_KEY);
        if (natalJson) {
            console.log("Natal data not in memory, fetching from storage...");
            const natalData = JSON.parse(natalJson);
            const timeParts = parseDateTime(natalData.dt);
            const addressString = natalData.address || "Unknown";

            // Fetch silently (don't update display)
            const url = `${API_ENDPOINT}?${new URLSearchParams(timeParts).toString()}&address=${encodeURIComponent(addressString)}&view_mode=chart&chart_type=natal`;
            try {
                const response = await fetch(url);
                const data = await response.json();
                if (data.detail) throw new Error(data.detail);

                natalChartData = data;
                console.log("Natal data fetched silently for audio:", natalChartData);
            } catch (e) {
                console.error("Error fetching natal data for audio:", e);
                alert("Failed to load Natal Chart data. Please recalculate.");
                return;
            }
        } else {
            console.error("No natal chart data found for sonification.");
            alert("Please set a Natal Chart first.");
            return;
        }
    }

    initAudio();
    stopSonification(); // Clear any existing natal sounds
    isSonificationActive = true;

    const selectedPlanets = getSelectedAudioPlanets();
    const points = natalChartData.visualization_points;

    points.forEach(point => {
        const planetName = point.name;
        const configKey = Object.keys(PLANET_AUDIO_CONFIG).find(k => k.toLowerCase() === planetName.toLowerCase());

        if (!configKey || !selectedPlanets.includes(configKey)) {
            return;
        }

        const housePos = point.house_pos || 1.0;
        const distanceAU = point.distance_au || 1.0;

        // Create Panner based on planet's visual position
        const panner = audioContext.createStereoPanner();
        panner.pan.value = calculatePanFromPosition(point.x || 0);
        panner.connect(audioContext.destination);

        // Create Voice
        const voiceNodes = createPlanetVoice(audioContext, configKey, housePos, panner, distanceAU);

        if (voiceNodes) {
            voiceNodes.panner = panner;
            activeOscillators[point.name] = voiceNodes;
        }
    });

    console.log("Natal oscillators active:", Object.keys(activeOscillators));
}

/**
 * Stops all sonifications (natal and transit)
 */
function stopAllSonifications() {
    stopSonification();
    stopTransitSonification();

    // Reset buttons
    const startBtn = document.getElementById('start-sonification-btn');
    const stopBtn = document.getElementById('stop-sonification-btn');
    if (startBtn) {
        startBtn.disabled = false;
        startBtn.style.backgroundColor = '#673AB7';
    }
    if (stopBtn) {
        stopBtn.disabled = true;
        stopBtn.style.backgroundColor = '#ccc';
    }
}

/**
 * Main sonification handler - plays based on selected mode
 */
async function handleSonificationStart() {
    const mode = document.getElementById('sonification-mode').value;

    // Enable Stop, Disable Start
    document.getElementById('start-sonification-btn').disabled = true;
    document.getElementById('stop-sonification-btn').disabled = false;
    document.getElementById('start-sonification-btn').style.backgroundColor = '#ccc';
    document.getElementById('stop-sonification-btn').style.backgroundColor = '#F44336';

    if (mode === 'natal') {
        playNatalSonification();
    } else if (mode === 'transit') {
        // Fetch transit data if not already loaded
        if (!transitChartData) {
            await fetchTodayTransitData();
        }
        playTransitSonification();
    } else if (mode === 'both') {
        // Fetch transit data if needed
        if (!transitChartData) {
            await fetchTodayTransitData();
        }
        playNatalSonification();
        playTransitSonification();
    }
}

// Event Listeners for Audio
document.getElementById('start-sonification-btn').addEventListener('click', handleSonificationStart);
document.getElementById('stop-sonification-btn').addEventListener('click', stopAllSonifications);


// --- END DATA SONIFICATION LOGIC ---

// --- DRAWING LOGIC ---

function getCoordinates(angle, radius) {
    const rotationOffset = 90;
    const radialAngle = (angle * -1) + rotationOffset;
    const radians = radialAngle * Math.PI / 180;

    const x = CENTER + radius * Math.cos(radians);
    const y = CENTER + radius * Math.sin(radians);

    return { x, y };
}

function drawChartWheel(points, houseCusps) {
    const svg = document.getElementById('chart-container');
    const svgNS = "http://www.w3.org/2000/svg";
    svg.innerHTML = ''; // Clear previous drawing

    // 1. Draw the main circle (The Zodiac Wheel)
    const zodiacCircle = document.createElementNS(svgNS, 'circle');
    zodiacCircle.setAttribute('cx', CENTER);
    zodiacCircle.setAttribute('cy', CENTER);
    zodiacCircle.setAttribute('r', RADIUS);
    zodiacCircle.setAttribute('fill', 'none');
    zodiacCircle.setAttribute('stroke', '#000');
    zodiacCircle.setAttribute('stroke-width', 2);
    svg.appendChild(zodiacCircle);

    // 2. Draw the inner ring for planet placements
    const innerCircle = document.createElementNS(svgNS, 'circle');
    innerCircle.setAttribute('cx', CENTER);
    innerCircle.setAttribute('cy', CENTER);
    innerCircle.setAttribute('r', PLANET_RING_RADIUS);
    innerCircle.setAttribute('fill', 'none');
    innerCircle.setAttribute('stroke', '#ccc');
    innerCircle.setAttribute('stroke-width', 1);
    svg.appendChild(innerCircle);

    // CRITICAL: Filter the points based on user selection,
    // but ensure AC/MC are also present in the points array being filtered.
    const bodiesToShow = getSelectedBodies();

    // Filter out points not selected by the user.
    // The getSelectedBodies() function already ensures AC/MC are included if necessary.
    const filteredPoints = points.filter(p => bodiesToShow.includes(p.name));

    // 3. Draw the planets and angles (using filtered points)
    // Note: The AC and MC lines are drawn separately below, which is why
    // they don't crash even if their symbols are filtered out by the user.
    filteredPoints.forEach(point => {
        const coords = getCoordinates(point.angle, PLANET_RING_RADIUS * 1.05); // Place just outside inner circle

        const glyphText = document.createElementNS(svgNS, 'text');
        glyphText.setAttribute('x', coords.x);
        glyphText.setAttribute('y', coords.y);
        glyphText.setAttribute('font-size', '18px');
        glyphText.setAttribute('fill', '#333');
        glyphText.setAttribute('text-anchor', 'middle');
        glyphText.setAttribute('alignment-baseline', 'middle');
        glyphText.textContent = GLYPHS[point.name] || point.name; // Use custom glyphs or point name

        svg.appendChild(glyphText);
    });

    // 4. Draw the Ascendant (AC/DC) Line (Horizontal Axis)
    // Try multiple possible names for Ascendant
    const ascPoint = points.find(p =>
        p.name === "Ascendant" ||
        p.name === "ASC" ||
        p.name === "Asc" ||
        p.name === "AC"
    );

    if (ascPoint) {
        const AC_lon = ascPoint.angle;
        const AC_coords = getCoordinates(AC_lon, RADIUS);
        const DC_coords = getCoordinates(AC_lon + 180, RADIUS);

        const ACLINE = document.createElementNS(svgNS, 'line');
        ACLINE.setAttribute('x1', AC_coords.x);
        ACLINE.setAttribute('y1', AC_coords.y);
        ACLINE.setAttribute('x2', DC_coords.x);
        ACLINE.setAttribute('y2', DC_coords.y);
        ACLINE.setAttribute('stroke', 'red');
        ACLINE.setAttribute('stroke-width', 1.5);
        svg.appendChild(ACLINE);
    } else {
        console.warn("Ascendant point not found in visualization data. Available points:", points.map(p => p.name));
    }

    // 5. Draw the Midheaven (MC/IC) Line (Vertical Axis)
    // Try multiple possible names for MC
    const mcPoint = points.find(p =>
        p.name === "MC" ||
        p.name === "Midheaven" ||
        p.name === "M.C."
    );
    if (mcPoint) {
        const MC_lon = mcPoint.angle;
        const MC_coords = getCoordinates(MC_lon, RADIUS);
        const IC_coords = getCoordinates(MC_lon + 180, RADIUS);

        const MCLINE = document.createElementNS(svgNS, 'line');
        MCLINE.setAttribute('x1', MC_coords.x);
        MCLINE.setAttribute('y1', MC_coords.y);
        MCLINE.setAttribute('x2', IC_coords.x);
        MCLINE.setAttribute('y2', IC_coords.y);
        MCLINE.setAttribute('stroke', 'blue');
        MCLINE.setAttribute('stroke-width', 1.5);
        svg.appendChild(MCLINE);
    } else {
        console.warn("MC point not found in visualization data. Available points:", points.map(p => p.name));
    }

    // 6. --- NEW: DRAW THE REMAINING 12 HOUSE CUSP LINES (Index 1-12) ---
    console.log("Drawing chart wheel with houseCusps:", houseCusps);
    if (houseCusps && Array.isArray(houseCusps)) {
        const CUSP_LINE_COLOR = '#888';
        const CUSP_LINE_WIDTH = 0.5;

        console.log(`Drawing ${houseCusps.length} house cusps`);
        houseCusps.forEach((cusp_lon, index) => {
            // Skip Cusps 1 and 10, as they are often drawn separately as the AC and MC
            // Cusp 1 (index 0 in our array) is the Ascendant, Cusp 10 (index 9) is the MC.
            // We skip them to avoid drawing a thin gray line over the thick red/blue lines.
            if (index === 0 || index === 9) {
                return;
            }

            // Calculate coordinates for the cusp line (center to outer radius)
            const outerCoords = getCoordinates(cusp_lon, RADIUS);

            const cuspLine = document.createElementNS(svgNS, 'line');
            cuspLine.setAttribute('x1', CENTER); // Start line from the center
            cuspLine.setAttribute('y1', CENTER);
            cuspLine.setAttribute('x2', outerCoords.x);
            cuspLine.setAttribute('y2', outerCoords.y);
            cuspLine.setAttribute('stroke', CUSP_LINE_COLOR);
            cuspLine.setAttribute('stroke-width', CUSP_LINE_WIDTH);
            svg.appendChild(cuspLine);
        });
    }
}

function drawSolarSystemMap(mapPoints, mode = 'geocentric') {
    const svg = document.getElementById('chart-container');
    const svgNS = "http://www.w3.org/2000/svg";
    svg.innerHTML = ''; // Clear existing chart wheel

    // --- Geocentric Solar Map Drawing Logic ---

    // Define the maximum distance you want to plot visibly (e.g., Uranus or Neptune at 20 AU)
    const MAX_VISIBLE_AU = 20;
    const VISIBLE_RADIUS = RADIUS * 0.9; // The drawing area inside the SVG

    /**
     * Transforms the planet's distance (AU) into a smaller pixel radius for plotting.
     * This is the crucial step to compress the solar system.
     * We use a formula that compresses the outer AU values severely.
     */
    function getScaledRadius(distanceAU) {
        if (distanceAU === 0) return 0;

        // Calculate a normalized value based on the total drawing area.
        // Option 1: Linear Scale (best for small distances like Moon/Sun/Mercury)
        // return distanceAU * (VISIBLE_RADIUS / MAX_VISIBLE_AU);

        // Option 2: Logarithmic Scale (best for compressing outer planets)
        const normalizedDistance = Math.log(distanceAU + 1); // +1 to prevent log(0)
        const normalizedMax = Math.log(MAX_VISIBLE_AU + 1);

        // Scale the logarithmic value to fit the visible drawing area
        return (normalizedDistance / normalizedMax) * VISIBLE_RADIUS;
    }

    // 1. Draw the center body based on mode
    const EARTH_COLOR = '#00f';
    const SUN_COLOR = '#ff0';

    // Determine which body is at the center based on mode
    const centerBody = mode === 'heliocentric' ? 'Sun' : 'Earth';
    const centerColor = mode === 'heliocentric' ? SUN_COLOR : EARTH_COLOR;
    const centerLabel = mode === 'heliocentric' ? '☉' : '⊕';

    // Draw the center body at the center of the SVG
    const center = document.createElementNS(svgNS, 'circle');
    center.setAttribute('cx', CENTER);
    center.setAttribute('cy', CENTER);
    center.setAttribute('r', mode === 'heliocentric' ? 8 : 5);
    center.setAttribute('fill', centerColor);
    center.setAttribute('stroke', '#333');
    center.setAttribute('stroke-width', '1');
    svg.appendChild(center);

    // Add label for center body
    const centerLabelText = document.createElementNS(svgNS, 'text');
    centerLabelText.setAttribute('x', CENTER);
    centerLabelText.setAttribute('y', CENTER + 20);
    centerLabelText.setAttribute('font-size', '12px');
    centerLabelText.setAttribute('text-anchor', 'middle');
    centerLabelText.setAttribute('fill', '#333');
    centerLabelText.setAttribute('font-weight', 'bold');
    centerLabelText.textContent = centerLabel + ' ' + centerBody;
    svg.appendChild(centerLabelText);

    // 2. Loop through mapPoints and plot the relative positions
    // Note: mapPoints will contain X/Y coordinates in Astronomical Units (AU)

    // --- NEW: Get the list of bodies to show ---
    const bodiesToShow = getSelectedBodies();

    for (const body in mapPoints) {
        // Skip the center body (already drawn)
        if ((mode === 'geocentric' && body === 'Earth') || (mode === 'heliocentric' && body === 'Sun')) {
            continue;
        }

        // --- NEW: Filter based on selected bodies ---
        // Only draw Earth/Sun (the central body) or the ones the user selected
        if (!bodiesToShow.includes(body)) {
            continue;
        }

        const coords = mapPoints[body];

        // Calculate true 2D distance from center for planet position
        const currentDistanceAU = Math.sqrt(coords.x ** 2 + coords.y ** 2);

        // Get the standard orbital radius for this body
        const orbitalRadiusAU = ORBITAL_RADII_AU[body] || currentDistanceAU;

        // CRITICAL: Get the compressed radius for drawing the orbit circle (using standard orbital radius)
        const scaledOrbitRadius = getScaledRadius(orbitalRadiusAU);

        // Get the scaled radius for the planet's current position
        const scaledPositionRadius = getScaledRadius(currentDistanceAU);

        // Calculate the angle (azimuth) of the planet from center
        const angleRad = Math.atan2(coords.y, coords.x);

        // Calculate X, Y coordinates using the planet's CURRENT POSITION
        const x = CENTER + scaledPositionRadius * Math.cos(angleRad);
        const y = CENTER - scaledPositionRadius * Math.sin(angleRad); // Subtract y because SVG y-axis is inverted

        // Draw the orbit circle using the STANDARD ORBITAL RADIUS (ensures distinct paths)
        const orbitCircle = document.createElementNS(svgNS, 'circle');
        orbitCircle.setAttribute('cx', CENTER);
        orbitCircle.setAttribute('cy', CENTER);
        orbitCircle.setAttribute('r', scaledOrbitRadius); // Use the standard orbital radius
        orbitCircle.setAttribute('fill', 'none');
        orbitCircle.setAttribute('stroke', '#ccc');
        orbitCircle.setAttribute('stroke-dasharray', '2,2');
        orbitCircle.setAttribute('stroke-width', '0.5');
        orbitCircle.setAttribute('opacity', '0.5');
        svg.appendChild(orbitCircle);

        // Check if the point is within the drawing area before plotting
        if (x > 0 && x < CHART_SIZE && y > 0 && y < CHART_SIZE) {
            const color = body === 'Sun' ? SUN_COLOR : '#aaa';
            const radius = body === 'Sun' ? 10 : 3;

            // Draw the planet point
            const point = document.createElementNS(svgNS, 'circle');
            point.setAttribute('cx', x);
            point.setAttribute('cy', y);
            point.setAttribute('r', radius);
            point.setAttribute('fill', color);
            point.setAttribute('stroke', '#333');
            point.setAttribute('stroke-width', '1');
            svg.appendChild(point);

            // Add glyph label
            const label = document.createElementNS(svgNS, 'text');
            label.setAttribute('x', x);
            label.setAttribute('y', y + 15);
            label.setAttribute('font-size', '14px');
            label.setAttribute('text-anchor', 'middle');
            label.setAttribute('fill', '#333');
            label.setAttribute('font-weight', 'bold');
            label.textContent = GLYPHS[body] || body;
            svg.appendChild(label);
        }
    }
    // 
}
