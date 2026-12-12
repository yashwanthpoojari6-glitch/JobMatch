import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api/axios';
import {
  IndianRupee,
  Briefcase,
  TrendingUp,
  ShieldCheck,
  Users,
  Download,
  BarChart3,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

function formatInr(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatCategoryLabel(raw) {
  if (!raw) return 'General';
  return String(raw)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatWorkModeLabel(raw, t) {
  if (raw === 'remote') return t('analytics.modeRemote', 'Remote');
  if (raw === 'home_based') return t('analytics.modeHomeBased', 'Home-Based');
  return t('analytics.modeOnSite', 'On-Site');
}

function formatStatusLabel(raw, t) {
  if (raw === 'completed') return t('analytics.statusCompleted', 'Completed');
  if (raw === 'accepted') return t('analytics.statusActive', 'Active');
  return raw || '—';
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="space-y-2">
          <div className="h-5 w-48 rounded bg-slate-200" />
          <div className="h-3.5 w-64 rounded bg-slate-100" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-xl bg-slate-200" />
          <div className="h-9 w-28 rounded-xl bg-slate-200" />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
          >
            <div className="h-3.5 w-24 rounded bg-slate-100" />
            <div className="h-7 w-20 rounded bg-slate-200" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 h-64" />
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 h-64" />
      </div>
    </div>
  );
}

/**
 * Role-scoped Earnings & Spend Analytics Panel with SVG trend chart,
 * category breakdown, activity ledger, and 1-click UTF-8 CSV export.
 */
export default function AnalyticsPanel({ role = 'worker' }) {
  const { t } = useTranslation();
  const [months, setMonths] = useState(6);
  const [reloadTick, setReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [exportError, setExportError] = useState('');
  const [analyticsData, setAnalyticsData] = useState(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchSummary() {
      try {
        const res = await API.get('/analytics/summary', { params: { months } });
        if (!active) return;
        if (res.data?.success) {
          setAnalyticsData(res.data.data || null);
          setErrorMsg('');
          setSelectedMonthKey('');
        } else {
          setErrorMsg(
            t('analytics.loadError', 'Could not load analytics right now.')
          );
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg(
          err.response?.data?.message ||
            t('analytics.loadError', 'Could not load analytics right now.')
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchSummary();
    return () => {
      active = false;
    };
  }, [months, reloadTick, t]);

  const handleMonthsChange = (nextMonths) => {
    if (nextMonths === months) return;
    setLoading(true);
    setErrorMsg('');
    setMonths(nextMonths);
  };

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg('');
    setReloadTick((prev) => prev + 1);
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExportError('');
    setExporting(true);
    try {
      const res = await API.get('/analytics/export-csv', {
        params: { months },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const todayIso = new Date().toISOString().slice(0, 10);
      const safeRole = ['worker', 'student', 'employer', 'admin'].includes(role)
        ? role
        : 'user';
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `jobmatch-analytics-${safeRole}-${todayIso}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setExportError(
        err.response?.data?.message ||
          t('analytics.exportError', 'Failed to export CSV file. Please try again.')
      );
    } finally {
      setExporting(false);
    }
  };

  const isEmployer = role === 'employer';
  const isAdmin = role === 'admin';

  const series = useMemo(() => {
    if (!analyticsData) return [];
    if (isAdmin) {
      return (analyticsData.monthlyPlatformSeries || []).map((m) => ({
        monthKey: m.monthKey,
        label: m.label,
        value: Number(m.completedShifts) || 0,
        secondaryCount: Number(m.pinVerifiedShifts) || 0,
      }));
    }
    return (analyticsData.monthlySeries || []).map((m) => ({
      monthKey: m.monthKey,
      label: m.label,
      value: Number(isEmployer ? m.spend : m.amount) || 0,
      secondaryCount: Number(isEmployer ? m.hiresCount : m.shiftsCount) || 0,
    }));
  }, [analyticsData, isAdmin, isEmployer]);

  const maxSeriesValue = useMemo(() => {
    const peak = series.reduce((max, item) => Math.max(max, item.value), 0);
    return peak > 0 ? peak : 1;
  }, [series]);

  const activePoint = useMemo(() => {
    if (series.length === 0) return null;
    if (selectedMonthKey) {
      const found = series.find((p) => p.monthKey === selectedMonthKey);
      if (found) return found;
    }
    for (let i = series.length - 1; i >= 0; i -= 1) {
      if (series[i].value > 0 || series[i].secondaryCount > 0) return series[i];
    }
    return series[series.length - 1];
  }, [series, selectedMonthKey]);

  const hasChartActivity = series.some(
    (item) => item.value > 0 || item.secondaryCount > 0
  );

  if (loading) {
    return <AnalyticsSkeleton />;
  }

  if (errorMsg && !analyticsData) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center space-y-3">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
          <AlertCircle className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-rose-900">{errorMsg}</p>
        <button
          type="button"
          onClick={handleRetry}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{t('analytics.retry', 'Retry')}</span>
        </button>
      </div>
    );
  }

  const kpiCards = isAdmin
    ? [
        {
          id: 'completed',
          label: t('analytics.completedShifts', 'Completed Shifts'),
          value: String(analyticsData?.totalCompletedShifts || 0),
          icon: Briefcase,
          tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        },
        {
          id: 'pinVerified',
          label: t('analytics.pinVerifiedShifts', 'PIN-Verified Shifts'),
          value: String(analyticsData?.totalPinVerifiedShifts || 0),
          icon: ShieldCheck,
          tone: 'bg-teal-50 text-teal-700 border-teal-200',
        },
        {
          id: 'disputes',
          label: t('analytics.openDisputes', 'Open Disputes'),
          value: String(analyticsData?.openDisputesCount || 0),
          icon: AlertCircle,
          tone: 'bg-amber-50 text-amber-700 border-amber-200',
        },
        {
          id: 'sos',
          label: t('analytics.activeSosAlerts', 'Active SOS Alerts'),
          value: String(analyticsData?.activeSosCount || 0),
          icon: Users,
          tone: 'bg-rose-50 text-rose-700 border-rose-200',
        },
      ]
    : isEmployer
      ? [
          {
            id: 'totalSpend',
            label: t('analytics.totalSpend', 'Total Hiring Spend'),
            value: formatInr(analyticsData?.totalSpend),
            icon: IndianRupee,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
          {
            id: 'totalHires',
            label: t('analytics.totalHires', 'Total Hires'),
            value: String(analyticsData?.totalHires || 0),
            icon: Users,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
          },
          {
            id: 'fillRate',
            label: t('analytics.fillRate', 'Shift Fill Rate'),
            value: `${analyticsData?.fillRatePct || 0}%`,
            icon: TrendingUp,
            tone: 'bg-teal-50 text-teal-700 border-teal-200',
          },
          {
            id: 'pinVerified',
            label: t('analytics.pinVerifiedShifts', 'PIN-Verified Shifts'),
            value: String(analyticsData?.pinVerifiedShiftsCount || 0),
            icon: ShieldCheck,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
        ]
      : [
          {
            id: 'totalEarned',
            label: t('analytics.totalEarned', 'Total Earned'),
            value: formatInr(analyticsData?.totalEarned),
            icon: IndianRupee,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
          {
            id: 'completedShifts',
            label: t('analytics.completedShifts', 'Completed Shifts'),
            value: String(analyticsData?.completedShiftsCount || 0),
            icon: Briefcase,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
          },
          {
            id: 'avgPerShift',
            label: t('analytics.avgPerShift', 'Avg per Shift'),
            value: formatInr(analyticsData?.avgPerShift),
            icon: TrendingUp,
            tone: 'bg-teal-50 text-teal-700 border-teal-200',
          },
          {
            id: 'pinVerified',
            label: t('analytics.pinVerifiedShifts', 'PIN-Verified Shifts'),
            value: String(analyticsData?.pinVerifiedCount || 0),
            icon: ShieldCheck,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
        ];

  const categories = isAdmin
    ? Object.entries(analyticsData?.totalUsersByRole || {}).map(([rKey, count]) => ({
        category: rKey,
        count,
        amount: 0,
        sharePct: 0,
      }))
    : analyticsData?.categoryBreakdown || [];

  const adminUserTotal = isAdmin
    ? categories.reduce((sum, item) => sum + (Number(item.count) || 0), 0)
    : 0;

  const ledger = analyticsData?.recentLedger || [];

  // SVG chart coordinate constants
  const svgW = 540;
  const svgH = 210;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const chartW = svgW - padLeft - padRight;
  const chartH = svgH - padTop - padBottom;
  const slotW = series.length > 0 ? chartW / series.length : chartW;
  const barW = Math.min(34, Math.max(16, slotW * 0.56));

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0 max-w-full">
      {/* Header Toolbar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <BarChart3 className="h-4 w-4" />
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {isEmployer
                ? t('analytics.employerTitle', 'Spend & Hiring Analytics')
                : isAdmin
                  ? t('analytics.adminTitle', 'Platform Analytics')
                  : t('analytics.workerTitle', 'Earnings & Shift Analytics')}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEmployer
              ? t(
                  'analytics.employerSubtitle',
                  'Track monthly hiring spend, shift fill rate, and PIN-verified attendance.'
                )
              : isAdmin
                ? t(
                    'analytics.adminSubtitle',
                    'Platform-wide shift volume, PIN verification adoption, and safety health.'
                  )
                : t(
                    'analytics.workerSubtitle',
                    'Track your shift payouts, verified attendance, and top-earning skills.'
                  )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => handleMonthsChange(6)}
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold transition ${
                months === 6
                  ? 'bg-white text-emerald-700 shadow-2xs border border-emerald-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('analytics.months6', '6 Months')}
            </button>
            <button
              type="button"
              onClick={() => handleMonthsChange(12)}
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold transition ${
                months === 12
                  ? 'bg-white text-emerald-700 shadow-2xs border border-emerald-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('analytics.months12', '12 Months')}
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{t('analytics.exportCsv', 'Export CSV')}</span>
          </button>
        </div>
      </div>

      {exportError ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{exportError}</span>
        </div>
      ) : null}

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((card) => {
          const IconComponent = card.icon;
          return (
            <div
              key={card.id}
              className="h-full flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 leading-snug">
                  {card.label}
                </span>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${card.tone}`}
                >
                  <IconComponent className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Trend Chart + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly Trend Bar Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isEmployer
                  ? t('analytics.monthlySpendTrend', 'Monthly Hiring Spend')
                  : isAdmin
                    ? t('analytics.monthlyPlatformTrend', 'Monthly Completed Shifts')
                    : t('analytics.monthlyEarningsTrend', 'Monthly Earnings Trend')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {t('analytics.tapBarHint', 'Tap or hover any month bar to inspect details')}
              </p>
            </div>

            {activePoint && hasChartActivity ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-right">
                <div className="text-[11px] font-bold text-emerald-900">
                  {activePoint.label}:{' '}
                  {isAdmin
                    ? `${activePoint.value} ${t('analytics.shiftsShort', 'shifts')}`
                    : formatInr(activePoint.value)}
                </div>
                <div className="text-[10px] font-medium text-emerald-700">
                  {isAdmin
                    ? `${activePoint.secondaryCount} ${t('analytics.pinShort', 'PIN-verified')}`
                    : isEmployer
                      ? t('analytics.hiresCountLabel', '{{count}} hires', {
                          count: activePoint.secondaryCount,
                        })
                      : t('analytics.shiftsCountLabel', '{{count}} shifts', {
                          count: activePoint.secondaryCount,
                        })}
                </div>
              </div>
            ) : null}
          </div>

          {!hasChartActivity ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <BarChart3 className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-xs font-semibold text-slate-600">
                {t('analytics.noTrendData', 'No completed shifts recorded in this period yet.')}
              </p>
            </div>
          ) : (
            <div className="mt-3 w-full">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-48 sm:h-52 overflow-visible select-none"
                role="img"
                aria-label={t('analytics.monthlyEarningsTrend', 'Monthly Trend Chart')}
              >
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const yPos = padTop + chartH * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={padLeft}
                      y1={yPos}
                      x2={svgW - padRight}
                      y2={yPos}
                      stroke="#E2E8F0"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  );
                })}

                <line
                  x1={padLeft}
                  y1={padTop + chartH}
                  x2={svgW - padRight}
                  y2={padTop + chartH}
                  stroke="#CBD5E1"
                  strokeWidth="1"
                />

                {series.map((item, idx) => {
                  const rawHeight = (item.value / maxSeriesValue) * chartH;
                  const barHeight = item.value > 0 ? Math.max(6, rawHeight) : 3;
                  const x = padLeft + idx * slotW + (slotW - barW) / 2;
                  const y = padTop + chartH - barHeight;
                  const isSelected = activePoint?.monthKey === item.monthKey;

                  return (
                    <g
                      key={item.monthKey}
                      onMouseEnter={() => setSelectedMonthKey(item.monthKey)}
                      onClick={() => setSelectedMonthKey(item.monthKey)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barHeight}
                        rx="6"
                        fill={
                          item.value === 0
                            ? '#E2E8F0'
                            : isSelected
                              ? '#059669'
                              : '#10B981'
                        }
                      />
                      <text
                        x={x + barW / 2}
                        y={svgH - 8}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={isSelected ? '#065F46' : '#64748B'}
                      >
                        {item.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Category / Trade Breakdown */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] min-w-0">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              {isAdmin
                ? t('analytics.usersByRoleTitle', 'Users by Role')
                : t('analytics.categoryBreakdownTitle', 'Top Categories & Trades')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isAdmin
                ? t('analytics.usersByRoleSub', 'Registered accounts across JobMatch tracks')
                : t('analytics.categoryBreakdownSub', 'Share across selected timeframe')}
            </p>
          </div>

          {categories.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-xs font-medium text-slate-500">
                {t('analytics.noCategoryData', 'Category breakdown appears once shifts complete.')}
              </p>
            </div>
          ) : (
            <div className="mt-3.5 space-y-3">
              {categories.map((cat) => {
                const pct = isAdmin
                  ? adminUserTotal > 0
                    ? Math.round((cat.count / adminUserTotal) * 100)
                    : 0
                  : cat.sharePct;

                return (
                  <div key={cat.category} className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className="font-semibold text-slate-800 truncate"
                        title={formatCategoryLabel(cat.category)}
                      >
                        {formatCategoryLabel(cat.category)}
                      </span>
                      <span className="shrink-0 font-bold text-slate-700">
                        {isAdmin
                          ? `${cat.count} (${pct}%)`
                          : `${formatInr(cat.amount)} • ${pct}%`}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.min(100, Math.max(pct > 0 ? 4 : 0, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Ledger Table */}
      {!isAdmin && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {t('analytics.recentLedgerTitle', 'Recent Shift & Payout Ledger')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {t('analytics.recentLedgerSub', 'Latest 20 accepted and completed shifts')}
              </p>
            </div>
          </div>

          {ledger.length === 0 ? (
            <div className="py-8 text-center text-xs font-medium text-slate-500">
              {t('analytics.noLedgerRows', 'No shift transactions recorded yet.')}
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto max-w-full">
              <table className="min-w-[620px] w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">{t('analytics.colDate', 'Date')}</th>
                    <th className="py-2 pr-3">{t('analytics.colShift', 'Job / Shift')}</th>
                    <th className="py-2 pr-3">
                      {isEmployer
                        ? t('analytics.colCandidate', 'Candidate')
                        : t('analytics.colEmployer', 'Employer')}
                    </th>
                    <th className="py-2 pr-3">{t('analytics.colMode', 'Mode')}</th>
                    <th className="py-2 pr-3 text-right">{t('analytics.colAmount', 'Amount')}</th>
                    <th className="py-2 pr-3">{t('analytics.colStatus', 'Status')}</th>
                    <th className="py-2 text-right">{t('analytics.colAttendance', 'Attendance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                        {formatShortDate(row.date)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800 max-w-[180px] truncate">
                        {row.title}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 max-w-[150px] truncate">
                        {row.counterpartyName}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {formatWorkModeLabel(row.workMode, t)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-right font-bold text-slate-900">
                        {formatInr(row.amount)}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            row.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-sky-50 text-sky-700 border border-sky-200'
                          }`}
                        >
                          {formatStatusLabel(row.status, t)}
                        </span>
                      </td>
                      <td className="py-2.5 whitespace-nowrap text-right">
                        {row.pinVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <ShieldCheck className="h-3 w-3" />
                            <span>{t('analytics.pinVerifiedBadge', 'PIN Verified')}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
