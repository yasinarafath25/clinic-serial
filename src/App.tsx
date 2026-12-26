import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ClinicProvider } from './clinic';
import Home from './pages/Home';
import Book from './pages/Book';
import Track from './pages/Track';
import Display from './pages/Display';
import AdminApp from './admin/AdminApp';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <ClinicProvider>
      <Routes>
        <Route path="/display" element={<Display />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/book/:doctorId" element={<Book />} />
          <Route path="/track" element={<Track />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ClinicProvider>
  );
}
