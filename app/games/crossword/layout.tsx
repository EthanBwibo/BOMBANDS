import { gameMetadata } from '@/lib/siteMeta'

export const metadata = gameMetadata('crossword')

export default function Layout({ children }: LayoutProps<'/games/crossword'>) {
  return children
}
