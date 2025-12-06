import { Providers } from "./providers";
import "./globals.css";

export const metadata = {
  title: "SABPS",
  description: "Supplier Appointment Booking & Performance System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
