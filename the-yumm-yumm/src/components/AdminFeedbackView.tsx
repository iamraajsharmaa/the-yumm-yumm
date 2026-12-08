import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  MessageSquareHeart,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { FeedbackEntry, FeedbackSummary } from '../types.ts';

interface AdminFeedbackViewProps {
  token: string;
  refreshTrigger: number;
  onAuthExpired: () => void;
}

type RatingFilter = 'all' | '5' | '4' | 'low';

const RATING_FILTERS: Array<{ id: RatingFilter; label: string }> = [
  { id: 'all', label: 'All Ratings' },
  { id: '5', label: '5 Stars' },
  { id: '4', label: '4 Stars' },
  { id: 'low', label: 'Low Ratings (1–3★)' },
];

function formatIstFeedbackTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    const datePart = dt.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = dt.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} · ${timePart} IST`;
  } catch {
    return iso;
  }
}

export function AdminFeedbackView({
  token,
  refreshTrigger,
  onAuthExpired,
}: AdminFeedbackViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all');
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [summary, setSummary] = useState<FeedbackSummary>({
    totalFeedbacks: 0,
    averageRating: 0,
    fiveStarCount: 0,
    lowRatingCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 200);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const fetchFeedbacks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (ratingFilter !== 'all') params.set('rating', ratingFilter);
      const resp = await fetch(`/api/admin/feedbacks?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        onAuthExpired();
        return;
      }
      if (!resp.ok) {
        throw new Error('Could not load customer feedback.');
      }
      const data = (await resp.json()) as {
        summary?: FeedbackSummary;
        feedbacks?: FeedbackEntry[];
      };
      if (!isMountedRef.current) return;
      setFeedbacks(data.feedbacks || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load customer feedback.');
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [debouncedSearch, onAuthExpired, ratingFilter, token]);

  useEffect(() => {
    fetchFeedbacks();
  }, [fetchFeedbacks, refreshTrigger]);

  const hasFilters = Boolean(debouncedSearch) || ratingFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#111111]/20 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="h-4 w-4 text-[#111111]" />
            <h2 className="font-display text-xl font-bold text-[#111111]">
              Customer Feedback &amp; Ratings
            </h2>
          </div>
          <p className="text-xs text-[#555555]">
            Every review submitted by guests after dining, takeaway, or via Contact — ordered
            newest first with long-term retention.
          </p>
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#111111] divide-y lg:divide-y-0 lg:divide-x divide-[#111111]">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Total Feedbacks</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            {summary.totalFeedbacks}
          </p>
          <p className="mt-0.5 text-[11px] text-[#555555]">All saved reviews</p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Average Rating</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-2xl font-bold text-[#111111]">
              {summary.totalFeedbacks > 0 ? summary.averageRating.toFixed(1) : '—'}
            </span>
            {summary.totalFeedbacks > 0 && (
              <span className="text-xs font-mono-tabular text-[#555555]">/ 5.0</span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#555555]">Across all guests</p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">5-Star Reviews</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            {summary.fiveStarCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#555555]">Top satisfaction</p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Low Ratings (1–3★)</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            {summary.lowRatingCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#555555]">Needs owner follow-up</p>
        </div>
      </div>

      {/* Search & Rating Filters */}
      <div className="border border-[#111111] bg-white p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#555555]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search customer name, phone, Order ID, Table #, or feedback message..."
              className="w-full border border-[#111111] pl-10 pr-4 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {RATING_FILTERS.map((f) => {
              const active = ratingFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRatingFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#111111] border-[#111111]/30 hover:border-[#111111]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setRatingFilter('all');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 cursor-pointer ml-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="border border-[#111111] bg-[#111111]/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchFeedbacks}
            className="border border-[#111111] bg-white px-3 py-1.5 text-xs font-bold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Feedback List */}
      {loading ? (
        <div className="border border-[#111111]/20 p-10 text-center text-xs font-medium text-[#555555]">
          Loading customer feedback...
        </div>
      ) : feedbacks.length === 0 ? (
        <div className="border border-dashed border-[#111111]/30 p-12 text-center space-y-2">
          <MessageSquareHeart className="h-7 w-7 mx-auto text-[#111111]" />
          <h3 className="font-display text-lg font-bold text-[#111111]">
            {hasFilters
              ? 'No feedback entries match your filter'
              : 'No customer feedback submitted yet'}
          </h3>
          <p className="text-sm text-[#555555] max-w-md mx-auto">
            {hasFilters
              ? 'Try clearing your search or selecting All Ratings.'
              : 'Guest feedback submitted from the post-order screen, Contact page, or About page will appear here newest first.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {feedbacks.map((fb) => (
            <article
              key={fb.id}
              className="border border-[#111111] bg-white p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#111111]/15 pb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Star Rating Strip */}
                  <div
                    className="inline-flex items-center gap-1 bg-[#111111] text-white px-2.5 py-1"
                    aria-label={`${fb.rating} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-3 w-3 ${
                          n <= fb.rating ? 'fill-white text-white' : 'text-white/30'
                        }`}
                      />
                    ))}
                    <span className="ml-1 font-mono-tabular text-[11px] font-bold">
                      {fb.rating}/5
                    </span>
                  </div>

                  <span className="text-sm font-bold text-[#111111]">{fb.customerName}</span>

                  {fb.customerPhone && (
                    <span className="font-mono-tabular text-xs text-[#555555]">
                      +91 {fb.customerPhone}
                    </span>
                  )}

                  {fb.orderId && (
                    <span className="border border-[#111111] px-2 py-0.5 text-[11px] font-mono-tabular font-bold text-[#111111]">
                      Order #{fb.orderId}
                    </span>
                  )}

                  {fb.tableNumber && (
                    <span className="border border-[#111111]/40 px-2 py-0.5 text-[11px] font-mono-tabular font-semibold text-[#111111]">
                      Table #{fb.tableNumber}
                    </span>
                  )}
                </div>

                <span className="font-mono-tabular text-[11px] text-[#555555] shrink-0">
                  {formatIstFeedbackTimestamp(fb.submittedAt)}
                </span>
              </div>

              <p className="text-sm text-[#111111] leading-relaxed whitespace-pre-wrap">
                {fb.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
