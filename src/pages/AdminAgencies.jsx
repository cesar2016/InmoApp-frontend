import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Building2,
    Plus,
    Globe,
    Users,
    CreditCard,
    DollarSign,
    Calendar,
    Clock,
    Activity,
    Monitor,
    Smartphone,
    Tablet,
    Wifi,
    CheckCircle2,
    LogIn,
    Trash2,
    X,
    ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import TenantLoader from '../components/TenantLoader';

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

const getTodayDateInput = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const createInitialPaymentForm = () => ({
    days: '30',
    amount: '',
    paid_at: getTodayDateInput(),
    notes: '',
});

const formatMoney = (value) => `$${new Intl.NumberFormat('es-AR').format(Number(value || 0))}`;

const formatDateShort = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
    return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatDateTimeShort = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
};

const formatRelativeTime = (value) => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    const diffMs = Date.now() - d.getTime();
    if (diffMs < 60_000) return 'Hace instantes';
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Hace ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Hace 1 día';
    if (diffDays < 30) return `Hace ${diffDays} días`;
    return null;
};

const hasNewerActivity = (lastLoginAt, lastActiveAt) => {
    if (!lastActiveAt) return false;
    if (!lastLoginAt) return true;
    const activeMs = new Date(lastActiveAt).getTime();
    const loginMs = new Date(lastLoginAt).getTime();
    if (Number.isNaN(activeMs) || Number.isNaN(loginMs)) return false;
    return activeMs - loginMs > 120_000;
};

const renderDeviceIcon = (deviceType, size = 16) => {
    if (deviceType === 'mobile') return <Smartphone size={size} />;
    if (deviceType === 'tablet') return <Tablet size={size} />;
    return <Monitor size={size} />;
};

