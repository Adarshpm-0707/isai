import { getSupabaseClient } from '../lib/supabaseClient';

const REVIEWS_TABLE = 'customer_review_images';
const STORAGE_BUCKET = 'products';
const STORAGE_FOLDER = 'reviews';

function withTimeout(promise, ms = 10000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Database request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function isSafeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function compressToJpegBlob(file, { maxWidth = 1000, maxHeight = 1200, quality = 0.82 } = {}) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.fillStyle = '#120B09';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

function dispatchReviewsUpdated(reviews) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('isai:customer_reviews_updated', { detail: reviews })
    );
  }
}

export const customerReviewService = {
  async getReviews() {
    const { data, error } = await withTimeout(
      getSupabaseClient()
        .from(REVIEWS_TABLE)
        .select('id, image_url, storage_path, created_at')
        .order('created_at', { ascending: false }),
      10000
    );

    if (error) {
      throw new Error(error.message || 'Failed to load customer reviews from database.');
    }

    return (Array.isArray(data) ? data : []).filter((item) => item && isSafeImageUrl(item.image_url));
  },

  async uploadAndCreateReview(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      throw new Error('Please select a valid image file (JPG, PNG, or WebP).');
    }

    const client = getSupabaseClient();
    const optimizedBlob = await compressToJpegBlob(file);
    const isJpeg = optimizedBlob?.type === 'image/jpeg';
    const rawExt = file.name ? file.name.split('.').pop()?.toLowerCase() : 'jpg';
    const safeExt = isJpeg ? 'jpg' : ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg';
    const randomPart = Math.random().toString(36).slice(2, 10);
    const storagePath = `${STORAGE_FOLDER}/review_${Date.now()}_${randomPart}.${safeExt}`;

    // 1. Upload image directly to Supabase Storage
    const { error: uploadError } = await withTimeout(
      client.storage.from(STORAGE_BUCKET).upload(storagePath, optimizedBlob, {
        contentType: isJpeg ? 'image/jpeg' : file.type,
        cacheControl: '31536000',
        upsert: false,
      }),
      15000
    );

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const { data: publicUrlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
    const imageUrl = publicUrlData?.publicUrl;

    if (!isSafeImageUrl(imageUrl)) {
      await client.storage.from(STORAGE_BUCKET).remove([storagePath]).catch(() => {});
      throw new Error('Could not generate a public URL for the uploaded image.');
    }

    // 2. Insert image record directly into Supabase database
    const { data, error: insertError } = await withTimeout(
      client
        .from(REVIEWS_TABLE)
        .insert({
          image_url: imageUrl,
          storage_path: storagePath,
        })
        .select('id, image_url, storage_path, created_at')
        .single(),
      10000
    );

    if (insertError) {
      // Clean up orphaned storage file if DB insert fails
      await client.storage.from(STORAGE_BUCKET).remove([storagePath]).catch(() => {});
      throw new Error(`Database save failed: ${insertError.message}`);
    }

    dispatchReviewsUpdated(null);
    return data;
  },

  async deleteReview(review) {
    const id = typeof review === 'object' ? review?.id : review;
    const storagePath = typeof review === 'object' ? review?.storage_path : null;
    if (!id) throw new Error('Review image ID is missing.');

    const client = getSupabaseClient();

    // 1. Delete row directly from Supabase database
    const { error: deleteError } = await withTimeout(
      client.from(REVIEWS_TABLE).delete().eq('id', id),
      10000
    );

    if (deleteError) {
      throw new Error(`Database delete failed: ${deleteError.message}`);
    }

    // 2. Also remove the underlying image file from Supabase Storage
    if (storagePath) {
      await withTimeout(
        client.storage.from(STORAGE_BUCKET).remove([storagePath]),
        10000
      ).catch((err) => {
        console.warn('Storage file cleanup notice:', err?.message);
      });
    }

    dispatchReviewsUpdated(null);
    return true;
  },
};
