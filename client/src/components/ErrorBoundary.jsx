import { Component } from 'react';
import i18n from '../i18n';
import { RefreshCw, Home, AlertTriangle } from 'lucide-react';

function safeT(key, fallback) {
  try {
    if (i18n && typeof i18n.t === 'function') {
      const val = i18n.t(key, fallback);
      if (val && val !== key) return val;
    }
  } catch {
    // Fallback cleanly if i18n is unavailable
  }
  return fallback;
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('JobMatch ErrorBoundary caught:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-emerald-200/80 bg-white p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <AlertTriangle className="h-7 w-7 text-emerald-600" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-extrabold text-white">
                JM · JobMatch
              </span>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {safeT('common.errors.boundaryTitle', 'Something went wrong')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {safeT(
                  'common.errors.boundaryDesc',
                  'An unexpected error interrupted this screen. Your account and data are safe — please reload or return home.'
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{safeT('common.errors.reloadBtn', 'Reload Page')}</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-700 transition"
              >
                <Home className="h-4 w-4 text-slate-500" />
                <span>{safeT('common.errors.goHomeBtn', 'Go to Home')}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
