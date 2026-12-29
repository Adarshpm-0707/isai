import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageCircle,
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import {
  sendContactInquiry,
  getStoreContactEmail,
} from '../services/contactService';

const QUICK_TOPICS = [
  'Bridal Saree Consultation',
  'Order & Delivery Status',
  'Fabric & Silk Purity',
  'Custom Styling Advice',
  'Festive & Bulk Orders',
];

export default function Contact() {
  const storeEmail = getStoreContactEmail();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sentReceipt, setSentReceipt] = useState(null);

  const handleChange = (field) => (e) => {
    setFormData((prev) => ({ ...prev, [field]: e.target.value }));
    if (errorMsg) setErrorMsg('');
  };

  const handleSelectTopic = (topic) => {
    setFormData((prev) => ({ ...prev, subject: topic }));
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setErrorMsg('');
    setSending(true);

    try {
      const result = await sendContactInquiry(formData);
      setSentReceipt({
        name: formData.name.trim(),
        email: formData.email.trim(),
        subject: formData.subject.trim() || 'General Enquiry',
        adminEmail: result?.adminEmail || storeEmail,
        customerAckSent: Boolean(result?.customerAckSent),
      });
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setErrorMsg(
        err?.message ||
          'We could not deliver your email right now. Please try WhatsApp or your email app below.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleWhatsAppDirect = () => {
    const text = encodeURIComponent(
      `Hello Isai Tarang,\n\nName: ${formData.name || 'Customer'}\nSubject: ${formData.subject || 'Saree Enquiry'}\nEmail: ${formData.email || '-'}\nPhone: ${formData.phone || '-'}\n\n${formData.message || 'I would like to enquire about your sarees.'}`
    );
    window.open(`https://wa.me/919048868444?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const mailtoFallbackHref = `mailto:${storeEmail}?subject=${encodeURIComponent(
    formData.subject || `Website Enquiry from ${formData.name || 'Customer'}`
  )}&body=${encodeURIComponent(
    `Name: ${formData.name}\nEmail: ${formData.email}\nPhone: ${formData.phone}\n\n${formData.message}`
  )}`;

  return (
    <div className="min-h-screen bg-[#0E0705] text-[#FDF8F4] pb-24 selection:bg-[#DFC18A] selection:text-[#120B09]">
      {/* ── 1. CENTERED EDITORIAL MASTHEAD ── */}
      <header className="relative overflow-hidden border-b border-[#241611] bg-gradient-to-b from-[#170D09] via-[#120A07] to-[#0E0705]">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[600px] h-[280px] rounded-full bg-[#DFC18A]/[0.07] blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 flex flex-col items-center text-center gap-4">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#9A877A]"
          >
            <Link to="/" className="hover:text-[#DFC18A] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#DFC18A]">Contact</span>
          </nav>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="leading-[0.98] tracking-tight"
          >
            <span className="hero-woven-line block text-4xl sm:text-5xl lg:text-6xl text-[#FDF8F4]">
              Connect
            </span>
            <span className="hero-heritage-gold block text-5xl sm:text-6xl lg:text-7xl leading-[1.06] px-1">
              With Us.
            </span>
          </motion.h1>

          <div className="flex items-center justify-center gap-3 w-48 sm:w-64" aria-hidden="true">
            <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#DFC18A]/70" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#DFC18A]" />
            <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#DFC18A]/70" />
          </div>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="text-sm sm:text-[15px] text-[#C7B5A7] font-light leading-relaxed max-w-xl px-2"
          >
            Personal guidance on pure Kerala Kasavu weaves, Kanchipuram bridal silks, custom draping, or order assistance — delivered straight to our inbox.
          </motion.p>
        </div>
      </header>

      {/* ── 2. OPEN ATELIER WORKSPACE: CONCIERGE GUIDE + EMAIL FORM ── */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 sm:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Column: Concierge Guide, Quick Topics & Studio Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-5 space-y-8"
          >
            <div className="space-y-3 text-center lg:text-left">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.28em] text-[#DFC18A]">
                Personal Saree Concierge
              </p>
              <h2 className="hero-serif-heading text-2xl sm:text-3xl lg:text-4xl text-[#FDF8F4] leading-snug">
                How can our weavers assist you today?
              </h2>
              <p className="text-sm text-[#B9A799] font-light leading-relaxed">
                Select a topic below to pre-fill your enquiry subject. Every message submitted here is emailed directly to{' '}
                <a
                  href={`mailto:${storeEmail}`}
                  className="text-[#DFC18A] hover:underline break-all"
                >
                  {storeEmail}
                </a>
                .
              </p>
            </div>

            {/* Quick-fill topic chips */}
            <div className="space-y-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#9A877A] text-center lg:text-left">
                Quick Topics
              </p>
              <div className="flex flex-wrap justify-center lg:justify-start gap-2">
                {QUICK_TOPICS.map((topic) => {
                  const active = formData.subject === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => handleSelectTopic(topic)}
                      className={`px-3.5 py-2 rounded-full text-xs border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#DFC18A] text-[#140B08] border-[#DFC18A] font-semibold'
                          : 'bg-[#170E0B] text-[#C7B5A7] border-[#311F18] hover:border-[#DFC18A]/55 hover:text-[#FDF8F4]'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Studio Visit & WhatsApp Card */}
            <div className="p-6 sm:p-7 rounded-2xl border border-[#2C1C16] bg-gradient-to-b from-[#170E0B] to-[#120A07] space-y-5">
              <div className="space-y-1.5 text-center lg:text-left">
                <span className="text-[10px] uppercase tracking-[0.24em] text-[#DFC18A] font-semibold">
                  Visit Our Studio
                </span>
                <p className="hero-serif-heading text-xl text-[#FDF8F4]">
                  Divyadeepam, Pallikkunnu
                </p>
                <p className="text-xs text-[#A99688] font-light leading-relaxed">
                  P.O. Pallikkunnu, Kannur 670004, Kerala • Mon–Sat, 10:00 AM – 5:00 PM
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleWhatsAppDirect}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#163326] hover:bg-[#1E4535] border border-[#2A563E] text-[#FDF8F4] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#DFC18A]" />
                  <span>WhatsApp Us</span>
                </button>
                <a
                  href="https://maps.google.com/?q=Pallikkunnu,+Kannur,+Kerala+670004"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-lg border border-[#3A261E] hover:border-[#DFC18A]/70 text-[#DFC18A] text-xs font-medium uppercase tracking-[0.14em] transition-colors"
                >
                  <span>Directions</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Clean Bordered Atelier Inquiry Form */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-7"
          >
            <div className="rounded-2xl border border-[#2D1D16] bg-[#140C09] p-6 sm:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <div className="mb-7 pb-5 border-b border-[#261712] text-center lg:text-left">
                <p className="text-[10px] font-semibold tracking-[0.26em] uppercase text-[#DFC18A]">
                  Direct Email Dispatch
                </p>
                <h2 className="hero-serif-heading text-2xl sm:text-3xl text-[#FDF8F4] mt-1">
                  Write to Isai Tarang
                </h2>
              </div>

              <AnimatePresence mode="wait">
                {sentReceipt ? (
                  <motion.div
                    key="receipt"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="py-10 px-6 rounded-xl bg-[#163326]/25 border border-[#2A563E] text-center space-y-4"
                  >
                    <CheckCircle2 className="w-12 h-12 text-[#DFC18A] mx-auto" />
                    <h3 className="hero-serif-heading text-2xl text-[#FDF8F4]">
                      Message Sent Successfully
                    </h3>
                    <p className="text-sm text-[#D6C9BC] font-light max-w-md mx-auto leading-relaxed">
                      Thank you, <strong className="text-[#FDF8F4] font-medium">{sentReceipt.name}</strong>. Your enquiry on{' '}
                      <span className="text-[#DFC18A]">{sentReceipt.subject}</span> has been emailed to{' '}
                      <span className="text-[#FDF8F4] break-all">{sentReceipt.adminEmail}</span>
                      {sentReceipt.customerAckSent ? (
                        <> and a confirmation copy was sent to <span className="text-[#FDF8F4] break-all">{sentReceipt.email}</span>.</>
                      ) : (
                        '.'
                      )}
                    </p>
                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSentReceipt(null)}
                        className="px-6 py-2.5 rounded-lg bg-[#DFC18A] hover:bg-[#F0D6A4] text-[#140B08] text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer transition-colors"
                      >
                        Send Another Message
                      </button>
                      <Link
                        to="/products"
                        className="px-6 py-2.5 rounded-lg border border-[#3A261E] hover:border-[#DFC18A]/60 text-[#F4E7CC] text-xs uppercase tracking-[0.16em] transition-colors"
                      >
                        Browse Sarees
                      </Link>
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onSubmit={handleSubmit}
                    className="space-y-6"
                  >
                    {errorMsg && (
                      <div className="p-4 rounded-xl bg-[#3D1414]/60 border border-[#8A2D2D] flex items-start gap-3 text-left">
                        <AlertCircle className="w-4 h-4 text-[#FF8A8A] shrink-0 mt-0.5" />
                        <div className="space-y-2 text-xs text-[#F5D0D0] leading-relaxed">
                          <p>{errorMsg}</p>
                          <div className="flex flex-wrap gap-3 pt-1">
                            <a
                              href={mailtoFallbackHref}
                              className="text-[#DFC18A] underline underline-offset-4 font-medium hover:text-[#FDF8F4]"
                            >
                              Open in Email App →
                            </a>
                            <button
                              type="button"
                              onClick={handleWhatsAppDirect}
                              className="text-[#DFC18A] underline underline-offset-4 font-medium hover:text-[#FDF8F4] cursor-pointer"
                            >
                              Send via WhatsApp →
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC18A] mb-2"
                        >
                          Full Name <span className="text-[#D4855A]">*</span>
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          autoComplete="name"
                          placeholder="Ananya Menon"
                          value={formData.name}
                          onChange={handleChange('name')}
                          className="w-full bg-transparent border-b border-[#3A261E] focus:border-[#DFC18A] py-2.5 text-sm text-[#FDF8F4] placeholder:text-[#6E5D53] outline-none transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-phone"
                          className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC18A] mb-2"
                        >
                          Phone Number
                        </label>
                        <input
                          id="contact-phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+91 98765 43210"
                          value={formData.phone}
                          onChange={handleChange('phone')}
                          className="w-full bg-transparent border-b border-[#3A261E] focus:border-[#DFC18A] py-2.5 text-sm text-[#FDF8F4] placeholder:text-[#6E5D53] outline-none transition-colors"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC18A] mb-2"
                        >
                          Email Address <span className="text-[#D4855A]">*</span>
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="ananya@example.com"
                          value={formData.email}
                          onChange={handleChange('email')}
                          className="w-full bg-transparent border-b border-[#3A261E] focus:border-[#DFC18A] py-2.5 text-sm text-[#FDF8F4] placeholder:text-[#6E5D53] outline-none transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-subject"
                          className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC18A] mb-2"
                        >
                          Subject
                        </label>
                        <input
                          id="contact-subject"
                          type="text"
                          placeholder="Bridal Silk Consultation"
                          value={formData.subject}
                          onChange={handleChange('subject')}
                          className="w-full bg-transparent border-b border-[#3A261E] focus:border-[#DFC18A] py-2.5 text-sm text-[#FDF8F4] placeholder:text-[#6E5D53] outline-none transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC18A] mb-2"
                      >
                        Your Message <span className="text-[#D4855A]">*</span>
                      </label>
                      <textarea
                        id="contact-message"
                        required
                        rows={5}
                        placeholder="Share the saree style, weave, occasion, or question you have in mind..."
                        value={formData.message}
                        onChange={handleChange('message')}
                        className="w-full bg-[#100907] border border-[#322019] focus:border-[#DFC18A] rounded-xl p-4 text-sm text-[#FDF8F4] placeholder:text-[#6E5D53] outline-none transition-colors resize-none"
                      />
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <button
                        type="submit"
                        disabled={sending}
                        className="hero-btn-gold flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-lg text-[#1A0E07] text-xs font-semibold tracking-[0.16em] uppercase transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-[0_6px_22px_rgba(223,167,77,0.28)]"
                      >
                        {sending ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#1A0E07]" />
                            <span className="text-[#1A0E07]">Sending...</span>
                          </>
                        ) : (
                          <>
                            <span className="text-[#1A0E07]">Send Message</span>
                            <Send className="w-3.5 h-3.5 text-[#1A0E07]" />
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleWhatsAppDirect}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg border border-[#3A261E] hover:border-[#DFC18A]/70 text-[#F4E7CC] text-xs font-medium tracking-[0.14em] uppercase transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#DFC18A]" />
                        <span>Send via WhatsApp</span>
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
