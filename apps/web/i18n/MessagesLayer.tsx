'use client'

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl'
import type { ReactNode } from 'react'
import type { Messages } from './messages'

/** Üstteki metinlere sayfanınkileri ekler (iç içe sağlayıcı üsttekini kendiliğinden birleştirmez). */
export default function MessagesLayer({ messages, children }: { messages: Partial<Messages>; children: ReactNode }) {
  const parent = useMessages()
  return (
    <NextIntlClientProvider locale={useLocale()} messages={{ ...parent, ...messages }}>
      {children}
    </NextIntlClientProvider>
  )
}
