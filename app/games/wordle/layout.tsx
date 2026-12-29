import { gameMetadata } from '@/lib/siteMeta'

export const metadata = gameMetadata('wordle')

export default function Layout({ children }: LayoutProps<'/games/wordle'>) {
  return children
}
