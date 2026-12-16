import React, { useState } from 'react';
import { sellerApi } from '../services/sellerApi';
import ProfileFields from './ProfileFields';

const steps = ['Personal details', 'Business details', 'Review'];
const personal = ['name', 'email', 'phone'];

export default function SellerOnboarding({ fields, saved, onSave }) {
  const [step, setStep] = useState(saved?.step || 1);
  const [details, setDetails] = useState(() => ({
    ...Object.fromEntries(
      fields.filter(([key]) => key !== 'certifications').map(([key, , value]) => [key, value || ''])
    ),
    ...saved?.details,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const submitted = saved?.status === 'PENDING';
  const visible = fields
    .filter(
      ([key]) => key !== 'certifications' && (step === 3 || personal.includes(key) === (step === 1))
    )
    .map(([key, label, , type]) => [
      key,
      key === 'email' ? 'Contact email' : label,
      details[key],
      type,
    ]);

  async function handleAction(event) {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value || 'continue';
    const values = { ...details, ...Object.fromEntries(new FormData(event.currentTarget)) };
    setError('');
    setNotice('');
    const submit = step === 3 && action === 'continue';
    const next = action === 'save' || submit ? step : step + 1;
    setBusy(true);
    try {
      const result = await sellerApi.saveOnboarding({ step: next, details: values }, submit);
      onSave(result);
      setDetails(result.details);
      setStep(result.step);
      if (!submit) setNotice('Progress saved. You can resume from this step.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="max-w-2xl rounded-3xl border border-stone-200 bg-white p-6 text-sm">
      <h2 className="text-lg font-black">Seller onboarding</h2>
      <ol className="my-5 flex gap-2 text-xs font-bold">
        {steps.map((label, index) => (
          <li
            key={label}
            aria-current={step === index + 1 ? 'step' : undefined}
            className={`flex-1 border-t-4 pt-2 ${index < step ? 'border-green-600 text-green-800' : 'border-stone-200 text-stone-500'}`}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>
      <p role="status" className="mb-4 text-green-800">
        {submitted
          ? 'Onboarding complete. Application submitted (PENDING).'
          : notice || (saved ? 'Draft saved' : 'Complete the details below to apply.')}
      </p>
      <form key={step} onSubmit={handleAction} onInput={() => setNotice('Unsaved changes')}>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <ProfileFields fields={visible} editing={step !== 3} />
          {error && (
            <p role="alert" className="sm:col-span-2 text-red-700">
              {error}
            </p>
          )}
          {!submitted && (
            <div className="mt-3 flex flex-wrap items-center gap-5 sm:col-span-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={(event) => {
                    const values = Object.fromEntries(new FormData(event.currentTarget.form));
                    setDetails({ ...details, ...values });
                    setError('');
                    setNotice('Save your changes before leaving onboarding.');
                    setStep(step - 1);
                  }}
                >
                  Back
                </button>
              )}
              <button
                value="continue"
                className="order-last ml-auto rounded-full bg-green-700 px-5 py-2.5 font-bold text-white"
              >
                {busy ? 'Saving...' : step === 3 ? 'Submit application' : 'Save and continue'}
              </button>
              <button value="save" formNoValidate className="font-bold text-green-800">
                Save draft
              </button>
            </div>
          )}
        </fieldset>
      </form>
    </section>
  );
}
