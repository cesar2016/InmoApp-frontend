import React, { useState, useEffect } from 'react';
import { Building2, Globe, Upload, Trash2, Save, Percent } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/**
 * Optimiza logos raster pesados en el navegador (máx. 600px de lado) para acelerar
 * la subida, evitar cortes de red y agilizar la generación de recibos PDF.
 */
const optimizeLogoFile = (file, maxDimension = 600) => {
    if (!file || file.type === 'image/svg+xml') {
        return Promise.resolve(file);
    }

    return new Promise((resolve) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);

            const needsResize = img.width > maxDimension || img.height > maxDimension || file.size > 250 * 1024;
            if (!needsResize) {
                resolve(file);
                return;
            }

            const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
            const width = Math.max(1, Math.round(img.width * scale));
            const height = Math.max(1, Math.round(img.height * scale));

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                resolve(file);
                return;
            }

            ctx.drawImage(img, 0, 0, width, height);

            const outputType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
            const ext = outputType === 'image/jpeg' ? 'jpg' : 'webp';

            canvas.toBlob(
                (blob) => {
                    if (!blob || blob.size >= file.size) {
                        resolve(file);
                        return;
                    }
                    const baseName = (file.name || 'logo').replace(/\.[^.]+$/, '');
                    resolve(new File([blob], `${baseName}.${ext}`, { type: outputType }));
                },
                outputType,
                0.86
            );
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(file);
        };

        img.src = objectUrl;
    });
};

