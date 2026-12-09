import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const TenantLoader = ({ fullScreen = false, compact = false }) => {
    const auth = useAuth();
    const [imgFailed, setImgFailed] = useState(false);

    const brand = auth?.activeAgency || auth?.cachedAgency || auth?.publicBrand;
    const logoSrc = (!imgFailed && brand?.logo_url) ? brand.logo_url : '/logo.png';
    const accent = brand?.primary_color || '#f97316';

    return (
        <div
            role="status"
            aria-label="Cargando"
            className={`tenant-loader ${fullScreen ? 'tenant-loader--fullscreen' : ''} ${compact ? 'tenant-loader--compact' : ''}`}
            style={{ '--loader-accent': accent }}
        >
            <div className="tenant-loader__emblem">
                <div className="tenant-loader__halo" />
                <img
                    src={logoSrc}
                    alt={brand?.name || 'InmoApp'}
                    className="tenant-loader__logo"
                    onError={() => setImgFailed(true)}
                />
            </div>
            <div className="tenant-loader__track">
                <div className="tenant-loader__bar" />
            </div>
        </div>
    );
};

export default TenantLoader;
