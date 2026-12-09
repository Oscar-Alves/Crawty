import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import Home from './pages/Home';
import DetalhesImovel from './pages/DetalhesImovel';
import Estatisticas from './pages/Estatisticas';
import ModoMatch from './pages/ModoMatch';
import LoginCorretor from './pages/LoginCorretor';
import PainelCorretor from './pages/PainelCorretor';
import Monitoramento from './pages/Monitoramento';

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50 font-sans selection:bg-blue-100 selection:text-blue-900">
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/imovel/:id" element={<DetalhesImovel />} />
          <Route path="/match" element={<ModoMatch />} />
          <Route path="/estatisticas" element={<Estatisticas />} />
          <Route path="/corretor/login" element={<LoginCorretor />} />
          <Route path="/corretor" element={<PainelCorretor />} />
          <Route path="/monitoramento" element={<Monitoramento />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;