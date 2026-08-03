'use client'

import { useRef } from 'react'

/**
 * "File a claim" — hard requirement #2, which the bounty states as a *visibility*
 * requirement: every annotation page must carry a clearly visible button to dispute a
 * fair-use breach.
 *
 * ## What this does and does not do, deliberately
 *
 * The claim *flow* — a form, a stored record, admin retrieval — is Phase 6, and `PLAN.md`
 * says so. But `CHECKLIST.md` §10 also asks that no surface be mock-only, and a button
 * that visibly does nothing when clicked is worse than one that is honest about where the
 * flow currently ends.
 *
 * So this opens a real dialog that tells a claimant what will be collected and surfaces
 * the two URLs any claim has to reference — the annotation and the source. It does not
 * pretend to submit anything, and it does not collect an address it would then drop.
 * Phase 6 replaces the dialog's body with the form; the button and its placement stay.
 *
 * A client component because `<dialog>` needs an event handler. It is the only one on this
 * route: everything else renders on the server, which is what lets crawlers and unfurlers
 * see the content.
 */
export function ClaimButton({
  annotationUrl,
  sourceUrl,
}: {
  annotationUrl: string
  sourceUrl: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  return (
    <section className="claim">
      <button className="claim__button" onClick={() => dialog.current?.showModal()}>
        File a claim
      </button>
      <p className="claim__hint">
        Believe this clip exceeds fair use? Anyone can file — no account needed.
      </p>

      {/* `showModal()` gives focus trapping, Escape-to-close, and the backdrop for free.
          Reimplementing those with a div is how modals end up unreachable by keyboard. */}
      <dialog className="claim__dialog" ref={dialog}>
        <h2>File a claim</h2>
        <p>
          Claims are reviewed against the clip’s length, resolution, and attribution. A
          claim records both URLs below, your contact details, and your description of the
          breach.
        </p>

        <dl className="claim__urls">
          <dt>This annotation</dt>
          <dd>{annotationUrl}</dd>
          <dt>Original source</dt>
          <dd>{sourceUrl}</dd>
        </dl>

        <p className="claim__pending">
          The submission form is not open yet. Until it is, these two URLs are what any
          claim needs to reference.
        </p>

        <form method="dialog">
          <button className="claim__button">Close</button>
        </form>
      </dialog>
    </section>
  )
}
