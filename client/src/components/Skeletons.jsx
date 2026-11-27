import React from 'react';

const pulseBlock = 'bg-slate-200/70 animate-pulse motion-reduce:animate-none';

export function WorkerCardSkeleton({ className = '' }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className={`rounded-xl border border-slate-200/80 bg-white p-4 flex flex-col gap-3 ${className}`}
    >
      <span className="sr-only">Loading worker profile</span>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`h-11 w-11 shrink-0 rounded-full ${pulseBlock}`} />
          <div className="flex-1 space-y-2">
            <div className={`h-4 w-3/5 rounded-md ${pulseBlock}`} />
            <div className={`h-3 w-2/5 rounded-md ${pulseBlock}`} />
          </div>
        </div>
        <div className={`h-6 w-20 shrink-0 rounded-full ${pulseBlock}`} />
      </div>

      <div className="space-y-2 pt-1">
        <div className={`h-3 w-1/2 rounded-md ${pulseBlock}`} />
        <div className="flex items-center justify-between pt-1">
          <div className={`h-5 w-28 rounded-full ${pulseBlock}`} />
          <div className={`h-4 w-24 rounded-md ${pulseBlock}`} />
        </div>
      </div>

      <div className="mt-auto pt-3 border-t border-slate-100 flex items-center gap-2">
        <div className={`h-8 flex-1 rounded-lg ${pulseBlock}`} />
        <div className={`h-8 flex-1 rounded-lg ${pulseBlock}`} />
        <div className={`h-8 w-8 shrink-0 rounded-lg ${pulseBlock}`} />
      </div>
    </div>
  );
}

export function WorkerCardGridSkeleton({
  count = 6,
  className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
}) {
  return (
    <div aria-busy="true" aria-live="polite" className={className}>
      {Array.from({ length: count }).map((_, idx) => (
        <WorkerCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function FeedPostSkeleton({ showMedia = false }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="rounded-xl border border-slate-200/80 bg-white p-5 space-y-4"
    >
      <span className="sr-only">Loading post</span>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`h-10 w-10 rounded-full ${pulseBlock}`} />
          <div className="space-y-2">
            <div className={`h-3.5 w-32 rounded-md ${pulseBlock}`} />
            <div className={`h-3 w-20 rounded-md ${pulseBlock}`} />
          </div>
        </div>
        <div className={`h-7 w-20 rounded-full ${pulseBlock}`} />
      </div>

      <div className="space-y-2">
        <div className={`h-3.5 w-full rounded-md ${pulseBlock}`} />
        <div className={`h-3.5 w-11/12 rounded-md ${pulseBlock}`} />
        <div className={`h-3.5 w-2/3 rounded-md ${pulseBlock}`} />
      </div>

      {showMedia && <div className={`h-44 w-full rounded-xl ${pulseBlock}`} />}

      <div className="pt-2 border-t border-slate-100 flex items-center gap-4">
        <div className={`h-7 w-16 rounded-lg ${pulseBlock}`} />
        <div className={`h-7 w-20 rounded-lg ${pulseBlock}`} />
      </div>
    </div>
  );
}

export function FeedPostListSkeleton({ count = 3 }) {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <FeedPostSkeleton key={idx} showMedia={idx === 0} />
      ))}
    </div>
  );
}

export function ChatListSkeleton({ count = 5 }) {
  return (
    <div aria-busy="true" aria-live="polite" className="divide-y divide-slate-100">
      <span className="sr-only">Loading conversations</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3 px-4 py-3.5">
          <div className={`h-10 w-10 shrink-0 rounded-full ${pulseBlock}`} />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className={`h-3.5 w-28 rounded-md ${pulseBlock}`} />
              <div className={`h-3 w-12 rounded-md ${pulseBlock}`} />
            </div>
            <div className={`h-3 w-4/5 rounded-md ${pulseBlock}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationSkeleton({ count = 5 }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100 overflow-hidden"
    >
      <span className="sr-only">Loading notifications</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-start justify-between gap-3 px-4 py-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className={`h-10 w-10 shrink-0 rounded-full ${pulseBlock}`} />
            <div className="flex-1 space-y-2 pt-0.5">
              <div className={`h-3.5 w-3/4 rounded-md ${pulseBlock}`} />
              <div className={`h-3 w-1/3 rounded-md ${pulseBlock}`} />
            </div>
          </div>
          <div className={`h-7 w-20 shrink-0 rounded-lg ${pulseBlock}`} />
        </div>
      ))}
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <span className="sr-only">Loading profile</span>
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`h-20 w-20 shrink-0 rounded-full ${pulseBlock}`} />
            <div className="space-y-2.5">
              <div className={`h-5 w-44 rounded-md ${pulseBlock}`} />
              <div className={`h-3.5 w-32 rounded-md ${pulseBlock}`} />
              <div className="flex items-center gap-2">
                <div className={`h-5 w-20 rounded-full ${pulseBlock}`} />
                <div className={`h-5 w-24 rounded-full ${pulseBlock}`} />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`h-9 w-28 rounded-lg ${pulseBlock}`} />
            <div className={`h-9 w-28 rounded-lg ${pulseBlock}`} />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className={`h-16 rounded-xl ${pulseBlock}`} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-slate-200/80 bg-white p-5 space-y-3">
          <div className={`h-4 w-40 rounded-md ${pulseBlock}`} />
          <div className={`h-32 w-full rounded-xl ${pulseBlock}`} />
          <div className={`h-24 w-full rounded-xl ${pulseBlock}`} />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 space-y-3">
          <div className={`h-4 w-32 rounded-md ${pulseBlock}`} />
          <div className={`h-20 w-full rounded-xl ${pulseBlock}`} />
          <div className={`h-20 w-full rounded-xl ${pulseBlock}`} />
        </div>
      </div>
    </div>
  );
}
