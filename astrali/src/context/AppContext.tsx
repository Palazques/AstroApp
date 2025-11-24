import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, UserProfile, SavedChart } from '../utils/api';
import { ChartResponse } from '../types/api';
import { auth } from '../firebaseConfig';
import { signInAnonymously, onAuthStateChanged, User } from 'firebase/auth';

interface AppContextType {
    user: UserProfile | null;
    firebaseUser: User | null;
    natalChart: ChartResponse | null;
    transitChart: ChartResponse | null;
    savedCharts: SavedChart[];
    loading: boolean;
    error: string | null;
    setUser: (user: UserProfile | null) => void;
    setNatalChart: (chart: ChartResponse | null) => void;
    setTransitChart: (chart: ChartResponse | null) => void;
    loadUser: (userId: string) => Promise<void>;
    loadUserCharts: (userId: string) => Promise<void>;
    refreshSavedCharts: (userId: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<UserProfile | null>(null);
    const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
    const [natalChart, setNatalChart] = useState<ChartResponse | null>(null);
    const [transitChart, setTransitChart] = useState<ChartResponse | null>(null);
    const [savedCharts, setSavedCharts] = useState<SavedChart[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Initial Auth Setup
    useEffect(() => {
        const initAuth = async () => {
            try {
                await signInAnonymously(auth);
                const unsubscribe = onAuthStateChanged(auth, async (fUser) => {
                    setFirebaseUser(fUser);
                    if (fUser) {
                        const storedUserId = localStorage.getItem('astrali_user_id');
                        if (storedUserId) {
                            await loadUser(storedUserId);
                        } else {
                            setLoading(false);
                        }
                    } else {
                        setLoading(false);
                    }
                });
                return () => unsubscribe();
            } catch (err) {
                console.error("Auth Error", err);
                setError("Authentication failed");
                setLoading(false);
            }
        };
        initAuth();
    }, []);

    const loadUser = async (userId: string) => {
        try {
            const userData = await api.getUser(userId);
            setUser(userData);
            // Pre-load charts if we have a user
            await loadUserCharts(userId);
        } catch (err) {
            console.error("Failed to load user", err);
            // If user load fails, we might need to clear stored ID if it's invalid
            // But let's handle that in the UI or specific error cases
        } finally {
            setLoading(false);
        }
    };

    const loadUserCharts = async (userId: string) => {
        // If we already have saved charts, don't reload unless forced (we can add force flag later)
        if (savedCharts.length > 0 && natalChart) return;

        try {
            const charts = await api.getUserCharts(userId);
            setSavedCharts(charts);

            const savedNatal = charts.find(c => c.chart_type === 'natal');
            if (savedNatal) {
                setNatalChart(savedNatal.chart_data);
            }
        } catch (err) {
            console.error("Failed to load user charts", err);
        }
    };

    const refreshSavedCharts = async (userId: string) => {
        try {
            const charts = await api.getUserCharts(userId);
            setSavedCharts(charts);
        } catch (err) {
            console.error("Failed to refresh charts", err);
        }
    };

    return (
        <AppContext.Provider value={{
            user,
            firebaseUser,
            natalChart,
            transitChart,
            savedCharts,
            loading,
            error,
            setUser,
            setNatalChart,
            setTransitChart,
            loadUser,
            loadUserCharts,
            refreshSavedCharts
        }}>
            {children}
        </AppContext.Provider>
    );
};

export const useAppContext = () => {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useAppContext must be used within an AppProvider');
    }
    return context;
};
