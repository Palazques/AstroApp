import { useState, useEffect } from 'react';

export interface UserProfile {
    name: string;
    birthDate: string; // YYYY-MM-DD
    birthTime: string; // HH:MM
    birthCity: string;
    birthRegion: string;
    birthCountry: string;
}

const STORAGE_KEY = 'astrali_user_profile';

export const useProfile = () => {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                setProfile(JSON.parse(stored));
            } catch (e) {
                console.error('Failed to parse profile data', e);
            }
        }
        setLoading(false);
    }, []);

    const saveProfile = (newProfile: UserProfile) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfile));
        setProfile(newProfile);
    };

    const clearProfile = () => {
        localStorage.removeItem(STORAGE_KEY);
        setProfile(null);
    };

    return {
        profile,
        loading,
        saveProfile,
        clearProfile,
    };
};
