import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Louis Senegal Aviation - Dynamic Pricing System',
  description: 'Real-time aviation traffic monitoring and dynamic pricing system for Louis Senegal Aviation',
  keywords: 'aviation, dynamic pricing, flight tracking, Senegal, aircraft services',
  authors: [{ name: 'Louis Senegal Aviation' }],
  creator: 'Louis Senegal Aviation',
  publisher: 'Louis Senegal Aviation',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  viewport: 'width=device-width, initial-scale=1',
  robots: 'index, follow',
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
  },
  openGraph: {
    title: 'Louis Senegal Aviation - Dynamic Pricing System',
    description: 'Real-time aviation traffic monitoring and dynamic pricing system',
    url: process.env.NEXT_PUBLIC_APP_URL,
    siteName: 'Louis Senegal Aviation',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Louis Senegal Aviation',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Louis Senegal Aviation - Dynamic Pricing System',
    description: 'Real-time aviation traffic monitoring and dynamic pricing system',
    images: ['/og-image.jpg'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <div id="root">
          {children}
        </div>
        
        {/* Vercel Analytics */}
        {process.env.NODE_ENV === 'production' && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
                `,
              }}
            />
            <script defer src="/_vercel/insights/script.js"></script>
          </>
        )}
      </body>
    </html>
  );
}