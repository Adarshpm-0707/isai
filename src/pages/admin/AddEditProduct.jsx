import React from 'react';
import useAddEditProduct from '../../hooks/useAddEditProduct';
import SectionHeading from '../../components/reusable/SectionHeading';
import ProductFormCategory from '../../components/admin/products/ProductFormCategory';
import ProductFormPricing from '../../components/admin/products/ProductFormPricing';
import ProductFormShipping from '../../components/admin/products/ProductFormShipping';
import ProductFormImages from '../../components/admin/products/ProductFormImages';
import ProductFormColor from '../../components/admin/products/ProductFormColor';
import ProductFormSocialLinks from '../../components/admin/products/ProductFormSocialLinks';
import { ArrowLeft, Save, Info } from 'lucide-react';

export default function AddEditProduct() {
  const {
    id,
    isEdit,
    loading,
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
  } = useAddEditProduct();

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 text-[#F5E6BE] font-sans">
      <div>
        <button
          onClick={() => navigate('/admin/products')}
          type="button"
          className="inline-flex items-center text-[#D4AF37] hover:text-[#FFD54F] font-sans text-xs uppercase tracking-widest font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Inventory
        </button>
      </div>

      <SectionHeading
        title={isEdit ? 'Modify Product Details' : 'Add New Product'}
        subtitle="Configure pricing, stock index, category attributes, and media"
        align="left"
      />

      {error && (
        <div className="bg-red-950/60 border border-red-500/40 text-red-300 p-4 rounded-xl flex items-start gap-2.5 font-sans text-xs shadow-lg">
          <Info className="w-5 h-5 flex-shrink-0 text-red-400" />
          <p className="font-medium leading-normal">{error}</p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#0F131C] border border-[#D4AF37]/35 p-4 sm:p-6 md:p-8 rounded-2xl space-y-6 shadow-2xl text-[#F5E6BE]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-xs font-sans">
          {/* Product Name */}
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
              Product Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
              placeholder="e.g. Royal Varanasi Katan Silk Saree"
              required
            />
          </div>

          {/* Category Selector + Add New Option */}
          <ProductFormCategory
            category={category}
            categoriesList={categoriesList}
            isCreatingNewCategory={isCreatingNewCategory}
            setIsCreatingNewCategory={setIsCreatingNewCategory}
            newCategoryName={newCategoryName}
            setNewCategoryName={setNewCategoryName}
            onCategorySelectChange={handleCategorySelectChange}
          />

          {/* Pricing & Stock Fields */}
          <ProductFormPricing
            stock={stock}
            setStock={setStock}
            price={price}
            setPrice={setPrice}
            discountPrice={discountPrice}
            setDiscountPrice={setDiscountPrice}
            cost={cost}
            setCost={setCost}
          />

          <ProductFormShipping
            sku={sku}
            setSku={setSku}
            onAutoGenerateSku={handleAutoGenerateSku}
            hsn={hsn}
            setHsn={setHsn}
            weight={weight}
            setWeight={setWeight}
            length={length}
            setLength={setLength}
            width={width}
            setWidth={setWidth}
            height={height}
            setHeight={setHeight}
          />

          {/* Description */}
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block uppercase font-bold text-[#D4AF37] tracking-wider">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full bg-[#161B26] border border-[#D4AF37]/35 rounded-lg px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#D4AF37]"
              placeholder="Product overview, fabric specifications, weave details, and blouse piece information..."
            />
          </div>

          {/* Product Images */}
          <ProductFormImages
            images={images}
            uploadingIndex={uploadingIndex}
            onImageChange={handleImageChange}
            onFileUpload={handleFileUpload}
          />

          {/* Product Colour Picker & Linked Variants */}
          <ProductFormColor
            colorName={colorName}
            setColorName={setColorName}
            colorHex={colorHex}
            setColorHex={setColorHex}
            colorGroup={colorGroup}
            setColorGroup={setColorGroup}
            existingProducts={existingProducts}
            currentProductId={id}
            linkProductId={linkProductId}
            onSelectLinkProduct={handleSelectLinkProduct}
          />

          {/* Social Media Post Links */}
          <ProductFormSocialLinks
            instagramUrl={instagramUrl}
            setInstagramUrl={setInstagramUrl}
            facebookUrl={facebookUrl}
            setFacebookUrl={setFacebookUrl}
          />
        </div>

        <div className="pt-6 border-t border-[#D4AF37]/25 flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-6 py-3 rounded-lg font-bold text-xs uppercase tracking-wider transition-all bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#090B10] hover:brightness-110 flex items-center justify-center gap-2 shadow-xl cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{loading ? 'Saving...' : 'Save Product'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
