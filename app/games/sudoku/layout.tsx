import { gameMetadata } from '@/lib/siteMeta'

export const metadata = gameMetadata('sudoku')

export default function Layout({ children }: LayoutProps<'/games/sudoku'>) {
  return children
}
