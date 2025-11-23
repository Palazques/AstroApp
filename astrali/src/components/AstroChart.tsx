import React from 'react';
import { VisualizationPoint } from '../types/api';
import {
    GLYPHS,
    CHART_SIZE,
    CENTER,
    RADIUS,
    PLANET_RING_RADIUS,
    getCoordinates,
} from '../utils/chartUtils';

interface AstroChartProps {
    points: VisualizationPoint[];
    houseCusps: number[];
    className?: string;
}

const AstroChart: React.FC<AstroChartProps> = ({ points, houseCusps, className = '' }) => {
    // Find Ascendant and MC points
    const ascPoint = points.find(
        (p) =>
            p.name === 'Ascendant' ||
            p.name === 'ASC' ||
            p.name === 'Asc' ||
            p.name === 'AC'
    );

    const mcPoint = points.find(
        (p) => p.name === 'MC' || p.name === 'Midheaven' || p.name === 'M.C.'
    );

    return (
        <div className={`relative ${className}`}>
            {/* Glowing Aura Background */}
            <div className="absolute inset-0 bg-radial-glow rounded-full opacity-60 pointer-events-none"></div>

            <svg
                width="100%"
                height="100%"
                viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`}
                className="relative z-10"
                xmlns="http://www.w3.org/2000/svg"
            >
                {/* Main zodiac circle - Outer Ring */}
                <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.2)"
                    strokeWidth="1.5"
                />

                {/* Inner planet ring */}
                <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={PLANET_RING_RADIUS}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="1"
                />

                {/* House cusp lines */}
                {houseCusps && houseCusps.map((cuspLon, index) => {
                    // Skip cusps 1 and 10 (Ascendant and MC, drawn separately)
                    if (index === 0 || index === 9) return null;

                    const innerCoords = getCoordinates(cuspLon, PLANET_RING_RADIUS);
                    const outerCoords = getCoordinates(cuspLon, RADIUS);

                    return (
                        <line
                            key={`cusp-${index}`}
                            x1={innerCoords.x}
                            y1={innerCoords.y}
                            x2={outerCoords.x}
                            y2={outerCoords.y}
                            stroke="rgba(255, 255, 255, 0.15)"
                            strokeWidth="0.5"
                        />
                    );
                })}

                {/* Geometric Aspect Lines (Placeholder for visual aesthetic) */}
                <polygon
                    points={`${getCoordinates(0, PLANET_RING_RADIUS * 0.7).x},${getCoordinates(0, PLANET_RING_RADIUS * 0.7).y} ${getCoordinates(120, PLANET_RING_RADIUS * 0.7).x},${getCoordinates(120, PLANET_RING_RADIUS * 0.7).y} ${getCoordinates(240, PLANET_RING_RADIUS * 0.7).x},${getCoordinates(240, PLANET_RING_RADIUS * 0.7).y}`}
                    fill="none"
                    stroke="rgba(236, 72, 153, 0.3)" // Pink trine
                    strokeWidth="0.5"
                />
                <rect
                    x={getCoordinates(45, PLANET_RING_RADIUS * 0.6).x}
                    y={getCoordinates(45, PLANET_RING_RADIUS * 0.6).y}
                    width={Math.abs(getCoordinates(225, PLANET_RING_RADIUS * 0.6).x - getCoordinates(45, PLANET_RING_RADIUS * 0.6).x)}
                    height={Math.abs(getCoordinates(225, PLANET_RING_RADIUS * 0.6).y - getCoordinates(45, PLANET_RING_RADIUS * 0.6).y)}
                    fill="none"
                    stroke="rgba(139, 92, 246, 0.3)" // Violet square
                    strokeWidth="0.5"
                    transform={`rotate(45, ${CENTER}, ${CENTER})`}
                />

                {/* Ascendant line (AC/DC) */}
                {ascPoint && (
                    <line
                        x1={getCoordinates(ascPoint.angle, RADIUS).x}
                        y1={getCoordinates(ascPoint.angle, RADIUS).y}
                        x2={getCoordinates(ascPoint.angle + 180, RADIUS).x}
                        y2={getCoordinates(ascPoint.angle + 180, RADIUS).y}
                        stroke="#ec4899"
                        strokeWidth="1.5"
                        opacity="0.6"
                    />
                )}

                {/* MC line (MC/IC) */}
                {mcPoint && (
                    <line
                        x1={getCoordinates(mcPoint.angle, RADIUS).x}
                        y1={getCoordinates(mcPoint.angle, RADIUS).y}
                        x2={getCoordinates(mcPoint.angle + 180, RADIUS).x}
                        y2={getCoordinates(mcPoint.angle + 180, RADIUS).y}
                        stroke="#8b5cf6"
                        strokeWidth="1.5"
                        opacity="0.6"
                    />
                )}

                {/* Planetary glyphs */}
                {points.map((point) => {
                    const coords = getCoordinates(point.angle, PLANET_RING_RADIUS * 1.08); // Slightly further out
                    const glyph = GLYPHS[point.name] || point.name;

                    return (
                        <g key={point.name}>
                            {/* Small tick mark for precise position */}
                            <line
                                x1={getCoordinates(point.angle, PLANET_RING_RADIUS).x}
                                y1={getCoordinates(point.angle, PLANET_RING_RADIUS).y}
                                x2={getCoordinates(point.angle, PLANET_RING_RADIUS + 5).x}
                                y2={getCoordinates(point.angle, PLANET_RING_RADIUS + 5).y}
                                stroke="rgba(255, 255, 255, 0.5)"
                                strokeWidth="1"
                            />
                            <text
                                x={coords.x}
                                y={coords.y}
                                fontSize="14"
                                fill="#e5e7eb" // Light gray text
                                textAnchor="middle"
                                alignmentBaseline="middle"
                                className="font-sans drop-shadow-glow-sm"
                            >
                                {glyph}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};

export default AstroChart;
