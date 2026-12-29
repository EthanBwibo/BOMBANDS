import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Your stats', robots: { index: false } }

export default function Layout({ children }: LayoutProps<'/profile'>) {
  return children
}
