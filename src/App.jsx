import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ConfirmProvider } from './context/ConfirmContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Owners from './pages/Owners';
import Properties from './pages/Properties';
import Tenants from './pages/Tenants';
import Contracts from './pages/Contracts';
import Reports from './pages/Reports';
import Maintenances from './pages/Maintenances';
import Guarantors from './pages/Guarantors';
import AgencySettings from './pages/AgencySettings';
import AdminAgencies from './pages/AdminAgencies';
import Layout from './components/Layout';
import BlockedModal from './components/BlockedModal';
import './index.css';

const PrivateRoute = ({ children }) => {
    const { user, loading } = useAuth();
    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
            <div className="badge badge-warning" style={{ fontSize: '1rem', padding: '1rem 2rem' }}>Iniciando Sesión...</div>
        </div>
    );
    return user ? children : <Navigate to="/login" />;
};

const AgencyRoute = ({ children }) => {
    const { activeAgency, isSuperAdmin } = useAuth();
    if (!activeAgency && isSuperAdmin) {
        return <Navigate to="/admin/agencies" replace />;
    }
    return children;
};

const SuperAdminRoute = ({ children }) => {
    const { isSuperAdmin } = useAuth();
    return isSuperAdmin ? children : <Navigate to="/" replace />;
};

function App() {
    return (
        <AuthProvider>
            <ToastProvider>
                <ConfirmProvider>
                    <BlockedModal />
                    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                        <Routes>
                            <Route path="/login" element={<Login />} />
                            <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
                                <Route index element={<AgencyRoute><Dashboard /></AgencyRoute>} />
                                <Route path="owners" element={<AgencyRoute><Owners /></AgencyRoute>} />
                                <Route path="properties" element={<AgencyRoute><Properties /></AgencyRoute>} />
                                <Route path="tenants" element={<AgencyRoute><Tenants /></AgencyRoute>} />
                                <Route path="contracts" element={<AgencyRoute><Contracts /></AgencyRoute>} />
                                <Route path="reports" element={<AgencyRoute><Reports /></AgencyRoute>} />
                                <Route path="maintenances" element={<AgencyRoute><Maintenances /></AgencyRoute>} />
                                <Route path="guarantors" element={<AgencyRoute><Guarantors /></AgencyRoute>} />
                                <Route path="settings" element={<AgencyRoute><AgencySettings /></AgencyRoute>} />
                                <Route path="admin/agencies" element={<SuperAdminRoute><AdminAgencies /></SuperAdminRoute>} />
                            </Route>
                        </Routes>
                    </Router>
                </ConfirmProvider>
            </ToastProvider>
        </AuthProvider>
    );
}

export default App;
