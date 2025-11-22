import os
import json
import uvicorn
import swisseph as se
from datetime import datetime, timezone
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from geopy.geocoders import Nominatim
from geopy.exc import GeocoderTimedOut, GeocoderServiceError

# --- 0. ENV SETUP & CONFIGURATION ---
from dotenv import load_dotenv 
load_dotenv() # Load GEMINI_API_KEY from .env file

# Initialize FastAPI App
app = FastAPI(title="Gemini Astro App Backend")

# Enable CORS for frontend development
# Explicitly allow local file system origin (null) and localhost
# For local file system (file://), we need to handle 'null' origin specially
origins = [
    "http://localhost:8003",     # Explicitly allow localhost on the server's port
    "http://127.0.0.1:8003",     # Explicitly allow 127.0.0.1 on the server's port
    "http://localhost",           # Allow localhost without port
    "http://127.0.0.1",           # Allow 127.0.0.1 without port
    "null",                       # Explicitly allow the local file system origin (file://)
]

# Use allow_origin_regex for more flexible matching if needed
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"http://localhost:\d+|http://127\.0\.0\.1:\d+",  # Allow any localhost/127.0.0.1 port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Initialize Gemini Client (Key loaded automatically)
try:
    from google import genai
    from google.genai import types
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key:
        # Remove quotes if present
        api_key = api_key.strip('"').strip("'")
        client = genai.Client(api_key=api_key)
    else:
        client = genai.Client()  # Try without explicit key (might use env var)
    MODEL = "gemini-2.5-flash"
except ImportError:
    print("Warning: Google GenAI library not found. AI integration will fail.")
    client = None
except Exception as e:
    print(f"Error initializing Gemini client: {e}")
    client = None

# Swiss Ephemeris Setup (make it optional if directory doesn't exist)
ephe_path = os.path.join(os.getcwd(), 'ephe')
if os.path.exists(ephe_path):
    se.set_ephe_path(ephe_path)
else:
    print(f"Warning: Swiss Ephemeris path not found at {ephe_path}. Using default.") 

# --- 1. STRUCTURED OUTPUT SCHEMAS FOR GEMINI ---

# The blueprint for the JSON that Gemini will return.

class VisualizationPoint(BaseModel):
    """Data needed by the frontend to draw a single planet/point."""
    name: str = Field(description="The name of the celestial body or angle (e.g., 'Sun', 'Mars', 'Ascendant').")
    angle: float = Field(description="The geocentric ecliptic longitude in decimal degrees (0.0 to 359.99).")
    glyph: str = Field(description="The astrological Unicode glyph for the body (e.g., '☉', '☽', 'ASC').")
    # --- NEW: Distance for Audio Modulation ---
    distance_au: float = Field(description="Geocentric distance in Astronomical Units (AU).", default=1.0)

class ChartDataOutput(BaseModel):
    """The final, combined structured output from Gemini."""
    visualization_points: List[VisualizationPoint] = Field(
        description="An array of objects containing the angle and glyph for chart visualization."
    )
    interpretation_summary: str = Field(
        description="A concise, professional 3-paragraph astrological summary of the chart's core themes."
    )
    # --- NEW: Add house_cusps to the schema ---
    house_cusps: List[float] = Field(
        description="An array of 12 house cusp longitudes derived from swisseph.",
        default=[]
    )
    # --- END NEW ---
    # This class becomes the official response model for the FastAPI endpoint

class MapPointCoords(BaseModel):
    """X/Y coordinates in Astronomical Units (AU)."""
    x: float = Field(description="Cartesian X coordinate in Astronomical Units (AU).")
    y: float = Field(description="Cartesian Y coordinate in Astronomical Units (AU).")

class MapOutput(BaseModel):
    """The complete response structure for the Solar Map view."""
    map_points: Dict[str, MapPointCoords] = Field(
        description="A dictionary mapping body names to their geocentric (Earth-centered) X/Y coordinates."
    )
    view_mode: str = Field(description="The active view mode, confirming 'map'.")

# --- 2. CORE ASTROLOGY CALCULATION (STEP 4 LOGIC) ---

