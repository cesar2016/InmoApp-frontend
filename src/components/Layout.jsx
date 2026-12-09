import React, { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
    LayoutDashboard,
    Users,
    Home,
    FileText,
    Wrench,
    ShieldCheck,
    Settings,
    Building2,
    BarChart3,
    Menu,
    X,
    LogOut,
    ChevronRight,
    ArrowLeftRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_LABELS = {
    super_admin: 'Super Administrador',
    agency_admin: 'Administrador',
    agency_user: 'Operador',
};

const Layout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const {
        user,
        activeAgency,
        isSuperAdmin,
        isAgencyAdmin,
        clearSupportAgency,
        logout,
    } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const menuItems = [];

    if (isSuperAdmin) {
        menuItems.push({
            name: 'Inmobiliarias',
            path: '/admin/agencies',
            icon: <Building2 size={20} />,
        });
    }

    if (activeAgency) {
        menuItems.push(
            { name: 'Dashboard', path: '/', icon: <LayoutDashboard size={20} /> },
            { name: 'Inquilinos', path: '/tenants', icon: <Users size={20} /> },
            { name: 'Propietarios', path: '/owners', icon: <Users size={20} /> },
            { name: 'Propiedades', path: '/properties', icon: <Home size={20} /> },
            { name: 'Contratos', path: '/contracts', icon: <FileText size={20} /> },
            { name: 'Reportes', path: '/reports', icon: <BarChart3 size={20} /> },
            { name: 'Mantenimiento', path: '/maintenances', icon: <Wrench size={20} /> },
            { name: 'Garantes', path: '/guarantors', icon: <ShieldCheck size={20} /> },
        );

        if (isAgencyAdmin) {
            menuItems.push({
                name: 'Configuración',
                path: '/settings',
                icon: <Settings size={20} />,
            });
        }
    }

    const handleExitSupport = () => {
        clearSupportAgency();
        navigate('/admin/agencies');
    };

    const userInitial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();
    const roleLabel = ROLE_LABELS[user?.role] || 'Usuario';

    return (
        <div className="layout-container">
            {/* Sidebar */}
            <aside className={`sidebar ${!isSidebarOpen ? 'closed' : ''}`}>
                <div className="sidebar-logo" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img src="/logo.png" alt="InmoApp Logo" style={{ height: '40px', objectFit: 'contain' }} />
                </div>

                <nav className="sidebar-nav">
                    {menuItems.map((item) => (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
                        >
                            {item.icon}
                            <span>{item.name}</span>
                            {location.pathname === item.path && <ChevronRight size={16} style={{ marginLeft: 'auto' }} />}
                        </Link>
                    ))}
                </nav>

                <div style={{ padding: '1rem', borderTop: '1px solid var(--border)' }}>
                    <button
                        onClick={logout}
                        className="nav-item"
                        style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                    >
                        <LogOut size={20} />
                        <span>Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className={`main-content ${!isSidebarOpen ? 'collapsed' : ''}`}>
                <header className="navbar">
                    <button
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '8px',
                            borderRadius: '8px',
                            transition: 'background 0.2s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                        {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>

                    <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem' }}>
                        {activeAgency?.logo_url ? (
                            <img
                                src={activeAgency.logo_url}
                                alt={activeAgency.name}
                                style={{ maxHeight: '60px', maxWidth: '220px', objectFit: 'contain' }}
                            />
                        ) : (
                            <span style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)' }}>
                                {activeAgency?.name || 'InmoApp • Plataforma SaaS'}
                            </span>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.9rem', fontWeight: '600' }}>{user?.name || 'Usuario'}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {activeAgency ? `${roleLabel} • ${activeAgency.name}` : roleLabel}
                            </div>
                        </div>
                        <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            background: 'var(--gradient-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            fontWeight: 'bold',
                            boxShadow: '0 4px 6px rgba(139, 92, 246, 0.2)'
                        }}>
                            {userInitial}
                        </div>
                    </div>
                </header>

                {isSuperAdmin && activeAgency && (
                    <div style={{
                        background: 'linear-gradient(90deg, rgba(139, 92, 246, 0.12), rgba(249, 115, 22, 0.12))',
                        borderBottom: '1px solid var(--border)',
                        padding: '0.6rem 2rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem',
                        fontSize: '0.88rem',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                            <ArrowLeftRight size={16} color="var(--secondary)" />
                            <span>Operando en modo soporte dentro de <strong>{activeAgency.name}</strong></span>
                        </div>
                        <button
                            onClick={handleExitSupport}
                            className="btn"
                            style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem', background: 'white', border: '1px solid var(--border)' }}
                        >
                            Volver a Inmobiliarias
                        </button>
                    </div>
                )}

                <div className="content-inner">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default Layout;
