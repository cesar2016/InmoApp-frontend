import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useLocation } from 'react-router-dom';
import {
    Plus,
    X,
    Trash2,
    Edit2,
    Eye,
    Search,
    FileText,
    Home as HomeIcon,
    User,
    Calendar,
    DollarSign,
    ArrowRight,
    Hash,
    Info,
    MapPin,
    Phone,
    Mail,
    UserCheck,
    Upload,
    Sparkles,
    CheckCircle2,
    Loader2,
    Copy,
    CreditCard,
    Shield,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import TenantLoader from '../components/TenantLoader';

const INITIAL_FORM_DATA = {
    property_id: '',
    tenant_id: '',
    owner_id: '',
    start_date: '',
    end_date: '',
    rent_amount: '',
    increase_frequency_months: '6',
    is_active: true,
    owner_first_name: '',
    owner_last_name: '',
    owner_dni: '',
    owner_address: '',
    owner_whatsapp: '',
    owner_email: '',
};

const normalizeDigits = (value) => String(value || '').replace(/\D/g, '');

const formatMoney = (value) => `$${new Intl.NumberFormat('es-AR').format(Number(value || 0))}`;

const formatDateInput = (value) => (value ? String(value).slice(0, 10) : '');

const formatDateDisplay = (value) => {
    if (!value) return 'N/A';
    const raw = String(value).slice(0, 10);
    const parts = raw.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return raw;
};

const extractErrorMessage = (err, fallback) => {
    const errors = err?.response?.data?.errors;
    if (errors && typeof errors === 'object') {
        const firstKey = Object.keys(errors)[0];
        if (firstKey && Array.isArray(errors[firstKey]) && errors[firstKey][0]) {
            return errors[firstKey][0];
        }
    }
    return err?.response?.data?.message || fallback;
};

const Contracts = () => {
    const { success, error } = useToast();
    const { confirm } = useConfirm();
    const location = useLocation();

    const [contracts, setContracts] = useState([]);
    const [allProperties, setAllProperties] = useState([]);
    const [tenants, setTenants] = useState([]);
    const [owners, setOwners] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [showModal, setShowModal] = useState(false);
    const [editingContract, setEditingContract] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selectedContract, setSelectedContract] = useState(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [showJsonModal, setShowJsonModal] = useState(false);

    const [formData, setFormData] = useState(INITIAL_FORM_DATA);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const [propSearch, setPropSearch] = useState('');
    const [tenantSearch, setTenantSearch] = useState('');
    const [ownerSearch, setOwnerSearch] = useState('');
    const [showPropDropdown, setShowPropDropdown] = useState(false);
    const [showTenantDropdown, setShowTenantDropdown] = useState(false);
    const [showOwnerDropdown, setShowOwnerDropdown] = useState(false);
    const [ownerAutoFilled, setOwnerAutoFilled] = useState(false);

    const [uploadMode, setUploadMode] = useState('manual');
    const [isUploading, setIsUploading] = useState(false);
    const [extractedData, setExtractedData] = useState(null);
    const [selectedAiProvider] = useState('groq');

    const fetchData = async () => {
        setLoading(true);
        try {
            const [conRes, propRes, tenRes, ownRes] = await Promise.all([
                api.get('/contracts'),
                api.get('/properties?all=1'),
                api.get('/tenants?all=1'),
                api.get('/owners?all=1'),
            ]);
            const contractsData = Array.isArray(conRes.data) ? conRes.data : (conRes.data?.data ?? []);
            const propertiesData = Array.isArray(propRes.data) ? propRes.data : (propRes.data?.data ?? []);
            const tenantsData = Array.isArray(tenRes.data) ? tenRes.data : (tenRes.data?.data ?? []);
            const ownersData = Array.isArray(ownRes.data) ? ownRes.data : (ownRes.data?.data ?? []);

            setContracts(contractsData);
            setAllProperties(propertiesData);
            setTenants(tenantsData);
            setOwners(ownersData);
        } catch (err) {
            error('Error al cargar datos');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (location.state?.extractedData) {
            setExtractedData(location.state.extractedData);
            setEditingContract(null);
            setUploadMode('smart');
            setShowModal(true);
        }
    }, [location.state]);

    const resetForm = () => {
        setFormData(INITIAL_FORM_DATA);
        setPropSearch('');
        setTenantSearch('');
        setOwnerSearch('');
        setShowPropDropdown(false);
        setShowTenantDropdown(false);
        setShowOwnerDropdown(false);
        setOwnerAutoFilled(false);
        setExtractedData(null);
    };

    const openCreateModal = () => {
        resetForm();
        setEditingContract(null);
        setUploadMode('manual');
        setShowModal(true);
    };

    const openEditModal = (contract) => {
        const owner =
            contract.property?.owner ||
            owners.find((o) => Number(o.id) === Number(contract.property?.owner_id));

        setEditingContract(contract);
        setUploadMode('manual');
        setExtractedData(null);
        setFormData({
            property_id: contract.property_id || contract.property?.id || '',
            tenant_id: contract.tenant_id || contract.tenant?.id || '',
            owner_id: owner?.id || '',
            start_date: formatDateInput(contract.start_date),
            end_date: formatDateInput(contract.end_date),
            rent_amount: contract.rent_amount ?? '',
            increase_frequency_months: String(contract.increase_frequency_months ?? 6),
            is_active: Boolean(contract.is_active),
            owner_first_name: owner?.first_name || '',
            owner_last_name: owner?.last_name || '',
            owner_dni: owner?.dni || '',
            owner_address: owner?.address || '',
            owner_whatsapp: owner?.whatsapp || '',
            owner_email: owner?.email || '',
        });
        setPropSearch(
            contract.property ? `${contract.property.street || ''} ${contract.property.number || ''}`.trim() : ''
        );
        setTenantSearch(
            contract.tenant ? `${contract.tenant.first_name || ''} ${contract.tenant.last_name || ''}`.trim() : ''
        );
        setOwnerSearch(owner ? `${owner.first_name || ''} ${owner.last_name || ''}`.trim() : '');
        setOwnerAutoFilled(true);
        setShowPropDropdown(false);
        setShowTenantDropdown(false);
        setShowOwnerDropdown(false);
        setShowDetailModal(false);
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingContract(null);
        resetForm();
    };

    const handleViewDetail = async (contract) => {
        setSelectedContract(contract);
        setShowDetailModal(true);
        setLoadingDetail(true);
        try {
            const res = await api.get(`/contracts/${contract.id}`);
            setSelectedContract(res.data);
        } catch (err) {
            error('Error al cargar el detalle del contrato');
        } finally {
            setLoadingDetail(false);
        }
    };

    const handleDelete = async (contract) => {
        const propLabel = `${contract.property?.street || 'el inmueble'} ${contract.property?.number || ''}`.trim();
        const isConfirmed = await confirm(
            '¿Eliminar Contrato?',
            `¿Estás seguro de que deseas eliminar el contrato de ${propLabel}? Se eliminarán también los pagos y liquidaciones asociados. Esta acción no se puede deshacer.`
        );
        if (!isConfirmed) return;

        try {
            await api.delete(`/contracts/${contract.id}`);
            success('Contrato eliminado');
            if (selectedContract?.id === contract.id) {
                setShowDetailModal(false);
                setSelectedContract(null);
            }
            fetchData();
        } catch (err) {
            error(extractErrorMessage(err, 'No se pudo eliminar el contrato'));
        }
    };

    const selectableProperties = allProperties.filter((p) => {
        if (editingContract && Number(p.id) === Number(editingContract.property_id)) {
            return true;
        }
        return !p.is_rented && p.listing_type !== 'Venta';
    });

    const filteredContracts = contracts.filter((c) => {
        if (statusFilter === 'active' && !c.is_active) return false;
        if (statusFilter === 'inactive' && c.is_active) return false;

        const search = searchTerm.trim().toLowerCase();
        if (!search) return true;

        const searchDigits = normalizeDigits(search);
        const tenantName = `${c.tenant?.first_name || ''} ${c.tenant?.last_name || ''}`.toLowerCase();
        const tenantDni = normalizeDigits(c.tenant?.dni);
        const ownerName = `${c.property?.owner?.first_name || ''} ${c.property?.owner?.last_name || ''}`.toLowerCase();
        const ownerDni = normalizeDigits(c.property?.owner?.dni);
        const propAddress = `${c.property?.street || ''} ${c.property?.number || ''} ${c.property?.location || ''}`.toLowerCase();

        return (
            tenantName.includes(search) ||
            ownerName.includes(search) ||
            propAddress.includes(search) ||
            (searchDigits && (tenantDni.includes(searchDigits) || ownerDni.includes(searchDigits)))
        );
    });

    const filteredProperties = selectableProperties.filter((p) => {
        const q = propSearch.trim().toLowerCase();
        if (!q) return true;
        const ownerName = `${p.owner?.first_name || ''} ${p.owner?.last_name || ''}`.toLowerCase();
        return (
            `${p.street || ''} ${p.number || ''}`.toLowerCase().includes(q) ||
            (p.location || '').toLowerCase().includes(q) ||
            (p.real_estate_id || '').toLowerCase().includes(q) ||
            ownerName.includes(q)
        );
    });

    const filteredTenants = tenants.filter((t) => {
        const q = tenantSearch.trim().toLowerCase();
        if (!q) return true;
        const qDigits = normalizeDigits(q);
        const fullName = `${t.first_name || ''} ${t.last_name || ''}`.toLowerCase();
        return (
            fullName.includes(q) ||
            (t.email || '').toLowerCase().includes(q) ||
            (t.dni || '').toLowerCase().includes(q) ||
            (qDigits && normalizeDigits(t.dni).includes(qDigits))
        );
    });

    const filteredOwners = owners.filter((o) => {
        const q = ownerSearch.trim().toLowerCase();
        if (!q) return true;
        const qDigits = normalizeDigits(q);
        const fullName = `${o.first_name || ''} ${o.last_name || ''}`.toLowerCase();
        return (
            fullName.includes(q) ||
            (o.email || '').toLowerCase().includes(q) ||
            (o.whatsapp || '').toLowerCase().includes(q) ||
            (o.dni || '').toLowerCase().includes(q) ||
            (qDigits && normalizeDigits(o.dni).includes(qDigits))
        );
    });

    const handleSelectProperty = (p) => {
        setPropSearch(`${p.street || ''} ${p.number || ''}`.trim());
        setShowPropDropdown(false);

        const propOwner = p.owner || owners.find((o) => Number(o.id) === Number(p.owner_id));
        const shouldSyncOwner = !formData.owner_id || ownerAutoFilled;

        if (shouldSyncOwner && propOwner) {
            setFormData((prev) => ({
                ...prev,
                property_id: p.id,
                owner_id: propOwner.id,
                owner_first_name: propOwner.first_name || '',
                owner_last_name: propOwner.last_name || '',
                owner_dni: propOwner.dni || '',
                owner_address: propOwner.address || '',
                owner_whatsapp: propOwner.whatsapp || '',
                owner_email: propOwner.email || '',
            }));
            setOwnerSearch(`${propOwner.first_name || ''} ${propOwner.last_name || ''}`.trim());
            setOwnerAutoFilled(true);
        } else {
            setFormData((prev) => ({ ...prev, property_id: p.id }));
        }
    };

    const handleSelectTenant = (t) => {
        setFormData((prev) => ({ ...prev, tenant_id: t.id }));
        setTenantSearch(`${t.first_name || ''} ${t.last_name || ''}`.trim());
        setShowTenantDropdown(false);
    };

    const handleSelectOwner = (o) => {
        setFormData((prev) => ({
            ...prev,
            owner_id: o.id,
            owner_first_name: o.first_name || '',
            owner_last_name: o.last_name || '',
            owner_dni: o.dni || '',
            owner_address: o.address || '',
            owner_whatsapp: o.whatsapp || '',
            owner_email: o.email || '',
        }));
        setOwnerSearch(`${o.first_name || ''} ${o.last_name || ''}`.trim());
        setOwnerAutoFilled(false);
        setShowOwnerDropdown(false);
    };

    const handleClearOwnerSelection = () => {
        setFormData((prev) => ({
            ...prev,
            owner_id: '',
            owner_first_name: '',
            owner_last_name: '',
            owner_dni: '',
            owner_address: '',
            owner_whatsapp: '',
            owner_email: '',
        }));
        setOwnerSearch('');
        setOwnerAutoFilled(false);
    };

    const handleStartNewOwnerFromSearch = () => {
        const trimmed = ownerSearch.trim();
        const isNumeric = trimmed !== '' && /^\d[\d.\-\s]*$/.test(trimmed);
        const [firstPart = '', ...restParts] = trimmed.split(/\s+/);

        setFormData((prev) => ({
            ...prev,
            owner_id: '',
            owner_first_name: isNumeric ? '' : firstPart,
            owner_last_name: isNumeric ? '' : restParts.join(' '),
            owner_dni: isNumeric ? trimmed : '',
            owner_address: '',
            owner_whatsapp: '',
            owner_email: '',
        }));
        setOwnerAutoFilled(false);
        setShowOwnerDropdown(false);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const uploadData = new FormData();
        uploadData.append('file', file);
        uploadData.append('provider', selectedAiProvider);

        setIsUploading(true);
        try {
            const res = await api.post('/contracts/upload', uploadData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const raw = res.data.data;
            const data = {
                tenant: raw.tenant_data || raw.tenant || {},
                property: raw.property_data || raw.property || {},
                owner: raw.owner_data || raw.owner || {},
                contract: {
                    start_date: raw.contract?.start_date || '',
                    end_date: raw.contract?.end_date || '',
                    rent_amount: raw.contract?.rent_amount || '',
                    increase_frequency_months: raw.contract?.increase_frequency_months || 6,
                },
                guarantors: Array.isArray(raw.guarantors) ? raw.guarantors : [],
                temp_file: raw.temp_file || null,
            };

            const nextForm = { ...INITIAL_FORM_DATA };

            const dniToMatch = normalizeDigits(data.tenant?.dni);
            const foundTenant = tenants.find((t) => dniToMatch && normalizeDigits(t.dni) === dniToMatch);
            if (foundTenant) {
                nextForm.tenant_id = foundTenant.id;
                setTenantSearch(`${foundTenant.first_name} ${foundTenant.last_name}`);
            } else {
                setTenantSearch(`${data.tenant?.first_name || ''} ${data.tenant?.last_name || ''}`.trim());
            }

            const streetToMatch = (data.property?.street || '').toLowerCase();
            const matchedProp = selectableProperties.find(
                (p) => streetToMatch && (p.street || '').toLowerCase().includes(streetToMatch)
            );
            if (matchedProp) {
                nextForm.property_id = matchedProp.id;
                setPropSearch(`${matchedProp.street} ${matchedProp.number}`);
            } else {
                setPropSearch(`${data.property?.street || ''} ${data.property?.number || ''}`.trim());
            }

            const ownerDni = normalizeDigits(data.owner?.dni);
            const foundOwner = owners.find((o) => ownerDni && normalizeDigits(o.dni) === ownerDni);
            if (foundOwner) {
                nextForm.owner_id = foundOwner.id;
                setOwnerSearch(`${foundOwner.first_name} ${foundOwner.last_name}`);
                if (data.property) data.property.owner_id = foundOwner.id;
            } else {
                setOwnerSearch(`${data.owner?.first_name || ''} ${data.owner?.last_name || ''}`.trim());
            }

            setFormData(nextForm);
            setExtractedData(data);
            success('Contrato procesado correctamente');
        } catch (err) {
            error(extractErrorMessage(err, 'Error al procesar archivo'));
        } finally {
            setIsUploading(false);
        }
    };

    const handleConfirmExtracted = async () => {
        setSaving(true);
        const payload = {
            property_id: formData.property_id || null,
            tenant_id: formData.tenant_id || null,
            owner_id: formData.owner_id || null,
            start_date: extractedData.contract?.start_date || formData.start_date,
            end_date: extractedData.contract?.end_date || formData.end_date,
            rent_amount: extractedData.contract?.rent_amount || formData.rent_amount,
            increase_frequency_months:
                extractedData.contract?.increase_frequency_months || formData.increase_frequency_months,
        };

        if (extractedData.temp_file) payload.temp_file = extractedData.temp_file;
        if (!formData.tenant_id) payload.tenant_data = extractedData.tenant;
        if (!formData.property_id) {
            payload.property_data = {
                ...(extractedData.property || {}),
                ...(formData.owner_id ? { owner_id: formData.owner_id } : {}),
            };
            if (!formData.owner_id) {
                payload.owner_data = extractedData.owner;
            }
        } else if (!formData.owner_id && extractedData.owner?.first_name) {
            payload.owner_data = extractedData.owner;
        }
        if (extractedData.guarantors?.length) payload.guarantors = extractedData.guarantors;

        try {
            await api.post('/contracts', payload);
            success('Contrato registrado con éxito');
            closeModal();
            fetchData();
        } catch (err) {
            error(extractErrorMessage(err, 'Error al registrar contrato'));
        } finally {
            setSaving(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.property_id) {
            error('Seleccioná un inmueble existente de la lista');
            return;
        }
        if (!formData.tenant_id) {
            error('Seleccioná un inquilino existente de la lista');
            return;
        }
        if (formData.start_date && formData.end_date && formData.end_date <= formData.start_date) {
            error('La fecha de fin debe ser posterior a la fecha de inicio');
            return;
        }

        const payload = {
            property_id: formData.property_id,
            tenant_id: formData.tenant_id,
            start_date: formData.start_date,
            end_date: formData.end_date,
            rent_amount: formData.rent_amount,
            increase_frequency_months: formData.increase_frequency_months,
        };

        if (editingContract) {
            payload.is_active = Boolean(formData.is_active);
        }

        if (formData.owner_id) {
            payload.owner_id = formData.owner_id;
        } else if (
            formData.owner_first_name.trim() ||
            formData.owner_last_name.trim() ||
            formData.owner_dni.trim()
        ) {
            payload.owner_data = {
                first_name: formData.owner_first_name.trim(),
                last_name: formData.owner_last_name.trim(),
                dni: formData.owner_dni.trim(),
                address: formData.owner_address.trim(),
                whatsapp: formData.owner_whatsapp.trim(),
                email: formData.owner_email.trim(),
            };
        }

        setSaving(true);
        try {
            if (editingContract) {
                await api.put(`/contracts/${editingContract.id}`, payload);
                success('Contrato actualizado correctamente');
            } else {
                await api.post('/contracts', payload);
                success('Contrato generado con éxito');
            }
            closeModal();
            fetchData();
        } catch (err) {
            error(extractErrorMessage(err, editingContract ? 'Error al actualizar contrato' : 'Error al generar contrato'));
        } finally {
            setSaving(false);
        }
    };

    const handleViewFile = async (contract) => {
        try {
            const res = await api.get(`/contracts/${contract.id}/file`, { responseType: 'blob' });
            const contentType = res.headers['content-type'] || 'application/pdf';
            const extFromPath = contract.file_path?.split('.').pop();
            const ext = extFromPath && extFromPath.length <= 5 ? extFromPath : 'pdf';
            const blob = new Blob([res.data], { type: contentType });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `contrato_${contract.id}.${ext}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (err) {
            error('Error al descargar archivo');
        }
    };

    const selectedPropertyObj = allProperties.find((p) => Number(p.id) === Number(formData.property_id));
    const ownerWillReassignProperty =
        Boolean(selectedPropertyObj && formData.owner_id) &&
        Number(selectedPropertyObj.owner_id) !== Number(formData.owner_id);

    return (
        <div style={{ animation: 'slideIn 0.4s ease-out' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h1 style={{ marginBottom: '0.25rem' }}>Contratos</h1>
                    <p style={{ color: 'var(--text-muted)' }}>Historial y gestión de acuerdos de locación activos y finalizados.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="search-wrapper">
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Buscar inmueble, propietario o inquilino..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ width: 'auto', minWidth: '140px', marginBottom: 0, background: 'white' }}
                        aria-label="Filtrar por estado"
                    >
                        <option value="all">Todos</option>
                        <option value="active">Activos</option>
                        <option value="inactive">Finalizados</option>
                    </select>
                    <button className="btn btn-orange" onClick={openCreateModal}>
                        <Plus size={18} /> Nuevo Contrato
                    </button>
                </div>
            </div>

            {/* Main Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Inmueble</th>
                                <th>Propietario</th>
                                <th>Inquilino</th>
                                <th>Vigencia</th>
                                <th>Alquiler</th>
                                <th>Estado</th>
                                <th style={{ textAlign: 'right' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="7" style={{ textAlign: 'center', padding: '1rem' }}>
                                        <TenantLoader compact />
                                    </td>
                                </tr>
                            ) : filteredContracts.length === 0 ? (
                                <tr>
                                    <td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                                        No se encontraron contratos.
                                    </td>
                                </tr>
                            ) : (
                                filteredContracts.map((c) => (
                                    <tr key={c.id}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                <div
                                                    style={{
                                                        width: '36px',
                                                        height: '36px',
                                                        borderRadius: '8px',
                                                        background: 'rgba(249, 115, 22, 0.1)',
                                                        color: 'var(--primary)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <HomeIcon size={18} />
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: '600' }}>
                                                        {c.property?.street || 'Sin dirección'} {c.property?.number || ''}
                                                    </div>
                                                    {c.property?.location && (
                                                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                                            {c.property.location}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <UserCheck size={14} color="var(--primary)" />
                                                <span style={{ fontSize: '0.9rem', fontWeight: '500' }}>
                                                    {c.property?.owner
                                                        ? `${c.property.owner.first_name || ''} ${c.property.owner.last_name || ''}`.trim()
                                                        : 'Sin asignar'}
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <User size={14} color="var(--secondary)" />
                                                <span style={{ fontSize: '0.9rem', fontWeight: '500' }}>
                                                    {c.tenant?.first_name || 'N/A'} {c.tenant?.last_name || ''}
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                                                <span style={{ color: 'var(--text-muted)' }}>{formatDateDisplay(c.start_date)}</span>
                                                <ArrowRight size={12} color="var(--text-muted)" />
                                                <span style={{ fontWeight: '600' }}>{formatDateDisplay(c.end_date)}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: '700', color: 'var(--text-main)' }}>
                                                {formatMoney(c.rent_amount)}
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                Ajuste c/ {c.increase_frequency_months} meses
                                            </div>
                                        </td>
                                        <td>
                                            <span
                                                className={`badge ${c.is_active ? 'badge-success' : ''}`}
                                                style={{
                                                    background: c.is_active ? '' : '#f1f5f9',
                                                    color: c.is_active ? '' : '#64748b',
                                                }}
                                            >
                                                {c.is_active ? 'ACTIVO' : 'FINALIZADO'}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                                {c.file_path && (
                                                    <button
                                                        type="button"
                                                        className="btn"
                                                        style={{ padding: '0.5rem', background: 'rgba(249, 115, 22, 0.1)', color: 'var(--primary)' }}
                                                        onClick={() => handleViewFile(c)}
                                                        title="Descargar archivo"
                                                    >
                                                        <FileText size={16} />
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={{ padding: '0.5rem', background: '#e0f2fe', color: '#0284c7' }}
                                                    onClick={() => handleViewDetail(c)}
                                                    title="Ver detalle"
                                                >
                                                    <Eye size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={{ padding: '0.5rem', background: '#f1f5f9', color: 'var(--secondary)' }}
                                                    onClick={() => openEditModal(c)}
                                                    title="Editar contrato"
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={{ padding: '0.5rem', background: '#fef2f2', color: '#ef4444' }}
                                                    onClick={() => handleDelete(c)}
                                                    title="Eliminar contrato"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create / Edit Modal */}
            {showModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
                    <div className="card" style={{ width: '100%', maxWidth: '820px', maxHeight: '90vh', overflowY: 'auto', position: 'relative', padding: '2.5rem' }}>
                        <button
                            type="button"
                            onClick={closeModal}
                            style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: '#f8fafc', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}
                        >
                            <X size={20} />
                        </button>

                        <h2 style={{ marginBottom: editingContract ? '0.5rem' : '2rem' }}>
                            {editingContract ? 'Editar Contrato' : 'Nuevo Contrato'}
                        </h2>
                        {editingContract && (
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '2rem' }}>
                                Modificá los datos del acuerdo, el propietario vinculado o su estado de vigencia.
                            </p>
                        )}

                        {/* Tabs only on create */}
                        {!editingContract && (
                            <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', background: '#f1f5f9', padding: '0.5rem', borderRadius: '12px' }}>
                                <button
                                    type="button"
                                    onClick={() => setUploadMode('manual')}
                                    style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: 'none', background: uploadMode === 'manual' ? 'white' : 'transparent', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}
                                >
                                    <FileText size={18} /> Carga Manual
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setUploadMode('smart')}
                                    style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: 'none', background: uploadMode === 'smart' ? 'white' : 'transparent', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}
                                >
                                    <Sparkles size={18} className={uploadMode === 'smart' ? 'text-primary' : ''} /> Carga Inteligente
                                </button>
                            </div>
                        )}

                        {!editingContract && uploadMode === 'smart' && !extractedData ? (
                            <div className="upload-zone" style={{ border: '2px dashed var(--border)', borderRadius: '1.5rem', padding: '4rem 2rem', textAlign: 'center', background: '#f8fafc' }}>
                                <input type="file" id="up" hidden onChange={handleFileUpload} accept=".pdf,.doc,.docx,.odt,.json" />
                                {isUploading ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                                        <Loader2 size={40} className="animate-spin text-primary" />
                                        <p style={{ fontWeight: '600' }}>Procesando documento...</p>
                                    </div>
                                ) : (
                                    <label htmlFor="up" style={{ cursor: 'pointer' }}>
                                        <Upload size={48} className="text-primary" style={{ marginBottom: '1rem' }} />
                                        <h3>Subir Contrato o JSON</h3>
                                        <p style={{ color: 'var(--text-muted)' }}>Arrastra tu archivo aquí o haz clic para buscar.</p>
                                    </label>
                                )}
                            </div>
                        ) : !editingContract && uploadMode === 'smart' && extractedData ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                                    {/* Inquilino Card */}
                                    <div className="card" style={{ border: '1px solid var(--border)', padding: '1.5rem' }}>
                                        <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', color: formData.tenant_id ? 'var(--primary)' : 'var(--secondary)' }}>
                                            <User size={18} /> Inquilino Detectado
                                        </h4>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                            <input
                                                type="text"
                                                value={`${extractedData.tenant?.first_name || ''} ${extractedData.tenant?.last_name || ''}`}
                                                onChange={(e) => {
                                                    const [f, ...l] = e.target.value.split(' ');
                                                    setExtractedData({ ...extractedData, tenant: { ...(extractedData.tenant || {}), first_name: f, last_name: l.join(' ') } });
                                                }}
                                            />
                                            <input
                                                type="text"
                                                placeholder="DNI"
                                                value={extractedData.tenant?.dni || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, tenant: { ...(extractedData.tenant || {}), dni: e.target.value } })}
                                            />
                                        </div>
                                    </div>

                                    {/* Inmueble Card */}
                                    <div className="card" style={{ border: '1px solid var(--border)', padding: '1.5rem' }}>
                                        <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', color: formData.property_id ? 'var(--primary)' : 'var(--secondary)' }}>
                                            <HomeIcon size={18} /> Inmueble Detectado
                                        </h4>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                            <input
                                                type="text"
                                                value={`${extractedData.property?.street || ''} ${extractedData.property?.number || ''}`}
                                                onChange={(e) => {
                                                    const p = e.target.value.split(' ');
                                                    const n = p.pop();
                                                    setExtractedData({ ...extractedData, property: { ...(extractedData.property || {}), street: p.join(' '), number: n } });
                                                }}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Localidad"
                                                value={extractedData.property?.location || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, property: { ...(extractedData.property || {}), location: e.target.value } })}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Tipo"
                                                value={extractedData.property?.type || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, property: { ...(extractedData.property || {}), type: e.target.value } })}
                                            />
                                        </div>
                                    </div>

                                    {/* Locador Card */}
                                    <div className="card" style={{ border: '1px solid var(--border)', padding: '1.5rem', gridColumn: 'span 2' }}>
                                        <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', color: formData.owner_id ? 'var(--primary)' : 'var(--text-main)' }}>
                                            <UserCheck size={18} /> Locador / Propietario Detectado
                                        </h4>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                            <input
                                                type="text"
                                                placeholder="Nombre y Apellido"
                                                value={`${extractedData.owner?.first_name || ''} ${extractedData.owner?.last_name || ''}`}
                                                onChange={(e) => {
                                                    const [f, ...l] = e.target.value.split(' ');
                                                    setExtractedData({ ...extractedData, owner: { ...(extractedData.owner || {}), first_name: f, last_name: l.join(' ') } });
                                                }}
                                            />
                                            <input
                                                type="text"
                                                placeholder="DNI"
                                                value={extractedData.owner?.dni || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, owner: { ...(extractedData.owner || {}), dni: e.target.value } })}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Domicilio"
                                                value={extractedData.owner?.address || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, owner: { ...(extractedData.owner || {}), address: e.target.value } })}
                                            />
                                            <input
                                                type="text"
                                                placeholder="WhatsApp"
                                                value={extractedData.owner?.whatsapp || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, owner: { ...(extractedData.owner || {}), whatsapp: e.target.value } })}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Email"
                                                value={extractedData.owner?.email || ''}
                                                onChange={(e) => setExtractedData({ ...extractedData, owner: { ...(extractedData.owner || {}), email: e.target.value } })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Garantes Card */}
                                <div className="card" style={{ padding: '1.5rem', border: '1px solid var(--border)' }}>
                                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
                                        <Shield size={18} /> Garantes / Codeudores Detectados
                                    </h4>
                                    {(extractedData.guarantors || []).length === 0 ? (
                                        <p style={{ color: 'var(--text-muted)' }}>No se detectaron garantes en el documento.</p>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            {(Array.isArray(extractedData.guarantors) ? extractedData.guarantors : []).map((g, i) => (
                                                <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0.75rem', alignItems: 'center', border: '1px solid var(--border)', padding: '0.75rem', borderRadius: '0.5rem' }}>
                                                    <input
                                                        type="text"
                                                        placeholder="Nombre"
                                                        style={{ marginBottom: 0 }}
                                                        value={`${g.first_name || ''} ${g.last_name || ''}`}
                                                        onChange={(e) => {
                                                            const [f, ...l] = e.target.value.split(' ');
                                                            const next = [...extractedData.guarantors];
                                                            next[i] = { ...g, first_name: f, last_name: l.join(' ') };
                                                            setExtractedData({ ...extractedData, guarantors: next });
                                                        }}
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="DNI"
                                                        style={{ marginBottom: 0 }}
                                                        value={g.dni || ''}
                                                        onChange={(e) => {
                                                            const next = [...extractedData.guarantors];
                                                            next[i] = { ...g, dni: e.target.value };
                                                            setExtractedData({ ...extractedData, guarantors: next });
                                                        }}
                                                    />
                                                    <input
                                                        type="text"
                                                        placeholder="Domicilio"
                                                        style={{ marginBottom: 0 }}
                                                        value={g.address || ''}
                                                        onChange={(e) => {
                                                            const next = [...extractedData.guarantors];
                                                            next[i] = { ...g, address: e.target.value };
                                                            setExtractedData({ ...extractedData, guarantors: next });
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#ef4444', display: 'flex' }}
                                                        onClick={() => {
                                                            const next = extractedData.guarantors.filter((_, x) => x !== i);
                                                            setExtractedData({ ...extractedData, guarantors: next });
                                                        }}
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <button
                                        type="button"
                                        className="btn"
                                        style={{ marginTop: '1rem', background: '#f1f5f9' }}
                                        onClick={() => {
                                            setExtractedData({
                                                ...extractedData,
                                                guarantors: [...(extractedData.guarantors || []), { first_name: '', last_name: '', dni: '', address: '' }],
                                            });
                                        }}
                                    >
                                        <Plus size={16} /> Agregar Garante
                                    </button>
                                </div>

                                {/* Vincular DB */}
                                <div className="card" style={{ background: '#f8fafc', padding: '1.5rem', border: '1px solid var(--border)' }}>
                                    <h4 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <Search size={18} /> Vincular con Base de Datos
                                    </h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                                        <div style={{ position: 'relative' }}>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Buscar Inmueble Existente</label>
                                            <input
                                                type="text"
                                                style={{ marginBottom: 0, background: 'white' }}
                                                value={propSearch}
                                                onFocus={() => setShowPropDropdown(true)}
                                                onBlur={() => setShowPropDropdown(false)}
                                                onChange={(e) => {
                                                    setPropSearch(e.target.value);
                                                    setFormData((prev) => ({ ...prev, property_id: '' }));
                                                    setShowPropDropdown(true);
                                                }}
                                                placeholder="Dirección..."
                                            />
                                            {showPropDropdown && (
                                                <div className="dropdown" style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'white', border: '1px solid var(--border)', borderRadius: '8px', zIndex: 20, maxHeight: '160px', overflowY: 'auto', boxShadow: 'var(--shadow-lg)' }}>
                                                    {filteredProperties.length === 0 ? (
                                                        <div style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sin coincidencias</div>
                                                    ) : (
                                                        filteredProperties.map((p) => (
                                                            <div
                                                                key={p.id}
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    setFormData((prev) => ({ ...prev, property_id: p.id }));
                                                                    setPropSearch(`${p.street} ${p.number}`);
                                                                    setShowPropDropdown(false);
                                                                }}
                                                                style={{ padding: '0.65rem 0.75rem', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', fontSize: '0.85rem' }}
                                                            >
                                                                <div style={{ fontWeight: '600' }}>{p.street} {p.number}</div>
                                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.location}</div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div style={{ position: 'relative' }}>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Buscar Inquilino Existente</label>
                                            <input
                                                type="text"
                                                style={{ marginBottom: 0, background: 'white' }}
                                                value={tenantSearch}
                                                onFocus={() => setShowTenantDropdown(true)}
                                                onBlur={() => setShowTenantDropdown(false)}
                                                onChange={(e) => {
                                                    setTenantSearch(e.target.value);
                                                    setFormData((prev) => ({ ...prev, tenant_id: '' }));
                                                    setShowTenantDropdown(true);
                                                }}
                                                placeholder="Nombre o DNI..."
                                            />
                                            {showTenantDropdown && (
                                                <div className="dropdown" style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'white', border: '1px solid var(--border)', borderRadius: '8px', zIndex: 20, maxHeight: '160px', overflowY: 'auto', boxShadow: 'var(--shadow-lg)' }}>
                                                    {filteredTenants.length === 0 ? (
                                                        <div style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sin coincidencias</div>
                                                    ) : (
                                                        filteredTenants.map((t) => (
                                                            <div
                                                                key={t.id}
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleSelectTenant(t);
                                                                }}
                                                                style={{ padding: '0.65rem 0.75rem', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', fontSize: '0.85rem' }}
                                                            >
                                                                <div style={{ fontWeight: '600' }}>{t.first_name} {t.last_name}</div>
                                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>DNI: {t.dni}</div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div style={{ position: 'relative' }}>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Buscar Propietario Existente</label>
                                            <input
                                                type="text"
                                                style={{ marginBottom: 0, background: 'white' }}
                                                value={ownerSearch}
                                                onFocus={() => setShowOwnerDropdown(true)}
                                                onBlur={() => setShowOwnerDropdown(false)}
                                                onChange={(e) => {
                                                    setOwnerSearch(e.target.value);
                                                    setFormData((prev) => ({ ...prev, owner_id: '' }));
                                                    setShowOwnerDropdown(true);
                                                }}
                                                placeholder="Nombre, DNI o email..."
                                            />
                                            {showOwnerDropdown && (
                                                <div className="dropdown" style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'white', border: '1px solid var(--border)', borderRadius: '8px', zIndex: 20, maxHeight: '160px', overflowY: 'auto', boxShadow: 'var(--shadow-lg)' }}>
                                                    {filteredOwners.length === 0 ? (
                                                        <div style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sin coincidencias</div>
                                                    ) : (
                                                        filteredOwners.map((o) => (
                                                            <div
                                                                key={o.id}
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleSelectOwner(o);
                                                                    setExtractedData((prev) => ({
                                                                        ...prev,
                                                                        owner: {
                                                                            first_name: o.first_name || '',
                                                                            last_name: o.last_name || '',
                                                                            dni: o.dni || '',
                                                                            address: o.address || '',
                                                                            whatsapp: o.whatsapp || '',
                                                                            email: o.email || '',
                                                                        },
                                                                        property: { ...(prev?.property || {}), owner_id: o.id },
                                                                    }));
                                                                }}
                                                                style={{ padding: '0.65rem 0.75rem', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', fontSize: '0.85rem' }}
                                                            >
                                                                <div style={{ fontWeight: '600' }}>{o.first_name} {o.last_name}</div>
                                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>DNI: {o.dni}</div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="card" style={{ padding: '1.5rem', border: '1px solid var(--border)' }}>
                                    <h4 style={{ marginBottom: '1rem' }}>Detalles del Contrato</h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                                        <div>
                                            <label>Inicio</label>
                                            <input type="date" value={extractedData.contract?.start_date || ''} onChange={(e) => setExtractedData({ ...extractedData, contract: { ...(extractedData.contract || {}), start_date: e.target.value } })} />
                                        </div>
                                        <div>
                                            <label>Fin</label>
                                            <input type="date" value={extractedData.contract?.end_date || ''} onChange={(e) => setExtractedData({ ...extractedData, contract: { ...(extractedData.contract || {}), end_date: e.target.value } })} />
                                        </div>
                                        <div>
                                            <label>Monto</label>
                                            <input type="text" value={extractedData.contract?.rent_amount || ''} onChange={(e) => setExtractedData({ ...extractedData, contract: { ...(extractedData.contract || {}), rent_amount: e.target.value } })} />
                                        </div>
                                        <div>
                                            <label>Frecuencia</label>
                                            <input type="number" value={extractedData.contract?.increase_frequency_months || 6} onChange={(e) => setExtractedData({ ...extractedData, contract: { ...(extractedData.contract || {}), increase_frequency_months: e.target.value } })} />
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.5rem' }}>
                                    <button type="button" className="btn" style={{ flex: 1, background: '#f1f5f9' }} onClick={() => setExtractedData(null)}>
                                        Descartar
                                    </button>
                                    <button type="button" className="btn" style={{ flex: 1, background: 'var(--secondary)', color: 'white' }} onClick={() => setShowJsonModal(true)}>
                                        <FileText size={16} /> Ver JSON
                                    </button>
                                    <button type="button" disabled={saving} className="btn btn-orange" style={{ flex: 2 }} onClick={handleConfirmExtracted}>
                                        {saving ? 'Guardando...' : 'Confirmar y Guardar'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                    {/* Inmueble Search Picker */}
                                    <div style={{ position: 'relative' }}>
                                        <label style={{ fontWeight: '600', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <span>Inmueble</span>
                                            {formData.property_id && (
                                                <span style={{ fontSize: '0.75rem', color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
                                                    <CheckCircle2 size={13} /> Seleccionado
                                                </span>
                                            )}
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Buscar inmueble por calle, localidad..."
                                            style={{ marginBottom: 0 }}
                                            value={propSearch}
                                            onFocus={() => setShowPropDropdown(true)}
                                            onBlur={() => setShowPropDropdown(false)}
                                            onChange={(e) => {
                                                setPropSearch(e.target.value);
                                                setFormData((prev) => ({ ...prev, property_id: '' }));
                                                setShowPropDropdown(true);
                                            }}
                                            required
                                        />
                                        {showPropDropdown && (
                                            <div
                                                className="dropdown"
                                                style={{
                                                    position: 'absolute',
                                                    top: '100%',
                                                    left: 0,
                                                    right: 0,
                                                    background: 'white',
                                                    zIndex: 100,
                                                    border: '1px solid var(--border)',
                                                    borderRadius: '10px',
                                                    marginTop: '4px',
                                                    maxHeight: '210px',
                                                    overflowY: 'auto',
                                                    boxShadow: 'var(--shadow-lg)',
                                                }}
                                            >
                                                {filteredProperties.length === 0 ? (
                                                    <div style={{ padding: '0.85rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                                        No hay inmuebles disponibles con ese criterio.
                                                    </div>
                                                ) : (
                                                    filteredProperties.map((p) => (
                                                        <div
                                                            key={p.id}
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleSelectProperty(p);
                                                            }}
                                                            style={{
                                                                padding: '0.75rem 0.9rem',
                                                                cursor: 'pointer',
                                                                borderBottom: '1px solid #f1f5f9',
                                                                background: Number(formData.property_id) === Number(p.id) ? 'rgba(139, 92, 246, 0.08)' : 'white',
                                                            }}
                                                        >
                                                            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>
                                                                {p.street} {p.number} {p.floor ? `(${p.floor}º ${p.dept || ''})` : ''}
                                                            </div>
                                                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginTop: '2px' }}>
                                                                <span>{p.location} • {p.type}</span>
                                                                {p.owner && <span>Prop: {p.owner.first_name} {p.owner.last_name}</span>}
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Inquilino Search Picker */}
                                    <div style={{ position: 'relative' }}>
                                        <label style={{ fontWeight: '600', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <span>Inquilino</span>
                                            {formData.tenant_id && (
                                                <span style={{ fontSize: '0.75rem', color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
                                                    <CheckCircle2 size={13} /> Seleccionado
                                                </span>
                                            )}
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Buscar inquilino por nombre o DNI..."
                                            style={{ marginBottom: 0 }}
                                            value={tenantSearch}
                                            onFocus={() => setShowTenantDropdown(true)}
                                            onBlur={() => setShowTenantDropdown(false)}
                                            onChange={(e) => {
                                                setTenantSearch(e.target.value);
                                                setFormData((prev) => ({ ...prev, tenant_id: '' }));
                                                setShowTenantDropdown(true);
                                            }}
                                            required
                                        />
                                        {showTenantDropdown && (
                                            <div
                                                className="dropdown"
                                                style={{
                                                    position: 'absolute',
                                                    top: '100%',
                                                    left: 0,
                                                    right: 0,
                                                    background: 'white',
                                                    zIndex: 100,
                                                    border: '1px solid var(--border)',
                                                    borderRadius: '10px',
                                                    marginTop: '4px',
                                                    maxHeight: '210px',
                                                    overflowY: 'auto',
                                                    boxShadow: 'var(--shadow-lg)',
                                                }}
                                            >
                                                {filteredTenants.length === 0 ? (
                                                    <div style={{ padding: '0.85rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                                        No se encontraron inquilinos.
                                                    </div>
                                                ) : (
                                                    filteredTenants.map((t) => (
                                                        <div
                                                            key={t.id}
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleSelectTenant(t);
                                                            }}
                                                            style={{
                                                                padding: '0.75rem 0.9rem',
                                                                cursor: 'pointer',
                                                                borderBottom: '1px solid #f1f5f9',
                                                                background: Number(formData.tenant_id) === Number(t.id) ? 'rgba(139, 92, 246, 0.08)' : 'white',
                                                            }}
                                                        >
                                                            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>
                                                                {t.first_name} {t.last_name}
                                                            </div>
                                                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                                DNI: {t.dni} {t.whatsapp ? `• ${t.whatsapp}` : ''}
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                    <div>
                                        <label>Fecha Inicio</label>
                                        <input
                                            type="date"
                                            style={{ marginBottom: 0 }}
                                            value={formData.start_date}
                                            onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label>Fecha Fin</label>
                                        <input
                                            type="date"
                                            style={{ marginBottom: 0 }}
                                            value={formData.end_date}
                                            onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: editingContract ? '1fr 1fr 1fr' : '1fr 1fr', gap: '1.25rem' }}>
                                    <div>
                                        <label>Monto Alquiler ($)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            style={{ marginBottom: 0 }}
                                            value={formData.rent_amount}
                                            onChange={(e) => setFormData({ ...formData, rent_amount: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label>Frecuencia de Aumento (meses)</label>
                                        <input
                                            type="number"
                                            min="1"
                                            style={{ marginBottom: 0 }}
                                            value={formData.increase_frequency_months}
                                            onChange={(e) => setFormData({ ...formData, increase_frequency_months: e.target.value })}
                                            required
                                        />
                                    </div>
                                    {editingContract && (
                                        <div>
                                            <label>Estado del Contrato</label>
                                            <select
                                                style={{ marginBottom: 0 }}
                                                value={formData.is_active ? 'active' : 'inactive'}
                                                onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'active' })}
                                            >
                                                <option value="active">Activo</option>
                                                <option value="inactive">Finalizado</option>
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {/* Datos del Propietario with Existing Owner Search */}
                                <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <UserCheck size={18} color="var(--primary)" /> Datos del Propietario
                                        </h4>
                                        {formData.owner_id ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <span
                                                    style={{
                                                        fontSize: '0.78rem',
                                                        fontWeight: '600',
                                                        background: 'rgba(16, 185, 129, 0.12)',
                                                        color: '#059669',
                                                        padding: '4px 10px',
                                                        borderRadius: '999px',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px',
                                                    }}
                                                >
                                                    <CheckCircle2 size={13} /> Propietario existente vinculado
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={handleClearOwnerSelection}
                                                    style={{
                                                        background: 'white',
                                                        border: '1px solid var(--border)',
                                                        borderRadius: '6px',
                                                        padding: '4px 8px',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '600',
                                                        color: 'var(--text-muted)',
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    Cambiar / Nuevo
                                                </button>
                                            </div>
                                        ) : (
                                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                                Buscá un propietario cargado o ingresá uno nuevo
                                            </span>
                                        )}
                                    </div>

                                    {/* Existing Owner Autocomplete Search */}
                                    <div style={{ position: 'relative', marginBottom: '1rem' }}>
                                        <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                            Buscar Propietario Existente
                                        </label>
                                        <div style={{ position: 'relative' }}>
                                            <Search
                                                size={16}
                                                style={{
                                                    position: 'absolute',
                                                    left: '12px',
                                                    top: '50%',
                                                    transform: 'translateY(-50%)',
                                                    color: 'var(--text-muted)',
                                                    pointerEvents: 'none',
                                                }}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Buscar por nombre, apellido, DNI/CUIT o email..."
                                                style={{ paddingLeft: '2.35rem', marginBottom: 0, background: 'white' }}
                                                value={ownerSearch}
                                                onFocus={() => setShowOwnerDropdown(true)}
                                                onBlur={() => setShowOwnerDropdown(false)}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setOwnerSearch(val);
                                                    setShowOwnerDropdown(true);
                                                    if (formData.owner_id) {
                                                        setFormData((prev) => ({
                                                            ...prev,
                                                            owner_id: '',
                                                            owner_first_name: '',
                                                            owner_last_name: '',
                                                            owner_dni: '',
                                                            owner_address: '',
                                                            owner_whatsapp: '',
                                                            owner_email: '',
                                                        }));
                                                        setOwnerAutoFilled(false);
                                                    }
                                                }}
                                            />
                                        </div>

                                        {showOwnerDropdown && (
                                            <div
                                                className="dropdown"
                                                style={{
                                                    position: 'absolute',
                                                    top: '100%',
                                                    left: 0,
                                                    right: 0,
                                                    background: 'white',
                                                    zIndex: 100,
                                                    border: '1px solid var(--border)',
                                                    borderRadius: '10px',
                                                    marginTop: '4px',
                                                    maxHeight: '220px',
                                                    overflowY: 'auto',
                                                    boxShadow: 'var(--shadow-lg)',
                                                }}
                                            >
                                                {filteredOwners.length === 0 ? (
                                                    <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                                            No se encontraron propietarios existentes con ese criterio.
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleStartNewOwnerFromSearch();
                                                            }}
                                                            style={{
                                                                alignSelf: 'flex-start',
                                                                background: 'rgba(139, 92, 246, 0.1)',
                                                                color: 'var(--secondary)',
                                                                border: 'none',
                                                                borderRadius: '6px',
                                                                padding: '6px 10px',
                                                                fontSize: '0.82rem',
                                                                fontWeight: '600',
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            + Cargar nuevo propietario manualmente
                                                        </button>
                                                    </div>
                                                ) : (
                                                    filteredOwners.map((o) => (
                                                        <div
                                                            key={o.id}
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleSelectOwner(o);
                                                            }}
                                                            style={{
                                                                padding: '0.75rem 0.9rem',
                                                                cursor: 'pointer',
                                                                borderBottom: '1px solid #f1f5f9',
                                                                background: Number(formData.owner_id) === Number(o.id) ? 'rgba(249, 115, 22, 0.08)' : 'white',
                                                            }}
                                                        >
                                                            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>
                                                                {o.first_name} {o.last_name}
                                                            </div>
                                                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                                DNI: {o.dni} {o.email ? `• ${o.email}` : ''} {o.whatsapp ? `• ${o.whatsapp}` : ''}
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {ownerWillReassignProperty && (
                                        <div
                                            style={{
                                                fontSize: '0.8rem',
                                                color: '#b45309',
                                                background: '#fef3c7',
                                                border: '1px solid #fde68a',
                                                borderRadius: '8px',
                                                padding: '0.6rem 0.85rem',
                                                marginBottom: '1rem',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px',
                                            }}
                                        >
                                            <Info size={15} style={{ flexShrink: 0 }} />
                                            <span>Al guardar, este propietario quedará vinculado al inmueble seleccionado.</span>
                                        </div>
                                    )}

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
                                        <div>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Nombre</label>
                                            <input
                                                type="text"
                                                placeholder="Nombre"
                                                disabled={Boolean(formData.owner_id)}
                                                style={{ marginBottom: 0, background: formData.owner_id ? '#f1f5f9' : 'white' }}
                                                value={formData.owner_first_name}
                                                onChange={(e) => setFormData({ ...formData, owner_first_name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Apellido</label>
                                            <input
                                                type="text"
                                                placeholder="Apellido"
                                                disabled={Boolean(formData.owner_id)}
                                                style={{ marginBottom: 0, background: formData.owner_id ? '#f1f5f9' : 'white' }}
                                                value={formData.owner_last_name}
                                                onChange={(e) => setFormData({ ...formData, owner_last_name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>DNI / CUIT</label>
                                            <input
                                                type="text"
                                                placeholder="DNI / CUIT"
                                                disabled={Boolean(formData.owner_id)}
                                                style={{ marginBottom: 0, background: formData.owner_id ? '#f1f5f9' : 'white' }}
                                                value={formData.owner_dni}
                                                onChange={(e) => setFormData({ ...formData, owner_dni: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Dirección</label>
                                            <input
                                                type="text"
                                                placeholder="Dirección"
                                                disabled={Boolean(formData.owner_id)}
                                                style={{ marginBottom: 0, background: formData.owner_id ? '#f1f5f9' : 'white' }}
                                                value={formData.owner_address}
                                                onChange={(e) => setFormData({ ...formData, owner_address: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>WhatsApp</label>
                                            <input
                                                type="text"
                                                placeholder="+54 9..."
                                                disabled={Boolean(formData.owner_id)}
                                                style={{ marginBottom: 0, background: formData.owner_id ? '#f1f5f9' : 'white' }}
                                                value={formData.owner_whatsapp}
                                                onChange={(e) => setFormData({ ...formData, owner_whatsapp: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Email</label>
                                            <input
                                                type="email"
                                                placeholder="propietario@mail.com"
                                                disabled={Boolean(formData.owner_id)}
                                                style={{ marginBottom: 0, background: formData.owner_id ? '#f1f5f9' : 'white' }}
                                                value={formData.owner_email}
                                                onChange={(e) => setFormData({ ...formData, owner_email: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                                    <button type="button" onClick={closeModal} className="btn" style={{ flex: 1, background: '#f1f5f9' }}>
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={saving} className="btn btn-primary" style={{ flex: 2 }}>
                                        {saving
                                            ? 'Guardando...'
                                            : editingContract
                                                ? 'Guardar Cambios'
                                                : 'Generar Contrato'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* Contract Detail Modal */}
            {showDetailModal && selectedContract && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
                    <div className="card" style={{ width: '100%', maxWidth: '820px', maxHeight: '90vh', overflowY: 'auto', position: 'relative', padding: '2.5rem' }}>
                        <button
                            type="button"
                            onClick={() => {
                                setShowDetailModal(false);
                                setSelectedContract(null);
                            }}
                            style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: '#f8fafc', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}
                        >
                            <X size={20} />
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                            <h2 style={{ margin: 0 }}>Detalle del Contrato #{selectedContract.id}</h2>
                            <span
                                className={`badge ${selectedContract.is_active ? 'badge-success' : ''}`}
                                style={{
                                    background: selectedContract.is_active ? '' : '#f1f5f9',
                                    color: selectedContract.is_active ? '' : '#64748b',
                                }}
                            >
                                {selectedContract.is_active ? 'ACTIVO' : 'FINALIZADO'}
                            </span>
                        </div>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.75rem' }}>
                            Información completa del acuerdo de locación, partes involucradas e historial de pagos.
                        </p>

                        {/* Terms summary */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Calendar size={13} /> Inicio
                                </div>
                                <div style={{ fontWeight: '700', marginTop: '4px' }}>{formatDateDisplay(selectedContract.start_date)}</div>
                            </div>
                            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Calendar size={13} /> Vencimiento
                                </div>
                                <div style={{ fontWeight: '700', marginTop: '4px' }}>{formatDateDisplay(selectedContract.end_date)}</div>
                            </div>
                            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <DollarSign size={13} /> Alquiler
                                </div>
                                <div style={{ fontWeight: '700', marginTop: '4px', color: 'var(--primary)' }}>
                                    {formatMoney(selectedContract.rent_amount)}
                                </div>
                            </div>
                            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Info size={13} /> Aumento
                                </div>
                                <div style={{ fontWeight: '700', marginTop: '4px' }}>
                                    Cada {selectedContract.increase_frequency_months} meses
                                </div>
                            </div>
                        </div>

                        {/* Property, Owner & Tenant cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                            <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', background: 'white' }}>
                                <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem', fontSize: '0.95rem', color: 'var(--primary)' }}>
                                    <HomeIcon size={16} /> Inmueble
                                </h4>
                                <div style={{ fontWeight: '600', marginBottom: '0.4rem' }}>
                                    {selectedContract.property?.street || 'N/A'} {selectedContract.property?.number || ''}
                                </div>
                                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                        <MapPin size={12} /> {selectedContract.property?.location || 'N/A'}
                                    </span>
                                    <span>Tipo: {selectedContract.property?.type || 'N/A'}</span>
                                    {selectedContract.property?.real_estate_id && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <Hash size={12} /> Partida: {selectedContract.property.real_estate_id}
                                        </span>
                                    )}
                                    {selectedContract.property?.domain && (
                                        <span>Dominio: {selectedContract.property.domain}</span>
                                    )}
                                </div>
                            </div>

                            <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', background: 'white' }}>
                                <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem', fontSize: '0.95rem', color: 'var(--primary)' }}>
                                    <UserCheck size={16} /> Propietario
                                </h4>
                                {selectedContract.property?.owner ? (
                                    <>
                                        <div style={{ fontWeight: '600', marginBottom: '0.4rem' }}>
                                            {selectedContract.property.owner.first_name} {selectedContract.property.owner.last_name}
                                        </div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                            <span>DNI: {selectedContract.property.owner.dni || 'N/A'}</span>
                                            {selectedContract.property.owner.whatsapp && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <Phone size={12} /> {selectedContract.property.owner.whatsapp}
                                                </span>
                                            )}
                                            {selectedContract.property.owner.email && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '5px', wordBreak: 'break-all' }}>
                                                    <Mail size={12} /> {selectedContract.property.owner.email}
                                                </span>
                                            )}
                                            {selectedContract.property.owner.address && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <MapPin size={12} /> {selectedContract.property.owner.address}
                                                </span>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sin propietario asignado</p>
                                )}
                            </div>

                            <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', background: 'white' }}>
                                <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem', fontSize: '0.95rem', color: 'var(--secondary)' }}>
                                    <User size={16} /> Inquilino
                                </h4>
                                {selectedContract.tenant ? (
                                    <>
                                        <div style={{ fontWeight: '600', marginBottom: '0.4rem' }}>
                                            {selectedContract.tenant.first_name} {selectedContract.tenant.last_name}
                                        </div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                            <span>DNI: {selectedContract.tenant.dni || 'N/A'}</span>
                                            {selectedContract.tenant.whatsapp && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <Phone size={12} /> {selectedContract.tenant.whatsapp}
                                                </span>
                                            )}
                                            {selectedContract.tenant.email && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '5px', wordBreak: 'break-all' }}>
                                                    <Mail size={12} /> {selectedContract.tenant.email}
                                                </span>
                                            )}
                                            {selectedContract.tenant.address && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <MapPin size={12} /> {selectedContract.tenant.address}
                                                </span>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sin inquilino asignado</p>
                                )}
                            </div>
                        </div>

                        {/* Guarantors */}
                        {Array.isArray(selectedContract.tenant?.guarantors) && selectedContract.tenant.guarantors.length > 0 && (
                            <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.5rem', background: '#f8fafc' }}>
                                <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                                    <Shield size={16} color="var(--secondary)" /> Garantes ({selectedContract.tenant.guarantors.length})
                                </h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    {selectedContract.tenant.guarantors.map((g) => (
                                        <div key={g.id} style={{ background: 'white', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '0.85rem' }}>
                                            <div style={{ fontWeight: '600' }}>{g.first_name} {g.last_name || ''}</div>
                                            <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                                                DNI: {g.dni || 'N/A'} {g.address ? `• ${g.address}` : ''}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Payments summary */}
                        <div style={{ border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.75rem', background: 'white' }}>
                            <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                                <CreditCard size={16} color="#10b981" /> Pagos Registrados
                                {!loadingDetail && Array.isArray(selectedContract.payments) && (
                                    <span style={{ fontSize: '0.8rem', fontWeight: '500', color: 'var(--text-muted)' }}>
                                        ({selectedContract.payments.length})
                                    </span>
                                )}
                            </h4>
                            {loadingDetail ? (
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Cargando pagos...</p>
                            ) : !Array.isArray(selectedContract.payments) || selectedContract.payments.length === 0 ? (
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No hay pagos registrados para este contrato.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '180px', overflowY: 'auto' }}>
                                    {[...selectedContract.payments]
                                        .sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date) || b.id - a.id)
                                        .map((pay) => (
                                        <div
                                            key={pay.id}
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '0.6rem 0.85rem',
                                                background: '#f8fafc',
                                                borderRadius: '8px',
                                                fontSize: '0.85rem',
                                            }}
                                        >
                                            <span>
                                                Período <strong>{String(pay.period_month).padStart(2, '0')}/{pay.period_year}</strong>
                                                {pay.receipt_number ? ` • Recibo ${pay.receipt_number}` : ''}
                                            </span>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{formatDateDisplay(pay.payment_date)}</span>
                                                <strong style={{ color: '#059669' }}>{formatMoney(pay.total ?? pay.amount)}</strong>
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            {selectedContract.file_path && (
                                <button
                                    type="button"
                                    className="btn"
                                    style={{ background: 'rgba(249, 115, 22, 0.1)', color: 'var(--primary)' }}
                                    onClick={() => handleViewFile(selectedContract)}
                                >
                                    <FileText size={16} /> Descargar Archivo
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn"
                                style={{ background: '#fef2f2', color: '#ef4444' }}
                                onClick={() => handleDelete(selectedContract)}
                            >
                                <Trash2 size={16} /> Eliminar
                            </button>
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => openEditModal(selectedContract)}
                            >
                                <Edit2 size={16} /> Editar Contrato
                            </button>
                            <button
                                type="button"
                                className="btn"
                                style={{ background: '#f1f5f9' }}
                                onClick={() => {
                                    setShowDetailModal(false);
                                    setSelectedContract(null);
                                }}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* JSON Preview Modal */}
            {showJsonModal && extractedData && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2100 }}>
                    <div className="card" style={{ width: '100%', maxWidth: '900px', maxHeight: '85vh', padding: '2.5rem', position: 'relative', overflow: 'auto' }}>
                        <button type="button" onClick={() => setShowJsonModal(false)} style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: '#f8fafc', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer' }}>
                            <X size={20} />
                        </button>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                            <div>
                                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <FileText size={24} style={{ color: 'var(--secondary)' }} />
                                    JSON Extraído - Carga Inteligente
                                </h2>
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                                    Datos desglosados del contrato procesado automáticamente
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard.writeText(JSON.stringify(extractedData, null, 2));
                                    success('JSON copiado al portapapeles');
                                }}
                                className="btn"
                                style={{ background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}
                            >
                                <Copy size={16} /> Copiar JSON
                            </button>
                        </div>

                        <pre
                            style={{
                                background: '#0f172a',
                                color: '#e2e8f0',
                                padding: '1.5rem',
                                borderRadius: '12px',
                                overflow: 'auto',
                                maxHeight: '60vh',
                                fontSize: '0.8rem',
                                lineHeight: '1.5',
                                fontFamily: 'monospace',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                            }}
                        >
                            {JSON.stringify(extractedData, null, 2)}
                        </pre>

                        <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end' }}>
                            <button type="button" onClick={() => setShowJsonModal(false)} className="btn" style={{ background: 'var(--secondary)', color: 'white', padding: '0.75rem 2.5rem', borderRadius: '12px', fontWeight: '700' }}>
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Contracts;