def calculate_chart_data(dt: datetime, lon: float, lat: float) -> Dict[str, Any]:
    """Calculates all essential astrological positions using swisseph."""
    
    ut_hour = dt.hour + dt.minute / 60.0 + dt.second / 3600.0
    tjd_ut = se.julday(dt.year, dt.month, dt.day, ut_hour, se.GREG_CAL)
    
    # Calculate Placidus House Cusps (returns an array including Ascendant and MC)
    cusps, ascmc = se.houses(tjd_ut, lat, lon, b'P')
    
    SE_PLANETS = [
        se.SUN, se.MOON, se.MERCURY, se.VENUS, se.MARS, 
        se.JUPITER, se.SATURN, se.URANUS, se.NEPTUNE, se.PLUTO, 
        se.MEAN_NODE
    ]
    
    planetary_data = []
    
    for ipl in SE_PLANETS:
        # Calculate position. xx[0]=longitude, xx[1]=latitude, xx[3]=speed.
        # xx[2] is the distance in AU
        xx, serr = se.calc_ut(tjd_ut, ipl, se.FLG_SWIEPH | se.FLG_SPEED)
        
        sign_index = int(xx[0] // 30)
        degree = xx[0] % 30
        
        # Calculate House Position (1.0 to 12.999...)
        # Get obliquity of the ecliptic - use standard value
        # The house_pos function signature: house_pos(armc, geolat, eps, hsys, x2)
        # where eps is the obliquity of the ecliptic, x2 should be [lon, lat] as a list
        try:
            # Use approximate obliquity (varies slightly but ~23.44 degrees)
            eps = 23.4392911
            # house_pos needs the coordinates as a list [longitude, latitude]
            house_pos = se.house_pos(ascmc[se.ARMC], lat, eps, b'P', [xx[0], xx[1]])
        except Exception as e:
            # Fallback: skip house position calculation if it fails
            print(f"Warning: Could not calculate house position: {e}")
            house_pos = 1.0
        
        # Get sign name - swisseph uses different function names
        sign_names = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 
                      'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
        sign_name = sign_names[sign_index] if 0 <= sign_index < 12 else 'Unknown'
        
        planetary_data.append({
            "body": se.get_planet_name(ipl),
            "ecliptic_lon": round(xx[0], 4),
            "sign_degree": f"{int(degree):02d}° {sign_name}",
            "house_pos": round(house_pos, 2),
            "is_retrograde": xx[3] < 0,
            "distance_au": float(xx[2]) # Add distance
        })

    # 4. Consolidate ALL Data for Gemini Input (and add full House Cusps)
    return {
        "chart_context": {
            "datetime_ut": dt.isoformat(),
            "geolat": lat,
            "geolon": lon,
            "house_system": "Placidus",
            "zodiac_type": "Tropical"
        },
        "planetary_data": planetary_data,
        "angular_points": [
            # Keep Ascendant and MC here for Gemini prompt reliability
            {"point": "Ascendant", "ecliptic_lon": round(ascmc[se.ASC], 4)},
            {"point": "MC", "ecliptic_lon": round(ascmc[se.MC], 4)},
        ],
        # --- NEW: ADD THE FULL 12 CUSPS HERE ---
        "house_cusps": [
            round(c, 4) for c in cusps[1:] # Cusps array is 1-indexed, so we slice [1:]
        ]
        # ----------------------------------------
    }

# --- 2.5. HELIOCENTRIC CALCULATION FUNCTION ---

def calculate_heliocentric_data(tjd_ut: float) -> Dict[str, Any]:
    """Calculates planet positions relative to the Sun (Heliocentric)."""
    
    # Convert UT to TT (Terrestrial Time) for precise orbital calculations
    # deltat returns the difference between UT and TT in days
    delta_t = se.deltat(tjd_ut)
    tjd_tt = tjd_ut + delta_t
    
    PLANETS = [se.MERCURY, se.VENUS, se.MARS, se.JUPITER, se.SATURN, se.URANUS, se.NEPTUNE, se.PLUTO, se.EARTH]
    PLANET_NAMES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth']

    # HELIOCENTRIC_FLAGS: Use Swiss Ephemeris, XYZ coordinates, and Heliocentric frame
    HELIOCENTRIC_FLAGS = se.FLG_SWIEPH | se.FLG_XYZ | se.FLG_HELCTR
    
    heliocentric_coords = {}
    
    # Calculate all planets in heliocentric coordinates
    for ipl, name in zip(PLANETS, PLANET_NAMES):
        try:
            xx, serr = se.calc(tjd_tt, ipl, HELIOCENTRIC_FLAGS)
            # Store X, Y, Z coordinates (first 3 elements)
            if serr >= 0:  # serr >= 0 means success
                heliocentric_coords[name] = [float(xx[0]), float(xx[1]), float(xx[2])]
            else:
                print(f"Warning: Error calculating {name}: {serr}")
                heliocentric_coords[name] = [0.0, 0.0, 0.0]
        except Exception as e:
            print(f"Error calculating {name}: {e}")
            heliocentric_coords[name] = [0.0, 0.0, 0.0]

    # Calculate Moon position relative to Earth (Moon is always Geocentric, so use UT)
    try:
        xx_moon, serr = se.calc_ut(tjd_ut, se.MOON, se.FLG_SWIEPH | se.FLG_XYZ)
        if serr >= 0:
            heliocentric_coords['Moon'] = [float(xx_moon[0]), float(xx_moon[1]), float(xx_moon[2])]
        else:
            print(f"Warning: Error calculating Moon: {serr}")
            heliocentric_coords['Moon'] = [0.0, 0.0, 0.0]
    except Exception as e:
        print(f"Error calculating Moon: {e}")
        heliocentric_coords['Moon'] = [0.0, 0.0, 0.0]
    
    return heliocentric_coords

def transform_to_geocentric_map(heliocentric_coords: Dict[str, Any]) -> Dict[str, Any]:
    """Converts Heliocentric (Sun-centered) coordinates to Geocentric Map (Earth-centered X/Y)."""

    # Earth's Heliocentric X, Y, Z position
    earth_coords = heliocentric_coords.get('Earth', [0.0, 0.0, 0.0])
    earth_x = float(earth_coords[0])
    earth_y = float(earth_coords[1])
    
    geocentric_map_points = {}

    # The Sun's position is Earth's position relative to the Sun, reversed.
    # In heliocentric frame, Earth is at (earth_x, earth_y), so Sun appears at (-earth_x, -earth_y) from Earth
    geocentric_map_points['Sun'] = {'x': -earth_x, 'y': -earth_y}
    
    # The Earth is the origin (0, 0) in geocentric frame
    geocentric_map_points['Earth'] = {'x': 0.0, 'y': 0.0}

    # Planets' apparent position relative to Earth: (Planet_Heliocentric) - (Earth_Heliocentric)
    for name, coords in heliocentric_coords.items():
        if name == 'Earth' or name == 'Sun':
            continue
        
        # Ensure coords is a list/array with at least 2 elements
        if not isinstance(coords, (list, tuple)) or len(coords) < 2:
            print(f"Warning: Invalid coordinates for {name}: {coords}")
            continue
        
        # Moon's X, Y is already Geocentric (relative to Earth), just extract X, Y
        if name == 'Moon':
             geocentric_map_points['Moon'] = {'x': float(coords[0]), 'y': float(coords[1])}
             continue

        # Planets require vector subtraction: Planet_Geocentric = Planet_Heliocentric - Earth_Heliocentric
        planet_x = float(coords[0]) - earth_x
        planet_y = float(coords[1]) - earth_y
        
        geocentric_map_points[name] = {
            'x': planet_x,
            'y': planet_y,
        }
        
    return geocentric_map_points

# --- END MAP CALCULATION FUNCTIONS ---

# --- 2.6. HELIOCENTRIC MAP CALCULATION FUNCTION ---

def calculate_heliocentric_map_data(tjd_ut: float) -> Dict[str, Any]:
    """Calculates planet positions relative to the Sun (Heliocentric X/Y/Z)."""
    
    # Convert UT to TT (Terrestrial Time) for precise orbital calculations
    delta_t = se.deltat(tjd_ut)
    tjd_tt = tjd_ut + delta_t
    
    PLANETS = [se.MERCURY, se.VENUS, se.MARS, se.JUPITER, se.SATURN, se.URANUS, se.NEPTUNE, se.PLUTO, se.EARTH]
    PLANET_NAMES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth']

    HELIOCENTRIC_FLAGS = se.FLG_SWIEPH | se.FLG_XYZ | se.FLG_HELCTR
    
    heliocentric_map_points = {}
    
    # Sun is the center (0, 0)
    heliocentric_map_points['Sun'] = {'x': 0.0, 'y': 0.0}

    for ipl, name in zip(PLANETS, PLANET_NAMES):
        try:
            xx, serr = se.calc(tjd_tt, ipl, HELIOCENTRIC_FLAGS)
            if serr >= 0:
                heliocentric_map_points[name] = {
                    'x': float(xx[0]),
                    'y': float(xx[1])
                }
            else:
                print(f"Warning: Error calculating {name} for heliocentric map: {serr}")
                heliocentric_map_points[name] = {'x': 0.0, 'y': 0.0}
        except Exception as e:
            print(f"Error calculating {name} for heliocentric map: {e}")
            heliocentric_map_points[name] = {'x': 0.0, 'y': 0.0}
        
    # The Moon is omitted, as it orbits Earth and is too close to plot accurately on this large scale.

    return heliocentric_map_points

# --- END HELIOCENTRIC MAP CALCULATION FUNCTION ---

# --- 3. GEMINI API CALL FUNCTION (AI INTEGRATION) ---

def generate_astrological_output(raw_chart_data: Dict[str, Any], chart_type: str = "natal") -> Optional[Dict[str, Any]]:
    """Sends raw data to Gemini and retrieves structured JSON output."""
    
    if not client:
        return None
        
    data_json_string = json.dumps(raw_chart_data, indent=2)

    if chart_type == "transit":
        # --- DAILY HOROSCOPE PROMPT ---
        system_instruction = (
            "You are an expert astrologer writing a daily horoscope. "
            "Your task is to analyze the provided raw geocentric chart data (in JSON format) "
            "and return a single JSON object that contains both the visualization coordinates and "
            "a general daily horoscope for the collective. "
            "**The visualization_points array MUST contain the Sun, Moon, 8 major planets, the Ascendant (ASC), and the Midheaven (MC).** "
            "Use the correct Unicode glyph for each body. "
            "The interpretation_summary must be exactly three paragraphs describing the general mood, opportunities, and challenges of the day based on the current transits. "
            "Do NOT interpret this as a personal birth chart. Focus on the energy of the moment."
        )
    else:
        # --- NATAL CHART PROMPT (Default) ---
        system_instruction = (
            "You are an expert, professional Western astrologer and a data output specialist. "
            "Your task is to analyze the provided raw geocentric chart data (in JSON format) "
            "and return a single JSON object that contains both the visualization coordinates and "
            "a high-quality, professional interpretation summary. "
            "**The visualization_points array MUST contain the Sun, Moon, 8 major planets, the Ascendant (ASC), and the Midheaven (MC).** "
            "Use the correct Unicode glyph for each body. The interpretation_summary must be exactly three paragraphs."
        )

    prompt = (
        f"Analyze the following chart data. "
        f"**Ensure the output contains visualization points for the MC (Midheaven) and the Ascendant (ASC).**" 
        f"Return the requested structured JSON object:\n\n{data_json_string}"
    )

    try:
        # Convert Pydantic model to JSON schema for Gemini
        schema_dict = ChartDataOutput.model_json_schema()
        
        # Try with schema first, fallback to JSON without schema if needed
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=schema_dict,
                ),
            )
        except Exception as schema_error:
            # Fallback: request JSON without strict schema
            print(f"Schema error, trying without schema: {schema_error}")
            response = client.models.generate_content(
                model=MODEL,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                ),
            )

        result = json.loads(response.text)
        # Validate against Pydantic model (house_cusps will be added later, so it's optional here)
        # Create a temporary dict without house_cusps for validation, then add it
        validated = ChartDataOutput(**result).model_dump()
        return validated

    except Exception as e:
        print(f"An error occurred during Gemini API call: {e}")
        return None