const AgencySettings = () => {
    const { updateActiveAgency } = useAuth();
    const { success, error } = useToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [domains, setDomains] = useState([]);
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState(null);
    const [removeLogo, setRemoveLogo] = useState(false);

    const [form, setForm] = useState({
        name: '',
        city: '',
        address: '',
        phone: '',
        whatsapp: '',
        email: '',
        primary_color: '#f97316',
        commission_rate: 10,
        logo_url: null,
    });

    const fetchSettings = async () => {
        setLoading(true);
        try {
            const res = await api.get('/agency/settings');
            const a = res.data;
            setForm({
                name: a.name || '',
                city: a.city || '',
                address: a.address || '',
                phone: a.phone || '',
                whatsapp: a.whatsapp || '',
                email: a.email || '',
                primary_color: a.primary_color || '#f97316',
                commission_rate: a.commission_rate ?? 10,
                logo_url: a.logo_url || null,
            });
            setDomains(Array.isArray(a.domains) ? a.domains : []);
            setLogoPreview(a.logo_url || null);
            setLogoFile(null);
            setRemoveLogo(false);
        } catch {
            error('No se pudo cargar la configuración de la inmobiliaria.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const handleLogoChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const optimized = await optimizeLogoFile(file);
        setLogoFile(optimized);
        setRemoveLogo(false);
        setLogoPreview(URL.createObjectURL(optimized));
    };

    const handleRemoveLogo = () => {
        setLogoFile(null);
        setLogoPreview(null);
        setRemoveLogo(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            let res;

            if (logoFile) {
                const payload = new FormData();
                payload.append('name', form.name);
                payload.append('city', form.city);
                payload.append('address', form.address);
                payload.append('phone', form.phone);
                payload.append('whatsapp', form.whatsapp);
                payload.append('email', form.email);
                if (form.primary_color) payload.append('primary_color', form.primary_color);
                payload.append('commission_rate', String(form.commission_rate));
                payload.append('logo', logoFile);

                // Dejar que Axios/navegador definan Content-Type con el boundary correcto
                res = await api.post('/agency/settings', payload);
            } else {
                res = await api.put('/agency/settings', {
                    name: form.name,
                    city: form.city || null,
                    address: form.address || null,
                    phone: form.phone || null,
                    whatsapp: form.whatsapp || null,
                    email: form.email || null,
                    primary_color: form.primary_color || null,
                    commission_rate: Number(form.commission_rate),
                    remove_logo: removeLogo,
                });
            }

            updateActiveAgency(res.data);
            setLogoPreview(res.data.logo_url || null);
            setLogoFile(null);
            setRemoveLogo(false);
            success('Configuración guardada correctamente');
        } catch (err) {
            if (!err.response) {
                error('Se perdió la conexión al guardar. Verificá tu red e intentá nuevamente.');
            } else {
                const validationErrors = err.response?.data?.errors;
                const firstErr = validationErrors ? Object.values(validationErrors).flat()[0] : null;
                error(firstErr || err.response?.data?.message || 'Error al guardar la configuración');
            }
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Cargando configuración...</div>;
    }

    return (
        <div style={{ animation: 'slideIn 0.4s ease-out', maxWidth: '900px' }}>
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ marginBottom: '0.25rem' }}>Configuración de la Inmobiliaria</h1>
                <p style={{ color: 'var(--text-muted)' }}>
                    Personalizá la identidad de tu inmobiliaria para recibos, liquidaciones, correos y tu futuro portal web.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="card" style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                    <Building2 size={20} color="var(--primary)" /> Datos y Marca Blanca
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                    <div>
                        <label>Nombre Comercial</label>
                        <input
                            type="text"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label>Ciudad / Localidad (para recibos)</label>
                        <input
                            type="text"
                            value={form.city}
                            onChange={(e) => setForm({ ...form, city: e.target.value })}
                            placeholder="Ej. San Cristóbal"
                        />
                    </div>
                    <div>
                        <label>Dirección</label>
                        <input
                            type="text"
                            value={form.address}
                            onChange={(e) => setForm({ ...form, address: e.target.value })}
                            placeholder="Ej. Pringles 720"
                        />
                    </div>
                    <div>
                        <label>Email de Contacto (Reply-To en liquidaciones)</label>
                        <input
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="administracion@miinmobiliaria.com.ar"
                        />
                    </div>
                    <div>
                        <label>Teléfono</label>
                        <input
                            type="text"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="+54 9 ..."
                        />
                    </div>
                    <div>
                        <label>WhatsApp (consultas y portal web)</label>
                        <input
                            type="text"
                            value={form.whatsapp}
                            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                            placeholder="+54 9 ..."
                        />
                    </div>
                    <div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Percent size={14} /> Comisión de Administración (%)
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={form.commission_rate}
                            onChange={(e) => setForm({ ...form, commission_rate: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label>Color Principal</label>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                                type="color"
                                value={form.primary_color || '#f97316'}
                                onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                                style={{ width: '56px', height: '44px', padding: '4px', cursor: 'pointer' }}
                            />
                            <input
                                type="text"
                                value={form.primary_color}
                                onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                                placeholder="#f97316"
                            />
                        </div>
                    </div>
                </div>

                <div style={{ marginTop: '0.75rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                    <label>Logo de la Inmobiliaria</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                        <div style={{
                            width: '180px',
                            height: '80px',
                            borderRadius: '0.75rem',
                            border: '1px dashed var(--border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#f8fafc',
                            padding: '0.5rem',
                        }}>
                            {logoPreview ? (
                                <img src={logoPreview} alt="Logo" style={{ maxHeight: '64px', maxWidth: '160px', objectFit: 'contain' }} />
                            ) : (
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Sin logo</span>
                            )}
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <label className="btn" style={{ background: '#f1f5f9', cursor: 'pointer', marginBottom: 0 }}>
                                <Upload size={16} /> Subir Logo (PNG/JPG/WEBP)
                                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleLogoChange} style={{ display: 'none' }} />
                            </label>
                            {logoPreview && (
                                <button type="button" onClick={handleRemoveLogo} className="btn" style={{ background: '#fef2f2', color: '#ef4444' }}>
                                    <Trash2 size={16} /> Quitar
                                </button>
                            )}
                            {logoFile && (
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                    Listo ({Math.max(1, Math.round(logoFile.size / 1024))} KB)
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-orange" disabled={saving}>
                        <Save size={18} /> {saving ? 'Guardando...' : 'Guardar Cambios'}
                    </button>
                </div>
            </form>

            <div className="card">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <Globe size={20} color="var(--secondary)" /> Dominios Propios Vinculados
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                    Estos dominios muestran tu marca en el acceso y quedarán vinculados a tu futuro Portal Web de propiedades.
                    Para agregar o modificar dominios propios, contactá al administrador de plataforma.
                </p>
                {domains.length === 0 ? (
                    <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '0.75rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                        Todavía no hay dominios propios configurados. Operando por dominio principal de InmoApp.
                    </div>
                ) : (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {domains.map((d) => (
                            <span key={d.id} className="badge" style={{
                                padding: '0.45rem 0.85rem',
                                borderRadius: '999px',
                                background: d.is_primary ? 'rgba(139, 92, 246, 0.12)' : '#f1f5f9',
                                color: d.is_primary ? 'var(--secondary)' : 'var(--text-main)',
                                fontWeight: 600,
                                fontSize: '0.85rem',
                            }}>
                                {d.domain}{d.is_primary ? ' (Principal)' : ''}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AgencySettings;
