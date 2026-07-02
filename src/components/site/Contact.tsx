import { useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Copy, Mail } from 'lucide-react'
import { contact, profile } from '@/data/site'
import { Reveal } from '@/components/primitives/Reveal'
import { MagneticButton } from '@/components/primitives/MagneticButton'
import { SocialRow } from '@/components/site/Socials'

/**
 * The one fully saturated moment on the page: a deep brand band that lets the
 * accent carry the surface, with a light button and social row on top.
 *
 * The form is the primary path — mailto: fails invisibly for webmail users and
 * locked-down corporate machines (much of the client audience), so it stays
 * only as the secondary route. Submissions go to Netlify Forms (detected at
 * deploy via public/__forms.html; "company" is the honeypot). A failed POST
 * degrades to pointing at the email address, never a dead end.
 */

type SendState = 'idle' | 'sending' | 'sent' | 'error'

function ContactForm() {
  const [state, setState] = useState<SendState>('idle')

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (state === 'sending') return
    setState('sending')
    const data = new FormData(e.currentTarget)
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(data as unknown as Record<string, string>).toString(),
      })
      setState(res.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') {
    return (
      <div className="flex h-full min-h-64 flex-col items-start justify-center rounded-[16px] border border-on-brand/25 bg-on-brand/5 p-7">
        <p className="font-display text-2xl font-semibold tracking-[-0.01em] text-on-brand">
          Got it. Thank you.
        </p>
        <p className="mt-3 leading-relaxed text-on-brand/85">
          Your message is on its way — I read everything, and I'll reply to the address you gave.
        </p>
      </div>
    )
  }

  const field =
    'w-full rounded-[10px] border border-on-brand/30 bg-on-brand/10 px-4 py-3 text-on-brand placeholder:text-on-brand/50 outline-none transition-colors focus:border-on-brand/70'

  return (
    <form
      name="contact"
      onSubmit={onSubmit}
      className="rounded-[16px] border border-on-brand/25 bg-on-brand/5 p-6 sm:p-7"
    >
      <input type="hidden" name="form-name" value="contact" />
      {/* honeypot — hidden from people, tempting to bots */}
      <p className="hidden" aria-hidden="true">
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block font-mono text-[0.65rem] uppercase tracking-[0.16em] text-on-brand/80">
            Name
          </span>
          <input name="name" required autoComplete="name" className={field} />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-mono text-[0.65rem] uppercase tracking-[0.16em] text-on-brand/80">
            Email
          </span>
          <input name="email" type="email" required autoComplete="email" className={field} />
        </label>
      </div>
      <label className="mt-4 block">
        <span className="mb-1.5 block font-mono text-[0.65rem] uppercase tracking-[0.16em] text-on-brand/80">
          Message
        </span>
        <textarea name="message" required rows={4} className={field} />
      </label>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={state === 'sending'}
          data-cursor-hover
          className="rounded-full bg-on-brand px-6 py-3 font-medium text-brand-strong transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {state === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        {state === 'error' ? (
          <p className="text-sm leading-relaxed text-on-brand/90" role="alert">
            That didn't send. Email me instead — {profile.email}.
          </p>
        ) : null}
      </div>
    </form>
  )
}

function CopyEmail() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable — the visible address still reads fine */
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      data-cursor-hover
      aria-label={copied ? 'Email address copied' : `Copy ${profile.email}`}
      className="group mt-10 inline-flex items-center gap-2 font-mono text-sm text-on-brand/85 transition-colors hover:text-on-brand"
    >
      {profile.email}
      {copied ? (
        <Check className="size-3.5" />
      ) : (
        <Copy className="size-3.5 opacity-60 transition-opacity group-hover:opacity-100" />
      )}
      <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-on-brand/60">
        {copied ? 'copied' : 'copy'}
      </span>
    </button>
  )
}

export function Contact() {
  return (
    <section id="contact" className="scroll-mt-24">
      <div className="relative overflow-hidden bg-brand-strong text-on-brand">
        <svg
          viewBox="0 0 600 600"
          className="pointer-events-none absolute -right-24 -top-24 h-[34rem] w-[34rem] text-on-brand/10"
          aria-hidden
        >
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            {[60, 120, 180, 240, 300].map((r) => (
              <circle key={r} cx="300" cy="300" r={r} />
            ))}
          </g>
        </svg>

        <div className="section relative py-24 sm:py-32">
          <Reveal>
            <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
              <div>
                <h2 className="max-w-[18ch] font-display text-[clamp(2.1rem,5vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-on-brand">
                  {contact.heading}
                </h2>
                <p className="mt-6 max-w-[54ch] text-[1.1rem] leading-relaxed text-on-brand/95">
                  {contact.body}
                </p>

                <div className="mt-10 flex flex-col items-start gap-7 sm:flex-row sm:items-center">
                  <MagneticButton
                    href={contact.primaryCta.href}
                    variant="paper"
                    iconRight={<Mail className="size-4" />}
                  >
                    {contact.primaryCta.label}
                  </MagneticButton>
                  <SocialRow tone="paper" />
                </div>

                <CopyEmail />
              </div>

              <ContactForm />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
