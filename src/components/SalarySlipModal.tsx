import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabaseClient';
import { todayLocal } from '../utils/format';

export interface SlipPerson {
  id: string;
  name: string;
  kind: 'worker' | 'employee';
}

const PAID_BY_OPTIONS = ['Hussain Sir', 'Shabbir Sir', 'Taqi Sir'];
const PAID_THROUGH_OPTIONS = ['Cash', 'Online'] as const;

// '2026-12-09' -> '9-12-2026' (same style as the paper slip)
const slipDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${Number(d)}-${Number(m)}-${y}`;
};

// 'YYYY-MM' -> 'DECEMBER'
const monthName = (key: string) =>
  new Date(`${key}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long' }).toUpperCase();

// Payment Voucher / Salary Slip. Pick the month (current or an older one),
// amount, who paid and how it was paid, then Print. Department is left as
// a blank line to be written in by hand. The voucher number is automatic
// and is kept per person per month, so reprinting a month re-uses its number.
export default function SalarySlipModal({ person, onClose }: { person: SlipPerson | null; onClose: () => void }) {
  const { showToast } = useApp();

  const [month, setMonth] = useState(todayLocal().slice(0, 7));
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [paidBy, setPaidBy] = useState(PAID_BY_OPTIONS[0]);
  const [paidThrough, setPaidThrough] = useState<(typeof PAID_THROUGH_OPTIONS)[number]>('Cash');
  const [voucherNo, setVoucherNo] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // Parents pass a new object every render, so effects key on the id only.
  const personId = person?.id ?? null;

  // Fresh form each time the dialog opens for someone.
  useEffect(() => {
    if (!person) return;
    setMonth(todayLocal().slice(0, 7));
    setAmount('');
    setDate(todayLocal());
    setPaidBy(PAID_BY_OPTIONS[0]);
    setPaidThrough('Cash');
    setVoucherNo(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId]);

  // If this person already has a slip for the chosen month, load it so the
  // reprint matches the original (same voucher no., amount, payer).
  useEffect(() => {
    if (!person || !month) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('salary_slips')
        .select('voucher_no, slip_date, amount, paid_by, paid_through')
        .eq('person_id', person.id)
        .eq('slip_month', month)
        .maybeSingle();
      if (cancelled) return;
      if (data) {
        setVoucherNo(Number(data.voucher_no));
        setDate(data.slip_date);
        setAmount(String(Number(data.amount)));
        if (PAID_BY_OPTIONS.includes(data.paid_by)) setPaidBy(data.paid_by);
        if (data.paid_through === 'Cash' || data.paid_through === 'Online') setPaidThrough(data.paid_through);
      } else {
        setVoucherNo(null);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId, month]);

  if (!person) return null;

  const amountNum = parseFloat(amount);
  const valid = Boolean(month) && Boolean(date) && !Number.isNaN(amountNum) && amountNum > 0;

  // Save (or update) the slip so it has its voucher number, then print.
  const handlePrint = async () => {
    if (!valid || busy) return;
    setBusy(true);
    const { data, error } = await supabase
      .from('salary_slips')
      .upsert(
        {
          person_kind: person.kind,
          person_id: person.id,
          person_name: person.name,
          slip_month: month,
          slip_date: date,
          amount: amountNum,
          paid_by: paidBy,
          paid_through: paidThrough,
        },
        { onConflict: 'person_id,slip_month' }
      )
      .select('voucher_no')
      .single();
    setBusy(false);
    if (error || !data) {
      console.error('[Salary slip] save failed', error);
      showToast(`Could not create the slip${error?.message ? `: ${error.message}` : '.'}`, 'error');
      return;
    }
    setVoucherNo(Number(data.voucher_no));
    // Let React paint the voucher number before the print dialog opens.
    setTimeout(() => window.print(), 150);
  };

  return (
    <div className="modal-overlay is-open slip-overlay">
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head no-print">
          <h2>Salary slip — {person.name}</h2>
          <button className="modal-close" onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-body">
          <div className="no-print">
            <div className="form-row">
              <div className="form-field">
                <label>Salary month</label>
                <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
              </div>
              <div className="form-field">
                <label>Amount paid (₹)</label>
                <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
              </div>
              <div className="form-field">
                <label>Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-field">
                <label>Paid by</label>
                <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                  {PAID_BY_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Paid through</label>
                <select
                  value={paidThrough}
                  onChange={(e) => setPaidThrough(e.target.value as (typeof PAID_THROUGH_OPTIONS)[number])}
                >
                  {PAID_THROUGH_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="row-sub" style={{ marginBottom: 12 }}>
              {voucherNo !== null
                ? `A slip for this month already exists (CGA-${voucherNo}). Printing again re-uses that number.`
                : 'The voucher number is assigned automatically when you print. Department is left blank to fill in by hand.'}
            </div>
          </div>

          <div className="slip-page">
            <h1 className="slip-title">PAYMENT VOUCHER/SALARY SLIP</h1>
            <div className="slip-row slip-row-right">
              <span>
                Voucher No.: <b className="slip-fill">{voucherNo !== null ? `CGA-${voucherNo}` : 'CGA-\u00A0\u00A0\u00A0\u00A0'}</b>
              </span>
              <span>Date: {date ? slipDate(date) : ''}</span>
            </div>
            <div className="slip-row">
              <span className="slip-grow">
                Employee Name: <b className="slip-fill">{person.name.toUpperCase()}</b>
              </span>
              <span className="slip-dept">
                Department: <span className="slip-blank" />
              </span>
            </div>
            <div className="slip-row">
              <span>Amount Paid: ₹{valid ? amountNum.toLocaleString('en-IN') : ''}/-</span>
              <span className="slip-paidby">PAID BY : {paidBy.toUpperCase()}</span>
            </div>
            <div className="slip-row">
              <span>Purpose of Payment: {monthName(month)} MONTH SALARY</span>
            </div>
            <div className="slip-row slip-gap">
              <span>Received By (Employee)</span>
            </div>
            <div className="slip-row slip-sign-row">
              <span>Paid through (Cash or online): <b>{paidThrough}</b></span>
              <span className="slip-sign">
                <span>
                  Employee Signature: <span className="slip-blank slip-blank-long" />
                </span>
                <span>
                  Authorized Signature: <span className="slip-blank slip-blank-long" />
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="modal-foot no-print">
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={handlePrint} disabled={!valid || busy}>
            {busy ? 'Saving…' : 'Print slip'}
          </button>
        </div>
      </div>
    </div>
  );
}