import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAudioEngine } from '../hooks/useAudioEngine';
import { fetchChart } from '../utils/api';
import { ChartResponse } from '../types/api';

import { useAppContext } from '../context/AppContext';

// Mock Data for UI Development
const MOCK_UPCOMING_EVENTS = [
    { id: 1, title: 'Full Moon', date: 'Oct 28', type: 'moon' },
    { id: 2, title: 'Mercury Retrograde', date: 'Nov 1', type: 'planet' },
    { id: 3, title: 'Meteor Shower', date: 'Nov 5', type: 'star' },
    { id: 4, title: 'Venus Conjunction', date: 'Nov 12', type: 'planet' },
];

const MOCK_SAVED_MIXES = [
    { id: 1, title: 'Focus Mix', duration: '45m' },
    { id: 2, title: 'Deep Sleep Cosmos', duration: '60m' },
    { id: 3, title: 'Grounding Blend', duration: '30m' },
];

const Dashboard: React.FC = () => {
    const { transitChart, setTransitChart, user } = useAppContext();
    const [loading, setLoading] = useState(false);
    const { play, stop, isPlaying } = useAudioEngine();

    // Load initial data
    useEffect(() => {
        const loadInitialData = async () => {
            if (transitChart) return; // Already loaded in context

            setLoading(true);
            try {
                // Fetching for "today"
                const date = new Date();
                const address = user?.location_data ?
                    `${user.location_data.city}, ${user.location_data.region}, ${user.location_data.country}` :
                    'New York, NY';

                const params = {
                    year: date.getFullYear(),
                    month: date.getMonth() + 1,
                    day: date.getDate(),
                    hour: 12,
                    minute: 0,
                    address: address,
                    chart_type: 'transit' as const,
                    view_mode: 'chart' as const,
                };
                const data = await fetchChart(params);
                setTransitChart(data);
            } catch (error) {
                console.error("Failed to load chart data", error);
            } finally {
                setLoading(false);
            }
        };
        loadInitialData();
    }, [transitChart, setTransitChart, user]);

    const handlePlayToday = () => {
        if (transitChart?.visualization_points) {
            // Play all planets for "Today's Sound"
            const allPlanets = transitChart.visualization_points.map(p => p.name);
            play(transitChart.visualization_points, allPlanets);
        } else {
            console.log("No chart data available to play");
        }
    };

    return (
        <div className="min-h-screen bg-space-dark text-white font-sans pb-24 overflow-x-hidden selection:bg-cosmic-pink/30">

            {/* HEADER */}
            <header className="flex justify-between items-center px-6 pt-8 pb-6 bg-gradient-to-b from-space-dark to-transparent sticky top-0 z-50 backdrop-blur-sm">
                <div className="flex items-center gap-2">
                    {/* Logo Icon (Simple Star/Planet SVG) */}
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-cosmic-violet drop-shadow-glow">
                        <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2" />
                        <path d="M12 2V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <path d="M12 20V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <path d="M2 12H4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <path d="M20 12H22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <h1 className="text-2xl font-serif tracking-widest font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400">
                        ASTRALI
                    </h1>
                </div>
                <button className="p-2 rounded-full hover:bg-white/5 transition-colors">
                    {/* Gear Icon */}
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400">
                        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.1a2 2 0 0 1-1-1.72v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                </button>
            </header>

            <main className="px-6 space-y-8">

                {/* TODAY'S COSMIC PULSE */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cosmic-violet/20 to-space-light/10 border border-white/10 p-6 shadow-2xl group">
                    <div className="absolute inset-0 bg-noise opacity-10 mix-blend-overlay"></div>
                    <div className="absolute -right-10 -top-10 w-40 h-40 bg-cosmic-pink/30 rounded-full blur-3xl group-hover:bg-cosmic-pink/40 transition-colors duration-700"></div>

                    <h2 className="text-xs font-bold tracking-[0.2em] text-cosmic-pink mb-4 uppercase">Today's Cosmic Pulse</h2>

                    <div className="flex flex-col items-center justify-center py-4 space-y-4">
                        <button
                            onClick={isPlaying() ? stop : handlePlayToday}
                            className="relative group/btn"
                        >
                            <div className="absolute inset-0 bg-cosmic-violet rounded-full blur-xl opacity-40 group-hover/btn:opacity-60 transition-opacity duration-500 animate-pulse"></div>
                            <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-white/10 to-white/5 border border-white/20 backdrop-blur-md flex items-center justify-center hover:scale-105 transition-transform duration-300">
                                {isPlaying() ? (
                                    <div className="w-6 h-6 bg-white rounded-sm"></div>
                                ) : (
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" className="text-white ml-2">
                                        <path d="M8 5v14l11-7z" />
                                    </svg>
                                )}
                            </div>
                        </button>

                        <div className="text-center">
                            <p className="text-lg font-medium text-white">Play Today's Sound</p>
                            <p className="text-sm text-gray-400 mt-1">"Energy: Calm + Focused"</p>
                        </div>
                    </div>
                </section>

                {/* QUICK ACTIONS */}
                <section>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4 px-1">Quick Actions</h3>
                    <div className="grid grid-cols-2 gap-4">
                        {[
                            { label: 'Build Soundmap', icon: '🎵', color: 'from-blue-500/20 to-purple-500/20', path: '/charts' },
                            { label: 'Celestial Map', icon: '🌌', color: 'from-indigo-500/20 to-cyan-500/20', path: '/charts' },
                            { label: 'My Playlists', icon: '🎧', color: 'from-pink-500/20 to-rose-500/20', path: '/profile' },
                            { label: 'Connect', icon: '🤝', color: 'from-emerald-500/20 to-teal-500/20', path: '/connections' }
                        ].map((action, idx) => (
                            <Link to={action.path} key={idx} className={`relative overflow-hidden rounded-2xl p-4 h-24 text-left border border-white/5 hover:border-white/20 transition-all group bg-gradient-to-br ${action.color} block`}>
                                <div className="absolute inset-0 bg-space-light/40 backdrop-blur-sm group-hover:bg-space-light/30 transition-colors"></div>
                                <div className="relative z-10 flex flex-col justify-between h-full">
                                    <span className="text-2xl mb-2">{action.icon}</span>
                                    <span className="text-sm font-medium text-gray-200 group-hover:text-white">{action.label}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>

                {/* DAILY FEED CARDS */}
                <section className="space-y-4">
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-1">Daily Feed</h3>

                    {/* Card 1 */}
                    <div className="bg-card-gradient rounded-2xl p-5 border border-white/5 backdrop-blur-md">
                        <div className="flex justify-between items-start mb-3">
                            <h4 className="text-sm font-medium text-gray-300">Today's Transit</h4>
                            <span className="text-xs text-cosmic-violet bg-cosmic-violet/10 px-2 py-1 rounded-full">Venus Trine Moon</span>
                        </div>
                        <p className="text-xs text-gray-500 mb-4">Harmonious energy for relationships and creativity.</p>
                        <button className="flex items-center text-xs font-bold text-cosmic-pink hover:text-white transition-colors">
                            LISTEN <span className="ml-1">▶</span>
                        </button>
                    </div>

                    {/* Card 2 */}
                    <div className="bg-card-gradient rounded-2xl p-5 border border-white/5 backdrop-blur-md">
                        <div className="flex justify-between items-start mb-3">
                            <h4 className="text-sm font-medium text-gray-300">Your Sign's Daily Pulse</h4>
                            <span className="text-xs text-orange-400 bg-orange-400/10 px-2 py-1 rounded-full">Aries</span>
                        </div>
                        <p className="text-xs text-gray-500 mb-4">High energy day. Channel your fire into new projects.</p>
                        <button className="flex items-center text-xs font-bold text-orange-400 hover:text-white transition-colors">
                            PLAY MODULATION <span className="ml-1">▶</span>
                        </button>
                    </div>

                    {/* Card 3 */}
                    <div className="bg-card-gradient rounded-2xl p-5 border border-white/5 backdrop-blur-md">
                        <div className="flex justify-between items-start mb-3">
                            <h4 className="text-sm font-medium text-gray-300">Astro-Sync</h4>
                            <span className="text-xs text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-full">Match Found</span>
                        </div>
                        <p className="text-xs text-gray-500 mb-4">You resonate most with Alex today (92% match).</p>
                        <button className="flex items-center text-xs font-bold text-emerald-400 hover:text-white transition-colors">
                            LISTEN TOGETHER <span className="ml-1">▶</span>
                        </button>
                    </div>
                </section>

                {/* UPCOMING COSMIC EVENTS */}
                <section>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4 px-1">Upcoming Cosmic Events</h3>
                    <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide -mx-6 px-6">
                        {MOCK_UPCOMING_EVENTS.map((event) => (
                            <div key={event.id} className="flex-shrink-0 w-40 bg-space-light/30 border border-white/5 rounded-xl p-4 backdrop-blur-sm">
                                <div className="text-xs text-cosmic-violet mb-1">{event.date}</div>
                                <div className="font-medium text-sm text-white mb-2">{event.title}</div>
                                <div className="w-8 h-1 bg-white/10 rounded-full overflow-hidden">
                                    <div className="w-2/3 h-full bg-cosmic-violet"></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* SAVED SOUNDMIXES */}
                <section>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4 px-1">Saved Soundmixes</h3>
                    <div className="space-y-3">
                        {MOCK_SAVED_MIXES.map((mix) => (
                            <div key={mix.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors border border-white/5 group">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-800 to-black flex items-center justify-center border border-white/10 group-hover:border-cosmic-pink/50 transition-colors">
                                        <span className="text-xs">🎵</span>
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium text-white">{mix.title}</div>
                                        <div className="text-xs text-gray-500">{mix.duration}</div>
                                    </div>
                                </div>
                                <button className="w-8 h-8 rounded-full flex items-center justify-center bg-white/5 hover:bg-cosmic-violet text-white transition-colors">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M8 5v14l11-7z" />
                                    </svg>
                                </button>
                            </div>
                        ))}
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Dashboard;
