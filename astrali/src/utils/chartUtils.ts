// Astrological Glyphs
export const GLYPHS: Record<string, string> = {
    Sun: '☉',
    Moon: '☽',
    Mercury: '☿',
    Venus: '♀',
    Mars: '♂',
    Jupiter: '♃',
    Saturn: '♄',
    Uranus: '♅',
    Neptune: '♆',
    Pluto: '♇',
    Ascendant: 'AC',
    MC: 'MC',
    'North Node': '☊',
    'South Node': '☋',
};

// Zodiac Signs
export const ZODIAC_SIGNS: Record<string, string> = {
    Aries: '♈',
    Taurus: '♉',
    Gemini: '♊',
    Cancer: '♋',
    Leo: '♌',
    Virgo: '♍',
    Libra: '♎',
    Scorpio: '♏',
    Sagittarius: '♐',
    Capricorn: '♑',
    Aquarius: '♒',
    Pisces: '♓',
};

// Chart visualization constants
export const CHART_SIZE = 500;
export const CENTER = CHART_SIZE / 2;
export const RADIUS = CENTER * 0.8;
export const PLANET_RING_RADIUS = RADIUS * 0.8;

/**
 * Converts ecliptic longitude to SVG coordinates
 * @param angle - Ecliptic longitude in degrees
 * @param radius - Distance from center
 * @returns {x, y} coordinates
 */
export function getCoordinates(angle: number, radius: number): { x: number; y: number } {
    const rotationOffset = 90;
    const radialAngle = angle * -1 + rotationOffset;
    const radians = (radialAngle * Math.PI) / 180;

    const x = CENTER + radius * Math.cos(radians);
    const y = CENTER + radius * Math.sin(radians);

    return { x, y };
}
