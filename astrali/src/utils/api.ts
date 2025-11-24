import { ChartResponse } from '../types/api';
import { auth } from '../firebaseConfig';

const API_BASE_URL = 'http://localhost:8003';

// --- Types ---

export interface UserProfile {
    id?: string; // Firestore ID is a string
    name: string;
    birth_date: string;
    birth_time: string;
    location_data: {
        city: string;
        region: string;
        country: string;
    };
}

export interface SavedChart {
    id: string; // Firestore ID is a string
    user_id: string; // Firestore ID is a string
    name: string;
    chart_type: 'natal' | 'transit';
    chart_data: ChartResponse;
    created_at: string;
}

export interface ChartParams {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    address?: string;
    lon?: number;
    lat?: number;
    view_mode?: 'chart' | 'map' | 'heliomap';
    chart_type?: 'natal' | 'transit';
}

// --- Helper for Fetch ---
const request = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
    // Get the current user's ID token if they are signed in
    let token = null;
    if (auth.currentUser) {
        token = await auth.currentUser.getIdToken();
    }

    const headers = new Headers(options.headers || {});
    if (token) {
        headers.append('Authorization', `Bearer ${token}`);
    }

    const config: RequestInit = {
        ...options,
        headers: headers
    };

    const response = await fetch(url, config);
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API Error: ${response.status} ${response.statusText} - ${errorText}`);
    }
    return response.json();
};

// --- API Functions ---

export const api = {
    // User Endpoints
    createUser: async (user: Omit<UserProfile, 'id'>): Promise<UserProfile> => {
        return request<UserProfile>(`${API_BASE_URL}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(user)
        });
    },

    getUser: async (userId: string): Promise<UserProfile> => {
        return request<UserProfile>(`${API_BASE_URL}/users/${userId}`);
    },

    // Chart Endpoints
    saveChart: async (userId: string, name: string, chartType: string, chartData: ChartResponse): Promise<SavedChart> => {
        return request<SavedChart>(`${API_BASE_URL}/charts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: userId,
                name,
                chart_type: chartType,
                chart_data: chartData
            })
        });
    },

    getUserCharts: async (userId: string): Promise<SavedChart[]> => {
        return request<SavedChart[]>(`${API_BASE_URL}/users/${userId}/charts`);
    },

    getChart: async (chartId: string): Promise<SavedChart> => {
        return request<SavedChart>(`${API_BASE_URL}/charts/${chartId}`);
    },

    // Existing Calculation Endpoint
    calculateChart: async (params: ChartParams): Promise<ChartResponse> => {
        const queryParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined) {
                queryParams.append(key, String(value));
            }
        });
        return request<ChartResponse>(`${API_BASE_URL}/api/chart?${queryParams.toString()}`);
    }
};

// Keep the old fetchChart for backward compatibility if needed, or refactor
export const fetchChart = api.calculateChart;
