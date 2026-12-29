import { gameMetadata } from '@/lib/siteMeta'

export const metadata = gameMetadata('scrabble')

export default function Layout({ children }: LayoutProps<'/games/scrabble'>) {
  return children
}
