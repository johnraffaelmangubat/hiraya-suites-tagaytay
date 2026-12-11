
import type { Metadata } from "next";
import type { ReactNode, CSSProperties } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hiraya Suites — Your little pause from the everyday",
  description:
    "Slow down, settle in, and feel at home. Explore Hiraya Suites, discover the little comforts, and find your perfect staycation dates in Tagaytay.",
};

const fontVariables = {
  "--font-sans": '"DM Sans", sans-serif',
  "--font-serif": '"Cormorant Garamond", serif',
  "--font-script": '"Great Vibes", cursive',
} as CSSProperties;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en" style={fontVariables}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=DM+Sans:wght@100..1000&family=Great+Vibes&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
