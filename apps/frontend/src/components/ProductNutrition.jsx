import React from 'react';

const nutrients = [
  ['calories', 'Calories', 'kcal'],
  ['carbs', 'Carbohydrates', 'g'],
  ['protein', 'Protein', 'g'],
  ['fat', 'Fat', 'g'],
  ['fiber', 'Fibre', 'g'],
  ['sugar', 'Sugar', 'g'],
];
const notes = [
  ['vitamins', 'Vitamins'],
  ['minerals', 'Minerals'],
  ['storageTips', 'Storage instructions'],
];

export function nutritionInputs(product) {
  const nutrition = product.nutrition || {};
  return Object.fromEntries(
    [...nutrients, ...notes].map(([key, , unit]) => {
      const value = nutrition[key] ?? '';
      return [key, unit === 'g' ? String(value).replace(/\s*g$/i, '') : value];
    })
  );
}

export function nutritionPatch(values, original) {
  const patch = {};
  for (const [key, , unit] of [...nutrients, ...notes]) {
    const value = String(values[key] ?? '').trim();
    if (value === String(original[key] ?? '')) continue;
    patch[key] = value === '' ? null : unit ? Number(value) : value;
  }
  return patch;
}

export function NutritionFields({ form, setForm, servingSize = '100 g' }) {
  const input = 'mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-normal';
  const update = (key, value) =>
    setForm({ ...form, nutrition: { ...form.nutrition, [key]: value } });
  return (
    <fieldset className="space-y-3 font-bold text-stone-700">
      <div className="grid grid-cols-2 gap-3">
        {[
          ['variety', 'Fruit variety', 120],
          ['origin', 'Origin', 200],
        ].map(([key, label, max]) => (
          <label key={key}>
            {label}
            <input
              className={input}
              maxLength={max}
              value={form[key] || ''}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <details className="rounded-xl border border-stone-200 p-3">
        <summary className="cursor-pointer">
          Nutrition per {servingSize} and storage (optional)
        </summary>
        <p className="mt-2 font-normal">Leave unknown values blank.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {nutrients.map(([key, label, unit]) => (
            <label key={key}>
              {label} ({unit})
              <input
                type="number"
                min="0"
                step="any"
                className={input}
                value={form.nutrition?.[key] ?? ''}
                onChange={(e) => update(key, e.target.value)}
              />
            </label>
          ))}
          {notes.map(([key, label]) => (
            <label className="col-span-2" key={key}>
              {label}
              <textarea
                className={input}
                maxLength={key === 'storageTips' ? 1000 : 500}
                value={form.nutrition?.[key] ?? ''}
                onChange={(e) => update(key, e.target.value)}
              />
            </label>
          ))}
          <label className="col-span-2">
            Recommended shelf life (days)
            <input
              type="number"
              min="1"
              step="1"
              className={input}
              value={form.shelfLifeDays ?? ''}
              onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
            />
          </label>
        </div>
      </details>
    </fieldset>
  );
}

export default function ProductNutrition({ product }) {
  const info = product.nutrition || {};
  const rows = [
    ...nutrients,
    ...notes.slice(0, 2),
    ['vitaminC', 'Vitamin C'],
    ['potassium', 'Potassium'],
  ].filter(([key]) => info[key] != null && info[key] !== '');
  if (!rows.length && !info.storageTips && !product.shelfLifeDays && !info.highlights?.length)
    return null;
  return (
    <section className="space-y-3 rounded-2xl border border-emerald-200 bg-[#F6FAF7] p-4 text-xs">
      {rows.length > 0 && (
        <>
          <h4 className="font-bold text-green-900">Nutrition per {info.servingSize || '100 g'}</h4>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {rows.map(([key, label, unit]) => (
              <div key={key} className="rounded-xl bg-white p-2 break-words">
                <dt className="text-stone-600">{label}</dt>
                <dd className="font-bold">
                  {info[key]}
                  {unit && typeof info[key] === 'number' ? ' ' + unit : ''}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {info.highlights?.length > 0 && <p>{info.highlights.join(' · ')}</p>}
      {info.storageTips && (
        <p className="whitespace-pre-wrap break-words">
          <strong>Storage instructions</strong> {info.storageTips}
        </p>
      )}
      {product.shelfLifeDays > 0 && (
        <p>
          <strong>Recommended shelf life</strong> {product.shelfLifeDays}{' '}
          {product.shelfLifeDays === 1 ? 'day' : 'days'}
        </p>
      )}
    </section>
  );
}
