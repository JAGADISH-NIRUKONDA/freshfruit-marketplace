import React, { useEffect, useState } from 'react';
import { sellerApi } from '../services/sellerApi';

function Preview({ image }) {
  const [src, setSrc] = useState(image.url);
  useEffect(() => {
    if (!image.file) return;
    const url = URL.createObjectURL(image.file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [image.file]);
  return (
    <img
      className="h-20 w-full rounded-lg object-cover"
      src={src}
      alt={image.file?.name || 'Product preview'}
    />
  );
}

export default function ProductImages({ images, onChange, onError }) {
  function select(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (files.length + images.length > 5) return onError('Choose up to five images in total.');
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          !file.size ||
          file.size > 5 * 1024 * 1024
      )
    ) {
      return onError('Choose JPG, PNG or WebP images up to 5 MB each.');
    }
    onError('');
    onChange([...images, ...files.map((file) => ({ file, key: crypto.randomUUID() }))]);
  }

  return (
    <div className="space-y-2">
      <label className="block font-bold">
        Product images ({images.length}/5)
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={select}
          disabled={images.length >= 5}
          className="mt-2 block w-full file:rounded-lg file:border-0 file:bg-green-100 file:p-2"
        />
      </label>
      <p>JPG, PNG or WebP · 5 MB each. Images are uploaded when you save.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {images.map((image, index) => {
          const others = images.filter((item) => item !== image);
          return (
            <div className="space-y-1 text-center" key={image._id || image.key}>
              <Preview image={image} />
              <button
                type="button"
                className="block w-full font-bold text-green-800"
                disabled={!index}
                onClick={() => onChange([image, ...others])}
              >
                {index ? 'Make primary' : 'Primary'}
              </button>
              <button type="button" className="text-red-700" onClick={() => onChange(others)}>
                Remove
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export async function saveImages(product, selected, progress) {
  let stored = product.images || [];
  const desired = [...selected];
  const uploads = desired.filter((item) => item.file);
  const deletions = stored.filter((item) => !desired.some((next) => next._id === item._id));
  for (const [index, item] of uploads.entries()) {
    const onProgress = (percent) =>
      progress(`Uploading image ${index + 1} of ${uploads.length} · ${percent}%`);
    onProgress(0);
    stored = await sellerApi.changeProductImage(product.id, {
      file: item.file,
      remove: deletions.shift()?._id,
      onProgress,
    });
    desired[desired.indexOf(item)] = stored[stored.length - 1];
  }
  for (const image of deletions) {
    progress('Removing image…');
    stored = await sellerApi.changeProductImage(product.id, { remove: image._id });
  }
  if (desired.length && stored[0]._id !== desired[0]._id) {
    progress('Setting primary image…');
    stored = await sellerApi.changeProductImage(product.id, { primary: desired[0]._id });
  }
  return { ...product, images: stored, image: stored[0]?.url };
}
