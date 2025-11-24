import React, { useState, useEffect } from 'react';
import { api, UserProfile } from '../utils/api';
import { ChartResponse } from '../types/api';
import AstroChart from '../components/AstroChart';
import SonificationControls from '../components/SonificationControls';
import { useAudioEngine } from '../hooks/useAudioEngine';

import { useAppContext } from '../context/AppContext';

const Profile: React.FC = () => {
    const {
        user, setUser,
        natalChart, setNatalChart,
        transitChart, setTransitChart,
        loading: contextLoading,
        loadUserCharts,
        refreshSavedCharts
    } = useAppContext();

    const [isEditing, setIsEditing] = useState(false);
    const [localLoading, setLocalLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState<Omit<UserProfile, 'id'>>({
        name: '',
        birth_date: '',
        birth_time: '',
        location_data: {
            city: '',
            region: '',
            country: ''
        }
    });

    const { play, stop, isPlaying } = useAudioEngine();

    // Cleanup audio on unmount
    useEffect(() => {
        return () => {
            stop();
        };
    }, [stop]);

    // Sync form data when user loads
    useEffect(() => {
        if (user) {
            setFormData({
                name: user.name,
                birth_date: user.birth_date,
                birth_time: user.birth_time,
                location_data: user.location_data
            });
        } else if (!contextLoading && !user) {
            // If loading finished and no user, show edit mode
            setIsEditing(true);
        }
    }, [user, contextLoading]);

    // Load Transit Chart if not available
    useEffect(() => {
        const loadTransit = async () => {
            if (user && !transitChart) {
                try {
                    const now = new Date();
                    const address = `${user.location_data.city}, ${user.location_data.region}, ${user.location_data.country}`;
                    const transitData = await api.calculateChart({
                        year: now.getFullYear(),
                        month: now.getMonth() + 1,
                        day: now.getDate(),
                        hour: now.getHours(),
                        minute: now.getMinutes(),
                        address: address,
                        chart_type: 'transit',
                        view_mode: 'chart'
                    });
                    setTransitChart(transitData);
                } catch (err) {
                    console.error("Failed to load transit chart", err);
                }
            }
        };
        loadTransit();
    }, [user, transitChart, setTransitChart]);

    const calculateAndSaveNatalChart = async (userId: string) => {
        const currentUser = user || await api.getUser(userId);

        const birthDate = new Date(`${currentUser.birth_date}T${currentUser.birth_time}`);
        const address = `${currentUser.location_data.city}, ${currentUser.location_data.region}, ${currentUser.location_data.country}`;

        const natalData = await api.calculateChart({
            year: birthDate.getFullYear(),
            month: birthDate.getMonth() + 1,
            day: birthDate.getDate(),
            hour: birthDate.getHours(),
            minute: birthDate.getMinutes(),
            address: address,
            chart_type: 'natal',
            view_mode: 'chart'
        });

        setNatalChart(natalData);

        // Save to DB
        await api.saveChart(userId, "My Natal Chart", "natal", natalData);
        await refreshSavedCharts(userId);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLocalLoading(true);
        try {
            // Create User
            const newUser = await api.createUser(formData);
            setUser(newUser);
            localStorage.setItem('astrali_user_id', newUser.id!.toString());

            setIsEditing(false);

            // Generate Chart
            await calculateAndSaveNatalChart(newUser.id!);

            // Load Transits
            const now = new Date();
            const address = `${newUser.location_data.city}, ${newUser.location_data.region}, ${newUser.location_data.country}`;
            const transitData = await api.calculateChart({
                year: now.getFullYear(),
                month: now.getMonth() + 1,
                day: now.getDate(),
                hour: now.getHours(),
                minute: now.getMinutes(),
                address: address,
                chart_type: 'transit',
                view_mode: 'chart'
            });
            setTransitChart(transitData);

        } catch (err) {
            setError("Failed to save profile");
            console.error(err);
        } finally {
            setLocalLoading(false);
        }
    };

    const handlePlay = (selectedPlanets: string[]) => {
        if (natalChart?.visualization_points) {
            play(natalChart.visualization_points, selectedPlanets);
        }
    };

    if (contextLoading || localLoading) return <div className="min-h-screen bg-space-dark flex items-center justify-center text-white">Loading profile...</div>;

    if (isEditing) {
        return (
            <div className="min-h-screen pb-24 px-6 pt-8 bg-space-dark text-white font-sans">
                <h1 className="text-3xl font-serif text-white mb-8 drop-shadow-glow">Create Profile</h1>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">Name</label>
                        <input
                            type="text"
                            required
                            className="w-full bg-space-light border border-white/10 rounded-xl px-4 py-3 text-white focus:border-cosmic-violet focus:outline-none transition-colors"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">Date of Birth</label>
                            <input
                                type="date"
                                required
                                className="w-full bg-space-light border border-white/10 rounded-xl px-4 py-3 text-white focus:border-cosmic-violet focus:outline-none transition-colors"
                                value={formData.birth_date}
                                onChange={e => setFormData({ ...formData, birth_date: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-gray-400 uppercase tracking-wider mb-2">Time</label>
                            <input
                                type="time"
                                required
                                className="w-full bg-space-light border border-white/10 rounded-xl px-4 py-3 text-white focus:border-cosmic-violet focus:outline-none transition-colors"
                                value={formData.birth_time}
                                onChange={e => setFormData({ ...formData, birth_time: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <label className="block text-xs text-gray-400 uppercase tracking-wider">Birth Location</label>
                        <input
                            type="text"
                            placeholder="City"
                            required
                            className="w-full bg-space-light border border-white/10 rounded-xl px-4 py-3 text-white focus:border-cosmic-violet focus:outline-none transition-colors"
                            value={formData.location_data.city}
                            onChange={e => setFormData({
                                ...formData,
                                location_data: { ...formData.location_data, city: e.target.value }
                            })}
                        />
                        <div className="grid grid-cols-2 gap-4">
                            <input
                                type="text"
                                placeholder="Region/State"
                                className="w-full bg-space-light border border-white/10 rounded-xl px-4 py-3 text-white focus:border-cosmic-violet focus:outline-none transition-colors"
                                value={formData.location_data.region}
                                onChange={e => setFormData({
                                    ...formData,
                                    location_data: { ...formData.location_data, region: e.target.value }
                                })}
                            />
                            <input
                                type="text"
                                placeholder="Country"
                                required
                                className="w-full bg-space-light border border-white/10 rounded-xl px-4 py-3 text-white focus:border-cosmic-violet focus:outline-none transition-colors"
                                value={formData.location_data.country}
                                onChange={e => setFormData({
                                    ...formData,
                                    location_data: { ...formData.location_data, country: e.target.value }
                                })}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="w-full bg-gradient-to-r from-cosmic-violet to-cosmic-pink text-white font-bold py-4 rounded-xl shadow-glow hover:scale-[1.02] transition-transform"
                    >
                        Save Profile
                    </button>

                    {user && (
                        <button
                            type="button"
                            onClick={() => setIsEditing(false)}
                            className="w-full text-gray-400 text-sm hover:text-white transition-colors"
                        >
                            Cancel
                        </button>
                    )}
                </form>
            </div>
        );
    }

    return (
        <div className="min-h-screen pb-24 px-6 pt-8 bg-space-dark text-white font-sans">
            <header className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-serif text-white drop-shadow-glow">My Cosmic Profile</h1>
                    <p className="text-gray-400 text-sm mt-1">Welcome, {user?.name}</p>
                </div>
                <button
                    onClick={() => setIsEditing(true)}
                    className="text-xs text-cosmic-violet border border-cosmic-violet/30 px-3 py-1 rounded-full hover:bg-cosmic-violet/10 transition-colors"
                >
                    Edit
                </button>
            </header>

            {/* Use localLoading for chart generation feedback if needed, but main loading is handled above */}
            {localLoading && (
                <div className="text-center py-12 text-gray-500 animate-pulse">
                    Aligning celestial bodies...
                </div>
            )}

            {error && (
                <div className="bg-red-500/10 border border-red-500/50 text-red-200 p-4 rounded-xl mb-6">
                    {error}
                </div>
            )}

            {!localLoading && natalChart && (
                <>
                    {/* Personal Chart Card */}
                    <div className="bg-card-gradient rounded-3xl p-1 mb-8 shadow-2xl border border-white/5 relative overflow-hidden">
                        <div className="absolute inset-0 bg-radial-glow opacity-20"></div>
                        <div className="bg-space-light/40 backdrop-blur-xl rounded-[22px] p-6 relative z-10">
                            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-6 text-center">
                                Natal Chart
                            </h2>
                            <div className="aspect-square w-full relative flex items-center justify-center">
                                <AstroChart
                                    points={natalChart.visualization_points}
                                    houseCusps={natalChart.house_cusps}
                                    className="w-full h-full text-white"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Personal Sound Map */}
                    <div className="mb-8">
                        <h2 className="text-lg font-serif text-white mb-4 flex items-center">
                            <span className="mr-2">🎵</span> Personal Sound Map
                        </h2>
                        <SonificationControls
                            points={natalChart.visualization_points}
                            onPlay={handlePlay}
                            onStop={stop}
                            isPlaying={isPlaying()}
                        />
                    </div>

                    {/* Daily Horoscope */}
                    {transitChart && (
                        <div className="bg-vibration-gradient rounded-3xl p-6 border border-white/10 shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-cosmic-pink/20 rounded-full blur-3xl -mr-10 -mt-10"></div>
                            <h3 className="text-xs font-semibold text-cosmic-pink mb-3 uppercase tracking-widest relative z-10">
                                Daily Horoscope
                            </h3>
                            <div className="prose prose-invert prose-sm max-w-none relative z-10">
                                <p className="text-gray-300 leading-relaxed">
                                    {transitChart.interpretation_summary || "The stars are aligning in unique ways today. Focus on your inner energy."}
                                </p>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default Profile;
