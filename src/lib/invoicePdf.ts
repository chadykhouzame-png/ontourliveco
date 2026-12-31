import { format } from 'date-fns';
import { formatAbn } from '@/lib/abn';
import { formatSlot } from '@/lib/bookingSlots';
import { describeTerms, formatAud, type BookingTerms } from '@/lib/bookingTerms';

export interface BookingInvoice {
  id: string;
  booking_request_id: string;
  invoice_number: string;
  issued_at: string;
  supplier_name: string;
  supplier_abn: string | null;
  supplier_gst_registered: boolean;
  supplier_address: string | null;
  artist_name: string;
  recipient_name: string;
  recipient_city: string | null;
  service_date: string;
  start_time: string | null;
  end_time: string | null;
  amount: number;
  gst_amount: number;
  total_amount: number;
  deposit_percent: number;
  deposit_amount: number;
  deposit_refundable: boolean;
  cancellation_days: number | null;
  late_cancellation: string;
  terms_note: string | null;
}

const cents = (dollars: number) => Math.round(Number(dollars) * 100);

export function invoiceTerms(invoice: BookingInvoice): BookingTerms {
  return {
    cancellationDays: invoice.cancellation_days,
    depositPercent: invoice.deposit_percent,
    depositRefundable: invoice.deposit_refundable,
    lateCancellation: invoice.late_cancellation === 'deposit_only' ? 'deposit_only' : 'full_fee',
    note: invoice.terms_note,
  };
}

/** Everything the invoice shows, as labelled text, shared by the screen and the PDF. */
export function invoiceView(invoice: BookingInvoice) {
  const total = cents(invoice.total_amount);
  const deposit = cents(invoice.deposit_amount);
  const time = invoice.start_time ? formatSlot(invoice.start_time, invoice.end_time) : 'All day';
  return {
    title: invoice.supplier_gst_registered ? 'Tax invoice' : 'Invoice',
    number: invoice.invoice_number,
    issued: format(new Date(invoice.issued_at), 'd MMMM yyyy'),
    from: [
      invoice.supplier_name,
      invoice.supplier_abn ? `ABN ${formatAbn(invoice.supplier_abn)}` : 'ABN not provided',
      invoice.supplier_address,
    ].filter(Boolean) as string[],
    to: [invoice.recipient_name, invoice.recipient_city].filter(Boolean) as string[],
    description: `Live performance by ${invoice.artist_name} — ${format(new Date(`${invoice.service_date}T00:00:00`), 'EEEE d MMMM yyyy')}, ${time}`,
    rows: [
      ['Performance fee', formatAud(cents(invoice.amount))],
      [invoice.supplier_gst_registered ? 'GST (10%)' : 'GST', invoice.supplier_gst_registered ? formatAud(cents(invoice.gst_amount)) : 'Not charged'],
      ['Total', formatAud(total)],
      ...(deposit > 0 && deposit < total
        ? [
            [`Deposit due on acceptance (${invoice.deposit_percent}%)`, formatAud(deposit)],
            ['Balance due before the gig', formatAud(total - deposit)],
          ]
        : []),
    ] as [string, string][],
    conditions: describeTerms(invoiceTerms(invoice)),
    footer: `Created by On Tour Live on behalf of ${invoice.supplier_name}. On Tour Live is software, not a party to this booking.`,
  };
}

/** Builds the invoice as an A4 PDF. `JsPdf` is the jsPDF constructor, loaded by the caller. */
export function buildInvoicePdf(invoice: BookingInvoice, JsPdf: any): Blob {
  const view = invoiceView(invoice);
  const doc = new JsPdf({ unit: 'mm', format: 'a4' });
  const left = 20;
  const right = 190;
  let y = 24;

  const text = (value: string, size = 10, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(value, right - left) as string[];
    for (const line of lines) {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(line, left, y);
      y += size * 0.5;
    }
  };

  text(view.title, 20, 'bold');
  y += 2;
  text(`Invoice ${view.number}`, 11);
  text(`Issued ${view.issued}`, 11);
  y += 6;
  text('From', 9, 'bold');
  view.from.forEach((l) => text(l));
  y += 4;
  text('To', 9, 'bold');
  view.to.forEach((l) => text(l));
  y += 6;
  text('Description', 9, 'bold');
  text(view.description);
  y += 6;

  for (const [label, amount] of view.rows) {
    const bold = label === 'Total';
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    doc.text(label, left, y);
    doc.text(amount, right, y, { align: 'right' });
    y += 2;
    doc.setDrawColor(210);
    doc.line(left, y, right, y);
    y += 5;
  }

  y += 4;
  text('Booking conditions', 9, 'bold');
  view.conditions.forEach((l) => text(`• ${l}`));
  y += 8;
  text(view.footer, 8);

  return doc.output('blob') as Blob;
}
