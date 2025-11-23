export interface VisualizationPoint {
    name: string;
    angle: number;
    x?: number;
    y?: number;
    house_pos?: number;
    distance_au?: number;
}

export interface ChartData {
    visualization_points: VisualizationPoint[];
    house_cusps: number[];
    interpretation_summary?: string;
    map_points?: any[];
}

export interface ChartResponse extends ChartData {
    addressString?: string;
    chartType?: string;
}
