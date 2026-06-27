'use client';

import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext({
    isDarkMode: false,
    toggleDarkMode: () => { },
    mounted: true // Default to true — no longer used to gate rendering
});

export const useTheme = () => useContext(ThemeContext);

export default function ThemeProvider({ children }) {
    const [isDarkMode, setIsDarkMode] = useState(false);

    useEffect(() => {
        // Read theme from localStorage and apply it
        const savedTheme = localStorage.getItem('theme');
        const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

        if (savedTheme === 'dark' || (!savedTheme && systemPrefersDark)) {
            setIsDarkMode(true);
            document.documentElement.classList.add('dark');
        } else {
            setIsDarkMode(false);
            document.documentElement.classList.remove('dark');
        }
    }, []);

    const toggleDarkMode = () => {
        setIsDarkMode((prev) => {
            const newMode = !prev;
            if (newMode) {
                document.documentElement.classList.add('dark');
                localStorage.setItem('theme', 'dark');
            } else {
                document.documentElement.classList.remove('dark');
                localStorage.setItem('theme', 'light');
            }
            return newMode;
        });
    };

    return (
        // ✅ FIXED: Children always render immediately.
        // No longer hiding the entire app while waiting for theme hydration.
        // Theme flash is prevented by the inline <script> in layout.jsx instead.
        <ThemeContext.Provider value={{ isDarkMode, toggleDarkMode, mounted: true }}>
            {children}
        </ThemeContext.Provider>
    );
}