# --- 3.5. GEOCODING FUNCTION ---

def geocode_location(address: str) -> Optional[Dict[str, float]]:
    """
    Geocodes an address string to longitude and latitude coordinates.
    
    Args:
        address (str): The address or location name to geocode.
    
    Returns:
        Optional[Dict[str, float]]: Dictionary with 'lon' and 'lat' keys if successful, None otherwise.
    """
    geolocator = Nominatim(user_agent="GeminiAstroApp")
    
    try:
        location = geolocator.geocode(address, timeout=10)
        if location:
            return {"lon": location.longitude, "lat": location.latitude}
        else:
            return None
    except (GeocoderTimedOut, GeocoderServiceError) as e:
        print(f"Geocoding Error: {e}")
        return None

# --- 4. FASTAPI WEB ENDPOINT (THE BRIDGE) ---

@app.get("/")
async def root():
    """Root endpoint - serves the frontend HTML file."""
    # Try multiple possible paths for index.html
    possible_paths = [
        os.path.join(os.getcwd(), "index.html"),
        os.path.join(os.path.dirname(__file__), "index.html"),
        "C:\\AstroApp\\index.html",
    ]
    
    for html_path in possible_paths:
        if os.path.exists(html_path):
            return FileResponse(html_path, media_type="text/html")
    
    # If file not found, return API info
    return {
        "message": "Gemini Astro App Backend",
        "endpoints": {
            "chart": "/api/chart",
            "docs": "/docs",
            "health": "/health"
        },
        "note": "index.html not found. Tried paths: " + str(possible_paths)
    }

