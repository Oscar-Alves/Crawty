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
      <div className="flex min-h-screen flex-col bg-paper text-ink font-sans selection:bg-lime selection:text-forest">
        <Header />
        <div className="flex-1">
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
        <footer className="border-t border-line bg-paper py-6">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 text-sm text-muted sm:px-8 xl:px-12">
            <span className="font-display text-lg text-ink">
              MatchLar<span className="text-olive">.</span>
            </span>
            <span>Minas Gerais &amp; São Paulo · Guia imobiliário regional</span>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;