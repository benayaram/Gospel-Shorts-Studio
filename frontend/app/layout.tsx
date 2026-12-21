import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/montserrat/latin-800.css";
import "@fontsource/ramabhadra/telugu-400.css";
import "./globals.css";
export const metadata = {
  title: "Holy Word — Gospel Shorts Studio",
  description: "Create and export vertical Gospel clips on your device.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
