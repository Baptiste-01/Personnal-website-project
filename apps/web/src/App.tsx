import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import Home from './pages/Home/index'
import { Lobby, Arena, FlashGuess } from './games/speedsmik'
import { CodenamesLobby, CodenamesRoom } from './games/codenames'
import { UnoLobby, UnoRoom } from './games/uno'
import Admin from './pages/Admin/index'
import AdminUsers from './pages/Admin/AdminUsers'
import Login from './pages/Login/index'
import Profile from './pages/Profile/index'
import GamesHub from './pages/GamesHub/index'

const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'speedsmik', element: <Lobby /> },
      { path: 'speed-smik', element: <Lobby /> },
      { path: 'codenames', element: <CodenamesLobby /> },
      { path: 'codenames/:roomId', element: <CodenamesRoom /> },
      { path: 'uno', element: <UnoLobby /> },
      { path: 'uno/:roomId', element: <UnoRoom /> },
      { path: 'games', element: <GamesHub /> },
      { path: 'questions', element: <Admin /> },
      { path: 'admin', element: <Admin /> },
      { path: 'admin/users', element: <AdminUsers /> },
      { path: 'profile', element: <Profile /> },
      { path: 'login', element: <Login /> },
    ],
  },
  { path: '/arena/:arenaId', element: <Arena /> },
  { path: '/play/:arenaId', element: <FlashGuess /> },
  { path: '*', element: <Navigate to="/" replace /> },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