const computePreviewExpiry = (agency, daysVal, paidAtStr) => {
    const days = parseInt(daysVal, 10);
    if (!days || days < 1) return null;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let paidDate = now;
    let isBackdated = false;

    if (paidAtStr) {
        const [y, m, d] = paidAtStr.split('-').map(Number);
        if (y && m && d) {
            const parsed = new Date(y, m - 1, d);
            if (parsed < todayStart) {
                paidDate = parsed;
                isBackdated = true;
            }
        }
    }

    const currentExpiry = agency?.subscription_expires_at ? new Date(agency.subscription_expires_at) : null;
    const isStacking = Boolean(!isBackdated && currentExpiry && currentExpiry > now);
    const baseDate = isStacking ? new Date(currentExpiry) : new Date(paidDate);
    baseDate.setDate(baseDate.getDate() + days);

    return { date: baseDate, isStacking };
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

    // Modal pagos y suscripción
    const [paymentsAgency, setPaymentsAgency] = useState(null);
    const [agencyPayments, setAgencyPayments] = useState([]);
    const [loadingPayments, setLoadingPayments] = useState(false);
    const [submittingPayment, setSubmittingPayment] = useState(false);
    const [paymentForm, setPaymentForm] = useState(createInitialPaymentForm);

    // Modal detalle de ingresos (IP y dispositivo)
    const [sessionsAgency, setSessionsAgency] = useState(null);
    const [sessionsData, setSessionsData] = useState(null);
    const [loadingSessions, setLoadingSessions] = useState(false);

    const openSessionsModal = async (agency, user = null) => {
        setSessionsAgency(agency);
        setSessionsData(null);
        setLoadingSessions(true);
        try {
            const query = user?.id ? `?user_id=${user.id}` : '';
            const res = await api.get(`/admin/agencies/${agency.id}/sessions${query}`);
            setSessionsData(res.data || null);
        } catch {
            error('Error al cargar el detalle de ingresos de la inmobiliaria');
        } finally {
            setLoadingSessions(false);
        }
    };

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
            fetchAgencies();
        } catch {
            error('Error al cambiar estado del usuario');
        }
    };

    const openPaymentsModal = async (agency) => {
        setPaymentsAgency(agency);
        setPaymentForm(createInitialPaymentForm());
        setLoadingPayments(true);
        try {
            const res = await api.get(`/admin/agencies/${agency.id}/payments`);
            if (res.data?.agency) {
                setPaymentsAgency(res.data.agency);
            }
            setAgencyPayments(Array.isArray(res.data?.payments) ? res.data.payments : []);
        } catch {
            error('Error al cargar el historial de pagos de la inmobiliaria');
        } finally {
            setLoadingPayments(false);
        }
    };

    const handleRegisterPayment = async (e) => {
        e.preventDefault();
        if (!paymentsAgency) return;

        const days = parseInt(paymentForm.days, 10);
        if (!days || days < 1) {
            error('Ingresá una cantidad válida de días (mínimo 1)');
            return;
        }
        if (paymentForm.amount === '' || Number(paymentForm.amount) < 0) {
            error('Ingresá un monto válido');
            return;
        }

        setSubmittingPayment(true);
        try {
            const payload = {
                days,
                amount: Number(paymentForm.amount),
                paid_at: paymentForm.paid_at || undefined,
                notes: paymentForm.notes.trim() || undefined,
            };
            const res = await api.post(`/admin/agencies/${paymentsAgency.id}/payments`, payload);
            success('Pago registrado y vigencia actualizada');

            const updatedAgency = res.data?.agency || paymentsAgency;
            setPaymentsAgency(updatedAgency);
            if (res.data?.payment) {
                setAgencyPayments((prev) => [res.data.payment, ...prev]);
            }
            setPaymentForm(createInitialPaymentForm());
            fetchAgencies();
        } catch (err) {
            const errors = err.response?.data?.errors;
            const firstErr = errors ? Object.values(errors).flat()[0] : null;
            error(firstErr || err.response?.data?.message || 'No se pudo registrar el pago');
        } finally {
            setSubmittingPayment(false);
        }
    };

    const handleDeletePayment = async (payment) => {
        if (!paymentsAgency) return;
        const ok = await confirm(
            '¿Eliminar registro de pago?',
            `Se eliminará el pago de ${formatMoney(payment.amount)} (${payment.days} días) y se recalculará el vencimiento de "${paymentsAgency.name}".`
        );
        if (!ok) return;

        try {
            const res = await api.delete(`/admin/agencies/${paymentsAgency.id}/payments/${payment.id}`);
            success('Pago eliminado correctamente');
            if (res.data?.agency) {
                setPaymentsAgency(res.data.agency);
            }
            setAgencyPayments((prev) => prev.filter((p) => p.id !== payment.id));
            fetchAgencies();
        } catch {
            error('No se pudo eliminar el registro de pago');
        }
    };

    const activeCount = agencies.filter((a) => !a.is_blocked).length;
    const blockedCount = agencies.length - activeCount;
    const totalCollected = agencies.reduce((sum, a) => sum + Number(a.subscription_payments_sum_amount || 0), 0);

    const previewExpiry = paymentsAgency
        ? computePreviewExpiry(paymentsAgency, paymentForm.days, paymentForm.paid_at)
        : null;

    return (
        <div style={{ animation: 'slideIn 0.4s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h1 style={{ marginBottom: '0.25rem' }}>Gestión de Inmobiliarias (SaaS)</h1>
                    <p style={{ color: 'var(--text-muted)' }}>
                        Administrá tenants, dominios propios, usuarios, pagos y vigencia de suscripciones desde un solo panel.
                    </p>
                </div>
                <button className="btn btn-orange" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} /> Nueva Inmobiliaria
                </button>
            </div>

            {/* KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Inmobiliarias</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800 }}>{agencies.length}</div>
                </div>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Activas</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: '#16a34a' }}>{activeCount}</div>
                </div>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Vencidas / Bloqueadas</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ef4444' }}>{blockedCount}</div>
                </div>
                <div className="card">
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Recaudado</div>
                    <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#059669' }}>{formatMoney(totalCollected)}</div>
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
                                <th>Última Sesión</th>
                                <th>Suscripción / Estado</th>
                                <th style={{ textAlign: 'right' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '1rem' }}><TenantLoader compact /></td></tr>
                            ) : agencies.length === 0 ? (
                                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No hay inmobiliarias registradas.</td></tr>
                            ) : agencies.map((agency) => {
                                const isExpiringSoon = !agency.is_blocked && agency.days_remaining !== null && agency.days_remaining <= 5;
                                const loginRelative = formatRelativeTime(agency.last_login_at);
                                const activeRelative = formatRelativeTime(agency.last_active_at);
                                const showNewerActivity = hasNewerActivity(agency.last_login_at, agency.last_active_at);
                                return (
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
                                            <div>{agency.users_count ?? 0} usuarios • {agency.properties_count ?? 0} prop. • {agency.contracts_count ?? 0} contr.</div>
                                            {Number(agency.subscription_payments_sum_amount || 0) > 0 && (
                                                <div style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                                                    Abonado: {formatMoney(agency.subscription_payments_sum_amount)} ({agency.subscription_payments_count ?? 0})
                                                </div>
                                            )}
                                            {Number(agency.banned_users_count || 0) > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => openUsersModal(agency)}
                                                    style={{
                                                        marginTop: '4px',
                                                        background: '#fef2f2',
                                                        color: '#dc2626',
                                                        border: 'none',
                                                        borderRadius: '999px',
                                                        padding: '2px 8px',
                                                        fontSize: '0.74rem',
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px',
                                                    }}
                                                >
                                                    <ShieldAlert size={12} /> {agency.banned_users_count} {agency.banned_users_count === 1 ? 'usuario bloqueado' : 'usuarios bloqueados'}
                                                </button>
                                            )}
                                        </td>
                                        <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                            {agency.last_login_at || agency.last_active_at ? (
                                                <button
                                                    type="button"
                                                    onClick={() => openSessionsModal(agency)}
                                                    title="Ver IP, dispositivo e historial de ingresos"
                                                    style={{
                                                        background: '#f8fafc',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '8px',
                                                        padding: '0.4rem 0.6rem',
                                                        textAlign: 'left',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        gap: '2px',
                                                        fontFamily: 'inherit',
                                                    }}
                                                >
                                                    {agency.last_login_at ? (
                                                        <>
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: 'var(--text-main)' }}>
                                                                <Clock size={13} color="var(--secondary)" />
                                                                <span>{formatDateTimeShort(agency.last_login_at)}</span>
                                                            </div>
                                                            {loginRelative && (
                                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                                    Ingreso: {loginRelative}
                                                                </div>
                                                            )}
                                                            {showNewerActivity && (
                                                                <div
                                                                    style={{
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        fontSize: '0.74rem',
                                                                        color: '#059669',
                                                                        fontWeight: 600,
                                                                    }}
                                                                    title={`Última actividad registrada: ${formatDateTimeShort(agency.last_active_at)}`}
                                                                >
                                                                    <Activity size={12} />
                                                                    <span>Activo: {activeRelative || formatDateTimeShort(agency.last_active_at)}</span>
                                                                </div>
                                                            )}
                                                            {agency.latest_login_user?.email && (
                                                                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                                                                    {agency.latest_login_user.email}
                                                                </div>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: '#059669' }}>
                                                                <Activity size={13} />
                                                                <span>{formatDateTimeShort(agency.last_active_at)}</span>
                                                            </div>
                                                            {activeRelative && (
                                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                                    Activo: {activeRelative}
                                                                </div>
                                                            )}
                                                        </>
                                                    )}
                                                    <div style={{ fontSize: '0.71rem', color: 'var(--secondary)', fontWeight: 600, marginTop: '2px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <Monitor size={11} /> Ver IP y dispositivo
                                                    </div>
                                                </button>
                                            ) : (
                                                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Sin ingresos</span>
                                            )}
                                        </td>
                                        <td>
                                            {agency.is_blocked ? (
                                                <div>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '0.25rem 0.65rem', borderRadius: '999px', background: '#fef2f2', color: '#dc2626', fontSize: '0.8rem', fontWeight: 600 }}>
                                                        <ShieldAlert size={14} /> {agency.is_subscription_expired ? 'Bloqueada (vencida)' : 'Suspendida'}
                                                    </span>
                                                    {agency.subscription_expires_at && (
                                                        <div style={{ fontSize: '0.76rem', color: '#dc2626', marginTop: '4px' }}>
                                                            Venció: {formatDateShort(agency.subscription_expires_at)}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : isExpiringSoon ? (
                                                <div>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '0.25rem 0.65rem', borderRadius: '999px', background: '#fef3c7', color: '#b45309', fontSize: '0.8rem', fontWeight: 600 }}>
                                                        <Clock size={14} /> Por vencer ({agency.days_remaining} d)
                                                    </span>
                                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                                        Vence: {formatDateShort(agency.subscription_expires_at)}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div>
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '0.25rem 0.65rem', borderRadius: '999px', background: '#f0fdf4', color: '#16a34a', fontSize: '0.8rem', fontWeight: 600 }}>
                                                        <CheckCircle2 size={14} /> Activa{agency.days_remaining !== null ? ` (${agency.days_remaining} d)` : ''}
                                                    </span>
                                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                                        {agency.subscription_expires_at
                                                            ? `Vence: ${formatDateShort(agency.subscription_expires_at)}`
                                                            : 'Sin pagos registrados'}
                                                    </div>
                                                </div>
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
                                                        padding: '0.45rem 0.75rem',
                                                        fontSize: '0.8rem',
                                                        background: agency.is_blocked ? '#fef2f2' : '#ecfdf5',
                                                        color: agency.is_blocked ? '#dc2626' : '#059669',
                                                    }}
                                                    onClick={() => openPaymentsModal(agency)}
                                                    title="Gestionar pagos y vencimiento"
                                                >
                                                    <CreditCard size={15} /> Pagos
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Nueva Inmobiliaria */}
            {showCreateModal && (
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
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
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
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
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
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
                            <TenantLoader compact />
                        ) : agencyUsers.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)' }}>Esta inmobiliaria todavía no tiene usuarios.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {agencyUsers.map((u) => {
                                    const userLoginRel = formatRelativeTime(u.last_login_at);
                                    const userActiveRel = formatRelativeTime(u.last_active_at);
                                    const showUserActivity = hasNewerActivity(u.last_login_at, u.last_active_at);
                                    return (
                                        <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.9rem', background: '#f8fafc', borderRadius: '0.6rem' }}>
                                            <div>
                                                <div style={{ fontWeight: 600 }}>{u.name} <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>({u.role})</span></div>
                                                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{u.email}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    {u.last_login_at || u.last_active_at ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => openSessionsModal(usersAgency, u)}
                                                            title="Ver IP y dispositivo de este usuario"
                                                            style={{
                                                                background: 'white',
                                                                border: '1px solid var(--border)',
                                                                borderRadius: '6px',
                                                                padding: '2px 8px',
                                                                fontSize: '0.74rem',
                                                                color: 'var(--text-main)',
                                                                cursor: 'pointer',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                flexWrap: 'wrap',
                                                                fontFamily: 'inherit',
                                                            }}
                                                        >
                                                            {u.last_login_at && (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                    <Clock size={12} color="var(--secondary)" /> Último ingreso: {formatDateTimeShort(u.last_login_at)}{userLoginRel ? ` (${userLoginRel})` : ''}
                                                                </span>
                                                            )}
                                                            {showUserActivity && (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#059669', fontWeight: 600 }}>
                                                                    <Activity size={12} /> Activo: {formatDateTimeShort(u.last_active_at)}{userActiveRel ? ` (${userActiveRel})` : ''}
                                                                </span>
                                                            )}
                                                            <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>• Ver IP/dispositivo</span>
                                                        </button>
                                                    ) : (
                                                        <span>Sin ingresos registrados</span>
                                                    )}
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleToggleUserBan(u)}
                                                className="btn"
                                                style={{
                                                    padding: '0.35rem 0.7rem',
                                                    fontSize: '0.78rem',
                                                    background: u.banned_at ? '#f0fdf4' : '#fef2f2',
                                                    color: u.banned_at ? '#16a34a' : '#dc2626',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                {u.banned_at ? 'Desbloquear' : 'Bloquear'}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modal Pagos y Control de Suscripción */}
            {paymentsAgency && (
                <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
                    <div className="card" style={{ width: '100%', maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto', padding: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', gap: '1rem' }}>
                            <div>
                                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <CreditCard size={22} color="#059669" /> Pagos — {paymentsAgency.name}
                                </h2>
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '0.25rem' }}>
                                    Registrá pagos por días y monto. Superado el vencimiento, el tenant queda bloqueado automáticamente por falta de pago.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPaymentsAgency(null)}
                                style={{ background: '#f8fafc', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Resumen de vigencia actual */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.85rem', marginBottom: '1.5rem' }}>
                            <div style={{ background: '#f8fafc', padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Estado actual</div>
                                {paymentsAgency.is_blocked ? (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#dc2626', fontWeight: 700, fontSize: '0.9rem' }}>
                                        <ShieldAlert size={15} /> {paymentsAgency.is_subscription_expired ? 'Bloqueada por pago vencido' : 'Suspendida'}
                                    </span>
                                ) : (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#16a34a', fontWeight: 700, fontSize: '0.9rem' }}>
                                        <CheckCircle2 size={15} /> Activa
                                    </span>
                                )}
                            </div>
                            <div style={{ background: '#f8fafc', padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Calendar size={13} /> Vencimiento
                                </div>
                                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: paymentsAgency.is_subscription_expired ? '#dc2626' : 'var(--text-main)' }}>
                                    {paymentsAgency.subscription_expires_at
                                        ? formatDateShort(paymentsAgency.subscription_expires_at)
                                        : 'Sin vencimiento'}
                                </div>
                                {paymentsAgency.days_remaining !== null && (
                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                        {paymentsAgency.days_remaining === 0
                                            ? 'Plazo vencido'
                                            : `${paymentsAgency.days_remaining} días restantes`}
                                    </div>
                                )}
                            </div>
                            <div style={{ background: '#f8fafc', padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <DollarSign size={13} /> Total abonado
                                </div>
                                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#059669' }}>
                                    {formatMoney(
                                        paymentsAgency.subscription_payments_sum_amount ??
                                            agencyPayments.reduce((s, p) => s + Number(p.amount || 0), 0)
                                    )}
                                </div>
                                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                    {agencyPayments.length} {agencyPayments.length === 1 ? 'pago registrado' : 'pagos registrados'}
                                </div>
                            </div>
                        </div>

                        {/* Formulario de registro de pago */}
                        <form
                            onSubmit={handleRegisterPayment}
                            style={{
                                background: '#f8fafc',
                                border: '1px solid var(--border)',
                                borderRadius: '12px',
                                padding: '1.25rem',
                                marginBottom: '1.5rem',
                            }}
                        >
                            <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem' }}>Registrar Nuevo Pago</h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.9rem', marginBottom: '0.9rem' }}>
                                <div>
                                    <label>Días *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="3650"
                                        required
                                        style={{ marginBottom: 0, background: 'white' }}
                                        value={paymentForm.days}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, days: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label>Monto ($) *</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        placeholder="Ej: 50000"
                                        style={{ marginBottom: 0, background: 'white' }}
                                        value={paymentForm.amount}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label>Fecha de pago</label>
                                    <input
                                        type="date"
                                        style={{ marginBottom: 0, background: 'white' }}
                                        value={paymentForm.paid_at}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, paid_at: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                                <div style={{ flex: 1, minWidth: '220px' }}>
                                    <label>Observación (opcional)</label>
                                    <input
                                        type="text"
                                        placeholder="Ej: Transferencia bancaria, Plan mensual..."
                                        style={{ marginBottom: 0, background: 'white' }}
                                        value={paymentForm.notes}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submittingPayment}
                                    className="btn"
                                    style={{
                                        background: '#059669',
                                        color: 'white',
                                        whiteSpace: 'nowrap',
                                        padding: '0.78rem 1.35rem',
                                    }}
                                >
                                    <DollarSign size={16} />
                                    {submittingPayment ? 'Registrando...' : 'Registrar Pago'}
                                </button>
                            </div>

                            {previewExpiry && (
                                <div style={{ marginTop: '0.85rem', fontSize: '0.82rem', color: '#047857', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <Clock size={14} />
                                    <span>
                                        {previewExpiry.isStacking
                                            ? `Se sumarán ${paymentForm.days} días al vencimiento actual → nuevo vencimiento: `
                                            : `Nuevo vencimiento estimado (${paymentForm.days} días): `}
                                        <strong>{formatDateShort(previewExpiry.date)}</strong>
                                        {paymentsAgency.is_blocked ? ' (el acceso del tenant se reactivará automáticamente)' : ''}
                                    </span>
                                </div>
                            )}
                        </form>

                        {/* Registros de pagos debajo del formulario */}
                        <div>
                            <h4 style={{ marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                                Registros de Pagos ({agencyPayments.length})
                            </h4>

                            {loadingPayments ? (
                                <TenantLoader compact />
                            ) : agencyPayments.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '2rem', background: '#f8fafc', borderRadius: '10px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                                    Todavía no hay pagos registrados para esta inmobiliaria.
                                </div>
                            ) : (
                                <div className="table-container" style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Fecha</th>
                                                <th>Días</th>
                                                <th>Vigencia</th>
                                                <th>Monto</th>
                                                <th>Observación</th>
                                                <th style={{ textAlign: 'right' }}>Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {agencyPayments.map((p) => (
                                                <tr key={p.id}>
                                                    <td style={{ fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                                        {formatDateShort(p.paid_at)}
                                                    </td>
                                                    <td>
                                                        <span className="badge" style={{ background: 'rgba(139, 92, 246, 0.1)', color: 'var(--secondary)' }}>
                                                            +{p.days} días
                                                        </span>
                                                    </td>
                                                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                        {formatDateShort(p.starts_at)} → <strong style={{ color: 'var(--text-main)' }}>{formatDateShort(p.expires_at)}</strong>
                                                    </td>
                                                    <td style={{ fontWeight: 700, color: '#059669', whiteSpace: 'nowrap' }}>
                                                        {formatMoney(p.amount)}
                                                    </td>
                                                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                                        {p.notes || '—'}
                                                    </td>
                                                    <td style={{ textAlign: 'right' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeletePayment(p)}
                                                            className="btn"
                                                            style={{ padding: '0.4rem', background: '#fef2f2', color: '#ef4444' }}
                                                            title="Eliminar registro"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Detalle de Ingresos (IP y Dispositivo) */}
            {sessionsAgency && (
                <div
                    className="modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setSessionsAgency(null);
                            setSessionsData(null);
                        }
                    }}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2100, padding: '1rem' }}
                >
                    <div className="card" style={{ width: '100%', maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', gap: '1rem' }}>
                            <div>
                                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.25rem' }}>
                                    <Monitor size={21} color="var(--secondary)" /> Detalle de Ingresos — {sessionsAgency.name}
                                </h2>
                                {sessionsData?.filtered_user ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                            Filtrado por usuario: <strong>{sessionsData.filtered_user.name}</strong> ({sessionsData.filtered_user.email})
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => openSessionsModal(sessionsAgency)}
                                            style={{ background: '#f1f5f9', border: 'none', borderRadius: '999px', padding: '2px 10px', fontSize: '0.75rem', fontWeight: 600, color: 'var(--secondary)', cursor: 'pointer' }}
                                        >
                                            Ver toda la inmobiliaria
                                        </button>
                                    </div>
                                ) : (
                                    <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: '0.25rem', marginBottom: 0 }}>
                                        Información de dirección IP, dispositivo y navegador del último acceso e historial reciente.
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSessionsAgency(null);
                                    setSessionsData(null);
                                }}
                                style={{ background: '#f8fafc', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {loadingSessions ? (
                            <TenantLoader compact />
                        ) : !sessionsData?.latest_session ? (
                            <div style={{ textAlign: 'center', padding: '2rem', background: '#f8fafc', borderRadius: '10px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                                No hay ingresos registrados todavía para esta inmobiliaria.
                            </div>
                        ) : (() => {
                            const latest = sessionsData.latest_session;
                            const logs = Array.isArray(sessionsData.logs) ? sessionsData.logs : [];
                            const latestLoginRel = formatRelativeTime(latest.logged_in_at);
                            const latestActiveRel = formatRelativeTime(latest.last_active_at);
                            const showLatestActivity = hasNewerActivity(latest.logged_in_at, latest.last_active_at);
                            const hasDifferentActiveIp = Boolean(
                                latest.last_active_ip && latest.ip_address && latest.last_active_ip !== latest.ip_address
                            );

                            return (
                                <>
                                    {/* Tarjetas resumen del último acceso */}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
                                        <div style={{ background: '#f8fafc', padding: '0.95rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Clock size={13} /> Último Ingreso
                                            </div>
                                            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                                                {latest.logged_in_at ? formatDateTimeShort(latest.logged_in_at) : '—'}
                                            </div>
                                            {latestLoginRel && (
                                                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                    {latestLoginRel}
                                                </div>
                                            )}
                                            {latest.user && (
                                                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                                    {latest.user.name} • <strong>{latest.user.email}</strong>
                                                </div>
                                            )}
                                            {showLatestActivity && (
                                                <div style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 600, marginTop: '4px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                    <Activity size={12} /> Activo: {formatDateTimeShort(latest.last_active_at)}{latestActiveRel ? ` (${latestActiveRel})` : ''}
                                                </div>
                                            )}
                                        </div>

                                        <div style={{ background: '#f8fafc', padding: '0.95rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Wifi size={13} /> Dirección IP
                                            </div>
                                            {latest.ip_address ? (
                                                <>
                                                    <div style={{ fontWeight: 800, fontSize: '1.05rem', fontFamily: 'monospace', color: 'var(--text-main)' }}>
                                                        {latest.ip_address}
                                                    </div>
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                                                        {latest.source === 'activity'
                                                            ? 'Detectada en actividad reciente'
                                                            : 'Registrada al iniciar sesión'}
                                                    </div>
                                                    {hasDifferentActiveIp && (
                                                        <div style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 600, marginTop: '4px', fontFamily: 'monospace' }}>
                                                            Actividad actual: {latest.last_active_ip}
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-muted)' }}>Sin IP registrada aún</div>
                                                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                                                        Se capturará automáticamente en el próximo acceso.
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        <div style={{ background: '#f8fafc', padding: '0.95rem 1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                {renderDeviceIcon(latest.device?.device_type, 13)} Dispositivo
                                            </div>
                                            {latest.device ? (
                                                <>
                                                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span style={{ color: 'var(--secondary)', display: 'inline-flex' }}>
                                                            {renderDeviceIcon(latest.device.device_type, 16)}
                                                        </span>
                                                        <span>{latest.device.summary}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '6px' }}>
                                                        <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '999px', background: 'rgba(139, 92, 246, 0.1)', color: 'var(--secondary)', fontWeight: 600 }}>
                                                            {latest.device.device_label}
                                                        </span>
                                                        {latest.device.os !== 'Desconocido' && (
                                                            <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '999px', background: '#e2e8f0', color: '#334155', fontWeight: 600 }}>
                                                                {latest.device.os}
                                                            </span>
                                                        )}
                                                        {latest.device.browser !== 'Desconocido' && (
                                                            <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '999px', background: '#ecfdf5', color: '#047857', fontWeight: 600 }}>
                                                                {latest.device.browser}
                                                            </span>
                                                        )}
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-muted)' }}>Sin datos aún</div>
                                                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                                                        Se detectará automáticamente en el próximo acceso.
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {latest.user_agent && (
                                        <div style={{ background: '#f8fafc', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.6rem 0.85rem', marginBottom: '1.25rem', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                            <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>User-Agent: </span>
                                            <span style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{latest.user_agent}</span>
                                        </div>
                                    )}

                                    {/* Historial de inicios de sesión */}
                                    <div>
                                        <h4 style={{ marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                                            Historial de Inicios de Sesión ({logs.length})
                                        </h4>
                                        {logs.length === 0 ? (
                                            <div style={{ textAlign: 'center', padding: '1.5rem', background: '#f8fafc', borderRadius: '10px', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                                                Todavía no hay inicios de sesión registrados en el historial detallado. Aparecerán a partir del próximo login.
                                            </div>
                                        ) : (
                                            <div className="table-container" style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
                                                <table>
                                                    <thead>
                                                        <tr>
                                                            <th>Fecha y Hora</th>
                                                            <th>Usuario</th>
                                                            <th>IP</th>
                                                            <th>Dispositivo</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {logs.map((log) => (
                                                            <tr key={log.id}>
                                                                <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                                                    {formatDateTimeShort(log.logged_in_at)}
                                                                </td>
                                                                <td style={{ fontSize: '0.82rem' }}>
                                                                    <div style={{ fontWeight: 600 }}>{log.user?.name || '—'}</div>
                                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{log.user?.email || ''}</div>
                                                                </td>
                                                                <td style={{ fontSize: '0.82rem', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                                                                    {log.ip_address || '—'}
                                                                </td>
                                                                <td style={{ fontSize: '0.82rem' }} title={log.user_agent || ''}>
                                                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
                                                                        <span style={{ color: 'var(--secondary)', display: 'inline-flex' }}>
                                                                            {renderDeviceIcon(log.device?.device_type, 14)}
                                                                        </span>
                                                                        <span>{log.device?.summary || 'Desconocido'}</span>
                                                                    </div>
                                                                    {log.device && (
                                                                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                                                                            {log.device.device_label}{log.device.os && log.device.os !== 'Desconocido' ? ` • ${log.device.os}` : ''}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminAgencies;
