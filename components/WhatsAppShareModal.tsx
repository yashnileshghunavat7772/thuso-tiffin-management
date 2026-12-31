"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  MessageSquare,
  FileText,
  Phone,
  User,
  ExternalLink,
  Copy,
  Check,
  Download,
  Send,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { Invoice, BusinessSettings } from "@/types";
import {
  formatWhatsAppInvoiceText,
  formatWhatsAppPdfText,
  formatWhatsAppPhone,
  getWhatsAppShareUrl,
  shareInvoiceWhatsAppText,
  shareInvoiceWhatsAppPdf,
} from "@/lib/pdfGenerator";
import { formatCurrency, formatDate, cn } from "@/lib/utils";

interface WhatsAppShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  initialMode?: "text" | "pdf";
  settings?: BusinessSettings | null;
  onNotify?: (msg: string) => void;
}

export default function WhatsAppShareModal({
  isOpen,
  onClose,
  invoice,
  initialMode = "text",
  settings,
  onNotify,
}: WhatsAppShareModalProps) {
  const [mode, setMode] = useState<"text" | "pdf">(initialMode);
  const [customPhone, setCustomPhone] = useState("");
  const [sharingPdf, setSharingPdf] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setPhoneError(null);
    }
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !invoice || !mounted) return null;

  const customerName = invoice.customer?.name || "Customer";
  const registeredPhone = invoice.customer?.phone || "";
  const cleanRegPhone = formatWhatsAppPhone(registeredPhone);

  const currentMessageText =
    mode === "text"
      ? formatWhatsAppInvoiceText(invoice)
      : formatWhatsAppPdfText(invoice);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(currentMessageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (onNotify) onNotify("Bill text copied to clipboard!");
    } catch {
      // Fallback
    }
  };

  const handleShareToRegistered = async () => {
    if (mode === "text") {
      shareInvoiceWhatsAppText(invoice, registeredPhone);
      if (onNotify) {
        onNotify(`Opening WhatsApp chat for ${customerName} (${registeredPhone})...`);
      }
      onClose();
    } else {
      setSharingPdf(true);
      try {
        await shareInvoiceWhatsAppPdf(invoice, settings, onNotify, registeredPhone);
        onClose();
      } finally {
        setSharingPdf(false);
      }
    }
  };

  const handleShareToCustom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCustom = customPhone.replace(/[^0-9]/g, "");
    if (!cleanCustom || cleanCustom.length < 10) {
      setPhoneError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setPhoneError(null);

    if (mode === "text") {
      shareInvoiceWhatsAppText(invoice, cleanCustom);
      if (onNotify) {
        onNotify(`Opening WhatsApp chat for +91 ${cleanCustom.slice(-10)}...`);
      }
      onClose();
    } else {
      setSharingPdf(true);
      try {
        await shareInvoiceWhatsAppPdf(invoice, settings, onNotify, cleanCustom);
        onClose();
      } finally {
        setSharingPdf(false);
      }
    }
  };

  const handleOpenGeneralWhatsApp = () => {
    // Open WhatsApp without pre-filling a specific phone number (lets user choose contact)
    const url = getWhatsAppShareUrl("", currentMessageText);
    window.open(url, "_blank");
    if (onNotify) {
      onNotify("Opened WhatsApp. Choose any contact from your chat list to share.");
    }
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Bill on WhatsApp"
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90dvh] my-auto"
      >
        {/* Modal Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-stone-100 flex items-center justify-between bg-emerald-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-stone-900 tracking-tight flex items-center gap-1.5">
                <span>Share Bill on WhatsApp</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  wa.me
                </span>
              </h3>
              <p className="text-[11px] text-stone-500 font-medium">
                {invoice.invoice_number} • {customerName} • {formatCurrency(invoice.total_amount)}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Format Selection: Text Breakdown vs PDF Document */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-2">
              Step 1: Choose Bill Format
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-stone-100 border border-stone-200/80">
              <button
                type="button"
                onClick={() => setMode("text")}
                className={cn(
                  "flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all",
                  mode === "text"
                    ? "bg-white text-emerald-800 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                )}
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                <span>Text Bill Message</span>
              </button>

              <button
                type="button"
                onClick={() => setMode("pdf")}
                className={cn(
                  "flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all",
                  mode === "pdf"
                    ? "bg-[#181c24] text-[#e5a93c] shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                )}
              >
                <FileText className="w-3.5 h-3.5 text-amber-500" />
                <span>Official PDF Invoice</span>
              </button>
            </div>
          </div>

          {/* Sub-Options: Destination Selection */}
          <div className="space-y-3">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Step 2: Choose Destination Contact
            </label>

            {/* Sub-Option A: Share to Registered Mobile Number */}
            <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/30 p-4 relative group hover:border-emerald-600 transition-all shadow-xs">
              <div className="flex items-start justify-between gap-3 mb-2.5">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider mb-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Recommended (Direct Link)</span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-stone-900">
                    Share on Registered Mobile Number
                  </h4>
                  <p className="text-[11px] text-stone-500">
                    Directly opens WhatsApp chat with this customer contact. No searching needed!
                  </p>
                </div>
              </div>

              {/* Registered Phone Display */}
              <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-200 mb-3 text-xs">
                <User className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="font-semibold text-stone-800">{customerName}:</span>
                <span className="font-mono font-bold text-emerald-900">
                  {registeredPhone || "No registered phone"}
                </span>
                {cleanRegPhone && (
                  <span className="text-[10px] text-stone-400 font-mono ml-auto">
                    wa.me/{cleanRegPhone}
                  </span>
                )}
              </div>

              {/* Direct Action Button */}
              <button
                type="button"
                disabled={!cleanRegPhone || sharingPdf}
                onClick={handleShareToRegistered}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs"
              >
                {mode === "text" ? (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Open WhatsApp Chat with {customerName}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {sharingPdf
                        ? "Preparing PDF..."
                        : `Download PDF & Open WhatsApp for ${customerName}`}
                    </span>
                  </>
                )}
                <ExternalLink className="w-3 h-3 ml-auto opacity-70" />
              </button>
            </div>

            {/* Sub-Option B: Send with Your Own / Custom Number */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4 space-y-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10px] font-bold uppercase tracking-wider mb-1">
                  <span>Alternative</span>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-stone-900">
                  Send with Your Own / Custom Number
                </h4>
                <p className="text-[11px] text-stone-500">
                  Enter any other WhatsApp mobile number, or open WhatsApp without a pre-filled contact.
                </p>
              </div>

              {/* Custom Number Input Form */}
              <form onSubmit={handleShareToCustom} className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-stone-400 pointer-events-none">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                      placeholder="Enter 10-digit mobile number"
                      maxLength={14}
                      className="w-full pl-11 pr-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono font-medium text-stone-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!customPhone || customPhone.replace(/[^0-9]/g, "").length < 10 || sharingPdf}
                    className="px-4 py-2 rounded-xl bg-[#181c24] hover:bg-black disabled:bg-stone-300 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5 text-amber-400" />
                    <span>Send</span>
                  </button>
                </div>
                {phoneError && (
                  <p className="text-[11px] font-semibold text-rose-600">{phoneError}</p>
                )}
              </form>

              {/* General WhatsApp Share (no number) */}
              <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between">
                <span className="text-[11px] text-stone-500">Don&apos;t have a phone number handy?</span>
                <button
                  type="button"
                  onClick={handleOpenGeneralWhatsApp}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1"
                >
                  <span>Choose contact in WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Message Preview & Copy */}
          <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowPreview(!showPreview)}
                className="text-xs font-bold text-stone-700 hover:text-stone-900 flex items-center gap-1.5"
              >
                <span>{showPreview ? "Hide Message Preview" : "Preview WhatsApp Message"}</span>
                <span className="text-[10px] text-stone-400">({mode === "text" ? "Full Breakdown" : "PDF Summary"})</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 text-[11px] font-semibold transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? "Copied!" : "Copy Text"}</span>
              </button>
            </div>

            {showPreview && (
              <pre className="text-[11px] font-mono bg-stone-50 p-3 rounded-xl border border-stone-200 text-stone-700 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                {currentMessageText}
              </pre>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3 border-t border-stone-100 bg-stone-50 flex items-center justify-between text-xs">
          <span className="text-stone-400 text-[11px]">
            Powered by direct WhatsApp API (wa.me)
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
