import React from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import StarRow from './StarRow';

/**
 * Open editorial Customer Reviews section (Description & Specifications now live
 * inside the right-hand sticky accordions of ProductBuyBox for immediate visibility).
 */
export default function ProductTabs({
  reviewCount,
  avgRating,
  reviews = [],
  user,
  userRating,
  setUserRating,
  userComment,
  setUserComment,
  submittingReview,
  handleSubmitReview,
}) {
  const hasReviews = reviews.length > 0;

  return (
    <section
      id="customer-reviews"
      className="mt-16 sm:mt-24 pt-12 sm:pt-16 border-t border-[#241611] scroll-mt-24"
    >
      {/* Centered Editorial Heading */}
      <div className="flex flex-col items-center text-center gap-2 mb-10 sm:mb-12">
        <div className="flex items-center justify-center gap-3 sm:gap-4 w-full max-w-md">
          <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#DFC18A]/55" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-[#DFC18A]">
            Patron Impressions
          </span>
          <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#DFC18A]/55" />
        </div>
        <h2 className="hero-serif-heading text-3xl sm:text-4xl text-[#FDF8F4]">
          Customer Reviews
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Real Rating Breakdown + Review Form */}
        <div className="lg:col-span-4 space-y-6">
          <div className="p-6 rounded-xl bg-[#140B08] border border-[#2A1B15] space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="hero-serif-heading text-5xl text-[#F4E7CC] tabular-nums leading-none">
                  {hasReviews ? avgRating : '—'}
                </p>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A877A] mt-2">
                  {reviewCount} {reviewCount === 1 ? 'Review' : 'Reviews'}
                </p>
              </div>
              {hasReviews && (
                <StarRow value={Math.round(Number(avgRating) || 0)} />
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#241611]">
              {[5, 4, 3, 2, 1].map((s) => {
                const count = reviews.filter((r) => Math.round(r.rating) === s).length;
                const pct = hasReviews ? Math.round((count / reviews.length) * 100) : 0;
                return (
                  <div key={s} className="flex items-center gap-2.5">
                    <span className="text-[11px] text-[#B9A799] w-3 tabular-nums">{s}</span>
                    <Star className="w-3 h-3 text-[#DFC18A] fill-[#DFC18A] shrink-0" />
                    <div className="flex-1 h-1.5 rounded-full bg-[#241611] overflow-hidden">
                      <div
                        className="h-full bg-[#DFC18A] rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-[#8E7B6F] w-5 text-right tabular-nums">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {user ? (
            <form
              onSubmit={handleSubmitReview}
              className="space-y-4 p-6 rounded-xl bg-[#140B08] border border-[#2A1B15]"
            >
              <h3 className="text-xs font-semibold text-[#DFC18A] uppercase tracking-[0.22em]">
                Share Your Experience
              </h3>
              <div>
                <label className="text-[11px] text-[#9A877A] block mb-2">
                  Your Rating
                </label>
                <StarRow value={userRating} onChange={setUserRating} size="lg" />
              </div>
              <div>
                <label className="text-[11px] text-[#9A877A] block mb-2">
                  Your Review
                </label>
                <textarea
                  value={userComment}
                  onChange={(e) => setUserComment(e.target.value)}
                  rows={3}
                  placeholder="Share how this drape felt and looked..."
                  className="w-full bg-[#0E0705] border border-[#322019] focus:border-[#DFC18A] rounded-lg px-3.5 py-2.5 text-sm text-[#FDF8F4] placeholder:text-[#6E5D53] outline-none resize-none transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview || !userComment.trim()}
                className="w-full py-2.5 rounded-lg bg-[#DFC18A] hover:bg-[#F0D6A4] text-[#140B08] text-xs font-semibold uppercase tracking-[0.16em] transition-colors disabled:opacity-40 cursor-pointer"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          ) : (
            <div className="p-5 rounded-xl bg-[#140B08] border border-[#2A1B15] text-center space-y-3">
              <p className="text-xs text-[#B9A799] font-light leading-relaxed">
                Sign in to your account to review this saree.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center justify-center px-5 py-2 rounded-lg border border-[#DFC18A]/55 text-[#DFC18A] hover:bg-[#DFC18A]/10 text-[11px] uppercase tracking-[0.16em] transition-colors"
              >
                Sign In to Review
              </Link>
            </div>
          )}
        </div>

        {/* Right: Review List */}
        <div className="lg:col-span-8">
          {hasReviews ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {reviews.map((r, i) => (
                <article
                  key={r.id || i}
                  className="p-5 rounded-xl bg-[#140B08] border border-[#2A1B15] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#DFC18A]/15 border border-[#DFC18A]/35 flex items-center justify-center text-[#DFC18A] text-sm font-semibold shrink-0">
                        {String(r.profiles?.name || 'C')[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#FDF8F4]">
                          {r.profiles?.name || 'Verified Customer'}
                        </p>
                        {r.created_at && (
                          <p className="text-[10.5px] text-[#8E7B6F]">
                            {new Date(r.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        )}
                      </div>
                    </div>
                    <StarRow value={Math.round(Number(r.rating) || 0)} />
                  </div>
                  {r.comment && (
                    <p className="text-sm text-[#D6C9BC] font-light leading-relaxed">
                      {r.comment}
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="p-10 rounded-xl border border-dashed border-[#311F18] bg-[#120A07] text-center space-y-2">
              <p className="hero-serif-heading text-xl text-[#FDF8F4]">
                No Reviews Yet
              </p>
              <p className="text-xs text-[#9A877A] font-light">
                Be the first patron to share your thoughts on this drape.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
