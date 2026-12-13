import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Fullstack Builder | Exploring AI & Code",
  description: "Portfolio of a Fullstack Developer passionate about building things. Leveraging AI to bridge gaps in DevOps and Backend while delivering high-quality web experiences.",
  keywords: ["Software Developer", "Fullstack", "React", "Next.js", "AI", "Web Development", "Portfolio"],
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [{ url: "/icon.png", sizes: "640x640", type: "image/png" }],
    apple: [{ url: "/apple-icon.png", sizes: "640x640", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
