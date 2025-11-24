import os
import json
import uvicorn
import swisseph as se
from datetime import datetime, timezone
from fastapi import FastAPI, Query, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from geopy.geocoders import Nominatim
from geopy.exc import GeocoderTimedOut, GeocoderServiceError

# --- FIREBASE IMPORTS ---
import firebase_admin
from firebase_admin import credentials, firestore, auth

# --- 0. ENV SETUP & CONFIGURATION ---
from dotenv import load_dotenv 
load_dotenv() # Load GEMINI_API_KEY from .env file

# Initialize FastAPI App
app = FastAPI(title="Gemini Astro App Backend")

# Enable CORS
origins = [
    "http://localhost:8003",
    "http://127.0.0.1:8003",
    "http://localhost",
    "http://127.0.0.1",
    "null",
    "http://localhost:3000" # Allow frontend
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"http://localhost:\d+|http://127\.0\.0\.1:\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# --- FIREBASE INITIALIZATION ---
try:
    # Check if default app is already initialized
    if not firebase_admin._apps:
        cred = credentials.Certificate("serviceAccountKey.json")
        firebase_admin.initialize_app(cred)
    
    db = firestore.client()
    print("Firebase Firestore Initialized Successfully")
except Exception as e:
    print(f"Error initializing Firebase: {e}")
    print("Make sure 'serviceAccountKey.json' is in the root directory.")
    db = None

# --- AUTH DEPENDENCY ---
async def verify_token(authorization: str = Header(...)):
    """Verifies the Firebase ID token from the Authorization header."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authentication header format")
    
    token = authorization.split(" ")[1]
    try:
        decoded_token = auth.verify_id_token(token)
        return decoded_token # Returns the user's claims (uid, email, etc.)
    except Exception as e:
        print(f"Token verification failed: {e}")
        raise HTTPException(status_code=401, detail="Invalid or expired token")

# Initialize Gemini Client
try:
    from google import genai
    from google.genai import types
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key:
        api_key = api_key.strip('"').strip("'")
        client = genai.Client(api_key=api_key)
    else:
        client = genai.Client()
    MODEL = "gemini-2.5-flash"
except ImportError:
    print("Warning: Google GenAI library not found. AI integration will fail.")
    client = None
except Exception as e:
    print(f"Error initializing Gemini client: {e}")
    client = None

# Swiss Ephemeris Setup
ephe_path = os.path.join(os.getcwd(), 'ephe')
if os.path.exists(ephe_path):
    se.set_ephe_path(ephe_path)
else:
    print(f"Warning: Swiss Ephemeris path not found at {ephe_path}. Using default.") 

# --- Pydantic Models ---
class VisualizationPoint(BaseModel):
    """A single point to visualize on the chart."""
    name: str = Field(description="Name of the celestial body or point (e.g., 'Sun', 'Moon', 'Ascendant').")
    glyph: str = Field(description="Unicode glyph representing the body (e.g., '☉' for Sun).")
    angle: float = Field(description="Ecliptic longitude in degrees (0-360).")
    house_pos: Optional[float] = Field(default=None, description="House position (1.0 to 12.999).")

class ChartDataOutput(BaseModel):
    """The final, combined structured output from Gemini."""
    visualization_points: List[VisualizationPoint] = Field(
        description="An array of objects containing the angle and glyph for chart visualization."
    )
    interpretation_summary: str = Field(
        description="A concise, professional 3-paragraph astrological summary of the chart's core themes."
    )
    house_cusps: List[float] = Field(
        description="An array of 12 house cusp longitudes derived from swisseph.",
        default=[]
    )

class MapPointCoords(BaseModel):
    x: float = Field(description="Cartesian X coordinate in Astronomical Units (AU).")
    y: float = Field(description="Cartesian Y coordinate in Astronomical Units (AU).")

class MapOutput(BaseModel):
    map_points: Dict[str, MapPointCoords] = Field(
        description="A dictionary mapping body names to their geocentric (Earth-centered) X/Y coordinates."
    )
    view_mode: str = Field(description="The active view mode, confirming 'map'.")

# --- Firestore Models ---
class UserCreate(BaseModel):
    name: str
    birth_date: str
    birth_time: str
    location_data: Dict[str, str]

class UserResponse(UserCreate):
    id: str # Firestore ID is a string
    
class ChartCreate(BaseModel):
    name: str
    chart_type: str
    chart_data: Dict[str, Any]

class ChartResponseModel(ChartCreate):
    id: str
    user_id: str
    created_at: datetime

# --- CORE ASTROLOGY CALCULATION ---
def calculate_chart_data(dt: datetime, lon: float, lat: float) -> Dict[str, Any]:
    """Calculates all essential astrological positions using swisseph."""
    ut_hour = dt.hour + dt.minute / 60.0 + dt.second / 3600.0
    tjd_ut = se.julday(dt.year, dt.month, dt.day, ut_hour, se.GREG_CAL)
    
    cusps, ascmc = se.houses(tjd_ut, lat, lon, b'P')
    
    SE_PLANETS = [
        se.SUN, se.MOON, se.MERCURY, se.VENUS, se.MARS, 
        se.JUPITER, se.SATURN, se.URANUS, se.NEPTUNE, se.PLUTO, 
        se.MEAN_NODE
    ]
    
    planetary_data = []
    
    for ipl in SE_PLANETS:
        xx, serr = se.calc_ut(tjd_ut, ipl, se.FLG_SWIEPH | se.FLG_SPEED)
        sign_index = int(xx[0] // 30)
        degree = xx[0] % 30
        
        try:
            eps = 23.4392911
            house_pos = se.house_pos(ascmc[se.ARMC], lat, eps, b'P', [xx[0], xx[1]])
        except Exception as e:
            print(f"Warning: Could not calculate house position: {e}")
            house_pos = 1.0
        
        sign_names = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 
                      'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
        sign_name = sign_names[sign_index] if 0 <= sign_index < 12 else 'Unknown'
        
        planetary_data.append({
            "body": se.get_planet_name(ipl),
            "ecliptic_lon": round(xx[0], 4),
            "sign_degree": f"{int(degree):02d}° {sign_name}",
            "house_pos": round(house_pos, 2),
            "is_retrograde": xx[3] < 0,
            "distance_au": float(xx[2])
        })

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
            {"point": "Ascendant", "ecliptic_lon": round(ascmc[se.ASC], 4)},
            {"point": "MC", "ecliptic_lon": round(ascmc[se.MC], 4)},
        ],
        "house_cusps": [round(c, 4) for c in cusps[1:]]
    }

def calculate_heliocentric_data(tjd_ut: float) -> Dict[str, Any]:
    delta_t = se.deltat(tjd_ut)
    tjd_tt = tjd_ut + delta_t
    
    PLANETS = [se.MERCURY, se.VENUS, se.MARS, se.JUPITER, se.SATURN, se.URANUS, se.NEPTUNE, se.PLUTO, se.EARTH]
    PLANET_NAMES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth']
    HELIOCENTRIC_FLAGS = se.FLG_SWIEPH | se.FLG_XYZ | se.FLG_HELCTR
    
    heliocentric_coords = {}
    for ipl, name in zip(PLANETS, PLANET_NAMES):
        try:
            xx, serr = se.calc(tjd_tt, ipl, HELIOCENTRIC_FLAGS)
            if serr >= 0:
                heliocentric_coords[name] = [float(xx[0]), float(xx[1]), float(xx[2])]
            else:
                heliocentric_coords[name] = [0.0, 0.0, 0.0]
        except Exception:
            heliocentric_coords[name] = [0.0, 0.0, 0.0]

    try:
        xx_moon, serr = se.calc_ut(tjd_ut, se.MOON, se.FLG_SWIEPH | se.FLG_XYZ)
        if serr >= 0:
            heliocentric_coords['Moon'] = [float(xx_moon[0]), float(xx_moon[1]), float(xx_moon[2])]
        else:
            heliocentric_coords['Moon'] = [0.0, 0.0, 0.0]
    except Exception:
        heliocentric_coords['Moon'] = [0.0, 0.0, 0.0]
    
    return heliocentric_coords

def transform_to_geocentric_map(heliocentric_coords: Dict[str, Any]) -> Dict[str, Any]:
    earth_coords = heliocentric_coords.get('Earth', [0.0, 0.0, 0.0])
    earth_x = float(earth_coords[0])
    earth_y = float(earth_coords[1])
    
    geocentric_map_points = {}
    geocentric_map_points['Sun'] = {'x': -earth_x, 'y': -earth_y}
    geocentric_map_points['Earth'] = {'x': 0.0, 'y': 0.0}

    for name, coords in heliocentric_coords.items():
        if name == 'Earth' or name == 'Sun': continue
        if not isinstance(coords, (list, tuple)) or len(coords) < 2: continue
        
        if name == 'Moon':
             geocentric_map_points['Moon'] = {'x': float(coords[0]), 'y': float(coords[1])}
             continue

        planet_x = float(coords[0]) - earth_x
        planet_y = float(coords[1]) - earth_y
        
        geocentric_map_points[name] = {'x': planet_x, 'y': planet_y}
        
    return geocentric_map_points

def calculate_heliocentric_map_data(tjd_ut: float) -> Dict[str, Any]:
    delta_t = se.deltat(tjd_ut)
    tjd_tt = tjd_ut + delta_t
    
    PLANETS = [se.MERCURY, se.VENUS, se.MARS, se.JUPITER, se.SATURN, se.URANUS, se.NEPTUNE, se.PLUTO, se.EARTH]
    PLANET_NAMES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth']
    HELIOCENTRIC_FLAGS = se.FLG_SWIEPH | se.FLG_XYZ | se.FLG_HELCTR
    
    heliocentric_map_points = {}
    heliocentric_map_points['Sun'] = {'x': 0.0, 'y': 0.0}

    for ipl, name in zip(PLANETS, PLANET_NAMES):
        try:
            xx, serr = se.calc(tjd_tt, ipl, HELIOCENTRIC_FLAGS)
            if serr >= 0:
                heliocentric_map_points[name] = {'x': float(xx[0]), 'y': float(xx[1])}
            else:
                heliocentric_map_points[name] = {'x': 0.0, 'y': 0.0}
        except Exception:
            heliocentric_map_points[name] = {'x': 0.0, 'y': 0.0}
            
    return heliocentric_map_points

# --- GEMINI API CALL ---
def generate_astrological_output(raw_chart_data: Dict[str, Any], chart_type: str = "natal") -> Optional[Dict[str, Any]]:
    if not client: return None
    data_json_string = json.dumps(raw_chart_data, indent=2)

    if chart_type == "transit":
        system_instruction = (
            "You are an expert astrologer writing a daily horoscope. "
            "Analyze the provided raw geocentric chart data and return a JSON object with visualization coordinates and a daily horoscope. "
            "**The visualization_points array MUST contain the Sun, Moon, 8 major planets, ASC, and MC.** "
            "The interpretation_summary must be exactly three paragraphs describing the general mood."
        )
    else:
        system_instruction = (
            "You are an expert Western astrologer. "
            "Analyze the provided raw geocentric chart data and return a JSON object with visualization coordinates and a professional interpretation. "
            "**The visualization_points array MUST contain the Sun, Moon, 8 major planets, ASC, and MC.** "
            "The interpretation_summary must be exactly three paragraphs."
        )

    prompt = f"Analyze the following chart data. **Ensure output contains MC and ASC.**\n\n{data_json_string}"

    try:
        schema_dict = ChartDataOutput.model_json_schema()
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
        validated = ChartDataOutput(**result).model_dump()
        return validated
    except Exception as e:
        print(f"An error occurred during Gemini API call: {e}")
        return None

# --- GEOCODING ---
def geocode_location(address: str) -> Optional[Dict[str, float]]:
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

# --- API ENDPOINTS ---

@app.get("/")
async def root():
    return {"message": "Gemini Astro App Backend (Firestore Enabled)"}

@app.get("/health")
async def health():
    return {"status": "ok", "service": "AstroApp Backend", "db": "Firestore" if db else "Disconnected"}

@app.get("/api/chart")
async def get_chart_data(
    year: int, month: int, day: int, hour: int, minute: int,
    address: Optional[str] = Query(None),
    lon: Optional[float] = Query(None),
    lat: Optional[float] = Query(None),
    view_mode: str = Query("chart"),
    chart_type: str = Query("natal")
):
    try:
        dt_ut = datetime(year, month, day, hour, minute, tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date or time provided.")
    
    ut_hour = dt_ut.hour + dt_ut.minute / 60.0 + dt_ut.second / 3600.0
    tjd_ut = se.julday(dt_ut.year, dt_ut.month, dt_ut.day, ut_hour, se.GREG_CAL)
    
    if view_mode == 'map':
        try:
            heliocentric_data = calculate_heliocentric_data(tjd_ut)
            geocentric_map_coords = transform_to_geocentric_map(heliocentric_data)
            map_points_dict = {}
            for name, coords in geocentric_map_coords.items():
                try:
                    map_points_dict[name] = MapPointCoords(x=float(coords['x']), y=float(coords['y']))
                except (KeyError, ValueError, TypeError): continue
            return MapOutput(map_points=map_points_dict, view_mode='map')
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Map calculation failed: {str(e)}")
    
    elif view_mode == 'heliomap':
        try:
            heliocentric_map_coords = calculate_heliocentric_map_data(tjd_ut)
            map_points_dict = {}
            for name, coords in heliocentric_map_coords.items():
                try:
                    map_points_dict[name] = MapPointCoords(x=float(coords['x']), y=float(coords['y']))
                except (KeyError, ValueError, TypeError): continue
            return MapOutput(map_points=map_points_dict, view_mode='heliomap')
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Heliomap calculation failed: {str(e)}")
    
    else: # chart
        final_lon = None
        final_lat = None
        if address:
            geocoded = geocode_location(address)
            if geocoded:
                final_lon = geocoded["lon"]
                final_lat = geocoded["lat"]
            else:
                raise HTTPException(status_code=400, detail=f"Could not geocode address: {address}")
        elif lon is not None and lat is not None:
            final_lon = lon
            final_lat = lat
        else:
            raise HTTPException(status_code=400, detail="Address or coordinates required.")
        
        raw_data = calculate_chart_data(dt_ut, final_lon, final_lat)
        ai_output = generate_astrological_output(raw_data, chart_type=chart_type)
        if not ai_output:
            raise HTTPException(status_code=500, detail="Failed to get AI response.")
        
        ai_output['house_cusps'] = raw_data.get('house_cusps', []) 
        
        raw_bodies = {item['body']: item for item in raw_data.get('planetary_data', [])}
        for point in ai_output.get('visualization_points', []):
            body_name = point.get('name')
            if body_name in raw_bodies:
                point['house_pos'] = raw_bodies[body_name].get('house_pos', 0.0)
            elif body_name == 'Ascendant':
                 point['house_pos'] = 1.0
            elif body_name == 'MC':
                 point['house_pos'] = 10.0
        
        if not ai_output['house_cusps']:
             raise HTTPException(status_code=500, detail="Calculation failed: house cusps are missing.")
        
        return ai_output

# --- FIRESTORE ENDPOINTS ---

@app.post("/users", response_model=UserResponse)
async def create_user(user: UserCreate, user_token: dict = Depends(verify_token)):
    """Creates or updates a user profile in Firestore. Requires Auth."""
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")
    
    uid = user_token['uid']
    try:
        user_ref = db.collection('users').document(uid)
        user_data = user.dict()
        user_data['updated_at'] = datetime.utcnow()
        user_ref.set(user_data, merge=True)
        
        return {**user_data, "id": uid}
    except Exception as e:
        print(f"Firestore Error: {e}")
        raise HTTPException(status_code=500, detail="Failed to save user profile")

@app.get("/users/{user_id}", response_model=UserResponse)
async def read_user(user_id: str, user_token: dict = Depends(verify_token)):
    """Reads a user profile from Firestore. Requires Auth."""
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")
    
    # Security check: Ensure user can only read their own profile
    if user_token['uid'] != user_id:
        raise HTTPException(status_code=403, detail="Unauthorized access to this profile")

    try:
        doc = db.collection('users').document(user_id).get()
        if doc.exists:
            return {**doc.to_dict(), "id": doc.id}
        else:
            raise HTTPException(status_code=404, detail="User not found")
    except Exception as e:
        print(f"Firestore Error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch user profile")

@app.post("/charts", response_model=ChartResponseModel)
async def create_chart(chart: ChartCreate, user_token: dict = Depends(verify_token)):
    """Saves a chart to Firestore. Requires Auth."""
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")
    
    uid = user_token['uid']
    try:
        chart_data = chart.dict()
        chart_data['user_id'] = uid
        chart_data['created_at'] = datetime.utcnow()
        
        # Add to 'charts' collection
        update_time, chart_ref = db.collection('charts').add(chart_data)
        
        return {**chart_data, "id": chart_ref.id}
    except Exception as e:
        print(f"Firestore Error: {e}")
        raise HTTPException(status_code=500, detail="Failed to save chart")

@app.get("/users/{user_id}/charts", response_model=List[ChartResponseModel])
async def read_user_charts(user_id: str, user_token: dict = Depends(verify_token)):
    """Lists all charts for a user. Requires Auth."""
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")
    
    if user_token['uid'] != user_id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    try:
        charts_ref = db.collection('charts')
        query = charts_ref.where('user_id', '==', user_id).stream()
        
        charts = []
        for doc in query:
            charts.append({**doc.to_dict(), "id": doc.id})
        return charts
    except Exception as e:
        print(f"Firestore Error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch charts")

@app.get("/charts/{chart_id}", response_model=ChartResponseModel)
async def read_chart(chart_id: str, user_token: dict = Depends(verify_token)):
    """Reads a specific chart. Requires Auth."""
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")
    
    try:
        doc = db.collection('charts').document(chart_id).get()
        if doc.exists:
            chart_data = doc.to_dict()
            # Security check: Ensure user owns the chart
            if chart_data.get('user_id') != user_token['uid']:
                raise HTTPException(status_code=403, detail="Unauthorized")
            return {**chart_data, "id": doc.id}
        else:
            raise HTTPException(status_code=404, detail="Chart not found")
    except Exception as e:
        print(f"Firestore Error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch chart")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8003, reload=True)
