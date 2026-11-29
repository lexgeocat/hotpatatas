import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Icono from './Iconos'

export const ENLACES = [
  { a: '/', texto: 'Inicio', icono: 'inicio' },
  { a: '/compras', texto: 'Compras', icono: 'compras' },
  { a: '/ventas', texto: 'Cierre', icono: 'cierre' },
  { a: '/inventario', texto: 'Stock', icono: 'inventario' },
  { a: '/fondos', texto: 'Fondos', icono: 'fondos' },
  { a: '/reportes', texto: 'Reportes', icono: 'reportes' },
]

export default function Navbar() {
  const { esAdmin } = useAuth()
  // Para el dueño, la pantalla de inicio es el Panel (supervisión), no el resumen operativo.
  const enlaces = ENLACES.map((e) =>
    e.a === '/' && esAdmin ? { ...e, texto: 'Panel', icono: 'panel' } : e
  )

  return (
    <nav
      aria-label="Navegación principal"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-brand-100 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-lg items-stretch px-1">
        {enlaces.map((enlace) => (
          <NavLink
            key={enlace.a}
            to={enlace.a}
            end={enlace.a === '/'}
            className={({ isActive }) =>
              `nav-item ${isActive ? 'nav-item-active' : 'hover:text-slate-700'}`
            }
          >
            {({ isActive }) => (
              <>
                <Icono
                  nombre={enlace.icono}
                  className={`h-6 w-6 ${isActive ? 'text-brand-600' : 'text-slate-400'}`}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                <span>{enlace.texto}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

