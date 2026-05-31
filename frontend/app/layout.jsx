import './globals.css'

export const metadata = {
  title: 'LAPGHOST — F1 Driver DNA Cloning Platform',
  description: 'Analyze and clone F1 driver DNA from timing telemetry. Compare Ayrton Senna, Schumacher, Hamilton, and Verstappen with standard 3D ghost laps and IBM Granite explainer.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>
        {children}
      </body>
    </html>
  )
}
