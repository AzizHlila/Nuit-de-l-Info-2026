import { MobileNav, Sidebar } from '@/components/star-command/sidebar'
import { TopHeader } from '@/components/star-command/top-header'

export default function CommandLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <TopHeader />
        <MobileNav />
        <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  )
}
