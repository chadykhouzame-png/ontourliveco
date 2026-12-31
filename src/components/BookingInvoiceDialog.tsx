import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { buildInvoicePdf, invoiceView, type BookingInvoice } from '@/lib/invoicePdf';

interface BookingInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string | null;
  viewer: 'artist' | 'venue';
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** The invoice created automatically when a booking was accepted. */
export default function BookingInvoiceDialog({ open, onOpenChange, bookingId, viewer }: BookingInvoiceDialogProps) {
  const pdfLib = useRef<any>(null);

  // Load the PDF tool ahead of the click, so the download starts straight away.
  useEffect(() => {
    if (!open || pdfLib.current) return;
    import('jspdf').then((m) => { pdfLib.current = m.jsPDF; }).catch(() => {});
  }, [open]);

  const { data: invoice, isLoading, isError } = useQuery({
    queryKey: ['booking-invoice', bookingId],
    enabled: open && !!bookingId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('booking_invoices')
        .select('*')
        .eq('booking_request_id', bookingId!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as BookingInvoice | null;
    },
  });

  const view = invoice ? invoiceView(invoice) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
            {view ? `${view.title} ${view.number}` : 'Invoice'}
          </DialogTitle>
          <DialogDescription>
            Created automatically when this booking was accepted.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <p className="text-sm text-muted-foreground">Loading invoice…</p>}
        {isError && <p className="text-sm text-destructive">The invoice could not be loaded. Please try again.</p>}
        {!isLoading && !isError && !invoice && (
          <p className="text-sm text-muted-foreground">
            No invoice was created for this booking, because it was accepted without an agreed fee or before invoices were introduced.
          </p>
        )}

        {invoice && view && (
          <div className="space-y-4 text-sm" data-testid="booking-invoice">
            <p className="text-muted-foreground">Issued {view.issued}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">From</p>
                {view.from.map((l) => <p key={l}>{l}</p>)}
              </div>
              <div>
                <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">To</p>
                {view.to.map((l) => <p key={l}>{l}</p>)}
              </div>
            </div>
            {!invoice.supplier_abn && viewer === 'artist' && (
              <p className="rounded-lg border border-border/50 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Add your ABN in your profile and it will appear here while the booking is unpaid.
              </p>
            )}
            <Separator />
            <p>{view.description}</p>
            <dl className="space-y-1.5">
              {view.rows.map(([label, amount]) => (
                <div key={label} className={`flex justify-between gap-4 ${label === 'Total' ? 'font-semibold' : ''}`}>
                  <dt>{label}</dt>
                  <dd>{amount}</dd>
                </div>
              ))}
            </dl>
            <Separator />
            <div>
              <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">Booking conditions</p>
              <ul className="list-disc space-y-1 pl-4">
                {view.conditions.map((l) => <li key={l}>{l}</li>)}
              </ul>
            </div>
            <p className="text-xs text-muted-foreground">{view.footer}</p>
            <Button
              className="w-full"
              onClick={() => {
                if (!pdfLib.current) return;
                saveBlob(buildInvoicePdf(invoice, pdfLib.current), `${invoice.invoice_number}.pdf`);
              }}
            >
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Download PDF
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
