import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';

export const COLD_START_EVENT = 'jobmatch:cold-start';

export default function ColdStartNotice() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleColdStart = (e) => {
      setVisible(Boolean(e?.detail?.visible));
    };
    window.addEventListener(COLD_START_EVENT, handleColdStart);
    return () => window.removeEventListener(COLD_START_EVENT, handleColdStart);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[70] max-w-[calc(100%-1.5rem)] rounded-full border border-emerald-200 bg-white/95 backdrop-blur-md px-4 py-2 shadow-lg flex items-center gap-2 text-xs font-semibold text-emerald-900"
    >
      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 shrink-0" />
      <span className="truncate">
        {t(
          'common.loadingNotice.connectingServer',
          'Connecting to server... (may take a few seconds on first load)'
        )}
      </span>
    </div>
  );
}
