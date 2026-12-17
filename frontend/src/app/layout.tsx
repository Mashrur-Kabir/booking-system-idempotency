import type { Metadata } from "next";
import { Italiana, Jost } from "next/font/google";
import "./globals.css";

const display = Italiana({
  variable: "--font-display",
  weight: "400",
  subsets: ["latin"],
});
const body = Jost({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Atelier Stride",
  description: "A shoe order that is placed exactly once",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
