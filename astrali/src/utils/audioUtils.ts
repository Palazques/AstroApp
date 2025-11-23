// Planet frequency configuration (Hz) based on planetary radio emissions
export const PLANET_AUDIO_CONFIG: Record<string, number> = {
    Mercury: 141.27,
    Venus: 221.23,
    Earth: 126.22,
    Mars: 144.72,
    Jupiter: 183.58,
    Saturn: 147.85,
    Uranus: 207.36,
    Neptune: 211.44,
    Pluto: 140.25,
    Sun: 126.22,
    Moon: 210.42,
};

export const getPlanetFrequency = (planetName: string): number => {
    return PLANET_AUDIO_CONFIG[planetName] || 440;
};

/**
 * Calculates intensity modulation based on house position
 * 0-15°: Approaching (0.2 → 1.0)
 * 15°: Peak (1.0)
 * 15-30°: Leaving (1.0 → 0.2)
 */
export const getHouseStageModulation = (housePos: number): number => {
    const fraction = housePos % 1;
    const degrees = fraction * 30;

    let intensity = 0;

    if (degrees <= 15) {
        intensity = 0.2 + (degrees / 15) * 0.8;
    } else {
        intensity = 1.0 - ((degrees - 15) / 15) * 0.8;
    }

    return Math.max(0.1, Math.min(1.0, intensity));
};

/**
 * Calculates stereo pan from X coordinate
 */
export const calculatePanFromPosition = (x: number): number => {
    const chartRadius = 400;
    let pan = x / chartRadius;
    return Math.max(-1.0, Math.min(1.0, pan));
};
