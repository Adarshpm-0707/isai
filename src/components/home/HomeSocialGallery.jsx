import React from 'react';
import { Sparkles } from 'lucide-react';
import { LotusEmblem } from '../reusable/BrandLogo';
import ProductSectionHeader from '../reusable/ProductSectionHeader';
import {
  InstagramIcon,
  FacebookIcon,
  normalizeSocialUrl,
  isValidPlatformUrl,
} from '../reusable/SocialIcons';
import { getProductImage } from '../../utils/productHelpers';

export default function HomeSocialGallery({ products = [] }) {
  return (
    <section className="py-12 sm:py-16 lg:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#23140F] relative">
      <ProductSectionHeader
        badge="Follow Our Loom • Social Showcase"
        badgeIcon={Sparkles}
        title="As Seen on"
        titleAccent="Social"
        subtitle="Tap the image or the Instagram / Facebook icon beneath any saree to view the full post and styling reel."
      />

      {products.length === 0 ? (
        <div className="py-14 px-6 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-[#1A100C]/70 to-[#140C08]/90 border border-[#301F18] text-center max-w-xl mx-auto shadow-xl">
          <LotusEmblem className="w-9 h-9 text-[#DFC18A] mx-auto mb-3 opacity-80" />
          <h3 className="font-serif text-lg sm:text-xl text-[#FDF8F4]">
            Social Posts Coming Soon
          </h3>
          <p className="text-xs sm:text-sm text-[#A69385] mt-2 font-light max-w-md mx-auto">
            Add an Instagram or Facebook post URL when creating or editing a product in the admin dashboard to feature it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
          {products.map((product) => {
            const imageUrl = getProductImage(product);
            const instagramUrl = isValidPlatformUrl(product.instagram_url, 'instagram')
              ? normalizeSocialUrl(product.instagram_url)
              : '';
            const facebookUrl = isValidPlatformUrl(product.facebook_url, 'facebook')
              ? normalizeSocialUrl(product.facebook_url)
              : '';
            const primaryPostUrl = instagramUrl || facebookUrl;
            const labelBase = product.name || 'Isai Tarang Saree';

            return (
              <article key={product.id} className="group flex flex-col items-center">
                {/* Clean image-only card (no Instagram embed UI) */}
                <a
                  href={primaryPostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View ${labelBase} social post`}
                  className="block w-full aspect-[3/4] rounded-2xl overflow-hidden border border-[#DFC18A]/25 bg-[#160E0A] shadow-[0_12px_30px_rgba(0,0,0,0.55)] transition-all duration-300 group-hover:border-[#DFC18A]/70 group-hover:shadow-[0_16px_38px_rgba(0,0,0,0.7),0_0_20px_rgba(223,193,138,0.14)]"
                >
                  <img
                    src={imageUrl}
                    alt={labelBase}
                    loading="lazy"
                    className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </a>

                {/* Instagram & Facebook icons beneath the image */}
                <div className="mt-3 flex items-center justify-center gap-3">
                  {instagramUrl && (
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${labelBase} on Instagram`}
                      title="View on Instagram"
                      className="w-10 h-10 rounded-full bg-[#1A100C] border border-[#DFC18A]/35 text-[#EADFC9] hover:border-[#E1306C] hover:text-[#E1306C] hover:bg-[#E1306C]/10 flex items-center justify-center transition-all duration-300 shadow-md active:scale-95"
                    >
                      <InstagramIcon className="w-[18px] h-[18px]" />
                    </a>
                  )}

                  {facebookUrl && (
                    <a
                      href={facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${labelBase} on Facebook`}
                      title="View on Facebook"
                      className="w-10 h-10 rounded-full bg-[#1A100C] border border-[#DFC18A]/35 text-[#EADFC9] hover:border-[#1877F2] hover:text-[#1877F2] hover:bg-[#1877F2]/10 flex items-center justify-center transition-all duration-300 shadow-md active:scale-95"
                    >
                      <FacebookIcon className="w-[18px] h-[18px]" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
