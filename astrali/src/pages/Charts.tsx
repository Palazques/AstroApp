import React, { useState, useEffect } from 'react';
import { api, SavedChart } from '../utils/api';
import AstroChart from '../components/AstroChart';
import SonificationControls from '../components/SonificationControls';
import { useAudioEngine } from '../hooks/useAudioEngine';

import { useAppContext } from '../context/AppContext';

const Charts: React.FC = () => {
    const { savedCharts, loadUserCharts, user, loading: contextLoading } = useAppContext();
    const [selectedChart, setSelectedChart] = useState<SavedChart | null>(null);
    const [error, setError] = useState<string | null>(null);

    const { play, stop, isPlaying } = useAudioEngine();

    // Cleanup audio on unmount
    useEffect(() => {
        return () => {
            stop();
        };
    }, [stop]);

    // Load charts when user is available
    useEffect(() => {
        if (user) {
            loadUserCharts(user.id!);
        }
    }, [user, loadUserCharts]);

    // Set default selected chart
    useEffect(() => {
        if (savedCharts.length > 0 && !selectedChart) {
            setSelectedChart(savedCharts[0]);
        }
    }, [savedCharts, selectedChart]);

    const handlePlay = (selectedPlanets: string[]) => {
        if (selectedChart?.chart_data.visualization_points) {
            play(selectedChart.chart_data.visualization_points, selectedPlanets);
        }
    };

    const handleSelectChart = (chart: SavedChart) => {
        stop(); // Stop any playing audio
        setSelectedChart(chart);
    };

    if (contextLoading) return <div className="min-h-screen bg-space-dark flex items-center justify-center text-white">Loading library...</div>;

    return (
        <div className="min-h-screen pb-24 px-6 pt-8 bg-space-dark text-white font-sans">
            <header className="mb-8">
                <h1 className="text-3xl font-serif text-white drop-shadow-glow">Chart Library</h1>
                <p className="text-gray-400 text-sm mt-1">Your saved cosmic maps</p>
            </header>

            {error && (
                <div className="bg-red-500/10 border border-red-500/50 text-red-200 p-4 rounded-xl mb-6">
                    {error}
                </div>
            )}

            {!contextLoading && savedCharts.length === 0 && !error && (
                <div className="text-center py-12 text-gray-500">
                    <p>No saved charts found.</p>
                    <p className="text-sm mt-2">Create your profile to generate your first chart.</p>
                </div>
            )}

            <div className="flex flex-col lg:flex-row gap-8">
                {/* Chart List (Horizontal scroll on mobile, sidebar on desktop) */}
                {savedCharts.length > 0 && (
                    <div className="lg:w-1/3 flex lg:flex-col gap-4 overflow-x-auto lg:overflow-visible pb-4 lg:pb-0">
                        {savedCharts.map(chart => (
                            <button
                                key={chart.id}
                                onClick={() => handleSelectChart(chart)}
                                className={`flex-shrink-0 w-64 lg:w-full text-left p-4 rounded-xl border transition-all duration-300 ${selectedChart?.id === chart.id
                                    ? 'bg-cosmic-violet/20 border-cosmic-violet shadow-glow-sm'
                                    : 'bg-space-light/50 border-white/5 hover:bg-space-light hover:border-white/20'
                                    }`}
                            >
                                <h3 className="font-semibold text-white">{chart.name}</h3>
                                <p className="text-xs text-gray-400 mt-1 capitalize">{chart.chart_type} Chart</p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {new Date(chart.created_at).toLocaleDateString()}
                                </p>
                            </button>
                        ))}
                    </div>
                )}

                {/* Main View */}
                {selectedChart && (
                    <div className="lg:w-2/3 flex-1">
                        {/* Chart Card */}
                        <div className="bg-card-gradient rounded-3xl p-1 mb-8 shadow-2xl border border-white/5 relative overflow-hidden">
                            <div className="absolute inset-0 bg-radial-glow opacity-20"></div>
                            <div className="bg-space-light/40 backdrop-blur-xl rounded-[22px] p-6 relative z-10">
                                <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-6 text-center">
                                    {selectedChart.name}
                                </h2>
                                <div className="aspect-square w-full relative flex items-center justify-center">
                                    <AstroChart
                                        points={selectedChart.chart_data.visualization_points}
                                        houseCusps={selectedChart.chart_data.house_cusps}
                                        className="w-full h-full text-white"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Sound Controls */}
                        <div className="mb-8">
                            <h2 className="text-lg font-serif text-white mb-4 flex items-center">
                                <span className="mr-2">🎵</span> Sound Map
                            </h2>
                            <SonificationControls
                                points={selectedChart.chart_data.visualization_points}
                                onPlay={handlePlay}
                                onStop={stop}
                                isPlaying={isPlaying()}
                            />
                        </div>

                        {/* Interpretation (if available) */}
                        <div className="bg-vibration-gradient rounded-3xl p-6 border border-white/10 shadow-lg relative overflow-hidden">
                            <h3 className="text-xs font-semibold text-cosmic-pink mb-3 uppercase tracking-widest relative z-10">
                                Interpretation
                            </h3>
                            <div className="prose prose-invert prose-sm max-w-none relative z-10">
                                <p className="text-gray-300 leading-relaxed">
                                    {selectedChart.chart_data.interpretation_summary}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Charts;
