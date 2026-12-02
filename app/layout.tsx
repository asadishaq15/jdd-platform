import type { Metadata } from "next";
import "./globals.css";
import "../components/parity/legacy-motion.css";

export const metadata: Metadata = {
  title: "Jardin du Desert - Space",
  description: "Private hospitality Space for Jardin du Desert.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/assets/favicon.png" type="image/png" />
        <meta name="theme-color" content="#111110" />
      </head>
      <body suppressHydrationWarning>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("jdd-theme");if(t!=="light"){document.body.classList.add("night");document.querySelector('meta[name="theme-color"]').setAttribute("content","#111110")}}catch(e){document.body.classList.add("night")}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
