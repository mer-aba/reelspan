'use client'

import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'

const strokes = [
  'M80 340 260 90l230 110-180 250L80 340Z',
  'm80 340 230 110V220L260 90v160L80 340Z',
  'm310 450 180-250v160L310 450Z',
  'M260 90 490 200M260 250l230 110M80 340l230-120 180-20M135 265l230 110M195 180l230 110',
]

export function HeroIllustration() {
  const reduceMotion = useReducedMotion()
  const initial = reduceMotion ? false : { opacity: 0 }

  return (
    <div className="hero-art" aria-label="Abstract architectural line drawing representing connected digital systems" role="img">
      <div className="art-topline"><span>RSDL / SYSTEMS STUDY 001</span><span>0.347° N / 32.582° E</span></div>
      <div className="art-grid" />
      <motion.svg viewBox="0 0 640 480" fill="none" aria-hidden="true" initial={initial} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
        {strokes.map(d => <path key={d} d={d} />)}
        <path d="m310 220 180-20M310 300l180-20" className="art-accent" />
        {[['310', '220'], ['490', '200'], ['80', '340']].map(([cx, cy], index) => <motion.circle key={cx} cx={cx} cy={cy} r="5" initial={initial} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: reduceMotion ? 0 : 0.8 + index * 0.12 }} />)}
      </motion.svg>
      <div className="art-caption"><span>CONNECTED BY DESIGN</span><span>BUILT TO SCALE <ArrowUpRight size={13} /></span></div>
      <div className="art-coordinate">FIG. 01 — DIGITAL ARCHITECTURE</div>
    </div>
  )
}
