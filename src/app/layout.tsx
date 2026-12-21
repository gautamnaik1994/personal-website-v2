import type { Metadata, Viewport } from 'next';
import LazyGTM from '@/components/LazyGTM';
// import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { SerwistProvider } from '@serwist/turbopack/react';
import { Ubuntu, Rajdhani } from 'next/font/google';
import 'sanitize.css';
import 'sanitize.css/typography.css';
import 'sanitize.css/forms.css';
import '@/styles/globals.scss';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';
import OuterLinks from '@/components/OuterLinks';
import siteMetaData from '@/content/staticData/siteMetaData';
import DecorativeGrid from '@/components/DecorativeGrid';
import BlueprintGrid from '@/components/BlueprintGrid';

const ubuntuFont = Ubuntu({
  variable: '--font-ubuntu',
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['400', '500', '700'],
  display: 'swap',
});

const rajdhaniFont = Rajdhani({
  variable: '--font-rajdhani',
  subsets: ['latin'],
  weight: '700',
  display: 'swap',
});

export const metadata: Metadata = {
  applicationName: siteMetaData.title,
  title: {
    default: siteMetaData.title,
    template: `%s | ${siteMetaData.title}`,
  },
  description: siteMetaData.description,
  authors: [{ name: siteMetaData.title }],
  metadataBase: new URL(siteMetaData.siteUrl),
  keywords: siteMetaData.keywords,
  alternates: {
    canonical: `./`,
    types: {
      'text/plain': [{ url: `/llms.txt`, title: `LLM-friendly site summary` }],
    },
  },
  category: `Portfolio`,
  robots: `index, follow`,
  formatDetection: {
    telephone: false,
    email: true,
  },
  icons: {
    icon: `/icons/icon-48x48.png`,
    apple: `/icons/icon-192x192.png`,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: `default`,
    title: siteMetaData.title,
    // startUpImage: [],
  },
  openGraph: {
    type: `website`,
    locale: `en_IN`,
    url: siteMetaData.siteUrl,
    siteName: siteMetaData.title,
    title: siteMetaData.title,
    description: siteMetaData.description,
    images: [
      {
        url: `${siteMetaData.siteUrl}/img/og-image.png`,
        width: 1200,
        height: 630,
        alt: siteMetaData.title,
      },
    ],
  },
  twitter: {
    card: `summary_large_image`,
    title: siteMetaData.title,
    description: siteMetaData.description,
    site: `@gautamnaik1994`,
    creator: `@gautamnaik1994`,
    images: [
      {
        url: `${siteMetaData.siteUrl}/img/og-image.png`,
        width: 1200,
        height: 630,
        alt: siteMetaData.title,
      },
    ],
  },
  facebook: {
    appId: process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || ``,
  },
};
export const viewport: Viewport = {
  themeColor: `#2196f3`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en' data-theme='dark'>
      <head>
        <meta name='googlebot' content='all' />
      </head>
      <LazyGTM gtmId={process.env.NEXT_PUBLIC_GTM_ID || ''} />
      <body className={`${ubuntuFont.variable} ${rajdhaniFont.variable}`} suppressHydrationWarning>
        <SerwistProvider swUrl='/serwist/sw.js'>
          <BlueprintGrid />
          <Navbar />
          <Sidebar />
          {children}
          <OuterLinks />
          <Footer />
          <SpeedInsights />
        </SerwistProvider>
      </body>
    </html>
  );
}
