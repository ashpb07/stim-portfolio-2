import Hero from '@/sections/Hero'
import Marquee from '@/sections/Marquee'
import About from '@/sections/About'
import Services from '@/sections/Services'
import Projects from '@/sections/Projects'
import Pricing from '@/sections/Pricing'
import Team from '@/sections/Team'
import Contact from '@/sections/Contact'
import Footer from '@/components/public/Footer'

export default function HomePage() {
  return (
    <div style={{ background: 'var(--black)', overflowX: 'clip' }}>
      <Hero />
      <Marquee />
      <About />
      <Services />
      <Projects />
      <Pricing />
      <Team />
      <Contact />
      <Footer />
    </div>
  )
}
