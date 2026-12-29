import { gameMetadata } from '@/lib/siteMeta'

export const metadata = gameMetadata('wordsearch')

export default function Layout({ children }: LayoutProps<'/games/wordsearch'>) {
  return children
}
