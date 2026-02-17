import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Conversaciones Históricas',
  description: 'Dialoga con figuras históricas a través de IA',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen antialiased">
        <header className="border-b border-border px-6 py-4">
          <nav className="mx-auto flex max-w-5xl items-center justify-between">
            <a href="/" className="text-lg font-semibold text-accent">
              Conversaciones Históricas
            </a>
            <a
              href="/sessions"
              className="text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              Sesiones
            </a>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
