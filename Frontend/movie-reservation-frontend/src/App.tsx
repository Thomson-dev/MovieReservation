 import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { GuestOnly, RequireAuth } from './features/auth/components/RouteGuards'
import { LoginPage } from './features/auth/pages/LoginPage'
import { RegisterPage } from './features/auth/pages/RegisterPage'
import { CinemaDetailPage } from './features/cinemas/pages/CinemaDetailPage'
import { CinemaShowtimesPage } from './features/cinemas/pages/CinemaShowtimesPage'
import { SeatPickerPage } from './features/cinemas/pages/SeatPickerPage'
import { CinemasPage } from './features/cinemas/pages/CinemasPage'
import { AdminLayout } from './features/admin/components/AdminLayout'
import { NewAuditoriumPage } from './features/admin/pages/NewAuditoriumPage'
import { NewVenuePage } from './features/admin/pages/NewVenuePage'
import { NewMoviePage } from './features/admin/pages/NewMoviePage'
import { NewShowtimePage } from './features/admin/pages/NewShowtimePage'
import { MovieDetailPage } from './features/movies/pages/MovieDetailPage'
import { MoviesPage } from './features/movies/pages/MoviesPage'
import { MyReservationsPage } from './features/reservations/pages/MyReservationsPage'

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* The cinema list is the home page. It's public: GET /api/cinemas needs no token. */}
        <Route path="/" element={<Navigate to="/cinemas" replace />} />
        <Route path="/movies" element={<MoviesPage />} />
        <Route path="/movies/:movieId" element={<MovieDetailPage />} />
        <Route path="/cinemas" element={<CinemasPage />} />
        <Route path="/cinemas/:cinemaId" element={<CinemaDetailPage />} />
        <Route path="/cinemas/:cinemaId/showtimes" element={<CinemaShowtimesPage />} />
        <Route path="/cinemas/:cinemaId/screens/:auditoriumId" element={<SeatPickerPage />} />

        {/* Only for logged-out users. Logged-in users get redirected away. */}
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Admins only. The API also checks the role ([Authorize(Roles = "Admin")]); this guard is just UX. */}
        <Route element={<RequireAuth role="Admin" />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="venues/new" replace />} />
            <Route path="venues/new" element={<NewVenuePage />} />
            <Route path="auditoriums/new" element={<NewAuditoriumPage />} />
            <Route path="movies/new" element={<NewMoviePage />} />
            <Route path="showtimes/new" element={<NewShowtimePage />} />
          </Route>
        </Route>

        <Route element={<RequireAuth role="User" />}>
          <Route path="/reservations" element={<MyReservationsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
