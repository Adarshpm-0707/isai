import React from 'react';
import { ExternalLink } from 'lucide-react';
import { InstagramIcon, FacebookIcon, normalizeSocialUrl, isValidPlatformUrl } from '../../reusable/SocialIcons';

export default function ProductFormSocialLinks({
  instagramUrl,
  setInstagramUrl,
  facebookUrl,
  setFacebookUrl,
}) {
  const validInstagramUrl = isValidPlatformUrl(instagramUrl, 'instagram')
    ? normalizeSocialUrl(instagramUrl)
    : '';
  const validFacebookUrl = isValidPlatformUrl(facebookUrl, 'facebook')
    ? normalizeSocialUrl(facebookUrl)
    : '';

  return (
    <div className="sm:col-span-2 space-y-4 pt-4 border-t border-[#D4AF37]/25">
      <div className="space-y-1">
        <h4 className="font-sans text-sm font-bold text-[#FFFFFF] uppercase tracking-wider">
          Social Media Post Links (Optional)
        </h4>
        <p className="text-[11px] text-[#A1A1AA]">
          Add an Instagram or Facebook post URL to feature this saree&apos;s clean product photo in the Home page social gallery (no Instagram UI frame).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Instagram Post URL */}
        <div className="space-y-1.5 bg-[#161B26]/40 p-3.5 rounded-xl border border-[#D4AF37]/20">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="product-instagram-url"
              className="flex items-center gap-2 uppercase font-bold text-[#D4AF37] tracking-wider text-xs"
            >
              <InstagramIcon className="w-4 h-4 text-[#E1306C]" />
              <span>Instagram Post URL</span>
            </label>
            {validInstagramUrl && (
              <a
                href={validInstagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#E1306C] hover:underline"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <input
            id="product-instagram-url"
            type="text"
            inputMode="url"
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-3.5 py-2.5 text-xs text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="https://www.instagram.com/p/..."
          />
        </div>

        {/* Facebook Post URL */}
        <div className="space-y-1.5 bg-[#161B26]/40 p-3.5 rounded-xl border border-[#D4AF37]/20">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="product-facebook-url"
              className="flex items-center gap-2 uppercase font-bold text-[#D4AF37] tracking-wider text-xs"
            >
              <FacebookIcon className="w-4 h-4 text-[#1877F2]" />
              <span>Facebook Post URL</span>
            </label>
            {validFacebookUrl && (
              <a
                href={validFacebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#60A5FA] hover:underline"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <input
            id="product-facebook-url"
            type="text"
            inputMode="url"
            value={facebookUrl}
            onChange={(e) => setFacebookUrl(e.target.value)}
            className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-3.5 py-2.5 text-xs text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
            placeholder="https://www.facebook.com/..."
          />
        </div>
      </div>
    </div>
  );
}
