import React, { useEffect, useState } from 'react';
import { sellerApi } from '../services/sellerApi';

const categories = [
  ['business-registration', 'Business registration'],
  ['identity-proof', 'Identity proof'],
  ['food-safety-licence', 'Food safety licence (if applicable)'],
];

const colors = {
  PENDING: 'bg-amber-50 text-amber-800',
  VERIFIED: 'bg-green-50 text-green-800',
  REJECTED: 'bg-red-50 text-red-800',
};

function Preview({ blob, title }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [blob]);
  if (!url) return null;
  return (
    <div className="mt-4">
      {blob.type === 'application/pdf' ? (
        <iframe className="h-96 w-full" src={url} title={title} />
      ) : (
        <img className="max-h-96 max-w-full rounded-xl" src={url} alt={title} />
      )}
      <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
        Open in new tab
      </a>
    </div>
  );
}

export default function SellerDocuments({ onStatusChange }) {
  const [files, setFiles] = useState(null);
  const [busy, setBusy] = useState('loading');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);

  async function load() {
    setBusy('loading');
    setFiles(null);
    setError('');
    try {
      setFiles(await sellerApi.documents());
      onStatusChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function request(kind, revision, file) {
    setPreview(null);
    setError('');
    if (!file && preview?.kind === kind) return;
    if (file?.size > 5 * 1024 * 1024) return setError('Maximum file size is 5 MB.');
    setBusy(file ? 'Uploading...' : 'Opening preview...');
    try {
      const data = await sellerApi.documents(file ? kind : revision, file);
      if (file) {
        setFiles((prev) => [...prev.filter((item) => item.kind !== kind), data]);
        onStatusChange();
      } else setPreview({ kind, blob: data });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="max-w-3xl rounded-3xl border border-stone-200 bg-white p-6 text-sm">
      <div className="flex justify-between gap-3">
        <h2 className="text-lg font-black">Seller documents</h2>
        <button
          disabled={!!busy}
          className="font-bold text-green-800"
          onClick={() => {
            setPreview(null);
            load();
          }}
        >
          Refresh status
        </button>
      </div>
      <p className="mt-2 mb-5 text-stone-600">
        PDF, JPG or PNG, up to 5 MB each. Replacing a document starts a new review.
      </p>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {busy && <p role="status">{busy === 'loading' ? 'Loading documents...' : busy}</p>}
      {files &&
        categories.map(([kind, label]) => {
          const doc = files.find((item) => item.kind === kind);
          const action = !doc ? 'Upload' : doc.status === 'REJECTED' ? 'Resubmit' : 'Replace';
          return (
            <article key={kind} className="border-t border-stone-200 py-5">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-bold">{label}</h3>
                <span
                  role="status"
                  className={`rounded-full px-3 py-1 text-xs font-bold ${colors[doc?.status] || 'bg-stone-100'}`}
                >
                  {doc?.status || 'Not uploaded'}
                </span>
              </div>
              {doc?.reason && (
                <p className="mt-2 break-words text-red-700">Reason for rejection — {doc.reason}</p>
              )}
              <div className="mt-3 flex gap-4 items-center">
                <label className="relative cursor-pointer rounded-full bg-green-700 px-4 py-2 font-bold text-white focus-within:ring-2 focus-within:ring-green-900">
                  {action}
                  <input
                    className="sr-only"
                    type="file"
                    aria-label={action + ' ' + label}
                    accept="application/pdf,image/jpeg,image/png"
                    disabled={!!busy}
                    onChange={(event) => {
                      const file = event.target.files[0];
                      event.target.value = '';
                      if (file) request(kind, doc?.revision, file);
                    }}
                  />
                </label>
                {doc && (
                  <button
                    disabled={!!busy}
                    className="font-bold text-green-800"
                    onClick={() => request(kind, doc.revision)}
                  >
                    {preview?.kind === kind ? 'Close preview' : 'Preview'}
                  </button>
                )}
              </div>
              {preview?.kind === kind && <Preview blob={preview.blob} title={label} />}
            </article>
          );
        })}
    </section>
  );
}
