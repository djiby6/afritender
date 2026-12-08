import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AfriTender - L'intelligence des appels d'offres en Afrique",
  description:
    "Plateforme d'analyse automatisée d'appels d'offres publics et bailleurs pour PME africaines",
  keywords: [
    "AfriTender",
    "appels d'offres",
    "marchés publics",
    "PME Afrique",
    "Go/No-Go",
    "DAO",
    "RFP",
    "BTP",
    "IT",
    "analyse d'offres",
  ],
  authors: [{ name: "AfriTender" }],
  creator: "AfriTender",
  publisher: "AfriTender",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "https://www.afritender.app/",
  },
  metadataBase: new URL("https://www.afritender.app"),
  openGraph: {
    title: "AfriTender - L'intelligence des appels d'offres en Afrique",
    description:
      "Plateforme d'analyse automatisée d'appels d'offres publics et bailleurs pour PME africaines",
    type: "website",
    locale: "fr_FR",
    siteName: "AfriTender",
    url: "/",
    images: [
      {
        url: "/images/afritender-logo.png.png",
        width: 512,
        height: 512,
        alt: "Logo AfriTender",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AfriTender - L'intelligence des appels d'offres en Afrique",
    description:
      "Plateforme d'analyse automatisée d'appels d'offres publics et bailleurs pour PME africaines",
    images: ["/images/afritender-logo.png.png"],
    creator: "@afritender",
  },
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/apple-icon.png",
    other: [
      {
        url: "/icon.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "/icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        url: "/icon.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({ children }: React.PropsWithChildren) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col overflow-x-hidden max-w-[100vw]"
        suppressHydrationWarning
      >
        <link rel="manifest" href="/site.webmanifest" />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
