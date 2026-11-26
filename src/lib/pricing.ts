import type { PaymentPlanCode, SalesPolicy } from './types';

export interface PaymentRow {
  stage: string;
  desc: string;
  dueDate: string;
  pctLabel: string;
  amountTr: number;
}

function addDays(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function computePaymentSchedule(totalPriceTy: number, plan: PaymentPlanCode, p: SalesPolicy) {
  const listTr = totalPriceTy * 1000;
  const depTr = Number(p.deposit_amount_tr) || 100;

  if (plan === 'STD') {
    const discPct = Number(p.std_discount_pct);
    const netTr = listTr * (1 - discPct / 100);
    const sc = p.std_schedule_pcts?.length ? p.std_schedule_pcts : [20, 15, 20, 20, 20, 5];
    const totDays = Math.round((p.std_months || 12) * 30.4);
    const rows: PaymentRow[] = [{ stage: 'Đặt cọc', desc: 'Ký Thỏa thuận đặt cọc', dueDate: addDays(0), pctLabel: '—', amountTr: depTr }];
    sc.forEach((pct, idx) => {
      const amt = (netTr * pct) / 100;
      if (idx === 0) {
        rows.push({ stage: 'Đợt 1', desc: `Ký HĐMB (${pct}%, đã trừ cọc ${depTr} tr)`, dueDate: addDays(15), pctLabel: `${pct}%`, amountTr: Math.max(0, amt - depTr) });
      } else if (idx === sc.length - 1) {
        rows.push({ stage: `Đợt ${idx + 1}`, desc: 'Thông báo nhận GCN QSDĐ (Sổ đỏ)', dueDate: addDays(totDays), pctLabel: `${pct}%`, amountTr: amt });
      } else {
        const dOff = Math.round(15 + (totDays - 60) * (idx / (sc.length - 1)));
        rows.push({ stage: `Đợt ${idx + 1}`, desc: idx === sc.length - 2 ? 'Thông báo bàn giao' : `Thanh toán tiến độ đợt ${idx + 1}`, dueDate: addDays(dOff), pctLabel: `${pct}%`, amountTr: amt });
      }
    });
    return { listTr, discPct, discTr: listTr - netTr, netTr, rows, emiTr: 0, loanTr: 0 };
  }

  if (plan === 'EARLY') {
    const discPct = Number(p.early_discount_pct);
    const netTr = listTr * (1 - discPct / 100);
    const ep = p.early_first_pct || 95;
    const rem = Math.max(0, 100 - ep);
    const rows: PaymentRow[] = [
      { stage: 'Đặt cọc', desc: 'Ký Thỏa thuận đặt cọc', dueDate: addDays(0), pctLabel: '—', amountTr: depTr },
      { stage: 'Đợt 1', desc: `Ký HĐMB & Thanh toán sớm ${ep}% (trừ cọc)`, dueDate: addDays(p.early_due_days || 15), pctLabel: `${ep}%`, amountTr: Math.max(0, (netTr * ep) / 100 - depTr) }
    ];
    if (rem > 0) rows.push({ stage: 'Đợt 2', desc: 'Thông báo nhận GCN QSDĐ (Sổ đỏ)', dueDate: addDays(Math.round((p.std_months || 12) * 30.4)), pctLabel: `${rem}%`, amountTr: (netTr * rem) / 100 });
    return { listTr, discPct, discTr: listTr - netTr, netTr, rows, emiTr: 0, loanTr: 0 };
  }

  // BANK 70% HTLS 0%
  const discPct = Number(p.bank_discount_pct) || 0;
  const netTr = listTr * (1 - discPct / 100);
  const bp = p.bank_loan_pct || 70;
  const vtc = 100 - bp;
  const v1p = Math.round(vtc / 2);
  const v2p = vtc - v1p;
  const loanTr = (netTr * bp) / 100;
  const rM = (Number(p.bank_ref_rate_pct) || 9.5) / 100 / 12;
  const nM = Math.max(12, (p.bank_term_years || 20) * 12 - (p.bank_grace_months || 18));
  const emiTr = loanTr * (rM * Math.pow(1 + rM, nM)) / (Math.pow(1 + rM, nM) - 1);
  const rows: PaymentRow[] = [
    { stage: 'Đặt cọc', desc: 'Vốn tự có — Ký Thỏa thuận đặt cọc', dueDate: addDays(0), pctLabel: '—', amountTr: depTr },
    { stage: 'Đợt 1 (VTC)', desc: `Ký HĐMB (đủ ${v1p}%, đã trừ cọc ${depTr} tr)`, dueDate: addDays(15), pctLabel: `${v1p}%`, amountTr: Math.max(0, (netTr * v1p) / 100 - depTr) },
    { stage: 'Giải ngân NH', desc: `Ngân hàng giải ngân ${bp}% (HTLS 0% · ${p.bank_grace_months} tháng)`, dueDate: addDays(35), pctLabel: `${bp}%`, amountTr: loanTr },
    { stage: 'Đợt 2 (VTC)', desc: `Khách đóng nốt ${v2p}% vốn tự có`, dueDate: addDays(45), pctLabel: `${v2p}%`, amountTr: (netTr * v2p) / 100 }
  ];
  return { listTr, discPct, discTr: listTr - netTr, netTr, rows, emiTr, loanTr };
}
