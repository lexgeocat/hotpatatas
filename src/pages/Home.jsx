import { useAuth } from '../context/AuthContext'
import Inicio from './Inicio'
import PanelDueno from './PanelDueno'

/** Pantalla de inicio según el rol: el dueño supervisa, el supervisor opera. */
export default function Home() {
  const { perfil, esAdmin } = useAuth()
  if (!perfil) {
    return <p className="py-10 text-center text-sm text-slate-500">Cargando…</p>
  }
  return esAdmin ? <PanelDueno /> : <Inicio />
}

