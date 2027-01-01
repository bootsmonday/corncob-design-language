import '@bootsmonday/corncob-design-language/style.css';

export const metadata = {
  title: 'Corncob Next.js hydration fixture',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
