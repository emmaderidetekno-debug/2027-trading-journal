import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, LoaderCircle, Save, Users, Wallet, X } from 'lucide-react';
import { api } from '../api.js';
import { PageIntro } from '../components/Common.jsx';

function formatDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatWhen(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function statusOf(member) {
  if (member.active) return { label: `Paid until ${formatDate(member.paidUntil)}`, tone: 'pos' };
  if (member.tradeCount === 0) return { label: 'Free trial · no trade yet', tone: 'muted' };
  return { label: 'Free trade used · unpaid', tone: 'warn' };
}

export default function Members({ onChanged, notify }) {
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [billing, setBilling] = useState({ price: 50, days: 30, mpesaNumber: '', mpesaName: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [billingError, setBillingError] = useState('');
  const [savingBilling, setSavingBilling] = useState(false);

  const load = useCallback(async () => {
    try {
      const [membersRes, paymentsRes, state] = await Promise.all([api.ownerMembers(), api.ownerPayments(), api.getState()]);
      setMembers(membersRes.members || []);
      setPayments(paymentsRes.payments || []);
      if (state.owner?.billing) {
        setBilling({
          price: String(state.owner.billing.price),
          days: String(state.owner.billing.days),
          mpesaNumber: state.owner.billing.mpesaNumber || '',
          mpesaName: state.owner.billing.mpesaName || '',
        });
      }
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load members.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (key, action, successMessage) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      await action();
      notify('success', successMessage);
      await load();
      if (onChanged) await onChanged();
    } catch (err) {
      notify('error', err.message || 'That action did not work. Try again.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveBilling = async (event) => {
    event.preventDefault();
    setBillingError('');
    const price = Number(billing.price);
    const days = Number(billing.days);
    if (!Number.isFinite(price) || price <= 0) {
      setBillingError('Price must be a number above zero.');
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 366) {
      setBillingError('Days must be a whole number from 1 to 366.');
      return;
    }
    setSavingBilling(true);
    try {
      const saved = await api.saveBilling({
        price,
        days,
        mpesaNumber: billing.mpesaNumber.trim(),
        mpesaName: billing.mpesaName.trim(),
      });
      setBilling({
        price: String(saved.billing.price),
        days: String(saved.billing.days),
        mpesaNumber: saved.billing.mpesaNumber,
        mpesaName: saved.billing.mpesaName,
      });
      notify('success', 'Payment details saved. Members now see them on the payment screen.');
      if (onChanged) await onChanged();
    } catch (err) {
      setBillingError(err.message || 'Could not save the payment details.');
    } finally {
      setSavingBilling(false);
    }
  };

  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const decidedPayments = payments.filter((p) => p.status !== 'pending').slice(0, 8);
  const planLabel = `KES ${billing.price || 50}`;

  return (
    <div className="page page-enter">
      <PageIntro
        eyebrow="Owner desk"
        title="Members and payments."
        subtitle="Every member gets one free trade. KES 50 a month keeps the storage open. Check the M-Pesa code, then approve."
      />

      {error ? (
        <div className="form-alert" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="dash-grid">
        <section className="card span-xl-7 members-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Waiting for you</span>
              <h3>Pending payments ({pendingPayments.length})</h3>
            </div>
            <span className="soft-badge"><Wallet size={13} /> {planLabel} · {billing.days || 30} days</span>
          </div>
          {loading ? (
            <p className="members-empty"><LoaderCircle size={16} className="spin" /> Loading…</p>
          ) : pendingPayments.length === 0 ? (
            <p className="members-empty">No member has sent a payment code yet. New requests will appear here.</p>
          ) : (
            <div className="member-list">
              {pendingPayments.map((payment) => (
                <div className="member-row" key={payment.id}>
                  <div className="member-row-main">
                    <strong>@{payment.username}</strong>
                    <span>
                      {payment.currency} {payment.amount} · M-Pesa {payment.phone} · code <b>{payment.code}</b>
                    </span>
                    <small>Sent {formatWhen(payment.createdAt)}</small>
                  </div>
                  <div className="member-row-actions">
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      disabled={busyKey === payment.id}
                      onClick={() =>
                        runAction(payment.id, () => api.approvePayment(payment.id), `Payment from @${payment.username} approved. The plan is open for ${payment.days} days.`)
                      }
                    >
                      {busyKey === payment.id ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busyKey === `reject-${payment.id}`}
                      onClick={() =>
                        runAction(`reject-${payment.id}`, () => api.rejectPayment(payment.id), `Payment from @${payment.username} rejected.`)
                      }
                    >
                      <X size={15} />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {decidedPayments.length ? (
            <>
              <span className="eyebrow members-subhead">Recent decisions</span>
              <div className="member-list">
                {decidedPayments.map((payment) => (
                  <div className="member-row member-row-soft" key={payment.id}>
                    <div className="member-row-main">
                      <strong>@{payment.username}</strong>
                      <span>
                        {payment.currency} {payment.amount} · code {payment.code} · {payment.status}
                      </span>
                    </div>
                    <small>{formatWhen(payment.decidedAt || payment.createdAt)}</small>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </section>

        <section className="card span-xl-5">
          <div className="card-head">
            <div>
              <span className="eyebrow">Members see this</span>
              <h3>M-Pesa payment details</h3>
            </div>
            <span className="vault-icon"><Wallet size={17} /></span>
          </div>
          <form onSubmit={handleSaveBilling} noValidate>
            {billingError ? (
              <div className="form-alert" role="alert">
                <AlertTriangle size={16} />
                <span>{billingError}</span>
              </div>
            ) : null}
            <div className="form-grid two">
              <label className="field">
                <span className="field-label">M-Pesa number</span>
                <input
                  type="text"
                  value={billing.mpesaNumber}
                  onChange={(event) => setBilling((prev) => ({ ...prev, mpesaNumber: event.target.value }))}
                  placeholder="0712345678"
                  maxLength={24}
                />
              </label>
              <label className="field">
                <span className="field-label">Name on the number</span>
                <input
                  type="text"
                  value={billing.mpesaName}
                  onChange={(event) => setBilling((prev) => ({ ...prev, mpesaName: event.target.value }))}
                  placeholder="Your name"
                  maxLength={60}
                />
              </label>
              <label className="field">
                <span className="field-label">Price <small>KES</small></span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={billing.price}
                  onChange={(event) => setBilling((prev) => ({ ...prev, price: event.target.value }))}
                />
              </label>
              <label className="field">
                <span className="field-label">Days per payment</span>
                <input
                  type="number"
                  min="1"
                  max="366"
                  step="1"
                  value={billing.days}
                  onChange={(event) => setBilling((prev) => ({ ...prev, days: event.target.value }))}
                />
              </label>
            </div>
            <div className="settings-actions">
              <span className="field-hint">Shown to members on the payment screen.</span>
              <button type="submit" className="btn btn-gold" disabled={savingBilling}>
                {savingBilling ? <LoaderCircle size={17} className="spin" /> : <Save size={17} />}
                {savingBilling ? 'Saving…' : 'Save payment details'}
              </button>
            </div>
          </form>
        </section>

        <section className="card span-xl-12 members-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Accounts</span>
              <h3>Members ({members.length})</h3>
            </div>
            <span className="soft-badge"><Users size={13} /> {planLabel} a month</span>
          </div>
          {loading ? (
            <p className="members-empty"><LoaderCircle size={16} className="spin" /> Loading…</p>
          ) : members.length === 0 ? (
            <p className="members-empty">No member has created an account yet. Share the site link with your first trader.</p>
          ) : (
            <div className="member-list">
              {members.map((member) => {
                const status = statusOf(member);
                return (
                  <div className="member-row" key={member.username}>
                    <div className="member-row-main">
                      <strong>@{member.username}</strong>
                      <span className={`member-status ${status.tone}`}>{status.tone === 'pos' ? <CheckCircle2 size={13} /> : null}{status.label}</span>
                      <small>Joined {formatDate(member.createdAt)} · {member.tradeCount} {member.tradeCount === 1 ? 'trade' : 'trades'}</small>
                    </div>
                    <div className="member-row-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busyKey === `paid-${member.username}`}
                        onClick={() =>
                          runAction(`paid-${member.username}`, () => api.markMemberPaid(member.username), `@${member.username} marked as paid for ${billing.days || 30} days.`)
                        }
                      >
                        {busyKey === `paid-${member.username}` ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
                        Mark {planLabel} paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
