import React from 'react';

const Connections: React.FC = () => {
    return (
        <div className="min-h-screen pb-24 px-4 pt-6 bg-space text-white font-sans">
            {/* Header */}
            <header className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-serif font-bold tracking-wide">Connect</h1>
                <button className="p-2 rounded-full bg-space-light hover:bg-space-lighter transition-colors relative">
                    <span className="text-xl">🔔</span>
                    <span className="absolute top-1 right-1 w-2 h-2 bg-cosmic-pink rounded-full"></span>
                </button>
            </header>

            {/* Search */}
            <div className="mb-8 relative">
                <input
                    type="text"
                    placeholder="Type name or sign..."
                    className="w-full bg-space-light border border-white/10 rounded-xl py-3 pl-4 pr-10 text-sm focus:outline-none focus:border-cosmic-violet transition-colors placeholder-gray-500"
                />
                <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400">
                    🔍
                </span>
            </div>

            {/* Astro-Sync of the Day */}
            <section className="mb-8">
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Astro-Sync of the Day</h2>
                <div className="bg-gradient-to-br from-space-light to-space-lighter border border-white/5 rounded-2xl p-4 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-cosmic-violet/10 rounded-full blur-2xl -mr-10 -mt-10"></div>

                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-2">
                            <h3 className="text-lg font-semibold">Alex</h3>
                            <span className="bg-cosmic-violet/20 text-cosmic-violet text-xs font-bold px-2 py-1 rounded-lg">
                                88% Resonance
                            </span>
                        </div>
                        <p className="text-gray-300 text-sm italic mb-4">“Your energy aligns strongly right now.”</p>

                        <button className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl py-2 flex items-center justify-center gap-2 transition-all text-sm font-medium">
                            <span>▶</span> Listen Together
                        </button>
                    </div>
                </div>
            </section>

            {/* Friends List */}
            <section className="mb-8">
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Friends List</h2>
                <div className="space-y-3">
                    {/* Friend 1 */}
                    <div className="bg-space-light/50 border border-white/5 rounded-xl p-4">
                        <div className="flex justify-between items-center mb-3">
                            <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-green-400"></div>
                                <span className="font-medium">Maya</span>
                            </div>
                            <span className="text-cosmic-pink text-xs font-bold">71% Resonance</span>
                        </div>
                        <div className="flex gap-2">
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Message</button>
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Play Mix</button>
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Compare</button>
                        </div>
                    </div>

                    {/* Friend 2 */}
                    <div className="bg-space-light/50 border border-white/5 rounded-xl p-4">
                        <div className="flex justify-between items-center mb-3">
                            <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-gray-600"></div>
                                <span className="font-medium">Leo</span>
                            </div>
                            <span className="text-cosmic-violet text-xs font-bold">64% Resonance</span>
                        </div>
                        <div className="flex gap-2">
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Message</button>
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Play Mix</button>
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Compare</button>
                        </div>
                    </div>

                    {/* Friend 3 */}
                    <div className="bg-space-light/50 border border-white/5 rounded-xl p-4">
                        <div className="flex justify-between items-center mb-3">
                            <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                                <span className="font-medium">Sera</span>
                            </div>
                            <span className="text-gray-400 text-xs font-bold">59% Resonance</span>
                        </div>
                        <div className="flex gap-2">
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Message</button>
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Play Mix</button>
                            <button className="flex-1 bg-space-dark py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-space-lighter transition-colors">Compare</button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Connection Features */}
            <section className="mb-8">
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Connection Features</h2>
                <div className="space-y-2">
                    <button className="w-full bg-space-light hover:bg-space-lighter border border-white/5 rounded-xl p-4 flex justify-between items-center group transition-all">
                        <span className="font-medium">Compare Birth Charts</span>
                        <span className="text-gray-500 group-hover:text-cosmic-violet transition-colors">→</span>
                    </button>
                    <button className="w-full bg-space-light hover:bg-space-lighter border border-white/5 rounded-xl p-4 flex justify-between items-center group transition-all">
                        <span className="font-medium">Send My Cosmic Signature</span>
                        <span className="text-cosmic-pink">▶</span>
                    </button>
                    <button className="w-full bg-space-light hover:bg-space-lighter border border-white/5 rounded-xl p-4 flex justify-between items-center group transition-all">
                        <span className="font-medium">Invite a Friend (Share Link)</span>
                        <span className="text-gray-500 group-hover:text-white transition-colors">🔗</span>
                    </button>
                </div>
            </section>

            {/* Requests */}
            <section>
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Requests</h2>
                <div className="bg-space-light border border-white/5 rounded-xl p-4">
                    <div className="flex justify-between items-center mb-4">
                        <span className="font-medium">Incoming Request: Jamie</span>
                        <span className="w-2 h-2 bg-cosmic-pink rounded-full animate-pulse"></span>
                    </div>
                    <div className="flex gap-3">
                        <button className="flex-1 bg-cosmic-violet hover:bg-cosmic-glow text-white py-2 rounded-lg text-sm font-medium transition-colors">
                            Accept
                        </button>
                        <button className="flex-1 bg-transparent border border-white/20 hover:bg-white/5 text-gray-300 py-2 rounded-lg text-sm font-medium transition-colors">
                            Decline
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default Connections;
