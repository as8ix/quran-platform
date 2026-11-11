import "./globals.css";
import ToasterProvider from "./components/ToasterProvider";
import ThemeProvider from "./components/ThemeProvider";
import Footer from "./components/Footer";

export const viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata = {
  metadataBase: new URL("https://mue3n.com"),
  title: {
    default: "منصة مُعِين | لإدارة حلقات تحفيظ القرآن الكريم",
    template: "%s | منصة مُعِين",
  },
  description: "المنصة الرقمية لإدارة حلقات تحفيظ القرآن الكريم. متابعة دقيقة لحفظ الطلاب ومراجعتهم، تسجيل الحضور والغياب، وإدارة الحلقات بسهولة وكفاءة.",
  applicationName: "منصة مُعِين",
  authors: [{ name: "مُعِين" }],
  generator: "Next.js",
  keywords: [
    "قرآن", "تحفيظ", "حلقات", "تسميع", "إدارة حلقات",
    "مُعِين", "حفظ القرآن",
    "مراجعة", "حضور وغياب", "معلم قرآن",
    "Quran", "Memorization", "Halaqa", "Quran Platform"
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  icons: {
    icon: [
      { url: "/logo.svg?v=5", type: "image/svg+xml" },
      { url: "/icon-192.png?v=5", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=5", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png?v=5", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/icon-192.png?v=5",
  },
  openGraph: {
    title: "منصة مُعِين",
    description: "المنصة الرقمية لإدارة حلقات تحفيظ القرآن الكريم. متابعة دقيقة لحفظ الطلاب ومراجعتهم، تسجيل الحضور والغياب، وإدارة الحلقات بسهولة وكفاءة.",
    url: "https://mue3n.com",
    siteName: "منصة مُعِين",
    images: [
      {
        url: "/logo.png",
        width: 1672,
        height: 1663,
        alt: "شعار منصة مُعِين",
      },
    ],
    locale: "ar_SA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "منصة مُعِين",
    description: "المنصة الرقمية لإدارة حلقات تحفيظ القرآن الكريم. متابعة دقيقة لحفظ الطلاب ومراجعتهم، تسجيل الحضور والغياب، وإدارة الحلقات بسهولة وكفاءة.",
    images: ["/logo.png"],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "منصة مُعِين",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        {/* 
          ✅ CRITICAL FIX: This inline script runs synchronously before any paint.
          It applies the correct dark/light class instantly from localStorage,
          eliminating the need for ThemeProvider to hide the page while waiting for useEffect.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var t = localStorage.getItem('theme');
                var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (t === 'dark' || (!t && prefersDark)) {
                  document.documentElement.classList.add('dark');
                }
              } catch(e) {}
            `,
          }}
        />
      </head>
      <body className="antialiased flex flex-col min-h-screen transition-colors duration-300" suppressHydrationWarning>
        <ToasterProvider />
        <ThemeProvider>
          <main className="flex-grow">
            {children}
          </main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
