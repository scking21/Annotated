import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { siteOrigin } from '@/lib/supabase'
import './globals.css'
import './dashboard.css'

export const metadata: Metadata = {
  // Required for social unfurling, and easy to omit without noticing.
  //
  // Next resolves every relative URL in `openGraph` and `twitter` metadata against this.
  // With it unset, a card's `og:url` is emitted as a path, and an unfurler resolves that
  // against its OWN host — so the preview links somewhere else entirely, or silently
  // renders nothing. Annotation pages exist to be shared, so this is load-bearing.
  metadataBase: new URL(siteOrigin()),
  title: 'Annotated',
  description:
    'Clip and annotate media from anywhere on the web, then publish it back to the source.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
