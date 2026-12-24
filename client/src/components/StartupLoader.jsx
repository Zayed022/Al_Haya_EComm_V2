import { useEffect, useState } from 'react';
import { apiRequest } from '../services/api.js';
import { demoStorefrontConfig } from '../data/demoProducts.js';

const DEMO_CONTENT_ENABLED = import.meta.env.VITE_DEMO_CONTENT !== 'false';

export default function StartupLoader() {
  const [visible, setVisible] = useState(true);
  const [settings, setSettings] = useState(() => DEMO_CONTENT_ENABLED ? demoStorefrontConfig.loadingScreen : null);
  useEffect(() => {
    let alive = true;
    const started = Date.now();
    let hideTimer;
    // Do not let a cold or unavailable API keep the storefront behind a splash screen.
    const failSafeTimer = window.setTimeout(() => { if (alive) setVisible(false); }, 1800);
    apiRequest('/storefront/config').then((result) => {
      if (alive) setSettings(result.loadingScreen?.active || !DEMO_CONTENT_ENABLED || result.home?.demoMode === false ? (result.loadingScreen || null) : demoStorefrontConfig.loadingScreen);
    }).catch(() => {
      // The default NOOR loader is sufficient when the public config is unavailable.
    }).finally(() => {
      window.clearTimeout(failSafeTimer);
      const remaining = Math.max(0, 620 - (Date.now() - started));
      hideTimer = window.setTimeout(() => { if (alive) setVisible(false); }, remaining);
    });
    return () => {
      alive = false;
      window.clearTimeout(failSafeTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, []);
  if (!visible) return null;
  const active = Boolean(settings?.active);
  return <div className="startup-loader" role="status" aria-live="polite"><div className="startup-loader-content">{active && settings?.imageUrl ? <img className="startup-loader-image" src={settings.imageUrl} alt=""/> : <span className="startup-loader-mark">N<span>®</span></span>}<strong>{active ? settings?.title || 'NOOR' : 'NOOR'}</strong><p>{active ? settings?.message || 'A little more you.' : 'Modesty, made personal.'}</p><span className="startup-loader-line"><i/></span></div></div>;
}
