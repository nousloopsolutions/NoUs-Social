import Link from "next/link"

export default function NotFound() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-6 py-16 text-center focus:outline-none"
    >
      <h1 className="text-5xl font-bold text-primary mb-4">404</h1>
      <p className="text-muted-foreground text-base mb-8">This page could not be found.</p>
      <Link
        href="/"
        className="inline-flex items-center justify-center px-6 py-2.5 rounded bg-primary text-primary-foreground font-semibold hover:bg-primary-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Return Home
      </Link>
    </main>
  )
}