@app.get("/index.html")
async def serve_index():
    """Serve the index.html file."""
    html_path = os.path.join(os.getcwd(), "index.html")
    if os.path.exists(html_path):
        return FileResponse(html_path, media_type="text/html")
    raise HTTPException(status_code=404, detail="index.html not found")

@app.get("/app.js")
async def serve_app_js():
    """Serve the app.js file."""
    js_path = os.path.join(os.getcwd(), "app.js")
    if os.path.exists(js_path):
        return FileResponse(js_path, media_type="application/javascript")
    raise HTTPException(status_code=404, detail="app.js not found")

@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok", "service": "AstroApp Backend"}

@app.get("/api/chart")
async def get_chart_data(
    year: int,
    month: int,
    day: int,
    hour: int,
    minute: int,
    address: Optional[str] = Query(None, description="Address or location name to geocode (optional)"),
    lon: Optional[float] = Query(None, description="Geographic Longitude (East is positive, West is negative). Required if address is not provided."),
    lat: Optional[float] = Query(None, description="Geographic Latitude (North is positive, South is negative). Required if address is not provided."),
    # --- NEW PARAMETER for View Mode ---
    view_mode: str = Query("chart", description="View mode: 'chart' (astrological), 'map' (geocentric solar map), or 'heliomap' (heliocentric solar map)"),
    # --- END NEW ---
    # --- NEW PARAMETER for Chart Type ---
    chart_type: str = Query("natal", description="Chart type: 'natal' (personal birth chart) or 'transit' (daily horoscope/current energy)")
    # --- END NEW ---
):
    """
    Endpoint that accepts user input (date/time/location) and returns either:
    - Astrological chart data (visualization + interpretation) when view_mode='chart'
    - Geocentric solar system map coordinates (X, Y positions relative to Earth) when view_mode='map'
    - Heliocentric solar system map coordinates (X, Y positions relative to Sun) when view_mode='heliomap'
    
    Location can be provided either as:
    - An address string (which will be geocoded)
    - Direct longitude and latitude coordinates
    
    Note: For map and heliomap modes, location is not required as they calculate positions relative to Earth/Sun.
    """
    
    try:
        # Create a UTC datetime object (Essential for accurate astronomical calculations)
        dt_ut = datetime(year, month, day, hour, minute, tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date or time provided.")
    
    # Convert date/time once (needed for both modes)
    ut_hour = dt_ut.hour + dt_ut.minute / 60.0 + dt_ut.second / 3600.0
    tjd_ut = se.julday(dt_ut.year, dt_ut.month, dt_ut.day, ut_hour, se.GREG_CAL)
    
    # --- IMPLEMENT NEW SWITCHING LOGIC ---
    if view_mode == 'map':  # Existing Geocentric Map
        try:
            heliocentric_data = calculate_heliocentric_data(tjd_ut)
            geocentric_map_coords = transform_to_geocentric_map(heliocentric_data)
            
            # Convert to MapPointCoords format for the schema
            map_points_dict = {}
            for name, coords in geocentric_map_coords.items():
                try:
                    map_points_dict[name] = MapPointCoords(x=float(coords['x']), y=float(coords['y']))
                except (KeyError, ValueError, TypeError) as e:
                    print(f"Error converting {name} coordinates: {e}")
                    continue
            
            return MapOutput(map_points=map_points_dict, view_mode='map')
        except Exception as e:
            print(f"Error in map calculation: {e}")
            import traceback
            traceback.print_exc()
            raise HTTPException(status_code=500, detail=f"Map calculation failed: {str(e)}")
    
    elif view_mode == 'heliomap':  # NEW Heliocentric Map
        try:
            heliocentric_map_coords = calculate_heliocentric_map_data(tjd_ut)
            
            # Convert to MapPointCoords format for the schema
            # We reuse the MapOutput schema since the data structure is the same (X/Y coords)
            map_points_dict = {}
            for name, coords in heliocentric_map_coords.items():
                try:
                    map_points_dict[name] = MapPointCoords(x=float(coords['x']), y=float(coords['y']))
                except (KeyError, ValueError, TypeError) as e:
                    print(f"Error converting {name} coordinates: {e}")
                    continue
            
            return MapOutput(
                map_points=map_points_dict, 
                view_mode='heliomap'
            )
        except Exception as e:
            print(f"Error in heliomap calculation: {e}")
            import traceback
            traceback.print_exc()
            raise HTTPException(status_code=500, detail=f"Heliomap calculation failed: {str(e)}")
    
    else:  # view_mode == 'chart'
        # --- EXISTING CHART VIEW LOGIC (Only runs if view_mode != 'map' and != 'heliomap') ---
        # Determine final coordinates: use geocoding if address provided, otherwise use direct coordinates
        final_lon = None
        final_lat = None
        
        if address:
            # Geocode the address
            geocoded = geocode_location(address)
            if geocoded:
                final_lon = geocoded["lon"]
                final_lat = geocoded["lat"]
            else:
                raise HTTPException(status_code=400, detail=f"Could not geocode address: {address}. Please provide valid coordinates or a different address.")
        elif lon is not None and lat is not None:
            # Use provided coordinates directly
            final_lon = lon
            final_lat = lat
        else:
            raise HTTPException(status_code=400, detail="Either 'address' or both 'lon' and 'lat' must be provided.")
        
        # 1. Calculate Chart Data (raw_data contains the 'house_cusps' key)
        raw_data = calculate_chart_data(dt_ut, final_lon, final_lat)
        
        # 2. Get AI-Generated Output (ai_output only contains the two Gemini keys)
        # --- PASS CHART TYPE TO GEMINI ---
        ai_output = generate_astrological_output(raw_data, chart_type=chart_type)
        if not ai_output:
            raise HTTPException(status_code=500, detail="Failed to get a structured response from the Gemini AI.")
        
        # --- FINAL STEP: Combine the Gemini output with the raw cusps data ---
        # Merge the house cusps from raw_data into the ai_output dictionary
        ai_output['house_cusps'] = raw_data.get('house_cusps', []) 
        
        # --- NEW: Inject accurate house_pos into visualization_points ---
        # Create a lookup map from raw_data
        raw_bodies = {item['body']: item for item in raw_data.get('planetary_data', [])}
        
        for point in ai_output.get('visualization_points', []):
            body_name = point.get('name')
            # Match body names (handle potential differences if any, though usually they match)
            if body_name in raw_bodies:
                point['house_pos'] = raw_bodies[body_name].get('house_pos', 0.0)
                print(f"Injected house_pos {point['house_pos']} for {body_name}")
            elif body_name == 'Ascendant':
                 # Ascendant is always the start of the 1st house (1.0)
                 point['house_pos'] = 1.0
                 print(f"Injected house_pos 1.0 for Ascendant")
            elif body_name == 'MC':
                 # MC is the start of the 10th house (10.0)
                 point['house_pos'] = 10.0
                 print(f"Injected house_pos 10.0 for MC")
            else:
                print(f"Warning: No house_pos found for {body_name}")
        # ----------------------------------------------------------------
        
        # Check that house_cusps is not empty before returning
        if not ai_output['house_cusps']:
             raise HTTPException(status_code=500, detail="Calculation failed: house cusps are missing.")
        
        return ai_output # Returns the complete dictionary

# --- 5. HOW TO RUN THE APP (Cursor Terminal) ---
# To run on a different port (e.g., 8001 to avoid conflicts):
# uvicorn main:app --reload --port 8001
# 
# Default port 8000:
# uvicorn main:app --reload

if __name__ == "__main__":
    # Run the server on port 8003 by default (change if needed)
    uvicorn.run(app, host="0.0.0.0", port=8003, reload=True)
