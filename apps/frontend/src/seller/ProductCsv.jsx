import React, { useRef, useState } from 'react';
import { sellerApi } from '../services/sellerApi';

export default function ProductCsv({ eligible, onImported }) {
  const input = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function run(action, file) {
    setError('');
    setBusy(action);
    if (file) setResult(null);
    try {
      if (file && (!/\.csv$/i.test(file.name) || file.size > 2 * 1024 * 1024)) {
        throw new Error('Choose a CSV file up to 2 MB.');
      }
      const data = await sellerApi.productCsv(action, file);
      if (file) {
        setResult(data);
        if (data.successCount) onImported();
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(data);
        link.download = action === 'template' ? 'product-template.csv' : 'products.csv';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
    } catch (err) {
      setError(err.message || 'Could not process CSV');
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="space-y-2 rounded-2xl bg-stone-50 p-4 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        <input hidden ref={input} type="file" accept=".csv,text/csv" onChange={e => {
          const file = e.target.files[0];
          e.target.value = '';
          if (file) run('import', file);
        }} />
        <button disabled={!eligible || !!busy} onClick={() => input.current.click()}
          className="rounded-full bg-green-800 px-4 py-2 font-bold text-white disabled:opacity-50">
          {busy === 'import' ? 'Importing…' : 'Import Products'}
        </button>
        <button disabled={!eligible || !!busy} onClick={() => run('export')}
          className="rounded-full border border-green-800 px-4 py-2 font-bold text-green-800 disabled:opacity-50">
          {busy === 'export' ? 'Exporting…' : 'Export Products'}
        </button>
        <button disabled={!!busy} onClick={() => run('template')} className="font-bold text-green-800 underline">
          Download CSV template
        </button>
      </div>
      <p>Up to 500 rows and 2 MB. Use an active category name and kg, dozen or piece. Duplicate names are skipped.</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {result && (
        <div role="status">
          <p className="font-bold">{result.successCount} submitted for approval · {result.failedCount} failed</p>
          <ul className="max-h-40 overflow-auto text-red-700">
            {result.errors.map(item => <li key={item.row}>Row {item.row} — {item.message}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
