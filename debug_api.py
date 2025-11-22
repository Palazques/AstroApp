import requests
import json

url = "http://localhost:8003/api/chart"
params = {
    "year": 2025,
    "month": 11,
    "day": 22,
    "hour": 12,
    "minute": 0,
    "address": "New York",
    "view_mode": "chart",
    "chart_type": "natal"
}

try:
    response = requests.get(url, params=params)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        points = data.get("visualization_points", [])
        for p in points:
            print(f"{p['name']}: Distance={p.get('distance_au', 'MISSING')}")
    else:
        print(response.text)
except Exception as e:
    print(e)
