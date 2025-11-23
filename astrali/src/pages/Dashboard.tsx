import React, { useState, useEffect } from 'react';
import AstroChart from '../components/AstroChart';
import SonificationControls from '../components/SonificationControls';
import { useAudioEngine } from '../hooks/useAudioEngine';
import { fetchChart } from '../utils/api';
import { ChartResponse } from '../types/api';

const Dashboard: React.FC = () => {
    const [chartData, setChartData] = useState<ChartResponse | null>(null);
    const [selectedDate, setSelectedDate] = useState<string>(
        new Date().toISOString().split('T')[0]
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const { play, stop, isPlaying } = useAudioEngine();

    const loadChart = async (dateString: string) => {
        setLoading(true);
        setError(null);

        try {
            const date = new Date(dateString);
            const params = {
                year: date.getFullYear(),
                month: date.getMonth() + 1,
                day: date.getDate(),
                hour: 12, // Default to noon
                minute: 0,
                address: 'New York, NY', // Default location
                chart_type: 'natal' as const,
                view_mode: 'chart' as const,
            };

            const data = await fetchChart(params);
            setChartData(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load chart');
            console.error('Error loading chart:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadChart(selectedDate);
    }, [selectedDate]);

    const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSelectedDate(e.target.value);
    };

    const handlePlay = (selectedPlanets: string[]) => {
        if (chartData?.visualization_points) {
            play(chartData.visualization_points, selectedPlanets);
        }
    };

    const handleStop = () => {
        stop();
    };

    return (
        <div className="min-h-screen pb-24 px-6 pt-8 bg-space-dark text-white font-sans selection:bg-cosmic-pink/30">
            {/* Header */}
            <header className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-serif tracking-wide text-white drop-shadow-glow">
                    ASTRALI
                </h1>
                <div className="relative">
                    <input
                        type="date"
                        className="bg-space-light/80 border border-white/10 rounded-full px-4 py-1.5 text-sm text-gray-300 focus:outline-none focus:border-cosmic-violet/50 transition-colors backdrop-blur-sm"
                        value={selectedDate}
                        onChange={handleDateChange}
                    />
                </div>
            </header>

            {/* Chart Card */}
            <div className="bg-card-gradient rounded-3xl p-1 mb-6 shadow-2xl border border-white/5 relative overflow-hidden group">
                <div className="absolute inset-0 bg-radial-glow opacity-20 group-hover:opacity-30 transition-opacity duration-500"></div>
                <div className="bg-space-light/40 backdrop-blur-xl rounded-[22px] p-6 relative z-10">
                    <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-6 text-center">
                        Your Core Frequency Map
                    </h2>

                    <div className="aspect-square w-full relative flex items-center justify-center">
                        {loading && (
                            <div className="absolute inset-0 flex items-center justify-center text-cosmic-violet animate-pulse">
                                Calculating alignments...
                            </div>
                        )}

                        {error && (
                            <div className="text-red-400 text-sm text-center px-4">{error}</div>
                        )}

                        {chartData && !loading && !error && (
                            <AstroChart
                                points={chartData.visualization_points}
                                houseCusps={chartData.house_cusps}
                                className="w-full h-full text-white transform transition-transform duration-700 hover:scale-[1.02]"
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Daily Resonance */}
            <div className="bg-vibration-gradient rounded-3xl p-6 mb-6 border border-white/10 shadow-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-cosmic-pink/20 rounded-full blur-3xl -mr-10 -mt-10"></div>

                <h3 className="text-xs font-semibold text-cosmic-pink mb-3 uppercase tracking-widest relative z-10">
                    Today's Vibration
                </h3>
                <p className="text-2xl font-serif font-bold mb-3 leading-tight text-white relative z-10">
                    Mars energy amplifies your creative force
                </p>
                <p className="text-sm text-gray-400 leading-relaxed relative z-10">
                    {chartData?.interpretation_summary ||
                        'The planetary alignments today create a powerful resonance for bold action and creative expression. Channel this dynamic energy into artistic projects.'}
                </p>
            </div>

            {/* Sonification Controls */}
            {chartData && (
                <SonificationControls
                    points={chartData.visualization_points}
                    onPlay={handlePlay}
                    onStop={handleStop}
                    isPlaying={isPlaying()}
                />
            )}
        </div>
    );
};

export default Dashboard;
