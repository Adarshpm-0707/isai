/**
 * Static runway sprite sheet specifications, crop coordinates, and fallback
 * curated sarees for the Boutique Rail showcase.
 */

export const RAW_SHEETS = {
  side: "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261113_115504_3ab92758-5854-4a1c-85db-ff8efd929e86.png",
  front: "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261113_115743_54dc8c72-0be0-4858-bd0c-10ecb399c16c.png",
  back: "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261113_115613_7d45aea6-1bea-41ff-b878-72d7c8bcb9da.png",
};

export const SHEET_URLS = {
  side: `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(RAW_SHEETS.side)}&w=1360&q=85`,
  front: `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(RAW_SHEETS.front)}&w=1360&q=85`,
  back: `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(RAW_SHEETS.back)}&w=1360&q=85`,
};

export const MAISON_GARMENTS = [
  { k: 0, name: "Noir Tailored Blazer", desc: "Black single-breasted blazer", price: 690 },
  { k: 1, name: "Ivory Belted Trench", desc: "Long ivory trench", price: 690 },
  { k: 2, name: "Oxblood Silk Slip", desc: "Ankle-length slip, thin straps", price: 690 },
  { k: 3, name: "Taupe Wool Blazer", desc: "Tailored taupe wool blazer", price: 690 },
  { k: 4, name: "Champagne Bias Slip", desc: "Ankle length bias slip", price: 690 },
  { k: 5, name: "Pearl Silk Slip", desc: "Ivory silk slip", price: 690 },
  { k: 6, name: "Taupe Belted Trench", desc: "Belted taupe trench", price: 690 },
  { k: 7, name: "Oxblood Satin Gown", desc: "Floor length, fuller skirt", price: 690 },
];

export const CROPS = {
  0: { side: [44, 619, 185], front: [79, 552, 175], back: [76, 515, 176] },
  1: { side: [45, 860, 514], front: [76, 900, 511], back: [60, 890, 508] },
  2: { side: [45, 876, 834], front: [76, 913, 848], back: [60, 901, 845] },
  3: { side: [45, 606, 1169], front: [80, 550, 1179], back: [76, 520, 1180] },
  4: { side: [1024, 937, 177], front: [1024, 936, 177], back: [1026, 931, 175] },
  5: { side: [1024, 936, 511], front: [1024, 940, 513], back: [1026, 929, 508] },
  6: { side: [1024, 907, 825], front: [1024, 894, 851], back: [1024, 901, 845] },
  7: { side: [1024, 962, 1166], front: [1024, 938, 1185], back: [1024, 934, 1184] },
};

export const MAISON_ORDER = [0, 1, 2, 3, 4, 0, 5, 6, 7, 0, 4, 1, 2, 3, 5, 6, 7, 1, 4, 3];
export const TAG_ANGLES = [-5, 4, -3, 6, -4, 3, -6, 4, -3, 5];

export const CURATED_SAREES = [
  {
    id: 'saree-curated-1',
    name: 'Kanchipuram Crimson & Gold Zari Pure Silk',
    category: 'Kanchipuram',
    price: 18500,
    original_price: 24000,
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&q=80&w=800',
    description: 'Certified 100% pure mulberry silk woven with authentic 3-ply gold zari, adorned with traditional temple motifs.',
    stock: 8,
  },
  {
    id: 'saree-curated-2',
    name: 'Royal Emerald Bridal Kanjivaram Brocade',
    category: 'Bridal Silks',
    price: 26900,
    original_price: 35000,
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800',
    description: 'An heirloom bridal treasure bathed in rich emerald green luster, featuring heavy korvai weaving.',
    stock: 5,
  },
  {
    id: 'saree-curated-3',
    name: 'Varanasi Antique Kadwa Banarasi Handloom',
    category: 'Banarasi',
    price: 16200,
    original_price: 21500,
    image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=800',
    description: 'Handcrafted by Varanasi master weavers using the ancient kadwa brocade technique with delicate floral bootis.',
    stock: 6,
  },
  {
    id: 'saree-curated-4',
    name: 'Kuthampully Traditional Kasavu Handwoven Ivory',
    category: 'Kerala Kasavu',
    price: 6800,
    original_price: 9200,
    image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800',
    description: 'Sourced directly from the looms of Kuthampully, featuring unbleached pure cotton-silk with pure zari tissue border.',
    stock: 12,
  },
  {
    id: 'saree-curated-5',
    name: 'Midnight Navy Handwoven Tussar Silk Saree',
    category: 'Tussar Silk',
    price: 11400,
    original_price: 15000,
    image: 'https://images.unsplash.com/photo-1610030469854-b58cb53ec738?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&q=80&w=800',
    description: 'Textured wild tussar silk naturally dyed in midnight navy with kantha needlework and matte gold zari.',
    stock: 9,
  },
  {
    id: 'saree-curated-6',
    name: 'Temple Border Aubergine Pure Kanchipuram',
    category: 'Kanchipuram',
    price: 21000,
    original_price: 28000,
    image: 'https://images.unsplash.com/photo-1583391733975-dd28731b81fa?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=800',
    description: 'Deep royal aubergine silk body contrasted by a vibrant turmeric gold border with sacred gaja-singha motifs.',
    stock: 4,
  },
  {
    id: 'saree-curated-7',
    name: 'Champagne Shimmer Chanderi Tissue Silk',
    category: 'Chanderi',
    price: 9800,
    original_price: 13500,
    image: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&q=80&w=800',
    description: 'Weightless Chanderi tissue silk woven with fine gold gossamer threads and floral meenakari motifs.',
    stock: 10,
  },
  {
    id: 'saree-curated-8',
    name: 'Peacock Teal Organza Silk Saree with Zari',
    category: 'Organza',
    price: 12500,
    original_price: 16800,
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800',
    detail_image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&q=80&w=800',
    description: 'Airy sheer silk organza adorned with delicate scalloped gold borders and hand-embroidered bootis.',
    stock: 7,
  },
];
