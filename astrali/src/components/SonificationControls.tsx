import React, { useState } from 'react';
import { VisualizationPoint } from '../types/api';
import { PLANET_AUDIO_CONFIG } from '../utils/audioUtils';

interface SonificationControlsProps {
    points: VisualizationPoint[];
    onPlay: (selectedPlanets: string[]) => void;
    onStop: () => void;
    isPlaying: boolean;
}

const SonificationControls: React.FC<SonificationControlsProps> = ({
    points,
    onPlay,
    onStop,
    isPlaying,
}) => {
    const [selectedPlanets, setSelectedPlanets] = useState<string[]>(
        Object.keys(PLANET_AUDIO_CONFIG)
    );
    const [volume, setVolume] = useState(0.5);

    const handleTogglePlay = () => {
        if (isPlaying) {
            onStop();
        } else {
            onPlay(selectedPlanets);
        }
    };

    const handleTogglePlanet = (planet: string) => {
        setSelectedPlanets((prev) =>
            prev.includes(planet)
                ? prev.filter((p) => p !== planet)
                : [...prev, planet]
        );
    };

    // Map planet names to symbols for the grid
    const PLANET_SYMBOLS: Record<string, string> = {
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
    };

    return (
        <div className="bg-card-gradient rounded-3xl p-6 border border-white/10 backdrop-blur-md shadow-lg">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-sm font-semibold text-white tracking-wider">
                    TUNE THE CHORD
                </h3>
            </div>

            <div className="flex items-center space-x-6 mb-8">
                {/* Play Button with Glow */}
                <button
                    onClick={handleTogglePlay}
                    className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 shadow-glow ${isPlaying
                            ? 'bg-gradient-to-br from-cosmic-violet to-cosmic-pink scale-105'
                            : 'bg-space-lighter hover:bg-space-light border border-white/10'
                        }`}
                >
                    <span className="text-2xl text-white ml-1">
                        {isPlaying ? '⏸' : '▶'}
                    </span>
                </button>

                {/* Waveform Visualization */}
                <div className="flex-1 h-12 flex items-center space-x-1">
                    {[...Array(20)].map((_, i) => (
                        <div
                            key={i}
                            className={`w-1 rounded-full transition-all duration-300 ${isPlaying ? 'bg-cosmic-glow animate-pulse' : 'bg-white/10'
                                }`}
                            style={{
                                height: isPlaying
                                    ? `${Math.max(20, Math.random() * 100)}%`
                                    : '20%',
                                animationDelay: `${i * 0.05}s`,
                            }}
                        ></div>
                    ))}
                </div>
            </div>

            {/* Planet Grid Selector */}
            <div className="bg-space-dark/50 rounded-xl p-4 mb-6 border border-white/5">
                <div className="text-xs text-gray-400 mb-3 uppercase tracking-wide">
                    Select Planets
                </div>
                <div className="grid grid-cols-5 gap-3">
                    {Object.keys(PLANET_SYMBOLS).map((planet) => (
                        <button
                            key={planet}
                            onClick={() => handleTogglePlanet(planet)}
                            className={`aspect-square rounded-lg flex items-center justify-center text-lg transition-all duration-200 ${selectedPlanets.includes(planet)
                                    ? 'bg-cosmic-violet/20 text-cosmic-violet border border-cosmic-violet/50 shadow-glow-sm'
                                    : 'bg-space-lighter/30 text-gray-500 border border-transparent hover:bg-space-lighter/50'
                                }`}
                        >
                            {PLANET_SYMBOLS[planet]}
                        </button>
                    ))}
                </div>
            </div>

            {/* Volume Slider */}
            <div className="flex items-center space-x-4 text-gray-400">
                <span className="text-xs">🔈</span>
                <div className="flex-1 h-1.5 bg-space-dark rounded-full overflow-hidden relative group cursor-pointer">
                    <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-cosmic-violet to-cosmic-pink rounded-full"
                        style={{ width: `${volume * 100}%` }}
                    ></div>
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={volume}
                        onChange={(e) => setVolume(parseFloat(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                </div>
                <span className="text-xs">🔊</span>
            </div>
        </div>
    );
};

export default SonificationControls;
