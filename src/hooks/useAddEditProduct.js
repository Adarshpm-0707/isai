import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { categoryService } from '../services/categoryService';
import { productService } from '../services/productService';
import { adminLogService } from '../services/adminLogService';
import { normalizeSocialUrl, isValidPlatformUrl } from '../components/reusable/SocialIcons';
import { normalizeHexColor, slugifyColorGroup } from '../utils/colorHelpers';
import { generateProductSku } from '../utils/skuHelpers';

export default function useAddEditProduct() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('');
  const [sku, setSku] = useState('');
  const [hsn, setHsn] = useState('');
  const [weight, setWeight] = useState('');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');

  // Category state
  const [categoriesList, setCategoriesList] = useState([]);
  const [category, setCategory] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [images, setImages] = useState(['', '', '']);
  const [uploadingIndex, setUploadingIndex] = useState(null);
  const [instagramUrl, setInstagramUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');

  // Colour picker & linked colour-variant group state
  const [colorName, setColorName] = useState('');
  const [colorHex, setColorHex] = useState('');
  const [colorGroup, setColorGroup] = useState('');
  const [linkProductId, setLinkProductId] = useState('');
  const [existingProducts, setExistingProducts] = useState(() =>
    productService.getLocalProducts()
  );

  // Load existing products for linking colour variants
  useEffect(() => {
    let active = true;
    const loadExisting = async () => {
      try {
        const res = await productService.getProducts({ limit: 200 });
        if (active && Array.isArray(res?.products)) {
          setExistingProducts(res.products);
        }
      } catch {
        // Fallback stays as local products
      }
    };
    loadExisting();
    return () => {
      active = false;
    };
  }, []);

  // Load existing categories from DB/persistent store
  const loadCategories = useCallback(async () => {
    try {
      const data = await categoryService.getCategories();
      if (Array.isArray(data)) {
        setCategoriesList(data);
        if (data.length > 0) {
          if (!isEdit && !category) {
            setCategory(data[0].name);
            setCategoryId(data[0].id);
          }
        } else {
          setIsCreatingNewCategory(true);
        }
      }
    } catch (err) {
      console.warn('Could not load categories:', err);
      setIsCreatingNewCategory(true);
    }
  }, [isEdit, category]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (isEdit) {
      const loadProduct = async () => {
        setFetching(true);
        setError(null);
        try {
          const data = await productService.getProductById(id);
          if (data) {
            setName(data.name || '');
            setDescription(data.description || '');
            setPrice(data.price || '');
            setDiscountPrice(data.discount_price || '');
            setCost(data.cost || '');
            setStock(data.stock || 0);
            setSku(data.sku || '');
            setHsn(data.hsn || '');
            setWeight(data.weight ?? '');
            setLength(data.length ?? '');
            setWidth(data.width ?? '');
            setHeight(data.height ?? '');
            setCategory(data.category || '');
            setCategoryId(data.category_id || null);
            const dbImages = data.images || [];
            setImages([dbImages[0] || '', dbImages[1] || '', dbImages[2] || '']);
            setInstagramUrl(data.instagram_url || '');
            setFacebookUrl(data.facebook_url || '');
            setColorName(data.color_name || '');
            setColorHex(data.color_hex || '');
            setColorGroup(data.color_group || '');
          }
        } catch (err) {
          console.error('Failed to load product:', err);
          setError('Failed to fetch product details: ' + err.message);
        } finally {
          setFetching(false);
        }
      };

      loadProduct();
    }
  }, [id, isEdit]);

  const handleCategorySelectChange = useCallback(
    (e) => {
      const val = e.target.value;
      if (val === '__NEW_CATEGORY__') {
        setIsCreatingNewCategory(true);
        setCategory('');
        setCategoryId(null);
      } else {
        setIsCreatingNewCategory(false);
        setCategory(val);
        const matched = categoriesList.find((c) => c.name.toLowerCase() === val.toLowerCase());
        setCategoryId(matched ? matched.id : null);
      }
    },
    [categoriesList]
  );

  const handleAutoGenerateSku = useCallback(() => {
    setSku(generateProductSku(name, id));
  }, [name, id]);

  const handleImageChange = useCallback((index, value) => {
    setImages((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  }, []);

  const handleSelectLinkProduct = useCallback(
    (selectedId) => {
      setLinkProductId(selectedId);
      if (!selectedId) return;
      const target = existingProducts.find((p) => String(p.id) === String(selectedId));
      if (!target) return;
      const nextGroup =
        slugifyColorGroup(target.color_group) ||
        slugifyColorGroup(target.name) ||
        `group-${String(target.id).slice(0, 8)}`;
      setColorGroup(nextGroup);
    },
    [existingProducts]
  );

  const handleFileUpload = useCallback(
    async (index, file) => {
      if (!file) return;
      setUploadingIndex(index);
      setError(null);
      try {
        const publicUrl = await productService.uploadProductImage(file);
        handleImageChange(index, publicUrl);
      } catch (err) {
        console.error('File upload error:', err);
        setError(err.message || 'File upload failed');
      } finally {
        setUploadingIndex(null);
      }
    },
    [handleImageChange]
  );

  const handleSubmit = useCallback(
    async (e) => {
      if (e?.preventDefault) e.preventDefault();
      setLoading(true);
      setError(null);

      let targetCategory = category.trim();
      let targetCategoryId = categoryId;

      if (isCreatingNewCategory) {
        targetCategory = newCategoryName.trim();
        if (!targetCategory) {
          setError('Please enter a name for the new category');
          setLoading(false);
          return;
        }

        const existing = categoriesList.find(
          (c) => c.name.toLowerCase() === targetCategory.toLowerCase()
        );

        if (existing) {
          targetCategoryId = existing.id;
          targetCategory = existing.name;
        } else {
          try {
            const newCat = await categoryService.createCategory({
              name: targetCategory,
            });
            if (newCat) {
              targetCategoryId = newCat.id;
              targetCategory = newCat.name;
            }
          } catch (catErr) {
            console.warn('Notice saving new category record:', catErr);
          }
        }
      }

      if (!targetCategory) {
        setError('Please select or specify a category');
        setLoading(false);
        return;
      }

      const trimmedInstagram = instagramUrl.trim();
      const trimmedFacebook = facebookUrl.trim();

      if (trimmedInstagram && !isValidPlatformUrl(trimmedInstagram, 'instagram')) {
        setError('Please enter a valid Instagram post URL (e.g. https://www.instagram.com/p/...)');
        setLoading(false);
        return;
      }

      if (trimmedFacebook && !isValidPlatformUrl(trimmedFacebook, 'facebook')) {
        setError('Please enter a valid Facebook post URL (e.g. https://www.facebook.com/...)');
        setLoading(false);
        return;
      }

      const trimmedColorName = colorName.trim();
      const rawColorHex = colorHex.trim();
      let finalColorHex = null;
      if (rawColorHex) {
        finalColorHex = normalizeHexColor(rawColorHex);
        if (!finalColorHex) {
          setError('Please enter a valid hex colour code (e.g. #9B111E)');
          setLoading(false);
          return;
        }
      }

      const linkedProduct = linkProductId
        ? existingProducts.find((p) => String(p.id) === String(linkProductId))
        : null;

      let finalColorGroup = slugifyColorGroup(colorGroup) || null;
      if (linkedProduct && !finalColorGroup) {
        finalColorGroup =
          slugifyColorGroup(linkedProduct.color_group) ||
          slugifyColorGroup(linkedProduct.name) ||
          `group-${String(linkedProduct.id).slice(0, 8)}`;
      }
      // If a colour is picked without linking yet, still allow grouping later cleanly
      const cleanedImages = images.map((img) => img.trim()).filter(Boolean);
      const productPayload = {
        name: name.trim(),
        description: description.trim(),
        price: parseFloat(price) || 0,
        discount_price: discountPrice ? parseFloat(discountPrice) : null,
        cost: cost ? parseFloat(cost) : 0,
        stock: parseInt(stock) || 0,
        sku: sku.trim() || generateProductSku(name.trim(), id),
        hsn: hsn.trim() || null,
        weight: weight !== '' && Number(weight) > 0 ? parseFloat(weight) : null,
        length: length !== '' && Number(length) > 0 ? parseFloat(length) : null,
        width: width !== '' && Number(width) > 0 ? parseFloat(width) : null,
        height: height !== '' && Number(height) > 0 ? parseFloat(height) : null,
        category: targetCategory,
        category_id: targetCategoryId || null,
        images: cleanedImages.length > 0 ? cleanedImages : null,
        instagram_url: trimmedInstagram ? normalizeSocialUrl(trimmedInstagram) : null,
        facebook_url: trimmedFacebook ? normalizeSocialUrl(trimmedFacebook) : null,
        color_name: trimmedColorName || null,
        color_hex: finalColorHex,
        color_group: finalColorGroup,
      };

      try {
        // Also stamp the shared color_group onto the linked product if it did not have one yet
        if (linkedProduct && finalColorGroup && slugifyColorGroup(linkedProduct.color_group) !== finalColorGroup) {
          await productService.updateProduct(linkedProduct.id, {
            color_group: finalColorGroup,
          });
        }

        if (isEdit) {
          await productService.updateProduct(id, productPayload);
          adminLogService.logAction('UPDATE_PRODUCT', 'products', id, productPayload).catch(() => {});
        } else {
          const res = await productService.createProduct(productPayload);
          adminLogService.logAction('CREATE_PRODUCT', 'products', res.id, productPayload).catch(() => {});
        }
        navigate('/admin/products');
      } catch (err) {
        console.error('Form submit failed:', err);
        setError('Save notice: ' + err.message);
      } finally {
        setLoading(false);
      }
    },
    [
      category,
      categoryId,
      isCreatingNewCategory,
      newCategoryName,
      categoriesList,
      images,
      instagramUrl,
      facebookUrl,
      colorName,
      colorHex,
      colorGroup,
      linkProductId,
      existingProducts,
      name,
      description,
      price,
      discountPrice,
      cost,
      stock,
      sku,
      hsn,
      weight,
      length,
      width,
      height,
      isEdit,
      id,
      navigate,
    ]
  );

  return {
    id,
    isEdit,
    loading,
    fetching,
    error,
    name,
    setName,
    description,
    setDescription,
    price,
    setPrice,
    discountPrice,
    setDiscountPrice,
    cost,
    setCost,
    stock,
    setStock,
    sku,
    setSku,
    handleAutoGenerateSku,
    hsn,
    setHsn,
    weight,
    setWeight,
    length,
    setLength,
    width,
    setWidth,
    height,
    setHeight,
    categoriesList,
    category,
    isCreatingNewCategory,
    setIsCreatingNewCategory,
    newCategoryName,
    setNewCategoryName,
    images,
    uploadingIndex,
    instagramUrl,
    setInstagramUrl,
    facebookUrl,
    setFacebookUrl,
    colorName,
    setColorName,
    colorHex,
    setColorHex,
    colorGroup,
    setColorGroup,
    existingProducts,
    linkProductId,
    handleSelectLinkProduct,
    handleCategorySelectChange,
    handleImageChange,
    handleFileUpload,
    handleSubmit,
    navigate,
  };
}

