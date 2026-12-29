import { gameMetadata } from '@/lib/siteMeta'

export const metadata = gameMetadata('hangman')

export default function Layout({ children }: LayoutProps<'/games/hangman'>) {
  return children
}
