import React, { useState, useEffect, useCallback } from 'react';
import SectionHeading from '../../components/reusable/SectionHeading';
import { customerReviewService } from '../../services/customerReviewService';
import { adminLogService } from '../../services/adminLogService';
import { Upload, Trash2, CheckCircle2, AlertCircle, Image as ImageIcon, Eye, X } from 'lucide-react';

export default function ManageReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadProgress, setUploadProgress] = useState(null); // { done, total }
  const [deletingId, setDeletingId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [previewReview, setPreviewReview] = useState(null);

  const uploading = uploadProgress !== null;

  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message });
  }, []);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await customerReviewService.getReviews();
      setReviews(data);
    } catch (err) {
      showFeedback(
        'error',
        err?.message || 'Could not load customer review images from Supabase database.'
      );
    } finally {
      setLoading(false);
    }
  }, [showFeedback]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const processFiles = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []).filter((f) => f?.type?.startsWith('image/'));
      if (files.length === 0) {
        showFeedback('error', 'Please select valid image files (JPG, PNG, WebP).');
        return;
      }

      setUploadProgress({ done: 0, total: files.length });
      setFeedback(null);

      let uploadedCount = 0;
      const errors = [];

      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          try {
            const created = await customerReviewService.uploadAndCreateReview(file);
            setReviews((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
            adminLogService
              .logAction('CREATE_REVIEW', 'customer_review_images', created.id, {
                id: created.id,
                image_url: created.image_url,
              })
              .catch(() => {});
            uploadedCount += 1;
          } catch (err) {
            errors.push(`${file.name}: ${err?.message || 'Upload failed'}`);
          }
          setUploadProgress({ done: i + 1, total: files.length });
        }

        if (errors.length > 0 && uploadedCount > 0) {
          showFeedback(
            'error',
            `Saved ${uploadedCount} image(s) to database, but ${errors.length} failed (${errors[0]}).`
          );
        } else if (errors.length > 0) {
          showFeedback('error', `Upload failed: ${errors[0]}`);
        } else {
          showFeedback(
            'success',
            uploadedCount === 1
              ? 'Customer review image saved to database and now showing on the Home page.'
              : `${uploadedCount} customer review images saved to database and now showing on the Home page.`
          );
        }
      } finally {
        setUploadProgress(null);
      }
    },
    [showFeedback]
  );

  const handleFileInput = (e) => {
    const files = e.target.files;
    if (files?.length) {
      processFiles(files);
    }
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (!uploading && e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleDelete = async (review) => {
    setDeletingId(review.id);
    setFeedback(null);
    try {
      await customerReviewService.deleteReview(review);
      setReviews((prev) => prev.filter((r) => r.id !== review.id));
      adminLogService
        .logAction('DELETE_REVIEW', 'customer_review_images', review.id, { id: review.id })
        .catch(() => {});
      showFeedback('success', 'Customer review image deleted from database.');
    } catch (err) {
      showFeedback('error', err?.message || 'Failed to delete review image from database.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 text-[#F5E6BE] font-sans">
      <SectionHeading
        title="Customer Reviews"
        subtitle="Upload multiple customer review images saved directly in Supabase and shown on the Home page"
        align="left"
      />

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-start gap-3 text-xs font-sans shadow-lg border transition-all ${
            feedback.type === 'error'
              ? 'bg-red-950/80 border-red-500/50 text-red-200'
              : 'bg-[#0F131C] border-[#D4AF37]/50 text-[#F5E6BE]'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
          )}
          <span className="font-semibold leading-relaxed">{feedback.message}</span>
        </div>
      )}

      {/* Multi-Image Drag & Drop Upload Card */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`block cursor-pointer bg-[#0F131C] border-2 border-dashed p-8 sm:p-12 rounded-2xl shadow-2xl transition-all text-center ${
          isDragging
            ? 'border-[#D4AF37] bg-[#161C2A] scale-[1.01]'
            : 'border-[#D4AF37]/40 hover:border-[#D4AF37] hover:bg-[#141925]'
        }`}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileInput}
          disabled={uploading}
          className="hidden"
        />
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#161B26] border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
            <Upload className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="font-sans text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">
              {uploading
                ? `Uploading ${uploadProgress.done} of ${uploadProgress.total}...`
                : 'Upload Customer Review Images'}
            </p>
            <p className="text-xs text-[#A1A1AA]">
              Drag &amp; drop multiple images here, or click to select from your device
            </p>
          </div>
          <span className="mt-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#090B10] px-5 py-2.5 rounded-lg font-sans text-xs uppercase tracking-wider font-bold shadow-xl">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Saving to Database...' : 'Add More Images'}</span>
          </span>
        </div>
      </label>

      {/* Uploaded Reviews Grid */}
      <div className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-6 rounded-2xl shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-sans text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">
            Database Review Images ({reviews.length})
          </h3>
          {loading && <span className="text-[11px] text-[#A1A1AA]">Loading from database...</span>}
        </div>

        {loading ? (
          <div className="py-14 text-center text-xs text-[#A1A1AA]">
            Loading customer review images...
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-14 text-center border border-dashed border-[#D4AF37]/25 rounded-xl space-y-2">
            <ImageIcon className="w-8 h-8 text-[#D4AF37]/60 mx-auto" />
            <p className="text-sm font-medium text-[#FFFFFF]">No review images in database yet</p>
            <p className="text-xs text-[#A1A1AA]">
              Upload customer feedback photos or screenshots above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="group relative rounded-xl overflow-hidden bg-[#161B26] border border-[#D4AF37]/25 hover:border-[#D4AF37]/70 transition-all shadow-md"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-[#0A0D14]">
                  <img
                    src={review.image_url}
                    alt="Customer review"
                    loading="lazy"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="p-2 flex items-center justify-end gap-1.5 bg-[#0D1017] border-t border-[#D4AF37]/15">
                  <button
                    type="button"
                    onClick={() => setPreviewReview(review)}
                    aria-label="Preview review image"
                    className="p-1.5 rounded-lg text-[#D4AF37] hover:bg-[#161B26] transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(review)}
                    disabled={deletingId === review.id}
                    aria-label="Delete review image from database"
                    className="p-1.5 rounded-lg text-red-400 hover:bg-red-950/50 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preview Lightbox */}
      {previewReview && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewReview(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-2xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewReview(null)}
              aria-label="Close preview"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-[#0F131C] border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#090B10] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewReview.image_url}
              alt="Customer review"
              className="max-h-[82vh] max-w-[90vw] object-contain rounded-xl border border-[#D4AF37]/40 bg-[#090B10]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
