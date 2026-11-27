import React from 'react';

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8 px-4' : 'py-12 px-6'
      } ${className}`}
    >
      {Icon && (
        <div
          className={`flex items-center justify-center rounded-2xl bg-slate-100 text-slate-500 border border-slate-200/80 ${
            compact ? 'h-10 w-10 mb-3' : 'h-12 w-12 mb-4'
          }`}
        >
          <Icon className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
        </div>
      )}

      <h3 className={`font-semibold text-slate-900 ${compact ? 'text-xs' : 'text-sm'}`}>
        {title}
      </h3>

      {description && (
        <p
          className={`mt-1 text-slate-500 max-w-sm leading-relaxed ${
            compact ? 'text-xs' : 'text-sm'
          }`}
        >
          {description}
        </p>
      )}

      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center justify-center rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition active:scale-[0.98]"
            >
              {actionLabel}
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition active:scale-[0.98]"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
