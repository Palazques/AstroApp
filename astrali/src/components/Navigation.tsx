import React from 'react';
import { NavLink } from 'react-router-dom';

const Navigation: React.FC = () => {
    return (
        <nav className="fixed bottom-0 left-0 right-0 bg-space-dark/90 backdrop-blur-lg border-t border-white/5 pb-safe pt-2 px-6 z-50">
            <div className="flex justify-between items-center max-w-md mx-auto">
                <NavLink
                    to="/"
                    className={({ isActive }) =>
                        `flex flex-col items-center p-2 transition-all duration-300 ${isActive ? 'text-cosmic-violet scale-110 drop-shadow-glow' : 'text-gray-500 hover:text-gray-300'
                        }`
                    }
                >
                    <span className="text-xl mb-1">⚝</span>
                    <span className="text-[10px] font-medium tracking-wide">Dashboard</span>
                </NavLink>

                <NavLink
                    to="/charts"
                    className={({ isActive }) =>
                        `flex flex-col items-center p-2 transition-all duration-300 ${isActive ? 'text-cosmic-violet scale-110 drop-shadow-glow' : 'text-gray-500 hover:text-gray-300'
                        }`
                    }
                >
                    <span className="text-xl mb-1">🔭</span>
                    <span className="text-[10px] font-medium tracking-wide">Charts</span>
                </NavLink>

                <NavLink
                    to="/connections"
                    className={({ isActive }) =>
                        `flex flex-col items-center p-2 transition-all duration-300 ${isActive ? 'text-cosmic-violet scale-110 drop-shadow-glow' : 'text-gray-500 hover:text-gray-300'
                        }`
                    }
                >
                    <span className="text-xl mb-1">🪐</span>
                    <span className="text-[10px] font-medium tracking-wide">Connect</span>
                </NavLink>

                <NavLink
                    to="/profile"
                    className={({ isActive }) =>
                        `flex flex-col items-center p-2 transition-all duration-300 ${isActive ? 'text-cosmic-violet scale-110 drop-shadow-glow' : 'text-gray-500 hover:text-gray-300'
                        }`
                    }
                >
                    <span className="text-xl mb-1">⭐</span>
                    <span className="text-[10px] font-medium tracking-wide">Profile</span>
                </NavLink>
            </div>
        </nav>
    );
};

export default Navigation;
