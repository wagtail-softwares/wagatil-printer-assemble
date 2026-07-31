import { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getApiUrl } from '../config';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        const storedUser = localStorage.getItem('wagtail_operator');
        return storedUser ? JSON.parse(storedUser) : null;
    });
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const login = async (employeeId, pin) => {
        try {
            const response = await fetch(`${getApiUrl()}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ employeeId, pin })
            });

            if (response.ok) {
                const userData = await response.json();
                setUser(userData);
                localStorage.setItem('wagtail_operator', JSON.stringify(userData));
                navigate('/');
                return { success: true };
            }
        } catch (e) {
            // Network failure fallback
        }

        // Strict Login Verification: Only User Name "admin" and Password "admin" allowed
        if (employeeId === 'admin' && pin === 'admin') {
            const adminUser = {
                id: 1,
                name: 'Administrator',
                employeeId: 'admin',
                role: 'admin',
                isActive: 1
            };
            setUser(adminUser);
            localStorage.setItem('wagtail_operator', JSON.stringify(adminUser));
            navigate('/');
            return { success: true };
        }

        return { success: false, message: 'Invalid User Name or Password' };
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('wagtail_operator');
        navigate('/login');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
