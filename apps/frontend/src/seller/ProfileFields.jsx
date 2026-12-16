import React from 'react';

export default function ProfileFields({ fields, editing }) {
  return (
    <>
      {fields.map(([name, label, value, type = 'text']) => {
        const Field = type === 'textarea' ? 'textarea' : 'input';
        return (
          <div
            key={name}
            className={['bio', 'certifications'].includes(name) ? 'sm:col-span-2' : ''}
          >
            <label htmlFor={name} className="block text-xs font-bold text-stone-600 mb-1">
              {label}
            </label>
            {editing ? (
              <Field
                id={name}
                name={name}
                type={Field === 'input' ? type : undefined}
                defaultValue={value || ''}
                required={name !== 'certifications'}
                className="w-full rounded-xl border border-stone-300 p-2 focus:outline-green-600"
              />
            ) : (
              <p className="whitespace-pre-wrap break-words">{value || 'Not provided'}</p>
            )}
          </div>
        );
      })}
    </>
  );
}
