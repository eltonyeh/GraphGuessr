import './globals.css';
import { Inter } from 'next/font/google';
import type { Metadata } from 'next';
import { PromptProvider } from './context/PromptContext';

// Configure the font
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Add the font variable to the HTML tag so Tailwind/CSS can see it
    <html lang="en" className={`${inter.variable}`}>
      <body className="antialiased">
        <PromptProvider>{children}</PromptProvider>
      </body>
    </html>
  );
}

export const metadata: Metadata = {
  title: 'GraphGuessr | Location Intelligence Backed by Knowledge Graphs',
  description: 'Describe your surroundings, and our AI will pinpoint your location using spatial knowledge graphs.',
};
