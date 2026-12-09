import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext();

const BLOCKED_MESSAGE =
    'Su periodo de prueba GRATUITO ha caducado, póngase en contacto con el Server Administrator';

const DEFAULT_PUBLIC_BRAND = {
    name: 'InmoApp',
    slug: null,
    logo_url: null,
    primary_color: '#f97316',
};

const readCachedSupportAgency = () => {
    try {
        const raw = localStorage.getItem('active_agency_cache');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [supportAgency, setSupportAgency] = useState(readCachedSupportAgency);
    const [publicBrand, setPublicBrand] = useState(DEFAULT_PUBLIC_BRAND);
    const [loading, setLoading] = useState(true);
    const [blocked, setBlocked] = useState(false);
    const [blockedMessage, setBlockedMessage] = useState(BLOCKED_MESSAGE);

    const isSuperAdmin = user?.role === 'super_admin';
    const isAgencyAdmin = user?.role === 'agency_admin' || isSuperAdmin;
    const activeAgency = isSuperAdmin ? supportAgency : (user?.agency || null);

    useEffect(() => {
        const brandTitle = activeAgency?.name || publicBrand?.name || 'InmoApp';
        document.title = brandTitle;
    }, [activeAgency?.name, publicBrand?.name]);

    // Cargar branding público por dominio propio (útil en Login y futuro Portal Web)
    useEffect(() => {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        api.get('/public/agency', { params: { host } })
            .then((res) => {
                if (res.data?.agency) {
                    setPublicBrand(res.data.agency);
                }
            })
            .catch(() => {
                // Silencioso: fallback al branding por defecto InmoApp
            });
    }, []);

    useEffect(() => {
        const onBlocked = (e) => {
            setBlockedMessage(e.detail?.message || BLOCKED_MESSAGE);
            setBlocked(true);
            setUser(null);
            setSupportAgency(null);
        };
        window.addEventListener('app:blocked', onBlocked);
        return () => window.removeEventListener('app:blocked', onBlocked);
    }, []);

    const refreshUser = useCallback(async () => {
        const res = await api.get('/me');
        setUser(res.data);
        return res.data;
    }, []);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) {
            api.get('/me')
                .then((res) => {
                    setUser(res.data);
                    if (res.data?.role !== 'super_admin') {
                        localStorage.removeItem('active_agency_id');
                        localStorage.removeItem('active_agency_cache');
                        setSupportAgency(null);
                    }
                })
                .catch((err) => {
                    localStorage.removeItem('token');
                    localStorage.removeItem('active_agency_id');
                    localStorage.removeItem('active_agency_cache');
                    setSupportAgency(null);
                    if (err.response?.data?.code === 'payment_expired') {
                        setBlockedMessage(err.response.data.message || BLOCKED_MESSAGE);
                        setBlocked(true);
                    }
                })
                .finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, []);

    const login = async (email, password) => {
        localStorage.removeItem('active_agency_id');
        localStorage.removeItem('active_agency_cache');
        setSupportAgency(null);

        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        const res = await api.post('/login', { email, password, host });
        localStorage.setItem('token', res.data.access_token);
        setUser(res.data.user);
        return res.data;
    };

    const logout = async () => {
        try {
            await api.post('/logout');
        } catch {
            // ignorar error de red al cerrar sesión
        }
        localStorage.removeItem('token');
        localStorage.removeItem('active_agency_id');
        localStorage.removeItem('active_agency_cache');
        setUser(null);
        setSupportAgency(null);
        setBlocked(false);
    };

    const selectSupportAgency = (agency) => {
        if (!agency) return;
        localStorage.setItem('active_agency_id', String(agency.id));
        localStorage.setItem('active_agency_cache', JSON.stringify(agency));
        setSupportAgency(agency);
    };

    const clearSupportAgency = () => {
        localStorage.removeItem('active_agency_id');
        localStorage.removeItem('active_agency_cache');
        setSupportAgency(null);
    };

    const updateActiveAgency = (updatedAgency) => {
        if (!updatedAgency) return;
        if (isSuperAdmin) {
            localStorage.setItem('active_agency_cache', JSON.stringify(updatedAgency));
            setSupportAgency(updatedAgency);
        } else {
            setUser((prev) => (prev ? { ...prev, agency: updatedAgency } : prev));
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                activeAgency,
                publicBrand,
                isSuperAdmin,
                isAgencyAdmin,
                login,
                logout,
                refreshUser,
                selectSupportAgency,
                clearSupportAgency,
                updateActiveAgency,
                loading,
                blocked,
                blockedMessage,
                setBlocked,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
