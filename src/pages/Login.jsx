import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, Building2, ArrowRight } from 'lucide-react';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { login, publicBrand } = useAuth();
    const { error, success } = useToast();
    const navigate = useNavigate();

    const brandName = publicBrand?.name || 'InmoApp';

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const data = await login(email, password);
            success('¡Bienvenido de nuevo!');
            if (data?.user?.role === 'super_admin') {
                navigate('/admin/agencies');
            } else {
                navigate('/');
            }
        } catch (err) {
            const code = err.response?.data?.code;
            const msg = err.response?.data?.message;
            if (code === 'payment_expired') {
                error(msg || 'Su periodo de prueba GRATUITO ha caducado, póngase en contacto con el Server Administrator');
            } else if (code === 'wrong_agency_domain' || code === 'agency_missing') {
                error(msg || 'No tenés acceso a esta inmobiliaria.');
            } else {
                error('Credenciales inválidas. Por favor, reintenta.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container" style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #fdfcfb 0%, #e2d1f9 100%)',
            padding: '2rem'
        }}>
            <div className="card" style={{
                width: '100%',
                maxWidth: '420px',
                padding: '3rem',
                boxShadow: 'var(--shadow-xl)',
                border: '1px solid rgba(255, 255, 255, 0.4)',
                background: 'rgba(255, 255, 255, 0.8)',
                backdropFilter: 'blur(20px)',
                borderRadius: '2rem'
            }}>
                <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                    {publicBrand?.logo_url ? (
                        <div style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'center' }}>
                            <img
                                src={publicBrand.logo_url}
                                alt={brandName}
                                style={{ maxHeight: '72px', maxWidth: '220px', objectFit: 'contain' }}
                            />
                        </div>
                    ) : (
                        <div style={{
                            width: '64px',
                            height: '64px',
                            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                            borderRadius: '1.25rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto 1.25rem',
                            boxShadow: '0 10px 20px rgba(249, 115, 22, 0.2)'
                        }}>
                            <Building2 color="white" size={32} />
                        </div>
                    )}
                    <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem', fontWeight: '800', background: 'linear-gradient(to right, #f97316, #8b5cf6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        {brandName}
                    </h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Gestión inmobiliaria inteligente y moderna.</p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.6rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>Email Corporativo</label>
                        <div style={{ position: 'relative' }}>
                            <Mail size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="usuario@inmobiliaria.com"
                                style={{ paddingLeft: '2.75rem', borderRadius: '1rem', background: 'white' }}
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.6rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>Contraseña</label>
                        <div style={{ position: 'relative' }}>
                            <Lock size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                type="password"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                placeholder="••••••••"
                                style={{ paddingLeft: '2.75rem', borderRadius: '1rem', background: 'white' }}
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-orange"
                        style={{
                            marginTop: '0.5rem',
                            padding: '1rem',
                            borderRadius: '1rem',
                            fontWeight: '700',
                            fontSize: '1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem'
                        }}
                        disabled={loading}
                    >
                        {loading ? 'Accediendo...' : 'Ingresar al Portal'}
                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>
            </div>

            <div style={{ position: 'absolute', bottom: '2rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                &copy; {new Date().getFullYear()} {brandName}
            </div>
        </div>
    );
};

export default Login;
