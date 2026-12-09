import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Building2,
    Plus,
    Globe,
    Users,
    Ban,
    CheckCircle2,
    LogIn,
    Trash2,
    X,
    ShieldAlert
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';

const EMPTY_AGENCY_FORM = {
    name: '',
    slug: '',
    city: '',
    email: '',
    phone: '',
    commission_rate: 10,
    domain: '',
    admin_name: '',
    admin_email: '',
    admin_password: '',
};

const AdminAgencies = () => {
    const { selectSupportAgency } = useAuth();
    const { success, error } = useToast();
    const { confirm } = useConfirm();
    const navigate = useNavigate();

    const [agencies, setAgencies] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modal nueva inmobiliaria
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [createForm, setCreateForm] = useState(EMPTY_AGENCY_FORM);
    const [submitting, setSubmitting] = useState(false);

    // Modal dominios
    const [domainAgency, setDomainAgency] = useState(null);
    const [newDomain, setNewDomain] = useState('');

    // Modal usuarios
    const [usersAgency, setUsersAgency] = useState(null);
    const [agencyUsers, setAgencyUsers] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [newUserForm, setNewUserForm] = useState({
        name: '',
        email: '',
        password: '',
        role: 'agency_admin',
    });

    const fetchAgencies = async () => {
        setLoading(true);
        try {
            const res = await api.get('/admin/agencies');
            setAgencies(Array.isArray(res.data) ? res.data : []);
        } catch {
            error('Error al cargar el listado de inmobiliarias');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAgencies();
    }, []);

    const handleCreateAgency = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const payload = { ...createForm };
            Object.keys(payload).forEach((k) => {
                if (payload[k] === '') delete payload[k];
            });
            await api.post('/admin/agencies', payload);
            success('Inmobiliaria creada correctamente');
            setShowCreateModal(false);
            setCreateForm(EMPTY_AGENCY_FORM);
            fetchAgencies();
        } catch (err) {
            error(err.response?.data?.message || 'No se pudo crear la inmobiliaria');
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleSuspend = async (agency) => {
        const isSuspended = agency.is_suspended;
        const ok = await confirm(
            isSuspended ? '¿Reactivar Inmobiliaria?' : '¿Suspender Inmobiliaria?',
            isSuspended
                ? `Los usuarios de "${agency.name}" volverán a tener acceso inmediato al sistema.`
                : `Todos los usuarios de "${agency.name}" quedarán bloqueados con aviso de pago vencido.`
        );
        if (!ok) return;

        try {
            const action = isSuspended ? 'activate' : 'suspend';
            await api.post(`/admin/agencies/${agency.id}/${action}`);
            success(isSuspended ? 'Inmobiliaria reactivada' : 'Inmobiliaria suspendida');
            fetchAgencies();
        } catch {
            error('No se pudo actualizar el estado de la inmobiliaria');
        }
    };

    const handleEnterAgency = (agency) => {
        selectSupportAgency(agency);
        success(`Operando en modo soporte dentro de ${agency.name}`);
        navigate('/');
    };

    const handleAddDomain = async (e) => {
        e.preventDefault();
        if (!domainAgency || !newDomain.trim()) return;
        try {
            await api.post(`/admin/agencies/${domainAgency.id}/domains`, { domain: newDomain.trim() });
            success('Dominio agregado correctamente');
            setNewDomain('');
            const updated = await api.get(`/admin/agencies/${domainAgency.id}`);
            setDomainAgency(updated.data);
            fetchAgencies();
        } catch (err) {
            error(err.response?.data?.message || 'Error al agregar el dominio');
        }
    };

    const handleRemoveDomain = async (domainId) => {
        if (!domainAgency) return;
        try {
            await api.delete(`/admin/agencies/${domainAgency.id}/domains/${domainId}`);
            success('Dominio eliminado');
            const updated = await api.get(`/admin/agencies/${domainAgency.id}`);
            setDomainAgency(updated.data);
            fetchAgencies();
        } catch {
            error('No se pudo eliminar el dominio');
        }
    };

    const openUsersModal = async (agency) => {
        setUsersAgency(agency);
        setLoadingUsers(true);
        try {
            const res = await api.get(`/admin/agencies/${agency.id}/users`);
            setAgencyUsers(Array.isArray(res.data) ? res.data : []);
        } catch {
            error('Error al cargar los usuarios de la inmobiliaria');
        } finally {
            setLoadingUsers(false);
        }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        if (!usersAgency) return;
        try {
            await api.post(`/admin/agencies/${usersAgency.id}/users`, newUserForm);
            success('Usuario creado correctamente');
            setNewUserForm({ name: '', email: '', password: '', role: 'agency_admin' });
            openUsersModal(usersAgency);
            fetchAgencies();
        } catch (err) {
            error(err.response?.data?.message || 'No se pudo crear el usuario');
        }
    };

    const handleToggleUserBan = async (user) => {
        if (!usersAgency) return;
        try {
            await api.post(`/admin/agencies/${usersAgency.id}/users/${user.id}/toggle-ban`);
            success(user.banned_at ? 'Usuario reactivado' : 'Usuario suspendido');
            openUsersModal(usersAgency);
        } catch {
            error('Error al cambiar estado del usuario');
        }
    };

    const activeCount = agencies.filter((a) => !a.is_suspended).length;
    const suspendedCount = agencies.length - activeCount;

    return (
        <div style={{ animation: 'slideIn 0.4s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h1 style={{ marginBottom: '0.25rem' }}>Gestión de Inmobiliarias (SaaS)</h1>
                    <p style={{ color: 'var(--text-muted)' }}>
                        Administrá tenants, dominios propios, usuarios y estado de suscripción desde un solo panel.
                    </p>
                </div>
                <button className="btn btn-orange" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} /> Nueva Inmobiliaria
                </button>
            </div>

            {/* KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Inmobiliarias</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800 }}>{agencies.length}</div>
                </div>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Activas</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: '#16a34a' }}>{activeCount}</div>
                </div>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Suspendidas</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ef4444' }}>{suspendedCount}</div>
                </div>
            </div>

            {/* Tabla */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Inmobiliaria</th>
                                <th>Dominios Propios</th>
                                <th>Métricas</th>
                                <th>Estado</th>
                                <th style={{ textAlign: 'right' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Cargando inmobiliarias...</td></tr>
                            ) : agencies.length === 0 ? (
                                <tr><td colSpan="5" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No hay inmobiliarias registradas.</td></tr>
                            ) : agencies.map((agency) => (
                                <tr key={agency.id}>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                            <div style={{
                                                width: '40px',
                                                height: '40px',
                                                borderRadius: '10px',
                                                background: 'rgba(139, 92, 246, 0.1)',
                                                color: 'var(--secondary)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                overflow: 'hidden',
                                                flexShrink: 0,
                                            }}>
                                                {agency.logo_url ? (
                                                    <img src={agency.logo_url} alt={agency.name} style={{ maxWidth: '36px', maxHeight: '36px', objectFit: 'contain' }} />
                                                ) : (
                                                    <Building2 size={20} />
                                                )}
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 700 }}>{agency.name}</div>
                                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                                    {agency.slug}{agency.city ? ` • ${agency.city}` : ''} • {agency.commission_rate}% com.
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        {Array.isArray(agency.domains) && agency.domains.length > 0 ? (
                                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                                {agency.domains.map((d) => (
                                                    <span key={d.id} style={{
                                                        fontSize: '0.78rem',
                                                        padding: '0.2rem 0.6rem',
                                                        borderRadius: '999px',
                                                        background: '#f1f5f9',
                                                        fontWeight: 600,
                                                    }}>
                                                        {d.domain}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : (
                                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Dominio general</span>
                                        )}
                                    </td>
                                    <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                        {agency.users_count ?? 0} usuarios • {agency.properties_count ?? 0} prop. • {agency.contracts_count ?? 0} contr.
                                    </td>
                                    <td>
                                        {agency.is_suspended ? (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '0.25rem 0.65rem', borderRadius: '999px', background: '#fef2f2', color: '#dc2626', fontSize: '0.8rem', fontWeight: 600 }}>
                                                <ShieldAlert size={14} /> Suspendida
                                            </span>
                                        ) : (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '0.25rem 0.65rem', borderRadius: '999px', background: '#f0fdf4', color: '#16a34a', fontSize: '0.8rem', fontWeight: 600 }}>
                                                <CheckCircle2 size={14} /> Activa
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                            <button
                                                className="btn btn-primary"
                                                style={{ padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                                                onClick={() => handleEnterAgency(agency)}
                                                title="Entrar en modo soporte"
                                            >
                                                <LogIn size={15} /> Entrar
                                            </button>
                                            <button
                                                className="btn"
                                                style={{ padding: '0.45rem 0.7rem', fontSize: '0.8rem', background: '#f1f5f9' }}
                                                onClick={() => setDomainAgency(agency)}
                                                title="Gestionar dominios propios"
                                            >
                                                <Globe size={15} /> Dominios
                                            </button>
                                            <button
                                                className="btn"
                                                style={{ padding: '0.45rem 0.7rem', fontSize: '0.8rem', background: '#f1f5f9' }}
                                                onClick={() => openUsersModal(agency)}
                                                title="Gestionar usuarios"
                                            >
                                                <Users size={15} /> Usuarios
                                            </button>
                                            <button
                                                className="btn"
                                                style={{
                                                    padding: '0.45rem 0.7rem',
                                                    fontSize: '0.8rem',
                                                    background: agency.is_suspended ? '#f0fdf4' : '#fef2f2',
                                                    color: agency.is_suspended ? '#16a34a' : '#dc2626',
                                                }}
                                                onClick={() => handleToggleSuspend(agency)}
                                            >
                                                <Ban size={15} /> {agency.is_suspended ? 'Activar' : 'Suspender'}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Nueva Inmobiliaria */}
            {showCreateModal && (
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
                    <div className="card" style={{ width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ margin: 0 }}>Nueva Inmobiliaria</h2>
                            <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleCreateAgency}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label>Nombre *</label>
                                    <input required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} placeholder="Ej. Lagger Inversiones" />
                                </div>
                                <div>
                                    <label>Slug (opcional)</label>
                                    <input value={createForm.slug} onChange={(e) => setCreateForm({ ...createForm, slug: e.target.value })} placeholder="lagger-inversiones" />
                                </div>
                                <div>
                                    <label>Ciudad</label>
                                    <input value={createForm.city} onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })} placeholder="Ej. Rosario" />
                                </div>
                                <div>
                                    <label>Comisión (%)</label>
                                    <input type="number" step="0.01" min="0" max="100" value={createForm.commission_rate} onChange={(e) => setCreateForm({ ...createForm, commission_rate: e.target.value })} />
                                </div>
                                <div>
                                    <label>Email comercial</label>
                                    <input type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
                                </div>
                                <div>
                                    <label>Dominio propio (opcional)</label>
                                    <input value={createForm.domain} onChange={(e) => setCreateForm({ ...createForm, domain: e.target.value })} placeholder="miinmobiliaria.com.ar" />
                                </div>
                            </div>

                            <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                                <h4 style={{ marginBottom: '0.5rem' }}>Usuario Administrador Inicial (opcional)</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label>Nombre</label>
                                        <input value={createForm.admin_name} onChange={(e) => setCreateForm({ ...createForm, admin_name: e.target.value })} placeholder="Nombre admin" />
                                    </div>
                                    <div>
                                        <label>Email acceso</label>
                                        <input type="email" value={createForm.admin_email} onChange={(e) => setCreateForm({ ...createForm, admin_email: e.target.value })} placeholder="admin@inmo.com" />
                                    </div>
                                    <div>
                                        <label>Contraseña</label>
                                        <input type="password" value={createForm.admin_password} onChange={(e) => setCreateForm({ ...createForm, admin_password: e.target.value })} placeholder="Mín. 6 caracteres" />
                                    </div>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                                <button type="button" className="btn" style={{ background: '#f1f5f9' }} onClick={() => setShowCreateModal(false)}>Cancelar</button>
                                <button type="submit" className="btn btn-orange" disabled={submitting}>
                                    {submitting ? 'Creando...' : 'Crear Inmobiliaria'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Dominios */}
            {domainAgency && (
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
                    <div className="card" style={{ width: '100%', maxWidth: '520px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h3 style={{ margin: 0 }}>Dominios de {domainAgency.name}</h3>
                            <button onClick={() => setDomainAgency(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleAddDomain} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                            <input
                                style={{ marginBottom: 0 }}
                                value={newDomain}
                                onChange={(e) => setNewDomain(e.target.value)}
                                placeholder="ej. miinmobiliaria.com.ar"
                                required
                            />
                            <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
                                <Plus size={16} /> Agregar
                            </button>
                        </form>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {(domainAgency.domains || []).length === 0 ? (
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Sin dominios propios asignados.</p>
                            ) : (domainAgency.domains || []).map((d) => (
                                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.9rem', background: '#f8fafc', borderRadius: '0.6rem' }}>
                                    <span style={{ fontWeight: 600 }}>{d.domain}</span>
                                    <button onClick={() => handleRemoveDomain(d.id)} className="btn" style={{ padding: '0.35rem', background: '#fef2f2', color: '#ef4444' }}>
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Usuarios */}
            {usersAgency && (
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
                    <div className="card" style={{ width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h3 style={{ margin: 0 }}>Usuarios de {usersAgency.name}</h3>
                            <button onClick={() => setUsersAgency(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleCreateUser} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border)' }}>
                            <input style={{ marginBottom: 0 }} required placeholder="Nombre" value={newUserForm.name} onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })} />
                            <input style={{ marginBottom: 0 }} required type="email" placeholder="Email" value={newUserForm.email} onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })} />
                            <input style={{ marginBottom: 0 }} required type="password" placeholder="Contraseña (mín. 6)" value={newUserForm.password} onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })} />
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <select style={{ marginBottom: 0 }} value={newUserForm.role} onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}>
                                    <option value="agency_admin">Administrador</option>
                                    <option value="agency_user">Operador</option>
                                </select>
                                <button type="submit" className="btn btn-orange" style={{ whiteSpace: 'nowrap' }}>Crear</button>
                            </div>
                        </form>

                        {loadingUsers ? (
                            <p style={{ color: 'var(--text-muted)' }}>Cargando usuarios...</p>
                        ) : agencyUsers.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)' }}>Esta inmobiliaria todavía no tiene usuarios.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {agencyUsers.map((u) => (
                                    <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.9rem', background: '#f8fafc', borderRadius: '0.6rem' }}>
                                        <div>
                                            <div style={{ fontWeight: 600 }}>{u.name} <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>({u.role})</span></div>
                                            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{u.email}</div>
                                        </div>
                                        <button
                                            onClick={() => handleToggleUserBan(u)}
                                            className="btn"
                                            style={{
                                                padding: '0.35rem 0.7rem',
                                                fontSize: '0.78rem',
                                                background: u.banned_at ? '#f0fdf4' : '#fef2f2',
                                                color: u.banned_at ? '#16a34a' : '#dc2626',
                                            }}
                                        >
                                            {u.banned_at ? 'Desbloquear' : 'Bloquear'}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminAgencies;
