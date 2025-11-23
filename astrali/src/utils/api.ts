import { ChartResponse } from '../types/api';

const API_BASE_URL = 'http://localhost:8003';

export interface ChartParams {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    address?: string;
    lon?: number;
    lat?: number;
    chart_type?: 'natal' | 'transit';
    view_mode?: 'chart' | 'map';
}

export const fetchChart = async (params: ChartParams): Promise<ChartResponse> => {
    const queryParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
            queryParams.append(key, String(value));
        }
    });

    const response = await fetch(`${API_BASE_URL}/api/chart?${queryParams.toString()}`);

    if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
    }

    const data = await response.json();

    if (data.detail) {
        throw new Error(data.detail);
    }

    return data;
};
