import { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, LoaderCircle, Smartphone, Wallet, X } from 'lucide-react';

const cleanPhone = (value) => value.replace(/[\s-]/g, '');

export default function Paywall({ user, onSubmit, onClose }) {
  const billing = user.billing || { price: 50, currency: 'KES', days: 30, mpesaNumber: '', mpesaName: "ST. DERRICK'S FX" };
  const pending = user.pendingPayment;
  const priceText = `${billing.currency} ${billing.price}`;
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const clean = cleanPhone(phone);
    if (!/^(\+?254|0)?[17]\d{8}$/.test(clean)) {
      setError('Enter a valid M-Pesa number, for example 0712345678.');
      return;
    }
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{6,12}$/.test(cleanCode)) {
      setError('Enter the M-Pesa code from the SMS, for example SKE4H8J2K9.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ phone: clean, code: cleanCode });
      setBusy(false);
    } catch (err) {
      setError(err.message || 'Could not send your payment. Try again.');
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Storage plan">
      <div className="trade-modal paywall-modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Storage plan</span>
            <h2>{pending ? 'Payment sent. Almost there.' : `Keep your ledger. ${priceText} a month.`}</h2>
            <p>
              {pending
                ? 'The owner will check the M-Pesa code and confirm your payment. Your journal opens for adding trades again as soon as it is confirmed.'
                : `Your free trade is in your journal. To add more trades and screenshots, pay ${priceText} by M-Pesa and send the code here. One payment covers ${billing.days} days.`}
            </p>
          </div>
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body paywall-body">
          {pending ? (
            <div className="paywall-pending">
              <span className="paywall-pending-icon"><Clock3 size={22} /></span>
              <div>
                <strong>Waiting for the owner to confirm.</strong>
                <span>
                  Amount: {pending.currency} {pending.amount} · M-Pesa code: {pending.code}
                </span>
                <span>You can close this window. Your first trade stays safe in the meantime.</span>
              </div>
            </div>
          ) : (
            <>
              <div className="paywall-steps">
                <div className="paywall-step">
                  <span className="paywall-step-no">01</span>
                  <div>
                    <strong>Send {priceText} by M-Pesa</strong>
                    <span>
                      {billing.mpesaNumber
                        ? <>Send to <b>{billing.mpesaNumber}</b>, name <b>{billing.mpesaName}</b>.</>
                        : 'The owner has not added an M-Pesa number yet. Check again soon.'}
                    </span>
                  </div>
                  <span className="paywall-step-icon"><Smartphone size={18} /></span>
                </div>
                <div className="paywall-step">
                  <span className="paywall-step-no">02</span>
                  <div>
                    <strong>Copy the M-Pesa code from the SMS</strong>
                    <span>The code has letters and numbers, for example SKE4H8J2K9.</span>
                  </div>
                  <span className="paywall-step-icon"><Wallet size={18} /></span>
                </div>
                <div className="paywall-step">
                  <span className="paywall-step-no">03</span>
                  <div>
                    <strong>Fill the form below</strong>
                    <span>The owner confirms it and your ledger opens for {billing.days} days.</span>
                  </div>
                  <span className="paywall-step-icon"><CheckCircle2 size={18} /></span>
                </div>
              </div>

              <form className="paywall-form" onSubmit={handleSubmit} noValidate>
                {error ? (
                  <div className="form-alert" role="alert">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                ) : null}
                <div className="form-grid two">
                  <label className="field">
                    <span className="field-label">M-Pesa phone number</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        if (error) setError('');
                      }}
                      placeholder="0712345678"
                      autoComplete="tel"
                      maxLength={16}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">M-Pesa code</span>
                    <input
                      type="text"
                      value={code}
                      onChange={(event) => {
                        setCode(event.target.value.toUpperCase());
                        if (error) setError('');
                      }}
                      placeholder="SKE4H8J2K9"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={12}
                    />
                  </label>
                </div>
                <div className="paywall-actions">
                  <button type="button" className="btn btn-ghost" onClick={onClose}>
                    Not now
                  </button>
                  <button type="submit" className="btn btn-gold" disabled={busy}>
                    {busy ? <LoaderCircle size={17} className="spin" /> : <CheckCircle2 size={17} />}
                    {busy ? 'Sending…' : 'I have paid'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {pending ? (
          <div className="modal-foot">
            <span className="modal-foot-note">Your plan: {priceText} · {billing.days} days</span>
            <div className="modal-foot-actions">
              <button type="button" className="btn btn-gold" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
