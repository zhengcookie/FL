import hydraulics from '@/assets/workshop-0.webp'
import electrical from '@/assets/workshop-1.webp'
import engine from '@/assets/workshop-2.webp'
import mast from '@/assets/workshop-3.webp'

export const systems = [
  { label: '液压系统', query: '液压', image: hydraulics, match: /液压|油缸|多路阀/ },
  { label: '电气系统', query: '电气', image: electrical, match: /电气|电路|电控|电器|电机/ },
  { label: '发动机', query: '发动机', image: engine, match: /发动机|柴油|内燃/ },
  { label: '门架', query: '门架', image: mast, match: /门架|货叉|链条|起升/ }
]
